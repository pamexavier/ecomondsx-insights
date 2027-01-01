"""Dia típico (temperatura hora a hora, por mês) de cada estação automática do INMET.

Lê os arquivos oficiais de dados históricos do INMET e grava um arquivo pequeno por estação em
public/dados/dia-tipico/<CÓDIGO>.json. A página de cada cidade baixa só o arquivo da sua estação,
pronto, sem consultar o banco de dados.

Regras (as mesmas das médias mensais do site, em importar_inmet_brasil.py):
- hora local da estação (os arquivos vêm em UTC);
- um mês de um ano só entra com pelo menos 240 leituras e 10 em cada uma das 24 horas;
- cada ano aprovado tem o mesmo peso; mês sem ano aprovado, ou com curva impossível, fica nulo.

uso: python workers/gerar_dia_tipico.py <pasta com 2021.zip ... 2025.zip>
(arquivos de https://portal.inmet.gov.br/uploads/dadoshistoricos/ANO.zip)
"""

from __future__ import annotations

import json
import sys
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from importar_inmet_brasil import (  # noqa: E402
    MIN_HORAS_MES,
    MIN_LEITURAS_POR_HORA,
    detect_columns,
    local_utc_offset,
    norm_key,
    parse_float,
)

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "public" / "dados" / "dia-tipico"
ESTACOES = RAIZ / "src" / "data" / "clima" / "estacoesNormais.json"
AMPLITUDE_MINIMA_C = 1.5
# Iguais ao controle de qualidade das médias mensais (sanearMesesEstacao, em climaBrasil.ts).
DESVIO_MAXIMO_DOS_VIZINHOS_C = 4.5
AQUECIMENTO_MAXIMO_DE_MADRUGADA_C = 1.0


def ler_arquivo(bruto: bytes, somas: dict) -> None:
    """Soma as leituras de um CSV em somas[código][ano, mês, hora local] = [total, n]."""
    linhas = bruto.decode("latin-1").splitlines()
    meta = {}
    inicio = None
    for i, linha in enumerate(linhas[:20]):
        campos = linha.split(";")
        chave = norm_key(campos[0])
        if chave.startswith("DATA") and len(campos) >= 10:
            inicio = i
            break
        if len(campos) > 1:
            meta[chave.rstrip(":").strip()] = campos[1].strip()
    if inicio is None:
        return
    codigo = (meta.get("CODIGO (WMO)") or meta.get("CODIGO") or "").upper()
    lon = parse_float(meta.get("LONGITUDE"))
    if not codigo or lon is None:
        return
    fuso = local_utc_offset(meta.get("UF", ""), lon)
    cols = detect_columns(linhas[inicio].split(";"))
    i_temp = cols["temp"]
    est = somas.setdefault(codigo, {})
    for linha in linhas[inicio + 1 :]:
        c = linha.split(";")
        if len(c) <= i_temp:
            continue
        t = parse_float(c[i_temp])
        if t is None or not -15 <= t <= 52:
            continue
        data = c[cols["data"]]
        ano, mes, dia = int(data[:4]), int(data[5:7]), int(data[8:10])
        hora = int(c[cols["hora"]][:2]) + fuso
        if hora < 0:
            hora += 24
            dia -= 1
            if dia == 0:
                mes -= 1
                if mes == 0:
                    ano, mes = ano - 1, 12
        s = est.setdefault((ano, mes, hora), [0.0, 0])
        s[0] += t
        s[1] += 1


def ler_parte(tarefa: tuple[str, list[str]]) -> dict:
    zip_path, nomes = tarefa
    somas: dict = {}
    with zipfile.ZipFile(zip_path) as z:
        for nome in nomes:
            ler_arquivo(z.read(nome), somas)
    return somas


def juntar(partes) -> dict:
    total: dict = {}
    for parte in partes:
        for codigo, horas in parte.items():
            est = total.setdefault(codigo, {})
            for k, (soma, n) in horas.items():
                s = est.setdefault(k, [0.0, 0])
                s[0] += soma
                s[1] += n
    return total


def curva_do_mes(est: dict, mes: int) -> tuple[list[float] | None, int]:
    """Média das curvas dos anos aprovados e quantos anos entraram."""
    curvas = []
    for ano in sorted({a for a, m, _ in est if m == mes}):
        horas = [est.get((ano, mes, h), (0.0, 0)) for h in range(24)]
        if sum(n for _, n in horas) < MIN_HORAS_MES or min(n for _, n in horas) < MIN_LEITURAS_POR_HORA:
            continue
        curvas.append([soma / n for soma, n in horas])
    if not curvas:
        return None, 0
    return [sum(c[h] for c in curvas) / len(curvas) for h in range(24)], len(curvas)


def defeito(curva: list[float]) -> str | None:
    """Curva que o ar livre não faz: quase sem variação, ou mais quente de noite do que à tarde."""
    if max(curva) - min(curva) < AMPLITUDE_MINIMA_C:
        return "variação menor que 1,5 °C"
    pico = curva.index(max(curva))
    vale = curva.index(min(curva))
    if not 10 <= pico <= 18:
        return f"pico às {pico}h"
    if 9 <= vale <= 21:
        return f"mínima às {vale}h"
    if curva[5] - min(curva[:3]) > AQUECIMENTO_MAXIMO_DE_MADRUGADA_C:
        return "esquenta de madrugada"
    return None


def destoa_dos_vizinhos(curvas: list[list[float] | None], mes: int) -> bool:
    """Média do mês longe demais da média dos meses válidos ao lado (sensor com defeito)."""
    vizinhos = []
    for passo in (-1, 1):
        for k in range(1, 12):
            c = curvas[(mes + passo * k) % 12]
            if c:
                vizinhos.append(sum(c) / 24)
                break
    return len(vizinhos) == 2 and abs(sum(curvas[mes]) / 24 - sum(vizinhos) / 2) > DESVIO_MAXIMO_DOS_VIZINHOS_C


def main() -> None:
    pasta = Path(sys.argv[1])
    tarefas = []
    for z in sorted(pasta.glob("20*.zip")):
        nomes = [n for n in zipfile.ZipFile(z).namelist() if n.upper().endswith(".CSV")]
        tarefas += [(str(z), nomes[i : i + 50]) for i in range(0, len(nomes), 50)]
    with ProcessPoolExecutor() as ex:
        somas = juntar(ex.map(ler_parte, tarefas))

    estacoes = json.loads(ESTACOES.read_text(encoding="utf-8"))
    SAIDA.mkdir(parents=True, exist_ok=True)
    for velho in SAIDA.glob("*.json"):
        velho.unlink()
    resumo = {"meses": 0, "sem": 0}
    for e in estacoes:
        est = somas.get(e["c"], {})
        curvas, anos = map(list, zip(*(curva_do_mes(est, mes) for mes in range(1, 13))))
        for i, curva in enumerate(curvas):
            motivo = defeito(curva) if curva else "sem ano com leituras suficientes"
            if motivo is None and destoa_dos_vizinhos(curvas, i):
                motivo = "destoa dos meses vizinhos"
            if motivo:
                print(f"{e['c']} {e['n']} mês {i + 1}: {motivo}")
                curvas[i], anos[i] = None, 0
                resumo["sem"] += 1
            resumo["meses"] += 1
        t = [[round(v, 1) for v in c] if c else None for c in curvas]
        (SAIDA / f"{e['c']}.json").write_text(
            json.dumps({"t": t, "anos": anos}, separators=(",", ":")), encoding="utf-8", newline="\n"
        )
    print(len(estacoes), "estações", resumo)


if __name__ == "__main__":
    main()

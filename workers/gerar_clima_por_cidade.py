"""Clima próprio de cada município para o site: src/data/clima/climaPorCidade.json.

A estação automática mais próxima pode ficar a centenas de km ou do outro lado da serra. Por isso:
- chuva: média 1991-2020 da grade BR-DWGD na área do próprio município (workers/baixar_chuva_brdwgd.py);
- Normal INMET 1991-2020 quando há estação convencional na própria cidade (até 10 km da sede e
  100 m de diferença de altitude), mesmo sem estação automática por perto.

Conferência (jan/2027), chuva anual contra a Normal INMET em 55 cidades cuja normal não era usada:
erro mediano 4,3% com a grade do município, 8,7% com a da estação mais próxima.

uso: python workers/gerar_clima_por_cidade.py "Normal-Climatologica-ESTAÇÕES.xlsx"
(planilha em https://portal.inmet.gov.br/normais, com coordenadas e altitude das estações)
dependência: openpyxl
"""

from __future__ import annotations

import json
import math
import re
import sys
import unicodedata
from pathlib import Path

import openpyxl

RAIZ = Path(__file__).resolve().parent
SITE = RAIZ.parent / "src" / "data" / "clima"
NORMAL_MAX_KM = 10.0
NORMAL_MAX_DIF_ALT_M = 100.0
GRADE_VIZINHA_MAX_KM = 60.0
UF_IBGE = dict(
    zip(
        "RO AC AM RR PA AP TO MA PI CE RN PB PE AL SE BA MG ES RJ SP PR SC RS MS MT GO DF".split(),
        [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 35, 41, 42, 43, 50, 51, 52, 53],
    )
)


def chave(nome: str) -> str:
    sem = unicodedata.normalize("NFD", nome.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z]", "", sem)


def nome_proprio(nome: str) -> str:
    nome = nome.replace("C. DO MATO DENTRO", "CONCEIÇÃO DO MATO DENTRO")
    return re.sub(r" (Do|Da|De|Dos|Das)\b", lambda m: m[0].lower(), nome.title())


def km(la1: float, lo1: float, la2: float, lo2: float) -> float:
    r = math.radians
    h = math.sin(r(la2 - la1) / 2) ** 2 + math.cos(r(la1)) * math.cos(r(la2)) * math.sin(r(lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def completa(serie) -> bool:
    return bool(serie) and len(serie) == 12 and all(v is not None for v in serie)


def carregar_normais(planilha: str) -> dict[str, dict]:
    series = json.loads((RAIZ / "dados" / "normais_inmet_1991_2020.json").read_text(encoding="utf-8"))["estacoes"]
    out = {}
    for r in openpyxl.load_workbook(planilha, data_only=True).active.iter_rows(min_row=4, values_only=True):
        if not isinstance(r[4], (int, float)) or not isinstance(r[6], (int, float)):
            continue
        cod = str(r[1]).strip()
        s = series.get(cod)
        if not s:
            continue
        tm, tx, tn = s.get("tMed"), s.get("tMax"), s.get("tMin")
        t_ok = completa(tm) and completa(tx) and completa(tn) and all(tn[i] < tm[i] < tx[i] for i in range(12))
        item = {
            "n": f"{nome_proprio(s['nome'])} - {s['uf']}",
            "la": round(r[4], 4),
            "lo": round(r[5], 4),
            "al": round(r[6]),
            "t": [[tm[i], tx[i], tn[i]] for i in range(12)] if t_ok else None,
            "u": s["ur"] if completa(s.get("ur")) else None,
            "p": s["chuva"] if completa(s.get("chuva")) else None,
        }
        if item["t"] or item["p"]:
            out[cod] = item
    return out


def main() -> None:
    normais = carregar_normais(sys.argv[1])
    grade = json.loads((RAIZ / "dados" / "chuva_brdwgd_1991_2020.json").read_text(encoding="utf-8"))["municipios"]
    por_nome = {(chave(g["n"]), int(c) // 100000): g for c, g in grade.items()}
    municipios = json.loads((SITE / "municipiosBrasil.json").read_text(encoding="utf-8"))

    chuva, vizinha, normal_da_cidade, sem = [], {}, {}, []
    for m in municipios:
        slug, nome, uf, la, lo, al = m[0], m[1], m[2], m[5], m[6], m[7]
        g = por_nome.get((chave(nome), UF_IBGE[uf]))
        if g and km(la, lo, g["la"], g["lo"]) > 40:
            g = None  # homônimo ou coordenada trocada
        if not g:
            g = min(grade.values(), key=lambda x: km(la, lo, x["la"], x["lo"]))
            d = km(la, lo, g["la"], g["lo"])
            if d > GRADE_VIZINHA_MAX_KM:
                g = None
                sem.append(slug)
            elif d > 2:
                vizinha[slug] = g["n"]
        chuva.append(g["chuva"] if g else None)

        perto = [
            (not n["t"], not n["p"], km(la, lo, n["la"], n["lo"]), c)
            for c, n in normais.items()
            if km(la, lo, n["la"], n["lo"]) <= NORMAL_MAX_KM and (al is None or abs(n["al"] - al) <= NORMAL_MAX_DIF_ALT_M)
        ]
        if perto:
            normal_da_cidade[slug] = min(perto)[3]

    usadas = set(normal_da_cidade.values())
    saida = {
        "normais": {c: n for c, n in normais.items() if c in usadas},
        "normalDaCidade": normal_da_cidade,
        "chuvaVizinha": vizinha,
        "chuva": chuva,
    }
    (SITE / "climaPorCidade.json").write_text(
        json.dumps(saida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n"
    )
    print(f"{len(normal_da_cidade)} cidades com normal própria; grade vizinha: {vizinha}; sem grade: {sem}")


if __name__ == "__main__":
    main()

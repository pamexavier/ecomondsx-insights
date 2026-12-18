"""
Baixa as Normais Climatológicas do Brasil 1991-2020 (INMET) e grava um arquivo de referência
em workers/dados/normais_inmet_1991_2020.json, usado por gerar_base_clima_site.py.

Fontes (portal oficial do INMET):
  - Planilhas das normais 1991-2020:
      https://portal.inmet.gov.br/uploads/normais/Normal-Climatologica-{VAR}.xlsx
      VAR = TMEDSECA (temp. média compensada), TMAX, TMIN, UR (umidade compensada), PREC (chuva)
  - Coordenadas das estações (as planilhas só trazem código e nome):
      https://portal.inmet.gov.br/uploads/normais/Relac_Est_Meteo_NC.xls  (graus/minutos)
      https://portal.inmet.gov.br/uploads/normais/Estações-Normal-Climatoógica-1981-2010.xls
      https://apitempo.inmet.gov.br/estacoes/M  (estações convencionais em operação)

Dependências: openpyxl (xlsx) e xlrd (xls).

Uso:
  python workers/baixar_normais_inmet.py
"""

from __future__ import annotations

import io
import json
import re
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

import openpyxl
import xlrd

BASE = "https://portal.inmet.gov.br/uploads/normais/"
VARIAVEIS = {
    "TMEDSECA": "tMed",
    "TMAX": "tMax",
    "TMIN": "tMin",
    "UR": "ur",
    "PREC": "chuva",
}
SAIDA = Path(__file__).resolve().parent / "dados" / "normais_inmet_1991_2020.json"
USER_AGENT = "Mozilla/5.0 (normais-inmet)"


def baixar(url: str) -> bytes:
    partes = urllib.parse.urlsplit(url)
    url = urllib.parse.urlunsplit(partes._replace(path=urllib.parse.quote(partes.path)))
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.read()


def graus_minutos(texto: object) -> float | None:
    """Converte "09°40'S" / "35°42'W" em graus decimais."""
    m = re.match(r"(\d+)\D+(\d+)\D*([NSWEO])", str(texto))
    if not m:
        return None
    valor = int(m[1]) + int(m[2]) / 60
    return -valor if m[3] in "SWO" else valor


def ler_coordenadas() -> dict[int, dict]:
    coords: dict[int, dict] = {}

    # 1) Lista antiga (graus e minutos, menor precisão) — base.
    folha = xlrd.open_workbook(file_contents=baixar(BASE + "Relac_Est_Meteo_NC.xls")).sheet_by_index(0)
    for i in range(1, folha.nrows):
        r = folha.row_values(i)
        try:
            la, lo = graus_minutos(r[4]), graus_minutos(r[5])
            if la is not None and lo is not None:
                coords[int(r[0])] = {"la": la, "lo": lo, "al": float(r[6] or 0)}
        except (ValueError, TypeError):
            continue

    # 2) Lista das normais 1981-2010 (graus decimais) — sobrescreve.
    folha = xlrd.open_workbook(
        file_contents=baixar(BASE + "Estações-Normal-Climatoógica-1981-2010.xls")
    ).sheet_by_index(0)
    for i in range(4, folha.nrows):
        r = folha.row_values(i)
        try:
            coords[int(r[1])] = {"la": float(r[4]), "lo": float(r[5]), "al": float(r[6] or 0)}
        except (ValueError, TypeError):
            continue

    # 3) Catálogo atual das convencionais em operação — sobrescreve.
    for e in json.loads(baixar("https://apitempo.inmet.gov.br/estacoes/M").decode("utf-8")):
        try:
            coords[int(e["CD_ESTACAO"])] = {
                "la": float(e["VL_LATITUDE"]),
                "lo": float(e["VL_LONGITUDE"]),
                "al": float(e["VL_ALTITUDE"]),
            }
        except (KeyError, ValueError, TypeError):
            continue
    return coords


def ler_normais() -> dict[int, dict]:
    estacoes: dict[int, dict] = {}
    for var, chave in VARIAVEIS.items():
        wb = openpyxl.load_workbook(
            io.BytesIO(baixar(f"{BASE}Normal-Climatologica-{var}.xlsx")), read_only=True
        )
        for linha in list(wb.active.iter_rows(values_only=True))[3:]:
            if not linha or not isinstance(linha[0], (int, float)):
                continue
            meses = [
                round(float(v), 1) if isinstance(v, (int, float)) else None for v in linha[3:15]
            ]
            est = estacoes.setdefault(
                int(linha[0]), {"nome": str(linha[1]).strip(), "uf": str(linha[2]).strip()}
            )
            est[chave] = meses
    return estacoes


def main() -> None:
    print("1/2 Baixando planilhas das Normais 1991-2020 do INMET...")
    normais = ler_normais()
    print(f"  OK: {len(normais)} estações.")
    print("2/2 Baixando coordenadas das estações...")
    coords = ler_coordenadas()
    sem_coord = [c for c in normais if c not in coords]
    for codigo, est in normais.items():
        if codigo in coords:
            est.update(coords[codigo])
    print(f"  OK: {len(normais) - len(sem_coord)} com coordenadas; sem coordenada: {sem_coord}")

    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    conteudo = {
        "fonte": "INMET - Normais Climatológicas do Brasil 1991-2020",
        "url": "https://portal.inmet.gov.br/normais",
        "baixado_em": date.today().isoformat(),
        "estacoes": {str(c): normais[c] for c in sorted(normais) if c in coords},
    }
    with open(SAIDA, "w", encoding="utf-8", newline="\n") as f:
        json.dump(conteudo, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"Gravado: {SAIDA} ({SAIDA.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()

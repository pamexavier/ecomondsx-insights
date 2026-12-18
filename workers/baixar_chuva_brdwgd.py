"""Chuva mensal 1991-2020 por município a partir da grade BR-DWGD (Xavier et al., 2022).

Usa as estatísticas zonais municipais (média da grade de 0,1° dentro de cada município)
publicadas por Saldanha et al. (Zenodo 10.5281/zenodo.7824920; espelho do pacote brclimr).
Licença dos dados: CC BY 4.0.

Saída: workers/dados/chuva_brdwgd_1991_2020.json
  {fonte, url, gerado_em, municipios: {codigo_ibge: {n, la, lo, chuva[12]}}}

Validação (dez/2026), chuva anual contra a Normal INMET 1991-2020 em 120 estações
automáticas com normal oficial a <= 25 km: erro mediano 5,9% (a amostra 2021-2025 tinha 9,7%);
estações com erro > 20%: 4 (antes 19). Obs.: a grade usa essas estações como entrada,
então longe de estações o erro tende a ser maior.

uso: python workers/baixar_chuva_brdwgd.py [--parquet caminho/pr.parquet]
dependência: pyarrow
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

RAIZ = Path(__file__).resolve().parent
SAIDA = RAIZ / "dados" / "chuva_brdwgd_1991_2020.json"
CACHE = RAIZ.parent / ".cache_inmet" / "brdwgd"
URL_PR = "https://brdwgd.nyc3.cdn.digitaloceanspaces.com/parquet%2Fpr.parquet"
URL_ZENODO = "https://doi.org/10.5281/zenodo.7824920"
URL_MUNICIPIOS = "https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/csv/municipios.csv"
ANO_INI, ANO_FIM = 1991, 2020


def baixar(url: str, destino: Path) -> Path:
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        print(f"baixando {url} -> {destino}")
        urllib.request.urlretrieve(url, destino)
    return destino


def normais_por_municipio(parquet: Path) -> dict[int, list[float | None]]:
    pf = pq.ParquetFile(parquet)
    partes = []
    for b in pf.iter_batches(batch_size=5_000_000, columns=["code_muni", "date", "name", "value"]):
        b = b.filter(pc.equal(b["name"], "pr_mean"))
        if b.num_rows == 0:
            continue
        ano = pc.year(b["date"])
        dentro = pc.and_(pc.greater_equal(ano, ANO_INI), pc.less_equal(ano, ANO_FIM))
        t = pa.table({"m": b["code_muni"], "y": ano, "mo": pc.month(b["date"]), "v": b["value"]}).filter(dentro)
        if t.num_rows:
            partes.append(t.group_by(["m", "y", "mo"]).aggregate([("v", "sum"), ("v", "count")]))
    g = pa.concat_tables(partes).group_by(["m", "y", "mo"]).aggregate([("v_sum", "sum"), ("v_count", "sum")])
    g = g.filter(pc.greater_equal(g["v_count_sum"], 28))  # só meses completos
    g = g.group_by(["m", "mo"]).aggregate([("v_sum_sum", "mean")])
    out: dict[int, list[float | None]] = {}
    for m, mo, v in zip(g["m"].to_pylist(), g["mo"].to_pylist(), g["v_sum_sum_mean"].to_pylist()):
        out.setdefault(int(m), [None] * 12)[mo - 1] = round(v, 1)
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--parquet", type=Path, default=None)
    args = ap.parse_args()
    parquet = args.parquet or baixar(URL_PR, CACHE / "pr.parquet")
    normais = normais_por_municipio(parquet)

    with urllib.request.urlopen(URL_MUNICIPIOS) as r:
        linhas = list(csv.DictReader(io.StringIO(r.read().decode("utf-8"))))
    municipios = {}
    for r in linhas:
        cod = int(r["codigo_ibge"])
        ch = normais.get(cod) or normais.get(cod // 10)
        if not ch or None in ch:
            continue
        municipios[str(cod)] = {
            "n": r["nome"],
            "la": round(float(r["latitude"]), 4),
            "lo": round(float(r["longitude"]), 4),
            "chuva": ch,
        }
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(
        json.dumps(
            {
                "fonte": "BR-DWGD (Xavier et al., 2022), estatística zonal municipal, média 1991-2020",
                "url": URL_ZENODO,
                "gerado_em": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                "municipios": municipios,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
        newline="\n",
    )
    print(f"{len(municipios)} municípios -> {SAIDA}")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Importa todos os 5.570 municípios brasileiros da NBR 15220-3:2024
a partir da base oficial pública do LabEEE/UFSC (labeee.ufsc.br/zoneamento)
para `normas.municipios` no Supabase, preservando os registros existentes (RS).

Uso:
  python workers/importar_municipios_nbr15220.py --dry-run
  python workers/importar_municipios_nbr15220.py
"""

from __future__ import annotations

import argparse
import json
import re
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any

from importar_inmet_brasil import (
    DEFAULT_CACHE_DIR,
    get_supabase_config,
    strip_accents,
    supabase_request,
)

LABEEE_BASE_URL = "https://labeee.ufsc.br/zoneamento/js/base_web_app.js"
CACHE_FILE = DEFAULT_CACHE_DIR / "labeee_base_web_app.json"


def load_labeee_data() -> dict[str, dict[str, Any]]:
    DEFAULT_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if CACHE_FILE.exists() and CACHE_FILE.stat().st_size > 100_000:
        return json.loads(CACHE_FILE.read_text(encoding="utf-8"))

    print(f"Baixando base oficial LabEEE/UFSC: {LABEEE_BASE_URL} ...")
    req = urllib.request.Request(LABEEE_BASE_URL, headers={"User-Agent": "EcomindsX-NBR15220/1.0"})
    raw = urllib.request.urlopen(req, timeout=60).read().decode("utf-8")
    idx = raw.find("{")
    end = raw.rfind("}")
    if idx < 0 or end < 0:
        raise RuntimeError("Formato inesperado em base_web_app.js do LabEEE.")
    data = json.loads(raw[idx : end + 1])
    CACHE_FILE.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"Salvo em cache: {CACHE_FILE} ({len(data)} colunas)")
    return data


def norm_city(name: str) -> str:
    s = strip_accents(name or "").lower()
    s = re.sub(r"['`-]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def find_key(keys: list[str], patterns: list[str]) -> str | None:
    for p in patterns:
        for k in keys:
            kn = strip_accents(k).lower()
            if p in kn:
                return k
    return None


ESTADO_PARA_UF: dict[str, str] = {
    "acre": "AC",
    "alagoas": "AL",
    "amapa": "AP",
    "amazonas": "AM",
    "bahia": "BA",
    "ceara": "CE",
    "distrito federal": "DF",
    "espirito santo": "ES",
    "goias": "GO",
    "maranhao": "MA",
    "mato grosso": "MT",
    "mato grosso do sul": "MS",
    "minas gerais": "MG",
    "para": "PA",
    "paraiba": "PB",
    "parana": "PR",
    "pernambuco": "PE",
    "piaui": "PI",
    "rio de janeiro": "RJ",
    "rio grande do norte": "RN",
    "rio grande do sul": "RS",
    "rondonia": "RO",
    "roraima": "RR",
    "santa catarina": "SC",
    "sao paulo": "SP",
    "sergipe": "SE",
    "tocantins": "TO",
}


def resolve_uf(raw: str) -> str:
    s = (raw or "").strip()
    if len(s) == 2 and s.isalpha():
        return s.upper()
    return ESTADO_PARA_UF.get(norm_city(s), "")


def parse_zone_code(raw: str) -> tuple[int, str] | None:
    s = re.sub(r"[^0-9A-Za-z]", "", str(raw or "")).upper()
    # Aceita formatos como "1R", "ZB1R", "3A", "6B", "2M"
    m = re.search(r"([1-6])([A-Z]{1,2})", s)
    if not m:
        return None
    return int(m.group(1)), m.group(2)


def main() -> int:
    parser = argparse.ArgumentParser(description="Importa 5.570 municípios NBR 15220-3:2024 do LabEEE.")
    parser.add_argument("--dry-run", action="store_true", help="Apenas inspeciona e valida sem gravar")
    args = parser.parse_args()

    data = load_labeee_data()
    keys = list(data.keys())
    print("Colunas disponíveis na base LabEEE:", keys)

    k_uf = find_key(keys, ["uf", "estado", "sigla"])
    k_mun = find_key(keys, ["municipio", "cidade", "nome"])
    k_zona = find_key(keys, ["zona bioclimatica", "subzona", "zb", "zona", "grupo"])
    print(f"Mapeamento detectado: uf={k_uf!r} | municipio={k_mun!r} | zona={k_zona!r}")

    if not k_uf or not k_mun or not k_zona:
        raise RuntimeError(f"Não foi possível identificar as colunas principais em: {keys}")

    indices = sorted(data[k_mun].keys(), key=lambda x: int(x))
    parsed: list[dict[str, Any]] = []
    invalid = 0
    for i in indices:
        nome = str(data[k_mun].get(i, "")).strip()
        uf = resolve_uf(str(data[k_uf].get(i, "")))
        z_raw = str(data[k_zona].get(i, "")).strip()
        z_parsed = parse_zone_code(z_raw)
        if not nome or len(uf) != 2 or not z_parsed:
            invalid += 1
            continue
        zona, subzona = z_parsed
        parsed.append(
            {
                "nome": nome,
                "uf": uf,
                "zona": zona,
                "subzona": subzona,
                "norma_referencia": "NBR 15220-3:2024",
            }
        )

    ufs = Counter(r["uf"] for r in parsed)
    zonas = Counter(f"{r['zona']}{r['subzona']}" for r in parsed)
    print(f"\nTotal parseado: {len(parsed)} municípios em {len(ufs)} UFs (inválidos: {invalid})")
    print("Zonas:", dict(sorted(zonas.items())))
    print("Amostra:", parsed[:5])

    base_url, service_key = get_supabase_config()
    existing = supabase_request(
        base_url,
        service_key,
        method="GET",
        path="municipios?select=id,nome,uf,zona,subzona&limit=10000",
    )
    existing_map = {(norm_city(r["nome"]), (r["uf"] or "").upper()): r for r in existing}
    print(f"\nMunicípios já existentes no Supabase: {len(existing_map)}")

    # Validação cruzada contra os registros existentes (RS)
    matches = 0
    mismatches = 0
    to_insert: list[dict[str, Any]] = []
    for row in parsed:
        key = (norm_city(row["nome"]), row["uf"])
        ex = existing_map.get(key)
        if ex:
            if ex["zona"] == row["zona"] and ex["subzona"] == row["subzona"]:
                matches += 1
            else:
                mismatches += 1
        else:
            to_insert.append(row)

    print(f"Validação cruzada com registros atuais: {matches} idênticos, {mismatches} divergentes")
    print(f"Novos municípios a inserir: {len(to_insert)}")

    if args.dry_run or not to_insert:
        print("[dry-run] Nenhuma alteração gravada.")
        return 0

    batch_size = 500
    for start in range(0, len(to_insert), batch_size):
        chunk = to_insert[start : start + batch_size]
        supabase_request(
            base_url,
            service_key,
            method="POST",
            path="municipios",
            body=chunk,
            extra_headers={"Prefer": "return=minimal"},
            timeout=90,
        )
        done = min(start + batch_size, len(to_insert))
        print(f"  [municipios] {done}/{len(to_insert)} inseridos ({done * 100 // len(to_insert)}%)")

    print("Concluído! Todos os municípios brasileiros da NBR 15220-3:2024 estão no Supabase.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

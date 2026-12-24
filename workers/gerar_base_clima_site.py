#!/usr/bin/env python3
"""
Gera a base estática compacta para o Explorador Climático do Brasil (/clima e /clima/$slug)
e o sitemap.xml para indexação orgânica (SEO) no Google.

Fontes:
  - Supabase schema `normas`:
      * zonas_bioclimaticas (12 subzonas NBR 15220-3:2024)
      * diretrizes_bioclimaticas (56 diretrizes, com subzona e fonte)
      * estacoes_meteorologicas (521 estações INMET nas 27 UFs)
      * clima_normais_mensais (6.252 médias mensais INMET 2021–2025)
      * clima_vento_direcao_mensal (frequências mensais por setor do vento)
  - workers/dados/normais_inmet_1991_2020.json (gerado por workers/baixar_normais_inmet.py):
      * Normais Climatológicas INMET 1991-2020; substituem temperatura / umidade / chuva mensais
        de 2021-2025 quando a estação convencional da normal está no mesmo local
        (<= NORMAL_MAX_KM e <= NORMAL_MAX_DIF_ALT_M). A estação recebe o campo "nf".
  - Cache oficial LabEEE/UFSC (.cache_inmet/labeee_base_web_app.json):
      * 5.570 municípios com Zona NBR 15220-3:2024, lat/lng/alt e indicadores anuais

Saídas:
  - src/data/clima/zonasDiretrizes.json
  - src/data/clima/estacoesNormais.json
  - src/data/clima/municipiosBrasil.json
  - public/sitemap.xml
"""

from __future__ import annotations

import json
import math
import re
from collections import defaultdict
from datetime import date
from pathlib import Path
from typing import Any

from importar_inmet_brasil import (
    ROOT_DIR,
    get_supabase_config,
    strip_accents,
    supabase_request,
)
from importar_municipios_nbr15220 import (
    load_labeee_data,
    parse_zone_code,
    resolve_uf,
)

SITE_ORIGIN = "https://vector.ecomindsx.com.br"
OUT_DIR = ROOT_DIR / "src" / "data" / "clima"
# Normais Climatológicas INMET 1991-2020 (gerado por workers/baixar_normais_inmet.py)
NORMAIS_9120_PATH = Path(__file__).resolve().parent / "dados" / "normais_inmet_1991_2020.json"
CHUVA_BRDWGD_PATH = Path(__file__).resolve().parent / "dados" / "chuva_brdwgd_1991_2020.json"
BRDWGD_MAX_KM = 15.0
# Só substitui os 5 anos medidos pela normal de 30 anos quando a estação convencional da normal
# está praticamente no mesmo lugar (mesma cidade e altitude parecida).
NORMAL_MAX_KM = 25.0
NORMAL_MAX_DIF_ALT_M = 100.0
WIND_PERIOD_MONTHS = (
    tuple(range(1, 13)),
    (12, 1, 2),
    (3, 4, 5),
    (6, 7, 8),
    (9, 10, 11),
)


def slugify(nome: str, uf: str) -> str:
    base = strip_accents(f"{nome}-{uf}").lower()
    base = re.sub(r"[^a-z0-9]+", "-", base).strip("-")
    return base


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def fetch_all(base_url: str, key: str, path: str, page_size: int = 1000) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    offset = 0
    while True:
        sep = "&" if "?" in path else "?"
        batch = supabase_request(
            base_url,
            key,
            method="GET",
            path=f"{path}{sep}limit={page_size}&offset={offset}",
        )
        if not batch:
            break
        rows.extend(batch)
        if len(batch) < page_size:
            break
        offset += page_size
    return rows


def r1(v: Any) -> float | None:
    if v is None:
        return None
    try:
        return round(float(v), 1)
    except (ValueError, TypeError):
        return None


def summarize_wind_directions(
    wind_by_station_month: dict[tuple[str, int], dict[str, Any]],
    codigo_wmo: str,
    months: tuple[int, ...],
) -> list[int | float | None]:
    sector_counts = [0] * 16
    speed_total = 0.0
    speed_count = 0

    for month in months:
        row = wind_by_station_month.get((codigo_wmo, month))
        if row is None:
            continue
        counts = row["direcoes_contagem"]
        row_count = sum(counts)
        if row_count != int(row["n_direcoes"]):
            raise ValueError(
                f"Total de direções inconsistente para estação {codigo_wmo}, mês {month}."
            )
        for idx, count in enumerate(counts):
            sector_counts[idx] += int(count)
        if row.get("velocidade_media_ms") is not None:
            speed_total += float(row["velocidade_media_ms"]) * row_count
            speed_count += row_count

    total = sum(sector_counts)
    if total == 0:
        return [None, None, None, 0]

    dominant = sector_counts.index(max(sector_counts))
    return [
        dominant,
        round(sector_counts[dominant] * 100 / total, 1),
        round(speed_total / speed_count, 2) if speed_count else None,
        total,
    ]


def carregar_normais_9120() -> list[dict[str, Any]]:
    if not NORMAIS_9120_PATH.exists():
        raise FileNotFoundError(
            f"{NORMAIS_9120_PATH} não encontrado. Rode antes: python workers/baixar_normais_inmet.py"
        )
    dados = json.loads(NORMAIS_9120_PATH.read_text(encoding="utf-8"))
    return [{"codigo": c, **e} for c, e in dados["estacoes"].items()]


def normal_proxima(
    normais: list[dict[str, Any]], lat: float, lon: float, alt: float | None
) -> tuple[dict[str, Any], float] | None:
    melhor: tuple[dict[str, Any], float] | None = None
    for n in normais:
        d = haversine_km(lat, lon, n["la"], n["lo"])
        if melhor is None or d < melhor[1]:
            melhor = (n, d)
    if melhor is None or melhor[1] > NORMAL_MAX_KM:
        return None
    if alt is not None and abs(alt - float(melhor[0].get("al") or 0)) > NORMAL_MAX_DIF_ALT_M:
        return None
    return melhor


def carregar_chuva_brdwgd() -> list[dict[str, Any]]:
    """Chuva 1991-2020 por município (BR-DWGD). Gerada por workers/baixar_chuva_brdwgd.py."""
    if not CHUVA_BRDWGD_PATH.exists():
        print(f"AVISO: {CHUVA_BRDWGD_PATH} ausente; chuva sem normal oficial fica com 2021-2025.")
        return []
    dados = json.loads(CHUVA_BRDWGD_PATH.read_text(encoding="utf-8"))
    return [{"codigo": c, **m} for c, m in dados["municipios"].items()]


def chuva_grade_proxima(
    municipios: list[dict[str, Any]], lat: float, lon: float
) -> tuple[dict[str, Any], float] | None:
    """Município cuja sede está a até BRDWGD_MAX_KM da estação."""
    melhor = min(
        ((m, haversine_km(lat, lon, m["la"], m["lo"])) for m in municipios),
        key=lambda x: x[1],
        default=None,
    )
    return melhor if melhor and melhor[1] <= BRDWGD_MAX_KM else None


def completa(serie: list[float | None] | None) -> bool:
    return bool(serie) and len(serie) == 12 and all(v is not None for v in serie)


def aplicar_normal_9120(meses_arr: list[list[Any]], normal: dict[str, Any]) -> str:
    """
    Troca, mês a mês, temperatura / umidade / chuva medidas em 2021-2025 pela Normal 1991-2020.
    Cada grupo só é trocado se a normal tiver os 12 meses (nunca mistura fontes dentro do grupo).
    Retorna as letras dos grupos trocados: t (temperaturas), u (umidade), p (chuva).
    """
    trocados = ""
    tmed, tmax, tmin = normal.get("tMed"), normal.get("tMax"), normal.get("tMin")
    if (
        completa(tmed)
        and completa(tmax)
        and completa(tmin)
        and all(tmin[i] < tmed[i] < tmax[i] for i in range(12))
    ):
        for i in range(12):
            meses_arr[i][0], meses_arr[i][1], meses_arr[i][2] = tmed[i], tmax[i], tmin[i]
        trocados += "t"
    if completa(normal.get("ur")):
        for i in range(12):
            meses_arr[i][3] = normal["ur"][i]
        trocados += "u"
    if completa(normal.get("chuva")):
        for i in range(12):
            meses_arr[i][4] = normal["chuva"][i]
        trocados += "p"
    # O ponto de orvalho continua medido (2021-2025); se ficar acima da nova temperatura média,
    # deixa de ser fisicamente coerente e é descartado.
    for mes in meses_arr:
        if mes[5] is not None and mes[0] is not None and mes[5] > mes[0]:
            mes[5], mes[6] = None, None
    return trocados


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    normais_9120 = carregar_normais_9120()
    chuva_brdwgd = carregar_chuva_brdwgd()
    base_url, key = get_supabase_config()

    print("1/4 Lendo zonas e diretrizes NBR 15220-3:2024 do Supabase...")
    zonas_raw = fetch_all(
        base_url,
        key,
        "zonas_bioclimaticas?select=zona,subzona,codigo,nome,temp_bulbo_seco_min,temp_bulbo_seco_max,umidade_relativa_limiar,umidade_relativa_condicao,intervalo_nbr15575,cidade_representativa,estado_representativo,resumo_climatico,criterio_classificacao,desafio_inverno,desafio_verao,amplitude_termica,temp_projeto_inverno_c,temp_projeto_verao_c&order=zona,subzona",
    )
    dir_raw = fetch_all(
        base_url,
        key,
        "diretrizes_bioclimaticas?select=*&order=zona,id",
    )

    diretrizes_por_zona: dict[str, dict[str, list[dict[str, str | None]]]] = defaultdict(
        lambda: {"conforto_termico": [], "estrutural_resiliencia": []}
    )
    for d in dir_raw:
        z_key = str(d.get("zona"))
        cat = d.get("categoria") or "conforto_termico"
        item = {
            "diretriz": d.get("diretriz"),
            "detalhamento": d.get("detalhamento") or d.get("descricao") or d.get("explicacao") or None,
            # Sem a subzona, o site mistura diretrizes de A e B (ou R e M) na mesma cidade.
            "subzona": d.get("subzona") or "TODAS",
            "fonte": d.get("fonte") or None,
        }
        if item["diretriz"]:
            diretrizes_por_zona[z_key].setdefault(cat, []).append(item)

    zonas_dict = {z["codigo"]: z for z in zonas_raw}
    (OUT_DIR / "zonasDiretrizes.json").write_text(
        json.dumps({"zonas": zonas_dict, "diretrizes": diretrizes_por_zona}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"  OK: {len(zonas_dict)} subzonas e {len(dir_raw)} diretrizes.")

    print("2/4 Lendo 521 estações e 6.252 normais mensais INMET do Supabase...")
    estacoes_raw = fetch_all(
        base_url,
        key,
        "estacoes_meteorologicas?select=id,nome,codigo_wmo,uf,latitude,longitude,altitude&order=uf,nome",
    )
    normais_raw = fetch_all(
        base_url,
        key,
        "clima_normais_mensais?select=estacao_nome,mes,temp_media_c,temp_max_media_c,temp_min_media_c,umidade_media_pct,precipitacao_media_mm,ponto_orvalho_media_c,ponto_orvalho_n_anos,n_anos_considerados&order=estacao_nome,mes",
    )
    vento_direcoes_raw = fetch_all(
        base_url,
        key,
        "clima_vento_direcao_mensal?select=codigo_wmo,mes,direcoes_contagem,n_direcoes,velocidade_media_ms&order=codigo_wmo,mes",
    )

    normais_by_name: dict[str, dict[int, dict[str, Any]]] = defaultdict(dict)
    for n in normais_raw:
        normais_by_name[n["estacao_nome"]][int(n["mes"])] = n
    vento_direcoes_by_station_month: dict[tuple[str, int], dict[str, Any]] = {}
    for row in vento_direcoes_raw:
        counts = row.get("direcoes_contagem")
        if not isinstance(counts, list) or len(counts) != 16:
            raise ValueError(
                f"Contagem de setores inválida para estação {row['codigo_wmo']} no mês {row['mes']}."
            )
        vento_direcoes_by_station_month[(row["codigo_wmo"], int(row["mes"]))] = row

    estacoes_compact: list[dict[str, Any]] = []
    relatorio_normais: list[tuple[Any, ...]] = []
    for e in estacoes_raw:
        m_map = normais_by_name.get(e["nome"], {})
        if len(m_map) < 12:
            continue
        meses_arr = []
        chuva_total = 0.0
        chuva_completa = True
        for m in range(1, 13):
            row = m_map[m]
            # Mês sem pluviômetro confiável fica nulo; antes virava 0 mm ("não choveu").
            ch = r1(row.get("precipitacao_media_mm"))
            if ch is None:
                chuva_completa = False
            else:
                chuva_total += ch
            vento_row = vento_direcoes_by_station_month.get((e["codigo_wmo"], m))
            meses_arr.append(
                [
                    r1(row.get("temp_media_c")),
                    r1(row.get("temp_max_media_c")),
                    r1(row.get("temp_min_media_c")),
                    r1(row.get("umidade_media_pct")),
                    ch,
                    r1(row.get("ponto_orvalho_media_c")),
                    int(row["ponto_orvalho_n_anos"]) if row.get("ponto_orvalho_n_anos") is not None else None,
                ]
            )
        # Normal oficial 1991-2020 no mesmo local substitui a média curta de 2021-2025.
        fonte_normal = None
        achada = normal_proxima(
            normais_9120, float(e["latitude"]), float(e["longitude"]), r1(e.get("altitude"))
        )
        if achada:
            normal, dist = achada
            antes_tmed = [m[0] for m in meses_arr]
            antes_ch = chuva_total if chuva_completa else None
            trocados = aplicar_normal_9120(meses_arr, normal)
            if trocados:
                fonte_normal = {
                    "c": normal["codigo"],
                    "n": f"{normal['nome'].title()} - {normal['uf']}",
                    "km": round(dist, 1),
                    "la": round(float(normal["la"]), 4),
                    "lo": round(float(normal["lo"]), 4),
                    "v": trocados,
                }
                relatorio_normais.append((e, normal, dist, trocados, antes_tmed, antes_ch, meses_arr))
                if "p" in trocados:
                    chuva_total = sum(m[4] for m in meses_arr)
                    chuva_completa = True
        # Sem normal oficial de chuva: média 1991-2020 da grade BR-DWGD no município da estação.
        fonte_grade = None
        if not (fonte_normal and "p" in fonte_normal["v"]):
            mun = chuva_grade_proxima(chuva_brdwgd, float(e["latitude"]), float(e["longitude"]))
            if mun:
                m_info, dist = mun
                for i in range(12):
                    meses_arr[i][4] = round(m_info["chuva"][i], 1)
                chuva_total = sum(m[4] for m in meses_arr)
                chuva_completa = True
                fonte_grade = {"m": m_info["n"], "km": round(dist, 1)}
        estacao_out = {
            "c": e["codigo_wmo"],
            "n": e["nome"],
            "u": e["uf"],
            "la": round(float(e["latitude"]), 4),
            "lo": round(float(e["longitude"]), 4),
            "al": r1(e.get("altitude")),
            "ch": round(chuva_total) if chuva_completa else None,
        }
        if fonte_normal:
            estacao_out["nf"] = fonte_normal
        if fonte_grade:
            estacao_out["gr"] = fonte_grade
        estacoes_compact.append(
            {
                **estacao_out,
                "m": meses_arr,
                "w": [
                    summarize_wind_directions(vento_direcoes_by_station_month, e["codigo_wmo"], months)
                    for months in WIND_PERIOD_MONTHS
                ],
            }
        )

    (OUT_DIR / "estacoesNormais.json").write_text(
        json.dumps(estacoes_compact, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"  OK: {len(estacoes_compact)} estações com 12 meses completos.")
    print(
        f"  Normal INMET 1991-2020 aplicada em {len(relatorio_normais)} estações "
        f"(<= {NORMAL_MAX_KM:.0f} km e <= {NORMAL_MAX_DIF_ALT_M:.0f} m de diferença de altitude)."
    )
    # Diferenças grandes entre a média curta e a normal merecem revisão humana.
    for e, normal, dist, trocados, antes_tmed, antes_ch, meses in relatorio_normais:
        avisos = []
        if "t" in trocados and None not in antes_tmed:
            dif = sum(m[0] for m in meses) / 12 - sum(antes_tmed) / 12
            if abs(dif) > 1.5:
                avisos.append(f"Tmed anual {dif:+.1f} °C")
        if "p" in trocados and antes_ch:
            nova = sum(m[4] for m in meses)
            if abs(nova - antes_ch) / antes_ch > 0.3:
                avisos.append(f"chuva {antes_ch:.0f} -> {nova:.0f} mm")
        if avisos:
            print(f"    revisar {e['codigo_wmo']} {e['nome']} x normal {normal['codigo']} ({dist:.1f} km): {'; '.join(avisos)}")

    print("3/4 Cruzando os 5.570 municípios (LabEEE NBR 15220-3:2024) com a estação INMET mais próxima...")
    labeee = load_labeee_data()
    indices = sorted(labeee["Município"].keys(), key=lambda x: int(x))

    # Tupla compacta: [slug, nome, uf, zonaCod, isCapital, lat, lng, alt, tMed, ur, radW, vento, amp, stIdx, distKm]
    municipios_compact: list[list[Any]] = []
    seen_slugs: set[str] = set()
    sitemap_slugs: list[tuple[str, str]] = []  # (slug, priority)

    for i in indices:
        nome = str(labeee["Município"].get(i, "")).strip()
        uf = resolve_uf(str(labeee["Estado"].get(i, "")))
        z_parsed = parse_zone_code(str(labeee["Zona Bioclimática"].get(i, "")))
        if not nome or not uf or not z_parsed:
            continue
        zona_cod = f"{z_parsed[0]}{z_parsed[1]}"
        is_cap = 1 if str(labeee["Capital"].get(i, "0")) in {"1", "True", "true"} else 0
        lat = round(float(labeee["Latitude"][i]), 4)
        lng = round(float(labeee["Longitude"][i]), 4)
        alt = r1(labeee["Altitude (m)"].get(i))
        t_med = r1(labeee["Média anual da Temperatura de Bulbo Seco (°C)"].get(i))
        ur = r1(labeee["Média anual da Umidade Relativa (%)"].get(i))
        rad_w = r1(labeee["Média anual da Radiação Horizontal Global diária (W/m²)"].get(i))
        vento = r1(labeee["Média anual da Velocidade do Vento (m/s)"].get(i))
        amp = r1(labeee["Média anual da Amplitude Térmica (°C)"].get(i))

        best_idx = 0
        best_dist = 1e9
        for s_idx, st in enumerate(estacoes_compact):
            d_km = haversine_km(lat, lng, st["la"], st["lo"])
            if d_km < best_dist:
                best_dist = d_km
                best_idx = s_idx

        slug = slugify(nome, uf)
        if slug in seen_slugs:
            slug = f"{slug}-{i}"
        seen_slugs.add(slug)

        dist_r = round(best_dist, 1)
        municipios_compact.append(
            [slug, nome, uf, zona_cod, is_cap, lat, lng, alt, t_med, ur, rad_w, vento, amp, best_idx, dist_r]
        )

        # Inclui todos os 5.570 municípios com prioridades escalonadas (capitais 0.9, estação próxima 0.75, demais 0.6)
        if is_cap:
            sitemap_slugs.append((slug, "0.9"))
        elif dist_r <= 25.0:
            sitemap_slugs.append((slug, "0.75"))
        else:
            sitemap_slugs.append((slug, "0.6"))

    # Ordena por: capitais primeiro, depois UF e nome
    municipios_compact.sort(key=lambda r: (0 if r[4] == 1 else 1, r[2], strip_accents(r[1]).lower()))

    (OUT_DIR / "municipiosBrasil.json").write_text(
        json.dumps(municipios_compact, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"  OK: {len(municipios_compact)} municípios exportados.")

    print("4/4 Gerando public/sitemap.xml ...")
    hoje = date.today().isoformat()
    core_urls = [
        ("/", "1.0", "weekly"),
        ("/clima", "0.95", "weekly"),
        ("/guias", "0.9", "weekly"),
        ("/guias/melhor-posicao-solar-apartamento-terreno", "0.9", "monthly"),
        ("/guias/como-evitar-mofo-condensacao-paredes-iso-13788", "0.9", "monthly"),
        ("/guias/nbr-15220-2024-o-que-mudou-zoneamento-bioclimatico", "0.9", "monthly"),
        ("/guias/estudo-insolacao-sombreamento-3d-predios-vizinhos", "0.9", "monthly"),
        ("/educativo", "0.9", "weekly"),
        ("/comparador-materiais", "0.9", "weekly"),
        ("/cases", "0.8", "monthly"),
        ("/padroes-wellness", "0.8", "monthly"),
        ("/alertas-rs", "0.85", "daily"),
        ("/noticias", "0.8", "daily"),
        ("/referencias", "0.75", "monthly"),
        ("/sobre", "0.7", "monthly"),
        ("/privacidade", "0.5", "yearly"),
    ]
    ufs_sitemap = sorted({r[2].lower() for r in municipios_compact})
    zonas_sitemap = ["1r", "1m", "2r", "2m", "3a", "3b", "4a", "4b", "5a", "5b", "6a", "6b"]
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for path, prio, freq in core_urls:
        lines.append(
            f"  <url><loc>{SITE_ORIGIN}{path}</loc><lastmod>{hoje}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>"
        )
    for uf_slug in ufs_sitemap:
        lines.append(
            f"  <url><loc>{SITE_ORIGIN}/clima/estado/{uf_slug}</loc><lastmod>{hoje}</lastmod><changefreq>monthly</changefreq><priority>0.85</priority></url>"
        )
    for z_slug in zonas_sitemap:
        lines.append(
            f"  <url><loc>{SITE_ORIGIN}/clima/zona/{z_slug}</loc><lastmod>{hoje}</lastmod><changefreq>monthly</changefreq><priority>0.85</priority></url>"
        )
    for slug, prio in sorted(set(sitemap_slugs), key=lambda x: (-float(x[1]), x[0])):
        lines.append(
            f"  <url><loc>{SITE_ORIGIN}/clima/{slug}</loc><lastmod>{hoje}</lastmod><changefreq>monthly</changefreq><priority>{prio}</priority></url>"
        )
    lines.append("</urlset>")

    sitemap_path = ROOT_DIR / "public" / "sitemap.xml"
    sitemap_path.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")

    for p in [
        OUT_DIR / "zonasDiretrizes.json",
        OUT_DIR / "estacoesNormais.json",
        OUT_DIR / "municipiosBrasil.json",
        sitemap_path,
    ]:
        print(f"  - {p.relative_to(ROOT_DIR)}: {p.stat().st_size / 1024:.1f} KB")

    total_urls = len(core_urls) + len(ufs_sitemap) + len(zonas_sitemap) + len(set(sitemap_slugs))
    print(f"Total de URLs no sitemap.xml: {total_urls}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

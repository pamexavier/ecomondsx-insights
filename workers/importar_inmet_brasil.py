#!/usr/bin/env python3
"""
Importador automatizado de estatísticas climáticas do INMET (Brasil inteiro) para o Supabase.

Baixa os arquivos ZIP anuais oficiais do INMET:
  https://portal.inmet.gov.br/uploads/dadoshistoricos/{ANO}.zip

Para cada estação automática com boa cobertura de dados nos anos selecionados:
  - Converte horários UTC para horário local (conforme UF e longitude)
  - Limpa falhas (-9999, valores nulos e outliers físicos)
  - Mantém radiação global em kJ/m² (compatível com `avg(radiacao_media) / 3.6` no n8n)
  - Agrega e grava via UPSERT no schema `normas` do Supabase:
      1) normas.estacoes_meteorologicas  (on_conflict: codigo_wmo)
      2) normas.clima_horario_agregado   (on_conflict: estacao_id,mes,hora)
      3) normas.clima_normais_mensais    (on_conflict: estacao_nome,mes)
      4) normas.clima_vento_direcao_mensal (on_conflict: codigo_wmo,mes)

Uso:
  Aplicar antes: supabase/migrations/20261217070000_clima_vento_orvalho_inmet.sql
  python workers/importar_inmet_brasil.py --test-conn
  python workers/importar_inmet_brasil.py --anos 2021 2022 2023 2024 2025 --dry-run
  python workers/importar_inmet_brasil.py --anos 2021 2022 2023 2024 2025
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_CACHE_DIR = ROOT_DIR / ".cache_inmet"
INMET_ZIP_URL = "https://portal.inmet.gov.br/uploads/dadoshistoricos/{ano}.zip"
DAYS_IN_MONTH = {1: 31, 2: 28, 3: 31, 4: 30, 5: 31, 6: 30, 7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31}

# Preposições mantidas em minúscula ao formatar nomes de cidades
LOWER_WORDS = {"da", "das", "de", "do", "dos", "e", "d'"}

# Limiares mínimos para garantir estações saudáveis no `ORDER BY distancia_km ASC LIMIT 1`
MIN_TEMP_RECORDS = 4000
MIN_MONTHS_COVERED = 12
MIN_SLOTS_TEMP = 264  # mínimo de 264/288 pares (mes, hora) com temperatura
MIN_SLOTS_RAD = 96    # mínimo de pares diurnos com radiação válida
MIN_ANNUAL_RAIN_MM = 120.0  # abaixo disso indica pluviômetro travado/defeituoso
WIND_DIRECTION_SECTORS = 16
WIND_DIRECTION_MIN_SPEED_MS = 0.5

# Critérios para um (ano, mês) entrar nas normais mensais. Sem fallback: se nenhum
# ano passa, o mês é gravado com valores nulos (o site mostra "—" ou interpola).
MIN_HORAS_MES = 240  # ~10 dias completos
# Cada uma das 24 horas locais precisa de leituras. Estações com bateria fraca só
# transmitem de dia, e a média sairia quente demais. A média do mês é a média das
# 24 médias horárias, para que falhas parciais não puxem o valor para um lado.
MIN_LEITURAS_POR_HORA = 10  # ~1/3 dos dias do mês em cada hora
MIN_HORAS_DIA_EXTREMOS = 18  # dia só entra na média de Tmin/Tmax com >= 18 leituras
MIN_HORAS_CHUVA_MES = 500
# Média mensal de umidade abaixo disso não ocorre no Brasil (nem na seca de 2024 no
# Cerrado); indica sensor quebrado, como Maraú-BA em 2021 (7%).
UR_MEDIA_MINIMA_PCT = 20.0


def strip_accents(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text or "")
    return "".join(c for c in nfkd if not unicodedata.combining(c))


def norm_key(text: str) -> str:
    return re.sub(r"\s+", " ", strip_accents(text)).strip().upper()


def format_station_name(raw_name: str, uf: str) -> str:
    clean = re.sub(r"\s+", " ", (raw_name or "").strip())
    if not clean:
        return uf
    words = clean.lower().split(" ")
    out: list[str] = []
    for idx, w in enumerate(words):
        if w == "-":
            out.append("-")
        elif idx > 0 and w in LOWER_WORDS:
            out.append(w)
        else:
            out.append(w.capitalize())
    pretty = " ".join(out)
    uf_clean = (uf or "").strip().upper()
    if uf_clean and not pretty.upper().endswith(f"- {uf_clean}"):
        return f"{pretty} - {uf_clean}"
    return pretty


def load_dotenv(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    if not path.exists():
        return env
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip()
        if (v.startswith('"') and v.endswith('"')) or (v.startswith("'") and v.endswith("'")):
            v = v[1:-1]
        env[k] = v
    return env


def get_supabase_config() -> tuple[str, str]:
    env_file = load_dotenv(ROOT_DIR / ".env")
    url = (
        os.environ.get("VITE_SUPABASE_URL")
        or env_file.get("VITE_SUPABASE_URL")
        or os.environ.get("NORMAS_SUPABASE_URL")
        or env_file.get("NORMAS_SUPABASE_URL")
        or ""
    )
    key = (
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        or env_file.get("SUPABASE_SERVICE_ROLE_KEY")
        or os.environ.get("NORMAS_SUPABASE_SERVICE_ROLE_KEY")
        or env_file.get("NORMAS_SUPABASE_SERVICE_ROLE_KEY")
        or ""
    )
    if not url or not key:
        raise RuntimeError(
            "Configure VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env ou no ambiente."
        )
    return url.rstrip("/"), key


def supabase_request(
    base_url: str,
    service_key: str,
    method: str,
    path: str,
    body: Any = None,
    schema: str = "normas",
    extra_headers: dict[str, str] | None = None,
    timeout: int = 60,
) -> Any:
    url = f"{base_url}/rest/v1/{path.lstrip('/')}"
    headers = {
        "apikey": service_key,
        "Accept": "application/json",
        "Accept-Profile": schema,
        "Content-Profile": schema,
        "User-Agent": "EcomindsX-INMET-Importer/1.0",
    }
    # Chaves JWT antigas (eyJ...) usam Authorization Bearer; novas sb_secret_ usam apenas apikey
    if service_key.count(".") == 2:
        headers["Authorization"] = f"Bearer {service_key}"
    data_bytes = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data_bytes = json.dumps(body, ensure_ascii=False).encode("utf-8")
    if extra_headers:
        headers.update(extra_headers)

    req = urllib.request.Request(url, data=data_bytes, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw.strip() else None
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Supabase HTTP {exc.code} em {method} {path}: {err_body}") from exc


def parse_float(val: str | None) -> float | None:
    if val is None:
        return None
    s = val.strip().replace(",", ".")
    if not s or s.lower() in {"null", "nan", "na", "-"}:
        return None
    try:
        num = float(s)
    except ValueError:
        return None
    if math.isnan(num) or math.isinf(num) or num <= -999.0:
        return None
    return num


def wind_direction_sector(direction_deg: float) -> int:
    """Mapeia graus meteorológicos para um dos 16 setores, com norte centrado em 0°."""
    return int(((direction_deg % 360.0) + 11.25) // 22.5) % WIND_DIRECTION_SECTORS


def local_utc_offset(uf: str, lon: float) -> int:
    uf_u = (uf or "").strip().upper()
    if uf_u == "PE" and lon > -33.5:
        return -2  # Fernando de Noronha
    if uf_u == "AC":
        return -5
    if uf_u == "AM":
        return -5 if lon < -67.5 else -4
    if uf_u in {"RR", "RO", "MT", "MS"}:
        return -4
    return -3


def parse_utc_hour(raw: str) -> int | None:
    s = raw.strip()
    if len(s) >= 2 and s[0].isdigit() and s[1].isdigit():
        h = int(s[0:2])
        if 0 <= h <= 23:
            return h
    return None


def parse_date_parts(raw: str) -> tuple[int, int, int] | None:
    s = raw.strip()
    if len(s) >= 10:
        c4 = s[4]
        if c4 == "/" or c4 == "-":
            try:
                return int(s[0:4]), int(s[5:7]), int(s[8:10])
            except ValueError:
                return None
        if s[2] == "/":
            try:
                return int(s[6:10]), int(s[3:5]), int(s[0:2])
            except ValueError:
                return None
    return None


@dataclass
class RunningAvg:
    total: float = 0.0
    count: int = 0

    def add(self, value: float) -> None:
        self.total += value
        self.count += 1

    def mean(self) -> float | None:
        return round(self.total / self.count, 2) if self.count > 0 else None


@dataclass
class HourSlotAgg:
    rad: RunningAvg = field(default_factory=RunningAvg)
    temp: RunningAvg = field(default_factory=RunningAvg)
    umid: RunningAvg = field(default_factory=RunningAvg)
    vento: RunningAvg = field(default_factory=RunningAvg)
    precip: RunningAvg = field(default_factory=RunningAvg)
    n_registros: int = 0


@dataclass
class StationAccumulator:
    codigo_wmo: str
    nome_raw: str = ""
    uf: str = ""
    latitude: float | None = None
    longitude: float | None = None
    altitude: float | None = None
    # (mes, hora_local) -> HourSlotAgg
    hourly: dict[tuple[int, int], HourSlotAgg] = field(default_factory=lambda: defaultdict(HourSlotAgg))
    # (ano, mes) -> estatísticas mensais
    monthly_temp: dict[tuple[int, int], RunningAvg] = field(default_factory=lambda: defaultdict(RunningAvg))
    monthly_umid: dict[tuple[int, int], RunningAvg] = field(default_factory=lambda: defaultdict(RunningAvg))
    monthly_dewpoint: dict[tuple[int, int], RunningAvg] = field(default_factory=lambda: defaultdict(RunningAvg))
    monthly_rain_sum: dict[tuple[int, int], float] = field(default_factory=lambda: defaultdict(float))
    monthly_rain_hours: dict[tuple[int, int], int] = field(default_factory=lambda: defaultdict(int))
    monthly_wind_direction_counts: dict[int, list[int]] = field(
        default_factory=lambda: defaultdict(lambda: [0] * WIND_DIRECTION_SECTORS)
    )
    monthly_wind_direction_speed_sum: dict[int, float] = field(default_factory=lambda: defaultdict(float))
    monthly_wind_direction_speed_count: dict[int, int] = field(default_factory=lambda: defaultdict(int))
    # (ano, mes, dia) -> [min_temp, max_temp] para médias climatológicas de Tmin/Tmax diárias
    daily_minmax: dict[tuple[int, int, int], list[float]] = field(default_factory=dict)
    # (ano, mes, dia) -> número de leituras horárias de temperatura no dia
    daily_temp_count: dict[tuple[int, int, int], int] = field(default_factory=lambda: defaultdict(int))
    # (ano, mes) -> 24 médias por hora local, para checar cobertura dia/noite
    monthly_temp_hours: dict[tuple[int, int], list[RunningAvg]] = field(
        default_factory=lambda: defaultdict(lambda: [RunningAvg() for _ in range(24)])
    )
    monthly_umid_hours: dict[tuple[int, int], list[RunningAvg]] = field(
        default_factory=lambda: defaultdict(lambda: [RunningAvg() for _ in range(24)])
    )


def download_year_zip(ano: int, cache_dir: Path) -> Path | None:
    cache_dir.mkdir(parents=True, exist_ok=True)
    dst = cache_dir / f"{ano}.zip"
    if dst.exists() and dst.stat().st_size > 1_000_000:
        print(f"  [cache] {ano}.zip já baixado ({dst.stat().st_size / (1024*1024):.1f} MB)")
        return dst

    url = INMET_ZIP_URL.format(ano=ano)
    print(f"  [download] Baixando {url} ...")
    req = urllib.request.Request(url, headers={"User-Agent": "EcomindsX-INMET-Importer/1.0"})
    tmp = cache_dir / f"{ano}.zip.part"
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            total = int(resp.headers.get("Content-Length") or 0)
            downloaded = 0
            t0 = time.time()
            with open(tmp, "wb") as f:
                while True:
                    chunk = resp.read(256 * 1024)
                    if not chunk:
                        break
                    f.write(chunk)
                    downloaded += len(chunk)
            elapsed = max(0.1, time.time() - t0)
            mb = downloaded / (1024 * 1024)
            print(f"  [ok] {ano}.zip baixado: {mb:.1f} MB em {elapsed:.1f}s ({mb/elapsed:.1f} MB/s)")
        tmp.replace(dst)
        return dst
    except urllib.error.HTTPError as exc:
        if tmp.exists():
            tmp.unlink()
        if exc.code == 404:
            print(f"  [aviso] {ano}.zip não encontrado no portal do INMET (404). Pulando.")
            return None
        raise


def detect_columns(header: list[str]) -> dict[str, int]:
    cols: dict[str, int] = {}
    for idx, raw_col in enumerate(header):
        k = norm_key(raw_col)
        if k in {"DATA", "DATA (YYYY-MM-DD)"} or (k.startswith("DATA") and "data" not in cols):
            cols["data"] = idx
        elif "HORA" in k and "hora" not in cols:
            cols["hora"] = idx
        elif "PRECIPITACAO" in k and "precip" not in cols:
            cols["precip"] = idx
        elif "RADIACAO" in k and "rad" not in cols:
            cols["rad"] = idx
        elif "BULBO SECO" in k and "temp" not in cols:
            cols["temp"] = idx
        elif "TEMPERATURA MAXIMA" in k and "tmax" not in cols:
            cols["tmax"] = idx
        elif "TEMPERATURA MINIMA" in k and "tmin" not in cols:
            cols["tmin"] = idx
        elif "UMIDADE RELATIVA DO AR, HORARIA" in k and "umid" not in cols:
            cols["umid"] = idx
        elif "PONTO DE ORVALHO" in k and "orvalho" not in cols:
            cols["orvalho"] = idx
        elif "DIRECAO HORARIA" in k and "direcao_vento" not in cols:
            cols["direcao_vento"] = idx
        elif "VELOCIDADE HORARIA" in k and "vento" not in cols:
            cols["vento"] = idx
    return cols


def process_csv_stream(raw_bytes: bytes, stations: dict[str, StationAccumulator]) -> bool:
    try:
        text = raw_bytes.decode("latin-1")
    except UnicodeDecodeError:
        text = raw_bytes.decode("utf-8", errors="replace")

    reader = csv.reader(io.StringIO(text), delimiter=";")
    meta: dict[str, str] = {}
    header: list[str] | None = None

    for row_idx, row in enumerate(reader):
        if not row:
            continue
        first = norm_key(row[0])
        if first.startswith("DATA") and len(row) >= 10:
            header = row
            break
        if len(row) >= 2:
            key_clean = first.rstrip(":").strip()
            meta[key_clean] = row[1].strip()
        if row_idx > 20:
            break

    if not header:
        return False

    codigo = (meta.get("CODIGO (WMO)") or meta.get("CODIGO") or "").strip().upper()
    uf = (meta.get("UF") or "").strip().upper()
    nome_raw = (meta.get("ESTACAO") or "").strip()
    lat = parse_float(meta.get("LATITUDE"))
    lon = parse_float(meta.get("LONGITUDE"))
    alt = parse_float(meta.get("ALTITUDE"))

    if not codigo or not uf or lat is None or lon is None:
        return False
    if not (-34.5 <= lat <= 6.0 and -74.5 <= lon <= -31.5):
        return False

    cols = detect_columns(header)
    if "data" not in cols or "hora" not in cols or "temp" not in cols:
        return False

    st = stations.get(codigo)
    if st is None:
        st = StationAccumulator(
            codigo_wmo=codigo,
            nome_raw=nome_raw,
            uf=uf,
            latitude=round(lat, 6),
            longitude=round(lon, 6),
            altitude=round(alt, 2) if alt is not None else None,
        )
        stations[codigo] = st
    else:
        # Atualiza metadados mais recentes se estavam ausentes
        if nome_raw:
            st.nome_raw = nome_raw
        st.latitude = round(lat, 6)
        st.longitude = round(lon, 6)
        if alt is not None:
            st.altitude = round(alt, 2)

    tz_offset = local_utc_offset(uf, lon)
    idx_data = cols["data"]
    idx_hora = cols["hora"]
    idx_temp = cols["temp"]
    idx_tmax = cols.get("tmax")
    idx_tmin = cols.get("tmin")
    idx_umid = cols.get("umid")
    idx_orvalho = cols.get("orvalho")
    idx_rad = cols.get("rad")
    idx_vento = cols.get("vento")
    idx_direcao_vento = cols.get("direcao_vento")
    idx_precip = cols.get("precip")
    max_idx = max(c for c in cols.values())

    for row in reader:
        if len(row) <= idx_temp:
            continue
        dp = parse_date_parts(row[idx_data])
        h_utc = parse_utc_hour(row[idx_hora])
        if dp is None or h_utc is None:
            continue

        lh = h_utc + tz_offset
        if lh >= 0:
            ly, lm, ld = dp
        else:
            dt_local = datetime(dp[0], dp[1], dp[2], h_utc) + timedelta(hours=tz_offset)
            ly, lm, ld, lh = dt_local.year, dt_local.month, dt_local.day, dt_local.hour

        temp = parse_float(row[idx_temp])
        if temp is not None and not (-15.0 <= temp <= 52.0):
            temp = None

        orvalho = (
            parse_float(row[idx_orvalho])
            if idx_orvalho is not None and len(row) > idx_orvalho
            else None
        )
        if orvalho is not None and not (-80.0 <= orvalho <= 60.0):
            orvalho = None

        umid = parse_float(row[idx_umid]) if idx_umid is not None and len(row) > idx_umid else None
        if umid is not None and not (1.0 <= umid <= 100.0):
            umid = None

        rad = parse_float(row[idx_rad]) if idx_rad is not None and len(row) > idx_rad else None
        if rad is not None and not (0.0 <= rad <= 5200.0):
            rad = None

        vento = parse_float(row[idx_vento]) if idx_vento is not None and len(row) > idx_vento else None
        if vento is not None and not (0.0 <= vento <= 60.0):
            vento = None

        direcao_vento = (
            parse_float(row[idx_direcao_vento])
            if idx_direcao_vento is not None and len(row) > idx_direcao_vento
            else None
        )
        if direcao_vento is not None and not (0.0 <= direcao_vento <= 360.0):
            direcao_vento = None

        precip = parse_float(row[idx_precip]) if idx_precip is not None and len(row) > idx_precip else None
        if precip is not None and not (0.0 <= precip <= 200.0):
            precip = None

        if (
            temp is None
            and orvalho is None
            and umid is None
            and rad is None
            and vento is None
            and precip is None
        ):
            continue

        slot = st.hourly[(lm, lh)]
        if temp is not None:
            slot.temp.add(temp)
            slot.n_registros += 1
            st.monthly_temp[(ly, lm)].add(temp)
            st.monthly_temp_hours[(ly, lm)][lh].add(temp)
            day_key = (ly, lm, ld)
            st.daily_temp_count[day_key] += 1
            mm = st.daily_minmax.get(day_key)
            if mm is None:
                st.daily_minmax[day_key] = [temp, temp]
            else:
                if temp < mm[0]:
                    mm[0] = temp
                if temp > mm[1]:
                    mm[1] = temp

        # Também incorpora Tmax/Tmin da hora anterior no extremo diário se válidos
        if idx_tmax is not None and len(row) > idx_tmax:
            tmax_h = parse_float(row[idx_tmax])
            if tmax_h is not None and -15.0 <= tmax_h <= 55.0:
                day_key = (ly, lm, ld)
                mm = st.daily_minmax.get(day_key)
                if mm is None:
                    st.daily_minmax[day_key] = [tmax_h, tmax_h]
                elif tmax_h > mm[1]:
                    mm[1] = tmax_h
        if idx_tmin is not None and len(row) > idx_tmin:
            tmin_h = parse_float(row[idx_tmin])
            if tmin_h is not None and -15.0 <= tmin_h <= 55.0:
                day_key = (ly, lm, ld)
                mm = st.daily_minmax.get(day_key)
                if mm is None:
                    st.daily_minmax[day_key] = [tmin_h, tmin_h]
                elif tmin_h < mm[0]:
                    mm[0] = tmin_h

        if umid is not None:
            slot.umid.add(umid)
            st.monthly_umid[(ly, lm)].add(umid)
            st.monthly_umid_hours[(ly, lm)][lh].add(umid)
        if orvalho is not None:
            st.monthly_dewpoint[(ly, lm)].add(orvalho)
        if rad is not None:
            slot.rad.add(rad)
        if vento is not None:
            slot.vento.add(vento)
            if (
                direcao_vento is not None
                and vento > WIND_DIRECTION_MIN_SPEED_MS
            ):
                st.monthly_wind_direction_counts[lm][wind_direction_sector(direcao_vento)] += 1
                st.monthly_wind_direction_speed_sum[lm] += vento
                st.monthly_wind_direction_speed_count[lm] += 1
        if precip is not None:
            slot.precip.add(precip)
            st.monthly_rain_sum[(ly, lm)] += precip
            st.monthly_rain_hours[(ly, lm)] += 1

    return True


def evaluate_station_quality(st: StationAccumulator) -> tuple[bool, str, float]:
    total_temp = sum(s.temp.count for s in st.hourly.values())
    months_with_temp = {m for (m, _h), s in st.hourly.items() if s.temp.count > 0}
    slots_with_temp = sum(1 for s in st.hourly.values() if s.temp.count > 0)
    slots_with_rad = sum(1 for s in st.hourly.values() if s.rad.count > 0 and (s.rad.mean() or 0) > 10)

    # Estima chuva anual usando a mesma fórmula do nó 7b do n8n
    mm_total_ano = 0.0
    months_with_rain = set()
    for (m, _h), s in st.hourly.items():
        if s.precip.count > 0:
            months_with_rain.add(m)
            mm_total_ano += (s.precip.total / s.precip.count) * DAYS_IN_MONTH[m]

    if total_temp < MIN_TEMP_RECORDS:
        return False, f"poucos registros ({total_temp})", mm_total_ano
    if len(months_with_temp) < MIN_MONTHS_COVERED:
        return False, f"apenas {len(months_with_temp)}/12 meses", mm_total_ano
    if slots_with_temp < MIN_SLOTS_TEMP:
        return False, f"apenas {slots_with_temp}/288 horários com temperatura", mm_total_ano
    if slots_with_rad < MIN_SLOTS_RAD:
        return False, f"sensor de radiação insuficiente ({slots_with_rad} horários)", mm_total_ano
    if len(months_with_rain) < 12 or mm_total_ano < MIN_ANNUAL_RAIN_MM:
        return False, f"pluviômetro falho ({mm_total_ano:.0f} mm/ano)", mm_total_ano

    return True, "ok", mm_total_ano


def media_horaria(horas: list[RunningAvg] | None) -> float | None:
    """Média das 24 médias horárias, ou None se a cobertura não for suficiente."""
    if not horas:
        return None
    if sum(h.count for h in horas) < MIN_HORAS_MES:
        return None
    if min(h.count for h in horas) < MIN_LEITURAS_POR_HORA:
        return None
    return round(sum(h.total / h.count for h in horas) / 24, 2)


def temp_media_ano_mes(st: StationAccumulator, ano: int, mes: int) -> float | None:
    return media_horaria(st.monthly_temp_hours.get((ano, mes)))


def umid_media_ano_mes(st: StationAccumulator, ano: int, mes: int) -> float | None:
    """Umidade com cobertura mínima e valor fisicamente plausível."""
    valor = media_horaria(st.monthly_umid_hours.get((ano, mes)))
    if valor is None or valor < UR_MEDIA_MINIMA_PCT:
        return None
    return valor


def media(valores: list[float]) -> float | None:
    return round(sum(valores) / len(valores), 2) if valores else None


def build_normais_mensais(st: StationAccumulator, estacao_nome: str) -> list[dict[str, Any]]:
    """Normais mensais por estação. Sempre devolve os 12 meses; um mês sem nenhum
    ano confiável sai com valores nulos em vez de ser estimado com poucas horas."""
    rows: list[dict[str, Any]] = []
    anos_todos = sorted({a for (a, _m) in st.monthly_temp} | {a for (a, _m) in st.monthly_rain_hours})
    for mes in range(1, 13):
        temp_por_ano = {a: v for a in anos_todos if (v := temp_media_ano_mes(st, a, mes)) is not None}
        umid_por_ano = {a: v for a in anos_todos if (v := umid_media_ano_mes(st, a, mes)) is not None}
        anos_temp = list(temp_por_ano)
        temp_means = list(temp_por_ano.values())
        umid_means = list(umid_por_ano.values())

        # O INMET calcula o ponto de orvalho a partir da umidade: só vale com a
        # temperatura e a umidade do mesmo mês aprovadas, e nunca acima da média.
        dewpoint_means: list[float] = []
        for a in anos_temp:
            if a not in umid_por_ano:
                continue
            po = st.monthly_dewpoint.get((a, mes))
            t = temp_por_ano[a]
            if po is None or po.count < MIN_HORAS_MES:
                continue
            po_media = po.mean()
            if po_media is not None and t is not None and po_media <= t:
                dewpoint_means.append(po_media)

        # Média das máximas e mínimas diárias, só com dias quase completos
        daily_mins: list[float] = []
        daily_maxs: list[float] = []
        for (a, m, d), mm in st.daily_minmax.items():
            if m == mes and a in anos_temp and st.daily_temp_count.get((a, m, d), 0) >= MIN_HORAS_DIA_EXTREMOS:
                daily_mins.append(mm[0])
                daily_maxs.append(mm[1])

        # Chuva: o pluviômetro é independente do termômetro; sem ano com cobertura
        # mínima, fica nulo (antes virava 0 mm, como se não tivesse chovido).
        rain_totals = [
            st.monthly_rain_sum[(a, mes)]
            for a in anos_todos
            if st.monthly_rain_hours.get((a, mes), 0) >= MIN_HORAS_CHUVA_MES
        ]

        rows.append(
            {
                "estacao_nome": estacao_nome,
                "mes": mes,
                "temp_media_c": media(temp_means),
                "temp_max_media_c": media(daily_maxs),
                "temp_min_media_c": media(daily_mins),
                "umidade_media_pct": media(umid_means),
                "ponto_orvalho_media_c": media(dewpoint_means),
                "ponto_orvalho_n_anos": len(dewpoint_means),
                "precipitacao_media_mm": media(rain_totals),
                "n_anos_considerados": len(temp_means),
            }
        )
    return rows


def upsert_batched(
    base_url: str,
    service_key: str,
    table: str,
    on_conflict: str,
    rows: list[dict[str, Any]],
    batch_size: int = 500,
    return_rows: bool = False,
) -> list[dict[str, Any]]:
    returned: list[dict[str, Any]] = []
    prefer = (
        "resolution=merge-duplicates,return=representation"
        if return_rows
        else "resolution=merge-duplicates,return=minimal"
    )
    total = len(rows)
    for start in range(0, total, batch_size):
        chunk = rows[start : start + batch_size]
        res = supabase_request(
            base_url,
            service_key,
            method="POST",
            path=f"{table}?on_conflict={urllib.parse.quote(on_conflict)}",
            body=chunk,
            extra_headers={"Prefer": prefer},
            timeout=90,
        )
        if return_rows and isinstance(res, list):
            returned.extend(res)
        if total > batch_size and ((start // batch_size) % 20 == 0 or start + batch_size >= total):
            done = min(start + batch_size, total)
            print(f"    [{table}] {done}/{total} linhas enviadas ({done * 100 // total}%)")
    return returned


def test_connection(base_url: str, service_key: str) -> None:
    key_kind = "JWT" if service_key.count(".") == 2 else f"prefix={service_key[:10]}... len={len(service_key)}"
    print(f"Testando conexão em {base_url} (schema: normas | chave: {key_kind})...")
    estacoes = supabase_request(
        base_url,
        service_key,
        method="GET",
        path="estacoes_meteorologicas?select=id,nome,codigo_wmo,uf,latitude,longitude&limit=10",
    )
    print(f"OK! Conectado ao schema `normas`. Estações atuais retornadas: {len(estacoes)}")
    for e in estacoes:
        print(f"  - id={e['id']} | {e['codigo_wmo']} | {e['nome']} ({e['uf']}) [{e['latitude']}, {e['longitude']}]")


def verify_sample_stations(base_url: str, service_key: str) -> None:
    estacoes = supabase_request(
        base_url,
        service_key,
        method="GET",
        path="estacoes_meteorologicas?select=id,nome,codigo_wmo,uf,latitude,longitude&limit=1000",
    )
    by_wmo = {(e.get("codigo_wmo") or "").upper(): e for e in estacoes}
    ufs = sorted({e.get("uf") for e in estacoes if e.get("uf")})
    print(f"Total no Supabase: {len(estacoes)} estações em {len(ufs)} UFs ({', '.join(ufs)})")

    amostra = ["A801", "A701", "A652", "A001", "A301", "A101", "A104"]
    print("\nAmostra de validação (simulação da query do n8n — Jan 12h/15h + chuva anual):")
    for wmo in amostra:
        e = by_wmo.get(wmo)
        if not e:
            print(f"  - {wmo}: não encontrada")
            continue
        rows = supabase_request(
            base_url,
            service_key,
            method="GET",
            path=f"clima_horario_agregado?select=mes,hora,radiacao_media,temp_media,umidade_media,precipitacao_media&estacao_id=eq.{e['id']}&limit=300",
        )
        mm_ano = sum(
            float(r["precipitacao_media"] or 0) * DAYS_IN_MONTH[int(r["mes"])] for r in rows
        )
        jan12 = next((r for r in rows if r["mes"] == 1 and r["hora"] == 12), None)
        jan15 = next((r for r in rows if r["mes"] == 1 and r["hora"] == 15), None)
        rad12_w = round(float(jan12["radiacao_media"]) / 3.6, 1) if jan12 else None
        t15 = jan15["temp_media"] if jan15 else None
        u15 = jan15["umidade_media"] if jan15 else None
        print(
            f"  - {wmo} | {e['nome']} (id={e['id']}): {len(rows)} slots | "
            f"Jan 12h rad={rad12_w} W/m² | Jan 15h T={t15}°C UR={u15}% | Chuva={mm_ano:.0f} mm/ano"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Importa estatísticas INMET do Brasil para o Supabase.")
    parser.add_argument("--test-conn", action="store_true", help="Apenas testa conexão com schema normas")
    parser.add_argument("--verify", action="store_true", help="Valida amostra de estações gravadas no Supabase")
    parser.add_argument(
        "--anos",
        type=int,
        nargs="+",
        default=[2021, 2022, 2023, 2024, 2025],
        help="Anos dos ZIPs históricos do INMET a consolidar (padrão: 2021 2022 2023 2024 2025)",
    )
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR, help="Pasta local de cache dos ZIPs")
    parser.add_argument("--dry-run", action="store_true", help="Processa tudo localmente sem gravar no Supabase")
    parser.add_argument(
        "--saida-local",
        type=Path,
        default=None,
        help="Grava estações aprovadas e normais mensais neste JSON e encerra, sem acessar o Supabase",
    )
    parser.add_argument(
        "--sem-normais",
        action="store_true",
        help="Não atualiza normas.clima_normais_mensais (atualiza estações, agregados horários e direção do vento)",
    )
    args = parser.parse_args()

    if args.saida_local is not None:
        args.dry_run = True
    precisa_banco = args.test_conn or args.verify or not args.dry_run
    base_url, service_key = get_supabase_config() if precisa_banco else ("", "")

    if args.test_conn:
        test_connection(base_url, service_key)
        return 0

    if args.verify:
        verify_sample_stations(base_url, service_key)
        return 0

    print(f"=== Importação INMET Brasil ({min(args.anos)}–{max(args.anos)}) ===")
    existing_by_wmo: dict[str, Any] = {}
    if not args.dry_run:
        existing_rows = supabase_request(
            base_url,
            service_key,
            method="GET",
            path="estacoes_meteorologicas?select=id,nome,codigo_wmo,uf&limit=2000",
        )
        existing_by_wmo = {
            (r.get("codigo_wmo") or "").strip().upper(): r for r in (existing_rows or []) if r.get("codigo_wmo")
        }
        print(f"Estações já existentes no banco: {len(existing_by_wmo)}")

    stations: dict[str, StationAccumulator] = {}
    csvs_ok = 0

    for ano in args.anos:
        zip_path = download_year_zip(ano, args.cache_dir)
        if zip_path is None:
            continue
        t0 = time.time()
        count_ano = 0
        with zipfile.ZipFile(zip_path, "r") as zf:
            csv_names = [n for n in zf.namelist() if n.lower().endswith(".csv") and not n.startswith("__MACOSX")]
            for name in csv_names:
                with zf.open(name) as fp:
                    if process_csv_stream(fp.read(), stations):
                        count_ano += 1
                        csvs_ok += 1
        print(f"  [parse] {ano}: {count_ano} arquivos CSV processados em {time.time() - t0:.1f}s")

    print(f"\nTotal de estações lidas nos CSVs: {len(stations)} ({csvs_ok} arquivos)")

    valid_stations: list[tuple[StationAccumulator, float]] = []
    skipped_reasons: dict[str, int] = defaultdict(int)
    uf_counts: dict[str, int] = defaultdict(int)

    for wmo in sorted(stations.keys()):
        st = stations[wmo]
        ok, reason, mm_ano = evaluate_station_quality(st)
        if ok:
            valid_stations.append((st, mm_ano))
            uf_counts[st.uf] += 1
        else:
            bucket = reason.split("(")[0].strip()
            skipped_reasons[bucket] += 1

    print(f"Estações aprovadas no filtro de qualidade: {len(valid_stations)} (em {len(uf_counts)} UFs)")
    print("Distribuição por UF:", ", ".join(f"{uf}:{n}" for uf, n in sorted(uf_counts.items())))
    if skipped_reasons:
        print("Estações descartadas por falha/baixa cobertura:")
        for r, c in sorted(skipped_reasons.items(), key=lambda x: -x[1]):
            print(f"  - {r}: {c}")

    if args.saida_local is not None:
        saida = {
            st.codigo_wmo: {
                "nome": format_station_name(st.nome_raw, st.uf),
                "uf": st.uf,
                "normais": build_normais_mensais(st, st.codigo_wmo),
            }
            for st, _mm in valid_stations
        }
        args.saida_local.write_text(json.dumps(saida, ensure_ascii=False), encoding="utf-8")
        print(f"\n[saida-local] {len(saida)} estações gravadas em {args.saida_local}")

    if args.dry_run:
        print("\n[dry-run] Concluído sem gravar no Supabase.")
        return 0

    # 1) UPSERT em normas.estacoes_meteorologicas preservando nomes já existentes (ex: POA)
    estacoes_payload: list[dict[str, Any]] = []
    nome_por_wmo: dict[str, str] = {}
    used_names: set[str] = set()

    for st, _mm in valid_stations:
        if st.codigo_wmo in existing_by_wmo:
            nome_final = existing_by_wmo[st.codigo_wmo]["nome"]
        else:
            base_nome = format_station_name(st.nome_raw, st.uf)
            nome_final = base_nome if base_nome not in used_names else f"{base_nome} ({st.codigo_wmo})"
        used_names.add(nome_final)
        nome_por_wmo[st.codigo_wmo] = nome_final
        estacoes_payload.append(
            {
                "nome": nome_final,
                "codigo_wmo": st.codigo_wmo,
                "latitude": st.latitude,
                "longitude": st.longitude,
                "altitude": st.altitude,
                "uf": st.uf,
            }
        )

    print(f"\n1/3 Gravando {len(estacoes_payload)} estações em normas.estacoes_meteorologicas ...")
    saved_estacoes = upsert_batched(
        base_url,
        service_key,
        table="estacoes_meteorologicas",
        on_conflict="codigo_wmo",
        rows=estacoes_payload,
        batch_size=200,
        return_rows=True,
    )
    id_por_wmo = {
        (r.get("codigo_wmo") or "").strip().upper(): r["id"] for r in saved_estacoes if r.get("codigo_wmo")
    }
    print(f"  OK! {len(id_por_wmo)} IDs mapeados.")

    # 2) UPSERT em normas.clima_horario_agregado
    hourly_rows: list[dict[str, Any]] = []
    for st, _mm in valid_stations:
        est_id = id_por_wmo.get(st.codigo_wmo)
        if not est_id:
            continue
        for mes in range(1, 13):
            for hora in range(24):
                slot = st.hourly.get((mes, hora))
                if not slot or slot.n_registros == 0:
                    continue
                rad_val = slot.rad.mean()
                hourly_rows.append(
                    {
                        "estacao_id": est_id,
                        "mes": mes,
                        "hora": hora,
                        "radiacao_media": rad_val if rad_val is not None else 0.0,
                        "temp_media": slot.temp.mean(),
                        "umidade_media": slot.umid.mean(),
                        "vento_velocidade_media": slot.vento.mean(),
                        "precipitacao_media": slot.precip.mean() if slot.precip.count > 0 else 0.0,
                        "n_registros": slot.n_registros,
                    }
                )

    print(f"\n2/3 Gravando {len(hourly_rows)} linhas em normas.clima_horario_agregado ...")
    upsert_batched(
        base_url,
        service_key,
        table="clima_horario_agregado",
        on_conflict="estacao_id,mes,hora",
        rows=hourly_rows,
        batch_size=1000,
        return_rows=False,
    )
    print("  OK! clima_horario_agregado atualizado.")

    # 3) UPSERT em normas.clima_normais_mensais
    if not args.sem_normais:
        normais_rows: list[dict[str, Any]] = []
        for st, _mm in valid_stations:
            nome_final = nome_por_wmo[st.codigo_wmo]
            normais_rows.extend(build_normais_mensais(st, nome_final))

        print(f"\n3/4 Gravando {len(normais_rows)} linhas em normas.clima_normais_mensais ...")
        upsert_batched(
            base_url,
            service_key,
            table="clima_normais_mensais",
            on_conflict="estacao_nome,mes",
            rows=normais_rows,
            batch_size=500,
            return_rows=False,
        )
        print("  OK! clima_normais_mensais atualizado.")

    wind_rows: list[dict[str, Any]] = []
    for st, _mm in valid_stations:
        for mes in range(1, 13):
            speed_count = st.monthly_wind_direction_speed_count.get(mes, 0)
            wind_rows.append(
                {
                    "codigo_wmo": st.codigo_wmo,
                    "mes": mes,
                    "direcoes_contagem": st.monthly_wind_direction_counts.get(
                        mes, [0] * WIND_DIRECTION_SECTORS
                    ),
                    "n_direcoes": sum(
                        st.monthly_wind_direction_counts.get(mes, [0] * WIND_DIRECTION_SECTORS)
                    ),
                    "velocidade_media_ms": (
                        round(st.monthly_wind_direction_speed_sum[mes] / speed_count, 2)
                        if speed_count
                        else None
                    ),
                }
            )

    print(f"\n4/4 Gravando {len(wind_rows)} normais mensais de direção do vento ...")
    upsert_batched(
        base_url,
        service_key,
        table="clima_vento_direcao_mensal",
        on_conflict="codigo_wmo,mes",
        rows=wind_rows,
        batch_size=1000,
        return_rows=False,
    )
    print("  OK! clima_vento_direcao_mensal atualizado.")

    print("\n=== Importação concluída com sucesso! ===")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

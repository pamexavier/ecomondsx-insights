import unittest

from importar_inmet_brasil import (
    build_normais_mensais,
    process_csv_stream,
    wind_direction_sector,
)
from gerar_base_clima_site import summarize_wind_directions


CABECALHO = """CODIGO (WMO);B827
UF;RS
ESTACAO;Porto Alegre
LATITUDE;-30.0
LONGITUDE;-51.0
ALTITUDE;10
Data;Hora UTC;PRECIPITACAO TOTAL, HORARIO (mm);RADIACAO GLOBAL (Kj/m²);TEMPERATURA DO AR - BULBO SECO, HORARIA (°C);TEMPERATURA DO PONTO DE ORVALHO (°C);UMIDADE RELATIVA DO AR, HORARIA (%);VENTO, DIREÇÃO HORARIA (gr);VENTO, VELOCIDADE HORARIA (m/s);PRESSAO ATMOSFERICA AO NIVEL DA ESTACAO, HORARIA (mB)
"""


def csv_mes(horas_utc=range(24), dias=range(2, 31), ur=75.0, chuva="0"):
    """Março sintético: 20 °C às 6h locais, 30 °C às 15h, variação linear entre elas."""
    linhas = []
    for d in dias:
        for h in horas_utc:
            local = (h - 3) % 24
            temp = 20 + 10 * (1 - abs(local - 15) / 15) if local >= 6 else 20 + 10 * (6 - local) / 15
            linhas.append(f"2025-03-{d:02d};{h:02d}00;{chuva};100;{temp:.1f};15;{ur};90;2.0;1013")
    return (CABECALHO + "\n".join(linhas) + "\n").encode("latin-1")


def normal_marco(csv_bytes):
    stations = {}
    process_csv_stream(csv_bytes, stations)
    return build_normais_mensais(stations["B827"], "Porto Alegre - RS")[2]


class CoberturaMensalTests(unittest.TestCase):
    def test_mes_completo_gera_normal(self):
        n = normal_marco(csv_mes())
        self.assertIsNotNone(n["temp_media_c"])
        self.assertLess(n["temp_min_media_c"], n["temp_media_c"])
        self.assertLess(n["temp_media_c"], n["temp_max_media_c"])
        self.assertEqual(n["umidade_media_pct"], 75.0)
        self.assertEqual(n["ponto_orvalho_media_c"], 15.0)
        self.assertEqual(n["precipitacao_media_mm"], 0.0)
        self.assertEqual(n["n_anos_considerados"], 1)

    def test_estacao_que_so_transmite_de_dia_e_descartada(self):
        # 9h às 15h locais: média sairia quente demais (caso Aragarças/Santa Rita do Pardo)
        n = normal_marco(csv_mes(horas_utc=range(12, 19)))
        self.assertIsNone(n["temp_media_c"])
        self.assertIsNone(n["temp_max_media_c"])
        self.assertIsNone(n["temp_min_media_c"])
        self.assertEqual(n["n_anos_considerados"], 0)

    def test_poucas_horas_nao_viram_media_mensal(self):
        # 3 horas no mês (caso Recife dezembro)
        n = normal_marco(csv_mes(horas_utc=range(0, 3), dias=[2]))
        self.assertIsNone(n["temp_media_c"])

    def test_umidade_de_sensor_quebrado_e_descartada(self):
        # Maraú-BA 2021: 7% no litoral
        n = normal_marco(csv_mes(ur=7.0))
        self.assertIsNotNone(n["temp_media_c"])
        self.assertIsNone(n["umidade_media_pct"])
        self.assertIsNone(n["ponto_orvalho_media_c"])

    def test_chuva_sem_leitura_fica_nula_e_nao_zero(self):
        n = normal_marco(csv_mes(chuva=""))
        self.assertIsNone(n["precipitacao_media_mm"])

    def test_sempre_devolve_os_12_meses(self):
        stations = {}
        process_csv_stream(csv_mes(), stations)
        self.assertEqual(len(build_normais_mensais(stations["B827"], "x")), 12)


class InmetWindAndDewpointTests(unittest.TestCase):
    def test_wind_direction_sectors_wrap_north(self):
        self.assertEqual(wind_direction_sector(0), 0)
        self.assertEqual(wind_direction_sector(360), 0)
        self.assertEqual(wind_direction_sector(359), 0)
        self.assertEqual(wind_direction_sector(22.5), 1)

    def test_processes_dewpoint_and_direction_from_inmet_csv(self):
        csv_text = """CODIGO (WMO);B827
UF;RS
ESTACAO;Porto Alegre
LATITUDE;-30.0
LONGITUDE;-51.0
ALTITUDE;10
Data;Hora UTC;PRECIPITACAO TOTAL, HORARIO (mm);RADIACAO GLOBAL (Kj/m²);TEMPERATURA DO AR - BULBO SECO, HORARIA (°C);TEMPERATURA DO PONTO DE ORVALHO (°C);UMIDADE RELATIVA DO AR, HORARIA (%);VENTO, DIREÇÃO HORARIA (gr);VENTO, VELOCIDADE HORARIA (m/s);PRESSAO ATMOSFERICA AO NIVEL DA ESTACAO, HORARIA (mB)
2025-01-15;1200;0;100;22;17;75;360;2.0;1013
"""
        stations = {}
        self.assertTrue(process_csv_stream(csv_text.encode("latin-1"), stations))

        station = stations["B827"]
        counts = station.monthly_wind_direction_counts[1]
        self.assertEqual(counts[0], 1)
        self.assertEqual(sum(counts), 1)

        # Uma única leitura não basta para formar a normal do mês.
        normal = build_normais_mensais(station, "Porto Alegre - RS")[0]
        self.assertIsNone(normal["ponto_orvalho_media_c"])
        self.assertEqual(normal["ponto_orvalho_n_anos"], 0)

    def test_calm_wind_does_not_contribute_to_direction_frequency(self):
        csv_text = """CODIGO (WMO);B827
UF;RS
ESTACAO;Porto Alegre
LATITUDE;-30.0
LONGITUDE;-51.0
ALTITUDE;10
Data;Hora UTC;PRECIPITACAO TOTAL, HORARIO (mm);RADIACAO GLOBAL (Kj/m²);TEMPERATURA DO AR - BULBO SECO, HORARIA (°C);TEMPERATURA DO PONTO DE ORVALHO (°C);UMIDADE RELATIVA DO AR, HORARIA (%);VENTO, DIREÇÃO HORARIA (gr);VENTO, VELOCIDADE HORARIA (m/s);PRESSAO ATMOSFERICA AO NIVEL DA ESTACAO, HORARIA (mB)
2025-01-15;1200;0;100;22;17;75;90;0.5;1013
"""
        stations = {}
        self.assertTrue(process_csv_stream(csv_text.encode("latin-1"), stations))
        self.assertEqual(sum(stations["B827"].monthly_wind_direction_counts[1]), 0)

    def test_summarizes_sector_share_and_observation_weighted_speed(self):
        wind_by_month = {
            ("B827", 1): {
                "direcoes_contagem": [10, 5] + [0] * 14,
                "n_direcoes": 15,
                "velocidade_media_ms": 2.0,
            },
            ("B827", 2): {
                "direcoes_contagem": [0, 5] + [0] * 14,
                "n_direcoes": 5,
                "velocidade_media_ms": 4.0,
            },
        }

        self.assertEqual(
            summarize_wind_directions(wind_by_month, "B827", (1, 2)),
            [0, 50.0, 2.5, 20],
        )


if __name__ == "__main__":
    unittest.main()

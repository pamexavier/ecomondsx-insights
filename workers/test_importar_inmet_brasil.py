import unittest

from importar_inmet_brasil import (
    build_normais_mensais,
    process_csv_stream,
    wind_direction_sector,
)
from gerar_base_clima_site import summarize_wind_directions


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

        normal = build_normais_mensais(station, "Porto Alegre - RS")[0]
        self.assertEqual(normal["ponto_orvalho_media_c"], 17.0)
        self.assertEqual(normal["ponto_orvalho_n_anos"], 1)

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

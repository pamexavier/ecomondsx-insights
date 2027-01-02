"""Refaz as curvas de sol de src/lib/paredeNoite.ts. Uso: pip install pvlib && python scripts/sol-parede-verao.py"""
import pandas as pd
import pvlib

FUSO = "America/Sao_Paulo"
local = pvlib.location.Location(-30.03, -51.22, FUSO, 10)
horas = pd.date_range("2027-01-21 06:00", "2027-01-21 19:30", freq="30min", tz=FUSO)
sol = local.get_solarposition(horas)
ceu = local.get_clearsky(horas, model="ineichen")
oeste = pvlib.irradiance.get_total_irradiance(
    90, 270, sol.apparent_zenith, sol.azimuth, ceu.dni, ceu.ghi, ceu.dhi,
    albedo=0.2, model="isotropic",
).poa_global.fillna(0)
for nome, curva in {"SOL_OESTE": oeste, "SOL_LAJE": ceu.ghi}.items():
    print(nome, [int(round(v / 20) * 20) for v in curva])

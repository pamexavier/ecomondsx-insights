"""Refaz a tabela de src/data/solFachadaMarco.ts. Uso: pip install pvlib && python scripts/sol-fachada-marco.py"""
import pandas as pd
import pvlib

FUSO = "America/Sao_Paulo"
local = pvlib.location.Location(-30.03, -51.22, FUSO, 10)
horas = pd.date_range("2027-03-20 06:30", "2027-03-20 18:30", freq="30min", tz=FUSO)
sol = local.get_solarposition(horas)
ceu = local.get_clearsky(horas, model="ineichen")
for nome, azimute in {"N": 0, "L": 90, "O": 270, "S": 180}.items():
    total = pvlib.irradiance.get_total_irradiance(
        90, azimute, sol.apparent_zenith, sol.azimuth, ceu.dni, ceu.ghi, ceu.dhi,
        albedo=0.2, model="isotropic",
    ).poa_global.fillna(0)
    print(f"  {nome}: [{', '.join(str(int(round(v / 20) * 20)) for v in total)}],")

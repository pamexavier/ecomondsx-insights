"""Transmitância (U) da telha sanduíche EPS (MAT-042) e da parede SATE (MAT-038) do comparador.

As lajes com EPS (MAT-039 a MAT-041) usam o valor de referência publicado pela UFSC (Weber et al.,
2017, Tabelas 6 e 7: simulação 2D, 1,80 sem telha e 1,34 com telha), e não cálculo próprio: o
resultado depende muito da condutividade do concreto das nervuras.
"""
ar = .21378
EPS = 0.04  # W/mK, valor que reproduz os números do Inmetro
print("telha sanduiche EPS 40 mm + laje macica", round(1/(.21+.04+ar+.04/EPS), 2), "| Inmetro 0,68")
print("SATE EPS 50 mm sobre bloco 14 rebocado", round(1/(1/1.7308+.05/EPS+.005), 2))
print("CT do SATE", round(161+.05*20*1.42+.005*1800*1.0))

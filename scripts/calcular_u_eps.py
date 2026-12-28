"""Transmitância (U) dos materiais com EPS do comparador (MAT-038 a MAT-042).

Laje: condução 2D em volumes finitos na meia célula (nervura 12 cm, enchimento 30 cm). A geometria
foi deduzida do Anexo V do Inmetro: com ela, o método antigo reproduz U 2,29 / 1,52 e CT 132 das
coberturas 3 e 14. O método simplificado da ISO 6946 não vale aqui (limite superior/inferior > 1,5).
Conferência: com lajota no lugar do EPS, dá 2,55 e 1,63; o RI 10-2022 publica 2,585 e 1,644.
"""
import numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import spsolve
def U(kf,Rsup,Rinf=.17,d=.0025):
    nx,ny=round(.21/d),round(.12/d)
    k=np.ones((ny,nx))
    for j in range(ny):
        y=(j+.5)*d
        k[j,:]=1.15 if y<.04 else (1.0 if y>.11 else kf)
        if .04<=y<=.11: k[j,:round(.06/d)]=1.15
    n=nx*ny; r=[];c=[];v=[];b=np.zeros(n); D=np.zeros(n); I=lambda j,i:j*nx+i
    def add(a,bb,g):
        r.extend([a,bb]);c.extend([bb,a]);v.extend([-g,-g]);D[a]+=g;D[bb]+=g
    for j in range(ny):
        for i in range(nx):
            if i+1<nx: add(I(j,i),I(j,i+1),2/(1/k[j,i]+1/k[j,i+1]))
            if j+1<ny: add(I(j,i),I(j+1,i),2/(1/k[j,i]+1/k[j+1,i]))
    gt=[d/(Rsup+d/2/k[0,i]) for i in range(nx)]; gb=[d/(Rinf+d/2/k[-1,i]) for i in range(nx)]
    for i in range(nx): D[I(0,i)]+=gt[i]; b[I(0,i)]+=gt[i]; D[I(ny-1,i)]+=gb[i]
    A=sp.csr_matrix((v,(r,c)),(n,n))+sp.diags(D); T=spsolve(A.tocsr(),b)
    return sum(gt[i]*(1-T[I(0,i)]) for i in range(nx))/.21
ar,arf=.21378,.20696
EPS = 0.04  # W/mK, valor que reproduz os números do Inmetro
print("laje sem telha", round(U(EPS, .04), 2), "| lajota", round(U(.07/.1928, .04), 2))
print("laje + ceramica", round(U(EPS, .04+ar+.01/1.3), 2), "| lajota", round(U(.07/.1928, .04+ar+.01/1.3), 2))
print("laje + fibrocimento", round(U(EPS, .04+arf+.008/.65), 2))
print("telha sanduiche EPS 40 mm + laje macica", round(1/(.21+.04+ar+.04/EPS), 2), "| Inmetro 0,68")
print("SATE EPS 50 mm sobre bloco 14 rebocado", round(1/(1/1.7308+.05/EPS+.005), 2))
print("CT do SATE", round(161+.05*20*1.42+.005*1800*1.0))

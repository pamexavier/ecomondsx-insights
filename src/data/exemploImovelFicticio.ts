import {
  calcularIncidenciaFachada,
  calcularPosicaoSolarNOAA,
  fusoHorarioBrasil,
  obstruidoPeloPerfil,
} from "@/utils/duracaoSolar";

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export interface VolumePredioFicticio {
  id: string;
  nome: string;
  /** Centro (x = Leste, y = Norte) em metros relativos ao observador (0, 0). */
  cx: number;
  cy: number;
  larguraM: number;
  profundidadeM: number;
  alturaM: number;
  rotacaoGraus?: number;
}

export interface ArvoreFicticia {
  id: string;
  nome: string;
  cx: number;
  cy: number;
  raioCopaM: number;
  alturaM: number;
}

export interface QuarteiraoFicticioSpec {
  nomeProjeto: string;
  municipio: string;
  uf: string;
  /** Coordenadas genéricas do centro de Porto Alegre (usadas só para geometria solar e estação INMET). */
  lat: number;
  lng: number;
  andar: number;
  alturaJanelaM: number;
  azimuteFachada: number;
  rotuloFachada: string;
  fachadaInformada: string;
  /** Polígono do imóvel analisado em coordenadas locais (m) relativas ao observador (0,0). */
  poligonoImovelXY: [number, number][];
  alturaImovelM: number;
  prediosVizinhos: VolumePredioFicticio[];
  arvores: ArvoreFicticia[];
}

/**
 * Quarteirão inteiramente fictício para o exemplo público do Vector-X.
 * Não copia geometria de nenhum registro real do banco e não é salvo no Supabase.
 * Clima e zona bioclimática (2R) usam a estação real INMET de Porto Alegre/RS.
 */
export const QUARTEIRAO_FICTICIO: QuarteiraoFicticioSpec = {
  nomeProjeto: "Edifício Parque Exemplo — Fachada Nordeste (3º andar)",
  municipio: "Porto Alegre",
  uf: "RS",
  lat: -30.0346,
  lng: -51.2177,
  andar: 3,
  alturaJanelaM: 10.5,
  azimuteFachada: 40,
  rotuloFachada: "Nordeste (40°)",
  fachadaInformada: "Nordeste",
  // Imóvel retangular de 16 × 12 m rotacionado 40°, com o observador (0, 0) no centro da fachada NE
  poligonoImovelXY: (() => {
    const rad = 40 * RAD;
    // Normal da fachada NE: (sin 40°, cos 40°); tangente: (cos 40°, -sin 40°)
    const nx = Math.sin(rad);
    const ny = Math.cos(rad);
    const tx = Math.cos(rad);
    const ty = -Math.sin(rad);
    const meiaLarg = 8;
    const prof = 12;
    const pt = (alongT: number, alongN: number): [number, number] => [
      Math.round((alongT * tx + alongN * nx) * 100) / 100,
      Math.round((alongT * ty + alongN * ny) * 100) / 100,
    ];
    return [
      pt(-meiaLarg, 0),
      pt(meiaLarg, 0),
      pt(meiaLarg, -prof),
      pt(-meiaLarg, -prof),
    ];
  })(),
  alturaImovelM: 18,
  prediosVizinhos: [
    {
      id: "torre-norte",
      nome: "Torre Norte (8 pav.)",
      cx: -3,
      cy: 27,
      larguraM: 18,
      profundidadeM: 12,
      alturaM: 27,
      rotacaoGraus: 0,
    },
    {
      id: "edif-leste",
      nome: "Edifício Leste (7 pav.)",
      cx: 26,
      cy: 8,
      larguraM: 13,
      profundidadeM: 18,
      alturaM: 22.5,
      rotacaoGraus: 0,
    },
    {
      id: "res-nordeste",
      nome: "Residencial Nordeste (6 pav.)",
      cx: 25,
      cy: 28,
      larguraM: 14,
      profundidadeM: 12,
      alturaM: 19.5,
      rotacaoGraus: 0,
    },
    {
      id: "casa-sudeste",
      nome: "Casa Sudeste (2 pav.)",
      cx: 18,
      cy: -16,
      larguraM: 12,
      profundidadeM: 10,
      alturaM: 8.5,
      rotacaoGraus: 0,
    },
    {
      id: "edif-oeste",
      nome: "Edifício Oeste (7 pav.)",
      cx: -30,
      cy: 2,
      larguraM: 14,
      profundidadeM: 16,
      alturaM: 23,
      rotacaoGraus: 0,
    },
  ],
  arvores: [
    {
      id: "tipuana-ne",
      nome: "Árvore de porte alto (NE)",
      cx: 10,
      cy: 13,
      raioCopaM: 4.2,
      alturaM: 14.5,
    },
    {
      id: "jacaranda-nno",
      nome: "Árvore da calçada (NNO)",
      cx: -13,
      cy: 16,
      raioCopaM: 3.6,
      alturaM: 12.5,
    },
    {
      id: "figueira-lse",
      nome: "Árvore da praça (ESE)",
      cx: 20,
      cy: -5,
      raioCopaM: 4.8,
      alturaM: 15.5,
    },
  ],
};

/** Distância de interseção entre raio (0,0) + t*(dx,dy) (t > 0) e retângulo alinhado (cx,cy,w,h). */
function intersecaoRaioRetangulo(
  dx: number,
  dy: number,
  p: VolumePredioFicticio,
): number | null {
  const minX = p.cx - p.larguraM / 2;
  const maxX = p.cx + p.larguraM / 2;
  const minY = p.cy - p.profundidadeM / 2;
  const maxY = p.cy + p.profundidadeM / 2;

  let tMin = -Infinity;
  let tMax = Infinity;

  if (Math.abs(dx) < 1e-9) {
    if (0 < minX || 0 > maxX) return null;
  } else {
    const t1 = minX / dx;
    const t2 = maxX / dx;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
  }

  if (Math.abs(dy) < 1e-9) {
    if (0 < minY || 0 > maxY) return null;
  } else {
    const t1 = minY / dy;
    const t2 = maxY / dy;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
  }

  if (tMax < Math.max(0, tMin)) return null;
  return tMin > 0.5 ? tMin : tMax > 0.5 ? tMax : null;
}

/** Distância de interseção entre raio (0,0) + t*(dx,dy) (t > 0) e círculo (cx,cy,r). */
function intersecaoRaioCirculo(dx: number, dy: number, a: ArvoreFicticia): number | null {
  const proj = a.cx * dx + a.cy * dy;
  const perp2 = a.cx * a.cx + a.cy * a.cy - proj * proj;
  const r2 = a.raioCopaM * a.raioCopaM;
  if (perp2 > r2) return null;
  const half = Math.sqrt(r2 - perp2);
  const t1 = proj - half;
  const t2 = proj + half;
  if (t1 > 0.5) return t1;
  if (t2 > 0.5) return t2;
  return null;
}

export interface PontoPerfilFicticio {
  azimute: number;
  anguloObstrucaoGraus: number;
  distanciaObstaculoMetros: number | null;
  alturaObstaculoAcimaDoSoloMetros: number | null;
  ponto: { x: number; y: number } | null;
  tipoObstaculo: "construido" | "vegetacao" | null;
  referenciaNaoEncontrada: boolean;
}

/**
 * Calcula o perfil de horizonte (36 direções, passo 10°) diretamente a partir dos volumes 3D
 * do quarteirão fictício (raycasting exato). Nenhum ângulo é digitado à mão.
 */
export function calcularPerfilQuarteiraoFicticio(
  spec: QuarteiraoFicticioSpec = QUARTEIRAO_FICTICIO,
): PontoPerfilFicticio[] {
  const pontos: PontoPerfilFicticio[] = [];
  for (let az = 0; az < 360; az += 10) {
    const dx = Math.sin(az * RAD);
    const dy = Math.cos(az * RAD);

    let melhorAng = 0;
    let melhorDist: number | null = null;
    let melhorAlt: number | null = null;
    let melhorTipo: "construido" | "vegetacao" | null = null;

    for (const pr of spec.prediosVizinhos) {
      const dist = intersecaoRaioRetangulo(dx, dy, pr);
      if (dist == null || dist > 80) continue;
      const dh = pr.alturaM - spec.alturaJanelaM;
      const ang = dh > 0 ? Math.atan2(dh, dist) * DEG : 0;
      if (ang > melhorAng) {
        melhorAng = ang;
        melhorDist = dist;
        melhorAlt = pr.alturaM;
        melhorTipo = "construido";
      }
    }

    for (const arv of spec.arvores) {
      const dist = intersecaoRaioCirculo(dx, dy, arv);
      if (dist == null || dist > 80) continue;
      const dh = arv.alturaM - spec.alturaJanelaM;
      const ang = dh > 0 ? Math.atan2(dh, dist) * DEG : 0;
      if (ang > melhorAng) {
        melhorAng = ang;
        melhorDist = dist;
        melhorAlt = arv.alturaM;
        melhorTipo = "vegetacao";
      }
    }

    pontos.push({
      azimute: az,
      anguloObstrucaoGraus: Math.round(melhorAng * 10) / 10,
      distanciaObstaculoMetros: melhorDist != null ? Math.round(melhorDist * 10) / 10 : null,
      alturaObstaculoAcimaDoSoloMetros: melhorAlt != null ? Math.round(melhorAlt * 10) / 10 : null,
      ponto:
        melhorDist != null
          ? {
              x: Math.round(dx * melhorDist * 100) / 100,
              y: Math.round(dy * melhorDist * 100) / 100,
            }
          : null,
      tipoObstaculo: melhorTipo,
      referenciaNaoEncontrada: false,
    });
  }
  return pontos;
}

/**
 * Calcula a classificação horária das 4 datas-chave (Verão, Outono, Inverno, Primavera)
 * a partir da posição solar NOAA e do perfil raycasted do quarteirão fictício.
 */
export function calcularClassificacaoQuarteiraoFicticio(
  spec: QuarteiraoFicticioSpec = QUARTEIRAO_FICTICIO,
  perfil: PontoPerfilFicticio[] = calcularPerfilQuarteiraoFicticio(spec),
) {
  const tz = fusoHorarioBrasil(spec.uf, spec.lng);
  const datas: [string, number, number][] = [
    ["Verao", 12, 21],
    ["Outono", 3, 21],
    ["Inverno", 6, 21],
    ["Primavera", 9, 22],
  ];
  const out: Record<string, Record<string, any>> = {};
  let diurnas = 0;
  let iluminadas = 0;

  for (const [est, mes, dia] of datas) {
    out[est] = {};
    for (let h = 6; h <= 18; h++) {
      const { elevacao, azimute } = calcularPosicaoSolarNOAA({
        ano: 2026,
        mes,
        dia,
        horaCivil: h,
        lat: spec.lat,
        lng: spec.lng,
        tzOffsetHoras: tz,
      });
      if (elevacao > 0) diurnas++;
      const inc = calcularIncidenciaFachada(elevacao, azimute, spec.azimuteFachada);
      const bloq =
        elevacao > 0 && inc.direto
          ? obstruidoPeloPerfil(azimute, elevacao, perfil)
          : false;
      let status = "Sombra";
      if (elevacao > 0 && inc.direto) {
        if (bloq) {
          status = "Sombra (obstruida - dado real)";
        } else {
          status = elevacao > 30 && inc.theta3D <= 75 ? "Pleno Sol" : "Meia Sombra";
          iluminadas++;
        }
      } else if (elevacao > 0 && inc.rasante) {
        status = "sol_rasante";
      }
      out[est][`${h}h`] = {
        elevacao: Math.round(elevacao * 10) / 10,
        azimute: Math.round(azimute * 10) / 10,
        incidenciaFachada: inc.direto,
        anguloIncidencia3D: Math.round(inc.theta3D * 10) / 10,
        obstruidoReal: bloq,
        status,
      };
    }
  }

  return {
    classificacao: out,
    percentualIluminacao: diurnas > 0 ? Math.round((iluminadas / diurnas) * 1000) / 10 : 0,
  };
}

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

/** Converte coordenadas locais do quarteirão (u = ao longo da rua/fachada, v = normal da fachada) para mundo (x = Leste, y = Norte). */
function localParaMundo(u: number, v: number, azimuteGraus: number): [number, number] {
  const rad = azimuteGraus * RAD;
  const nx = Math.sin(rad);
  const ny = Math.cos(rad);
  const tx = Math.cos(rad);
  const ty = -Math.sin(rad);
  return [
    Math.round((u * tx + v * nx) * 100) / 100,
    Math.round((u * ty + v * ny) * 100) / 100,
  ];
}

function predioLocal(
  id: string,
  nome: string,
  u: number,
  v: number,
  larguraM: number,
  profundidadeM: number,
  alturaM: number,
  rotacaoGraus = 40,
): VolumePredioFicticio {
  const [cx, cy] = localParaMundo(u, v, rotacaoGraus);
  return { id, nome, cx, cy, larguraM, profundidadeM, alturaM, rotacaoGraus };
}

function arvoreLocal(
  id: string,
  nome: string,
  u: number,
  v: number,
  raioCopaM: number,
  alturaM: number,
  rotacaoGraus = 40,
): ArvoreFicticia {
  const [cx, cy] = localParaMundo(u, v, rotacaoGraus);
  return { id, nome, cx, cy, raioCopaM, alturaM };
}

/**
 * Quarteirão inteiramente fictício para o exemplo público do Vector-X.
 * Todo o quarteirão (imóvel, ruas, calçadas, praça, vizinhos e árvores) segue alinhado a 40° (fachada NE),
 * com o norte geográfico apontando para cima. Nenhum prédio avança sobre as ruas.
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
  // Imóvel retangular de 16 × 12 m alinhado a 40°, com o observador (0, 0) no centro da fachada NE (v = 0)
  // Recuo frontal v ∈ [0, 4], calçada v ∈ [4, 7], Rua Principal v ∈ [7, 17], calçada oposta v ∈ [17, 20]
  // Rua Lateral u ∈ [17, 25] (calçadas u ∈ [14, 17] e u ∈ [25, 28])
  poligonoImovelXY: [
    localParaMundo(-8, 0, 40),
    localParaMundo(8, 0, 40),
    localParaMundo(8, -12, 40),
    localParaMundo(-8, -12, 40),
  ],
  alturaImovelM: 18,
  prediosVizinhos: [
    // Do outro lado da Rua Principal (v >= 20), levemente à esquerda da fachada
    predioLocal("torre-norte", "Torre Norte (8 pav.)", -10, 28, 18, 12, 26, 40),
    // Esquina oposta (além da Rua Principal v >= 20 e da Rua Lateral u >= 28)
    predioLocal("res-nordeste", "Residencial Nordeste (6 pav.)", 37, 28, 14, 12, 19.5, 40),
    // Do outro lado da Rua Lateral (u >= 28), à direita da fachada
    predioLocal("edif-leste", "Edifício Leste (7 pav.)", 36, -4, 12, 18, 22.5, 40),
    // Mesmo quarteirão à esquerda (u <= -19)
    predioLocal("edif-oeste", "Edifício Oeste (7 pav.)", -26, -4, 14, 16, 23, 40),
    // Fundos do quarteirão (v <= -19)
    predioLocal("casa-sudeste", "Casa Fundos (2 pav.)", 2, -24, 12, 10, 8.5, 40),
  ],
  arvores: [
    // Calçada/recuo frontal à direita
    arvoreLocal("tipuana-ne", "Árvore da calçada (Leste)", 11, 5.5, 3.2, 13.5, 40),
    // Calçada oposta à frente
    arvoreLocal("jacaranda-nno", "Árvore da calçada oposta (NNE)", 6, 19.5, 3.6, 12.5, 40),
    // Praça arborizada no quadrante SE (u ∈ [28, 48], v ∈ [-32, -16])
    arvoreLocal("figueira-lse", "Árvore da praça (Sudeste)", 35, -22, 4.5, 15.0, 40),
  ],
};

/**
 * Distância de interseção entre raio (0,0) + t*(dx,dy) (t > 0) e retângulo girado
 * centrado em (cx,cy), com larguraM (eixo local u), profundidadeM (eixo local v) e rotacaoGraus.
 */
function intersecaoRaioRetangulo(
  dx: number,
  dy: number,
  p: VolumePredioFicticio,
): number | null {
  const rot = (p.rotacaoGraus ?? 0) * RAD;
  // Eixos locais do retângulo: nv = direção da profundidade (azimute = rot), nu = direção da largura (rot + 90°)
  const nvx = Math.sin(rot);
  const nvy = Math.cos(rot);
  const nux = Math.cos(rot);
  const nuy = -Math.sin(rot);

  // Origem do raio (0,0) e direção (dx,dy) no referencial local do retângulo
  const oU = -p.cx * nux - p.cy * nuy;
  const oV = -p.cx * nvx - p.cy * nvy;
  const dU = dx * nux + dy * nuy;
  const dV = dx * nvx + dy * nvy;

  const halfU = p.larguraM / 2;
  const halfV = p.profundidadeM / 2;

  let tMin = -Infinity;
  let tMax = Infinity;

  if (Math.abs(dU) < 1e-9) {
    if (oU < -halfU || oU > halfU) return null;
  } else {
    const t1 = (-halfU - oU) / dU;
    const t2 = (halfU - oU) / dU;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
  }

  if (Math.abs(dV) < 1e-9) {
    if (oV < -halfV || oV > halfV) return null;
  } else {
    const t1 = (-halfV - oV) / dV;
    const t2 = (halfV - oV) / dV;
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
 * Calcula o ângulo de obstrução exato (sem discretização de perfil) para um azimute qualquer
 * sobre os volumes girados e árvores do quarteirão fictício.
 */
export function anguloObstrucaoExatoQuarteirao(
  azimuteGraus: number,
  spec: QuarteiraoFicticioSpec = QUARTEIRAO_FICTICIO,
): { angulo: number; distancia: number | null; altura: number | null; nome: string | null; tipo: "construido" | "vegetacao" | null } {
  const dx = Math.sin(azimuteGraus * RAD);
  const dy = Math.cos(azimuteGraus * RAD);

  let melhorAng = 0;
  let melhorDist: number | null = null;
  let melhorAlt: number | null = null;
  let melhorNome: string | null = null;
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
      melhorNome = pr.nome;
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
      melhorNome = arv.nome;
      melhorTipo = "vegetacao";
    }
  }

  return { angulo: melhorAng, distancia: melhorDist, altura: melhorAlt, nome: melhorNome, tipo: melhorTipo };
}

/**
 * Calcula a duração exata de sol direto em um dia (raio em cada minuto do sol, sem perfil)
 * diretamente contra os volumes 3D girados do quarteirão fictício.
 */
export function calcularDuracaoExataQuarteiraoDia(
  spec: QuarteiraoFicticioSpec,
  mes: number,
  dia: number,
): { horasSemVizinhos: number; horasComVizinhos: number } {
  const tz = fusoHorarioBrasil(spec.uf, spec.lng);
  let sem = 0;
  let com = 0;
  for (let min = 0; min < 1440; min++) {
    const pos = calcularPosicaoSolarNOAA({
      ano: 2026,
      mes,
      dia,
      horaCivil: min / 60,
      lat: spec.lat,
      lng: spec.lng,
      tzOffsetHoras: tz,
    });
    if (pos.elevacao <= 0) continue;
    const inc = calcularIncidenciaFachada(pos.elevacao, pos.azimute, spec.azimuteFachada);
    if (!inc.direto) continue;
    sem += 1 / 60;
    const obs = anguloObstrucaoExatoQuarteirao(pos.azimute, spec);
    if (pos.elevacao > obs.angulo) com += 1 / 60;
  }
  return {
    horasSemVizinhos: Math.round(sem * 100) / 100,
    horasComVizinhos: Math.round(com * 100) / 100,
  };
}

/**
 * Calcula o perfil de horizonte (padrão 2° = 180 direções para leitura fina fiel aos volumes 3D;
 * aceita `passoGraus = 10` quando necessário para comparação) diretamente a partir dos volumes 3D
 * girados do quarteirão fictício (raycasting exato). Nenhum ângulo é digitado à mão.
 */
export function calcularPerfilQuarteiraoFicticio(
  spec: QuarteiraoFicticioSpec = QUARTEIRAO_FICTICIO,
  passoGraus = 2,
): PontoPerfilFicticio[] {
  const passo = Math.max(1, Math.min(15, Number(passoGraus) || 2));
  const pontos: PontoPerfilFicticio[] = [];
  for (let az = 0; az < 360; az += passo) {
    const dx = Math.sin(az * RAD);
    const dy = Math.cos(az * RAD);
    const obs = anguloObstrucaoExatoQuarteirao(az, spec);
    pontos.push({
      azimute: az,
      anguloObstrucaoGraus: Math.round(obs.angulo * 10) / 10,
      distanciaObstaculoMetros: obs.distancia != null ? Math.round(obs.distancia * 10) / 10 : null,
      alturaObstaculoAcimaDoSoloMetros: obs.altura != null ? Math.round(obs.altura * 10) / 10 : null,
      ponto:
        obs.distancia != null
          ? {
              x: Math.round(dx * obs.distancia * 100) / 100,
              y: Math.round(dy * obs.distancia * 100) / 100,
            }
          : null,
      tipoObstaculo: obs.tipo,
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

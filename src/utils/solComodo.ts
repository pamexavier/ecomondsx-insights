import {
  calcularIncidenciaFachada,
  calcularPosicaoSolarNOAA,
  fusoHorarioBrasil,
  formatarMinutosHHMM,
  obstruidoPeloPerfil,
  type IntervaloSolar,
  type PerfilHorizonteBasico,
} from "@/utils/duracaoSolar";

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_NOMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export interface SolMesDia15 {
  mes: number;
  mesCurto: string;
  mesNome: string;
  horasSolComVizinhos: number;
  horasSolSemVizinhos: number;
  intervalosComVizinhos: IntervaloSolar[];
}

export interface PeriodoAnualSol {
  temSolNoAno: boolean;
  anoTodo: boolean;
  inicioTexto: string | null;
  fimTexto: string | null;
  resumoTexto: string;
}

export interface ResumoSolMensal {
  meses: SolMesDia15[];
  periodoAnual: PeriodoAnualSol;
  mesPico: SolMesDia15;
  maxHorasDia: number;
}

function agruparIntervalos(minutosAtivos: number[], passoMin: number): IntervaloSolar[] {
  if (minutosAtivos.length === 0) return [];
  const intervalos: IntervaloSolar[] = [];
  let inicio = minutosAtivos[0];
  let anterior = minutosAtivos[0];
  for (let i = 1; i < minutosAtivos.length; i++) {
    const atual = minutosAtivos[i];
    if (atual - anterior > passoMin) {
      const fim = anterior + passoMin;
      intervalos.push({
        inicioMin: inicio,
        fimMin: fim,
        inicioTexto: formatarMinutosHHMM(inicio),
        fimTexto: formatarMinutosHHMM(fim),
        duracaoHoras: Math.round(((fim - inicio) / 60) * 100) / 100,
      });
      inicio = atual;
    }
    anterior = atual;
  }
  const fimFinal = anterior + passoMin;
  intervalos.push({
    inicioMin: inicio,
    fimMin: fimFinal,
    inicioTexto: formatarMinutosHHMM(inicio),
    fimTexto: formatarMinutosHHMM(fimFinal),
    duracaoHoras: Math.round(((fimFinal - inicio) / 60) * 100) / 100,
  });
  return intervalos;
}

function calcularDiaSolar(params: {
  ano: number;
  mes: number;
  dia: number;
  lat: number;
  lng: number;
  tz: number;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  alturaJanelaM?: number | null;
  alturaBaseM?: number | null;
  passoMin: number;
}) {
  const {
    ano,
    mes,
    dia,
    lat,
    lng,
    tz,
    azimuteFachada,
    perfilHorizonte,
    alturaJanelaM,
    alturaBaseM,
    passoMin,
  } = params;
  const dtHoras = passoMin / 60;
  let horasCom = 0;
  let horasSem = 0;
  const minCom: number[] = [];

  for (let min = 0; min < 24 * 60; min += passoMin) {
    const horaCivil = (min + passoMin / 2) / 60;
    const { elevacao, azimute } = calcularPosicaoSolarNOAA({
      ano,
      mes,
      dia,
      horaCivil,
      lat,
      lng,
      tzOffsetHoras: tz,
    });
    if (elevacao <= 0) continue;
    const inc = calcularIncidenciaFachada(elevacao, azimute, azimuteFachada);
    if (!inc.direto) continue;
    horasSem += dtHoras;
    if (!obstruidoPeloPerfil(azimute, elevacao, perfilHorizonte, alturaJanelaM, alturaBaseM)) {
      horasCom += dtHoras;
      minCom.push(min);
    }
  }

  return {
    horasSolComVizinhos: Math.round(horasCom * 100) / 100,
    horasSolSemVizinhos: Math.round(horasSem * 100) / 100,
    intervalosComVizinhos: agruparIntervalos(minCom, passoMin),
  };
}

function diaDoAnoParaTexto(ano: number, doy: number): string {
  const d = new Date(Date.UTC(ano, 0, doy));
  const dia = String(d.getUTCDate()).padStart(2, "0");
  const mes = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}`;
}

/**
 * Calcula a duração de sol direto no dia 15 de cada um dos 12 meses (passo de 1 min)
 * e determina o período do ano com sol direto na fachada.
 */
export function calcularSolMensalDia15(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  alturaJanelaM?: number | null;
  alturaBaseM?: number | null;
  passoMin?: number;
  ano?: number;
}): ResumoSolMensal | null {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte, alturaJanelaM, alturaBaseM } = params;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(azimuteFachada)) {
    return null;
  }
  const passoMin = params.passoMin ?? 1;
  const ano = params.ano ?? 2026;
  const tz = fusoHorarioBrasil(uf, lng);

  const meses: SolMesDia15[] = [];
  for (let mes = 1; mes <= 12; mes++) {
    const r = calcularDiaSolar({
      ano,
      mes,
      dia: 15,
      lat,
      lng,
      tz,
      azimuteFachada,
      perfilHorizonte,
      alturaJanelaM,
      alturaBaseM,
      passoMin,
    });
    meses.push({
      mes,
      mesCurto: MESES_CURTOS[mes - 1],
      mesNome: MESES_NOMES[mes - 1],
      ...r,
    });
  }

  // Varredura anual leve (a cada 3 dias, passo 10 min) com refinamento diário nas transições
  const temSolNoDia = (doy: number, passo = 10): boolean => {
    const dt = new Date(Date.UTC(ano, 0, doy));
    const r = calcularDiaSolar({
      ano,
      mes: dt.getUTCMonth() + 1,
      dia: dt.getUTCDate(),
      lat,
      lng,
      tz,
      azimuteFachada,
      perfilHorizonte,
      alturaJanelaM,
      alturaBaseM,
      passoMin: passo,
    });
    return r.horasSolComVizinhos >= 0.08;
  };

  const amostra: boolean[] = [];
  for (let d = 1; d <= 365; d += 3) {
    amostra.push(temSolNoDia(d, 10));
  }
  const todosComSol = amostra.every(Boolean);
  const nenhumComSol = amostra.every((x) => !x);

  let periodoAnual: PeriodoAnualSol;
  if (nenhumComSol) {
    periodoAnual = {
      temSolNoAno: false,
      anoTodo: false,
      inicioTexto: null,
      fimTexto: null,
      resumoTexto: "Sem sol direto ao longo do ano na fachada.",
    };
  } else if (todosComSol) {
    periodoAnual = {
      temSolNoAno: true,
      anoTodo: true,
      inicioTexto: "01/01",
      fimTexto: "31/12",
      resumoTexto: "Há sol direto durante o ano inteiro.",
    };
  } else {
    // Achar transição false -> true (início) e true -> false (fim) no ciclo circular do ano
    let idxIni = -1;
    let idxFim = -1;
    for (let i = 0; i < amostra.length; i++) {
      const prev = amostra[(i - 1 + amostra.length) % amostra.length];
      const curr = amostra[i];
      if (!prev && curr && idxIni === -1) idxIni = i;
      if (prev && !curr && idxFim === -1) idxFim = i;
    }
    const refinar = (doyAprox: number, buscaInicio: boolean): number => {
      let melhor = doyAprox;
      for (let off = -4; off <= 4; off++) {
        const d = ((doyAprox - 1 + off + 365) % 365) + 1;
        const ok = temSolNoDia(d, 5);
        if (buscaInicio && ok) {
          melhor = d;
          break;
        }
        if (!buscaInicio && !ok) {
          melhor = ((d - 2 + 365) % 365) + 1;
          break;
        }
      }
      return melhor;
    };
    const doyIni = idxIni >= 0 ? refinar(idxIni * 3 + 1, true) : 1;
    const doyFim = idxFim >= 0 ? refinar(idxFim * 3 + 1, false) : 365;
    const inicioTexto = diaDoAnoParaTexto(ano, doyIni);
    const fimTexto = diaDoAnoParaTexto(ano, doyFim);
    periodoAnual = {
      temSolNoAno: true,
      anoTodo: false,
      inicioTexto,
      fimTexto,
      resumoTexto: `Há sol direto de cerca de ${inicioTexto} a ${fimTexto}.`,
    };
  }

  const mesPico = meses.reduce(
    (m, cur) => (cur.horasSolComVizinhos > m.horasSolComVizinhos ? cur : m),
    meses[0],
  );

  return {
    meses,
    periodoAnual,
    mesPico,
    maxHorasDia: mesPico.horasSolComVizinhos,
  };
}

export type PosicaoJanelaParede = "centro" | "esquerda" | "direita";

export interface DimensoesComodoJanela {
  comprimentoM: number; // profundidade perpendicular à parede da janela
  larguraM: number; // largura da parede da janela
  peDireitoM: number;
  larguraJanelaM: number;
  peitorilM: number;
  topoJanelaM: number;
  posicaoJanela?: PosicaoJanelaParede;
}

export interface Ponto2D {
  x: number;
  y: number;
}

export interface PenetracaoSolarHorario {
  hora: number;
  horaLabel: string;
  elevacaoGraus: number;
  azimuteSolarGraus: number;
  hsaGraus: number;
  vsaGraus: number;
  alcancePerpendicularSemRecorteM: number;
  alcancePeitorilSemRecorteM: number;
  deslocamentoLateralM: number;
  alcanceRealPisoM: number;
  atingeParedeLateral: boolean;
  ladoParedeLateral: "esquerda" | "direita" | null;
  atingeParedeFundo: boolean;
  areaManchaPisoM2: number;
  percentualNoPiso: number;
  percentualNaParedeLateral: number;
  poligonoPiso: Ponto2D[];
  /** Polígono iluminado na parede lateral (x = distância da janela [0..prof], y = altura [0..pd]). */
  poligonoParede: Ponto2D[];
  alcanceParedeProfM: number;
  alturaParedeMaxM: number;
  janelaXInicioM: number;
  janelaXFimM: number;
}

/** Recorte Sutherland-Hodgman de polígono convexo contra o retângulo [0, W] x [0, L]. */
export function recortarPoligonoRetangulo(
  poly: Ponto2D[],
  larguraM: number,
  comprimentoM: number,
): Ponto2D[] {
  const clipEdge = (
    pts: Ponto2D[],
    inside: (p: Ponto2D) => boolean,
    intersect: (a: Ponto2D, b: Ponto2D) => Ponto2D,
  ): Ponto2D[] => {
    if (pts.length === 0) return [];
    const out: Ponto2D[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const aIn = inside(a);
      const bIn = inside(b);
      if (aIn && bIn) {
        out.push(b);
      } else if (aIn && !bIn) {
        out.push(intersect(a, b));
      } else if (!aIn && bIn) {
        out.push(intersect(a, b));
        out.push(b);
      }
    }
    return out;
  };

  let res = poly;
  // x >= 0
  res = clipEdge(
    res,
    (p) => p.x >= 0,
    (a, b) => {
      const t = (0 - a.x) / (b.x - a.x || 1e-12);
      return { x: 0, y: a.y + t * (b.y - a.y) };
    },
  );
  // x <= larguraM
  res = clipEdge(
    res,
    (p) => p.x <= larguraM,
    (a, b) => {
      const t = (larguraM - a.x) / (b.x - a.x || 1e-12);
      return { x: larguraM, y: a.y + t * (b.y - a.y) };
    },
  );
  // y >= 0
  res = clipEdge(
    res,
    (p) => p.y >= 0,
    (a, b) => {
      const t = (0 - a.y) / (b.y - a.y || 1e-12);
      return { x: a.x + t * (b.x - a.x), y: 0 };
    },
  );
  // y <= comprimentoM
  res = clipEdge(
    res,
    (p) => p.y <= comprimentoM,
    (a, b) => {
      const t = (comprimentoM - a.y) / (b.y - a.y || 1e-12);
      return { x: a.x + t * (b.x - a.x), y: comprimentoM };
    },
  );
  return res;
}

function areaPoligono2D(pts: Ponto2D[]): number {
  if (pts.length < 3) return 0;
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

export function calcularPenetracaoHorario(params: {
  hora: number;
  elevacaoGraus: number;
  azimuteSolarGraus: number;
  azimuteFachada: number;
  dimensoes: DimensoesComodoJanela;
}): PenetracaoSolarHorario | null {
  const { hora, elevacaoGraus, azimuteSolarGraus, azimuteFachada, dimensoes } = params;
  if (!(elevacaoGraus > 0)) return null;
  const inc = calcularIncidenciaFachada(elevacaoGraus, azimuteSolarGraus, azimuteFachada);
  if (!inc.direto) return null;

  const hsaGraus = ((azimuteSolarGraus - azimuteFachada + 540) % 360) - 180;
  const cosHsa = Math.cos(hsaGraus * RAD);
  if (cosHsa <= 1e-4) return null;

  const tanVsa = Math.tan(elevacaoGraus * RAD) / cosHsa;
  if (!(tanVsa > 1e-4)) return null;
  const vsaGraus = Math.atan(tanVsa) * DEG;

  const larg = Math.max(1.5, dimensoes.larguraM);
  const comp = Math.max(1.5, dimensoes.comprimentoM);
  const largJan = Math.max(0.4, Math.min(larg, dimensoes.larguraJanelaM));
  const peit = Math.max(0, dimensoes.peitorilM);
  const topo = Math.max(peit + 0.3, Math.min(dimensoes.peDireitoM, dimensoes.topoJanelaM));
  const pos = dimensoes.posicaoJanela ?? "centro";

  const margemPadrao = Math.min(0.4, (larg - largJan) / 2);
  const janelaXInicioM =
    pos === "esquerda"
      ? margemPadrao
      : pos === "direita"
        ? larg - margemPadrao - largJan
        : (larg - largJan) / 2;
  const janelaXFimM = janelaXInicioM + largJan;

  const alcancePerpendicularSemRecorteM = topo / tanVsa;
  const alcancePeitorilSemRecorteM = peit / tanVsa;
  const tanHsa = Math.tan(hsaGraus * RAD);
  const deslocamentoLateralM = alcancePerpendicularSemRecorteM * tanHsa;

  // O raio entra no cômodo na direção (-tanHsa, +1) em (x, y)
  const dxPorY = -tanHsa;
  const bruto: Ponto2D[] = [
    { x: janelaXInicioM + alcancePeitorilSemRecorteM * dxPorY, y: alcancePeitorilSemRecorteM },
    { x: janelaXFimM + alcancePeitorilSemRecorteM * dxPorY, y: alcancePeitorilSemRecorteM },
    { x: janelaXFimM + alcancePerpendicularSemRecorteM * dxPorY, y: alcancePerpendicularSemRecorteM },
    { x: janelaXInicioM + alcancePerpendicularSemRecorteM * dxPorY, y: alcancePerpendicularSemRecorteM },
  ];

  const poligonoPiso = recortarPoligonoRetangulo(bruto, larg, comp);
  const alcanceRealPisoM =
    poligonoPiso.length > 0 ? Math.max(...poligonoPiso.map((p) => p.y)) : 0;
  const atingeEsquerda = bruto.some((p) => p.x < -0.01);
  const atingeDireita = bruto.some((p) => p.x > larg + 0.01);
  const atingeParedeLateral = atingeEsquerda || atingeDireita;
  const ladoParedeLateral = atingeEsquerda ? "esquerda" : atingeDireita ? "direita" : null;
  const atingeParedeFundo =
    bruto.some((p) => p.y > comp + 0.01) && alcanceRealPisoM >= comp - 0.05;

  const areaBrutaM2 = areaPoligono2D(bruto);
  const areaPisoM2 = areaPoligono2D(poligonoPiso);
  const percentualNoPiso =
    areaBrutaM2 > 1e-4 ? Math.max(0, Math.min(100, Math.round((areaPisoM2 / areaBrutaM2) * 100))) : 0;

  // Projeção do vão da janela sobre a parede lateral atingida (x = larg para direita, x = 0 para esquerda)
  // Coordenadas no plano da parede: x = profundidade y [0..comp], y = altura z [0..peDireito]
  let poligonoParede: Ponto2D[] = [];
  let percentualNaParedeLateral = 0;
  if (atingeParedeLateral && Math.abs(dxPorY) > 1e-4) {
    const xParede = ladoParedeLateral === "direita" ? larg : 0;
    const pd = Math.max(topo, dimensoes.peDireitoM);
    const projetarNaParede = (xw: number, zw: number): Ponto2D => {
      const yHit = (xParede - xw) / dxPorY;
      const zHit = zw - yHit * tanVsa;
      return { x: yHit, y: zHit };
    };
    const brutoParede: Ponto2D[] = [
      projetarNaParede(janelaXInicioM, peit),
      projetarNaParede(janelaXFimM, peit),
      projetarNaParede(janelaXFimM, topo),
      projetarNaParede(janelaXInicioM, topo),
    ];
    poligonoParede = recortarPoligonoRetangulo(brutoParede, comp, pd);
    if (poligonoParede.length >= 3) {
      percentualNaParedeLateral = atingeParedeFundo
        ? Math.max(0, 100 - percentualNoPiso)
        : Math.max(0, 100 - percentualNoPiso);
    }
  }
  const alcanceParedeProfM =
    poligonoParede.length > 0 ? Math.max(...poligonoParede.map((p) => p.x)) : 0;
  const alturaParedeMaxM =
    poligonoParede.length > 0 ? Math.max(...poligonoParede.map((p) => p.y)) : 0;

  return {
    hora,
    horaLabel: `${String(Math.floor(hora)).padStart(2, "0")}h`,
    elevacaoGraus: Math.round(elevacaoGraus * 10) / 10,
    azimuteSolarGraus: Math.round(azimuteSolarGraus * 10) / 10,
    hsaGraus: Math.round(hsaGraus * 10) / 10,
    vsaGraus: Math.round(vsaGraus * 10) / 10,
    alcancePerpendicularSemRecorteM: Math.round(alcancePerpendicularSemRecorteM * 100) / 100,
    alcancePeitorilSemRecorteM: Math.round(alcancePeitorilSemRecorteM * 100) / 100,
    deslocamentoLateralM: Math.round(deslocamentoLateralM * 100) / 100,
    alcanceRealPisoM: Math.round(alcanceRealPisoM * 100) / 100,
    atingeParedeLateral,
    ladoParedeLateral,
    atingeParedeFundo,
    areaManchaPisoM2: Math.round(areaPisoM2 * 100) / 100,
    percentualNoPiso,
    percentualNaParedeLateral,
    poligonoPiso,
    poligonoParede,
    alcanceParedeProfM: Math.round(alcanceParedeProfM * 100) / 100,
    alturaParedeMaxM: Math.round(alturaParedeMaxM * 100) / 100,
    janelaXInicioM: Math.round(janelaXInicioM * 100) / 100,
    janelaXFimM: Math.round(janelaXFimM * 100) / 100,
  };
}

export interface RecomendacaoNumerica {
  titulo: string;
  detalhe: string;
}

export interface AnaliseSolComodo {
  dataReferenciaLabel: string;
  horariosTodos: PenetracaoSolarHorario[];
  horariosDestaque: PenetracaoSolarHorario[]; // até 3 horários automáticos para a planta
  recomendacoes: RecomendacaoNumerica[];
}

export function calcularAnaliseSolComodo(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  alturaJanelaM?: number | null;
  alturaBaseM?: number | null;
  dimensoes: DimensoesComodoJanela;
  mesReferencia?: number;
  diaReferencia?: number;
  ano?: number;
}): AnaliseSolComodo | null {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte, alturaJanelaM, alturaBaseM, dimensoes } =
    params;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(azimuteFachada)) {
    return null;
  }
  const ano = params.ano ?? 2026;
  const mes = params.mesReferencia ?? 12;
  const dia = params.diaReferencia ?? (mes === 12 || mes === 6 ? 21 : 15);
  const tz = fusoHorarioBrasil(uf, lng);

  const horariosTodos: PenetracaoSolarHorario[] = [];
  for (let h = 5; h <= 20; h++) {
    const { elevacao, azimute } = calcularPosicaoSolarNOAA({
      ano,
      mes,
      dia,
      horaCivil: h,
      lat,
      lng,
      tzOffsetHoras: tz,
    });
    if (elevacao <= 0) continue;
    if (obstruidoPeloPerfil(azimute, elevacao, perfilHorizonte, alturaJanelaM, alturaBaseM)) {
      continue;
    }
    const pen = calcularPenetracaoHorario({
      hora: h,
      elevacaoGraus: elevacao,
      azimuteSolarGraus: azimute,
      azimuteFachada,
      dimensoes,
    });
    if (pen) horariosTodos.push(pen);
  }

  // Escolha automática de 3 horários representativos (evita 6h/19h quase no horizonte quando há >= 3 horários com elevação >= 10°)
  const comElevBoa = horariosTodos.filter((h) => h.elevacaoGraus >= 10);
  const base = comElevBoa.length >= 3 ? comElevBoa : horariosTodos;
  let horariosDestaque: PenetracaoSolarHorario[];
  if (base.length <= 3) {
    horariosDestaque = base;
  } else if (base.length === 4) {
    horariosDestaque = [base[0], base[1], base[2]];
  } else {
    const mid = Math.floor((base.length - 1) / 2);
    horariosDestaque = [base[0], base[mid], base[base.length - 1]];
  }

  const alturaVidroM = Math.max(0.3, dimensoes.topoJanelaM - dimensoes.peitorilM);
  const recomendacoes: RecomendacaoNumerica[] = [];

  if (horariosDestaque.length > 0) {
    const critico = horariosDestaque.reduce(
      (m, h) => (h.vsaGraus < m.vsaGraus ? h : m),
      horariosDestaque[0],
    );
    const tanVsaCrit = Math.tan(critico.vsaGraus * RAD);
    if (tanVsaCrit > 0.05) {
      const beiralM = Math.round((alturaVidroM / tanVsaCrit) * 10) / 10;
      const fmtNum = (n: number) => n.toFixed(1).replace(".", ",");
      if (beiralM >= 1.5) {
        recomendacoes.push({
          titulo: `Beiral horizontal exigiria ~${fmtNum(beiralM)} m`,
          detalhe: `Para sombrear os ${alturaVidroM.toFixed(2).replace(".", ",")} m de altura de vidro às ${critico.horaLabel} (${dia}/${String(mes).padStart(2, "0")}, sol a ${fmtNum(critico.elevacaoGraus)}° de altura), um beiral horizontal precisaria de cerca de ${fmtNum(beiralM)} m de projeção — geralmente inviável em fachada de apartamento.`,
        });
      } else {
        recomendacoes.push({
          titulo: `Beiral ou brise horizontal de ~${Math.round(beiralM * 100)} cm`,
          detalhe: `Para bloquear o sol direto nos ${alturaVidroM.toFixed(2).replace(".", ",")} m de altura de vidro às ${critico.horaLabel} (${dia}/${String(mes).padStart(2, "0")}), basta projeção horizontal de cerca de ${Math.round(beiralM * 100)} cm.`,
        });
      }
    }

    const minAbsHsa = Math.min(...horariosDestaque.map((h) => Math.abs(h.hsaGraus)));
    if (minAbsHsa >= 45) {
      recomendacoes.push({
        titulo: "Aletas verticais (profundidade = espaçamento)",
        detalhe: `Nos horários analisados, o sol chega bem de lado (ângulo lateral a partir de ${Math.round(minAbsHsa)}°). Aletas verticais com profundidade igual ao espaço entre elas (razão 1:1) bloqueiam sol a partir de 45° sem fechar a vista frontal.`,
      });
    }
  }

  return {
    dataReferenciaLabel: `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`,
    horariosTodos,
    horariosDestaque,
    recomendacoes,
  };
}

/**
 * Estima a irradiância solar de pico na fachada (W/m²) em céu claro pelo modelo de Meinel
 * (DNI = 1361 * 0,7^(AM^0,678)) projetado na normal da fachada (cos θ3D) + parcela difusa vertical (~110 W/m²).
 * Evita valores fixos arbitrários por ponto cardeal (como 420 W/m² na fachada sul).
 */
export function calcularIrradianciaPicoFachadaWm2(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  alturaJanelaM?: number | null;
  alturaBaseM?: number | null;
  ano?: number;
}): { picoWm2: number; fonte: string } {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte, alturaJanelaM, alturaBaseM } = params;
  const difusaVerticalWm2 = 110;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(azimuteFachada)) {
    return {
      picoWm2: difusaVerticalWm2,
      fonte: "difusa vertical de referência (Meinel)",
    };
  }
  const ano = params.ano ?? 2026;
  const tz = fusoHorarioBrasil(uf, lng);
  const datas = [
    [12, 21],
    [3, 21],
    [6, 21],
  ];
  let maxWm2 = difusaVerticalWm2;
  for (const [mes, dia] of datas) {
    for (let min = 5 * 60; min <= 19 * 60; min += 15) {
      const { elevacao, azimute } = calcularPosicaoSolarNOAA({
        ano,
        mes,
        dia,
        horaCivil: min / 60,
        lat,
        lng,
        tzOffsetHoras: tz,
      });
      if (elevacao <= 2) continue;
      const inc = calcularIncidenciaFachada(elevacao, azimute, azimuteFachada);
      if (!inc.direto) continue;
      if (obstruidoPeloPerfil(azimute, elevacao, perfilHorizonte, alturaJanelaM, alturaBaseM)) {
        continue;
      }
      const am = 1 / (Math.sin(elevacao * RAD) + 0.50572 * Math.pow(elevacao + 6.07995, -1.6364));
      const dni = 1361 * Math.pow(0.7, Math.pow(Math.max(1, am), 0.678));
      const diretaFachada = dni * Math.cos(inc.theta3D * RAD);
      const total = diretaFachada + difusaVerticalWm2;
      if (total > maxWm2) maxWm2 = total;
    }
  }
  return {
    picoWm2: Math.round(maxWm2),
    fonte: "céu claro (modelo Meinel projetado na fachada com obstáculos + premissa adotada de 110 W/m² de difusa vertical)",
  };
}

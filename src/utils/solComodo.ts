import {
  calcularIncidenciaFachada,
  calcularPosicaoSolarNOAA,
  diferencaAngularGraus,
  ehItemInserido,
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
  /** Todos os trechos do ano com sol direto (vazio quando é o ano todo ou nenhum). */
  periodos: { inicioTexto: string; fimTexto: string }[];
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
      periodos: [],
      inicioTexto: null,
      fimTexto: null,
      resumoTexto: "Sem sol direto ao longo do ano na fachada.",
    };
  } else if (todosComSol) {
    periodoAnual = {
      temSolNoAno: true,
      anoTodo: true,
      periodos: [],
      inicioTexto: "01/01",
      fimTexto: "31/12",
      resumoTexto: "Há sol direto durante o ano inteiro.",
    };
  } else {
    // Trechos com sol no ciclo circular do ano. Falhas de até 6 dias são ruído da amostra e se juntam.
    const n = amostra.length;
    const semFalhaCurta = [...amostra];
    for (let i = 0; i < n; i++) {
      if (amostra[i] || !amostra[(i - 1 + n) % n]) continue;
      let tam = 0;
      while (tam < n && !amostra[(i + tam) % n]) tam++;
      if (tam <= 2) for (let k = 0; k < tam; k++) semFalhaCurta[(i + k) % n] = true;
    }
    const diaDaAmostra = (i: number) => ((i % n) + n) % n * 3 + 1;
    const somarDias = (doy: number, d: number) => ((doy - 1 + d + 365) % 365) + 1;
    const periodos: { inicioTexto: string; fimTexto: string }[] = [];
    for (let i = 0; i < n; i++) {
      if (!semFalhaCurta[i] || semFalhaCurta[(i - 1 + n) % n]) continue;
      let fim = i;
      while (semFalhaCurta[(fim + 1) % n]) fim++;
      // Um dia só na amostra de 10 min pode ser um raspão de sol: confere minuto a minuto
      if (fim === i && !temSolNoDia(diaDaAmostra(i), 1)) continue;
      // Entre duas amostras há 2 dias: acha o dia exato em que o sol começa e em que termina
      let doyIni = diaDaAmostra(i);
      while (somarDias(doyIni, -1) !== diaDaAmostra(i - 1) && temSolNoDia(somarDias(doyIni, -1), 5)) {
        doyIni = somarDias(doyIni, -1);
      }
      let doyFim = diaDaAmostra(fim);
      while (somarDias(doyFim, 1) !== diaDaAmostra(fim + 1) && temSolNoDia(somarDias(doyFim, 1), 5)) {
        doyFim = somarDias(doyFim, 1);
      }
      periodos.push({
        inicioTexto: diaDoAnoParaTexto(ano, doyIni),
        fimTexto: diaDoAnoParaTexto(ano, doyFim),
      });
    }
    if (periodos.length === 0 && !semFalhaCurta.every(Boolean)) {
      periodoAnual = {
        temSolNoAno: false,
        anoTodo: false,
        periodos,
        inicioTexto: null,
        fimTexto: null,
        resumoTexto: "Sem sol direto ao longo do ano na fachada.",
      };
    } else if (periodos.length === 0) {
      periodoAnual = {
        temSolNoAno: true,
        anoTodo: true,
        periodos,
        inicioTexto: "01/01",
        fimTexto: "31/12",
        resumoTexto: "Há sol direto durante quase o ano inteiro.",
      };
    } else {
      const lista = periodos.map((x) => `de ${x.inicioTexto} a ${x.fimTexto}`);
      periodoAnual = {
        temSolNoAno: true,
        anoTodo: false,
        periodos,
        inicioTexto: periodos[0].inicioTexto,
        fimTexto: periodos[periodos.length - 1].fimTexto,
        resumoTexto:
          lista.length === 1
            ? `Há sol direto de cerca ${lista[0]}.`
            : `Há sol direto em ${lista.length} períodos do ano: ${lista.slice(0, -1).join(", ")} e ${lista[lista.length - 1]}.`,
      };
    }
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
  /** Trecho iluminado da parede do fundo (x ao longo da largura), quando há. */
  fundoXInicioM: number | null;
  fundoXFimM: number | null;
  areaManchaPisoM2: number;
  percentualNoPiso: number;
  percentualNaParedeLateral: number;
  percentualNaParedeFundo: number;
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
  const areaPisoM2 = areaPoligono2D(poligonoPiso);

  // Cada ponto do vidro lança um raio: vale a primeira superfície atingida (piso, parede lateral ou fundo).
  // Por coluna do vidro, a altura "corte" separa os raios que caem no piso dos que chegam a uma parede.
  const N = 2000;
  let fPiso = 0;
  let fLateral = 0;
  let fFundo = 0;
  let fundoXInicioM = Infinity;
  let fundoXFimM = -Infinity;
  for (let i = 0; i < N; i++) {
    const xw = janelaXInicioM + ((i + 0.5) / N) * largJan;
    const yLateral =
      dxPorY > 1e-9 ? (larg - xw) / dxPorY : dxPorY < -1e-9 ? xw / -dxPorY : Infinity;
    const corte = Math.min(yLateral, comp) * tanVsa;
    const noPiso = Math.max(0, Math.min(1, (corte - peit) / (topo - peit)));
    fPiso += noPiso / N;
    if (noPiso >= 1) continue;
    if (yLateral <= comp) {
      fLateral += (1 - noPiso) / N;
    } else {
      fFundo += (1 - noPiso) / N;
      const x = xw + comp * dxPorY;
      fundoXInicioM = Math.min(fundoXInicioM, x);
      fundoXFimM = Math.max(fundoXFimM, x);
    }
  }
  // Arredonda mantendo a soma em 100%: a sobra vai para a maior parcela
  const pct = [fPiso, fLateral, fFundo].map((f) => Math.round(f * 100));
  pct[pct.indexOf(Math.max(...pct))] += 100 - pct.reduce((x, y) => x + y, 0);
  const [percentualNoPiso, percentualNaParedeLateral, percentualNaParedeFundo] = pct;
  const atingeParedeLateral = percentualNaParedeLateral > 0;
  const atingeParedeFundo = percentualNaParedeFundo > 0;
  const ladoParedeLateral = !atingeParedeLateral ? null : dxPorY < 0 ? "esquerda" : "direita";

  // Projeção do vão da janela sobre a parede lateral atingida (x = larg para direita, x = 0 para esquerda)
  // Coordenadas no plano da parede: x = profundidade y [0..comp], y = altura z [0..peDireito]
  let poligonoParede: Ponto2D[] = [];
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
  }
  const alcanceParedeProfM =
    poligonoParede.length > 0 ? Math.max(...poligonoParede.map((p) => p.x)) : 0;
  const alturaParedeMaxM =
    poligonoParede.length > 0 ? Math.max(...poligonoParede.map((p) => p.y)) : 0;

  return {
    hora,
    horaLabel: Number.isInteger(hora)
      ? `${String(hora).padStart(2, "0")}h`
      : formatarMinutosHHMM(Math.round(hora * 60)),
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
    fundoXInicioM: atingeParedeFundo ? Math.round(fundoXInicioM * 100) / 100 : null,
    fundoXFimM: atingeParedeFundo ? Math.round(fundoXFimM * 100) / 100 : null,
    areaManchaPisoM2: Math.round(areaPisoM2 * 100) / 100,
    percentualNoPiso,
    percentualNaParedeLateral,
    percentualNaParedeFundo,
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
  const avaliar = (h: number) => {
    const { elevacao, azimute } = calcularPosicaoSolarNOAA({
      ano,
      mes,
      dia,
      horaCivil: h,
      lat,
      lng,
      tzOffsetHoras: tz,
    });
    if (elevacao <= 0) return;
    if (obstruidoPeloPerfil(azimute, elevacao, perfilHorizonte, alturaJanelaM, alturaBaseM)) return;
    const pen = calcularPenetracaoHorario({
      hora: h,
      elevacaoGraus: elevacao,
      azimuteSolarGraus: azimute,
      azimuteFachada,
      dimensoes,
    });
    if (pen) horariosTodos.push(pen);
  };
  for (let h = 5; h <= 20; h++) avaliar(h);
  // Sol curto pode caber entre duas horas cheias: procura de 5 em 5 minutos antes de dizer que não entra
  if (horariosTodos.length === 0) {
    for (let min = 5 * 60; min <= 20 * 60; min += 5) avaliar(min / 60);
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
      // Sol de lado passa por baixo da ponta do beiral: ele precisa avançar além da janela
      const sobraLateralM = beiralM * Math.tan(Math.abs(critico.hsaGraus) * RAD);
      const fmtNum = (n: number) => n.toFixed(1).replace(".", ",");
      if (beiralM >= 1.5) {
        recomendacoes.push({
          titulo: `Beiral horizontal exigiria ~${fmtNum(beiralM)} m`,
          detalhe: `Para sombrear os ${alturaVidroM.toFixed(2).replace(".", ",")} m de altura de vidro às ${critico.horaLabel} (${dia}/${String(mes).padStart(2, "0")}, sol a ${fmtNum(critico.elevacaoGraus)}° de altura), um beiral horizontal precisaria de cerca de ${fmtNum(beiralM)} m de projeção, difícil de executar. Prefira brise vertical, veneziana ou tela externa.`,
        });
      } else {
        recomendacoes.push({
          titulo: `Beiral ou brise horizontal de ~${Math.round(beiralM * 100)} cm`,
          detalhe: `Para bloquear o sol direto nos ${alturaVidroM.toFixed(2).replace(".", ",")} m de altura de vidro às ${critico.horaLabel} (${dia}/${String(mes).padStart(2, "0")}), a projeção horizontal precisa de cerca de ${Math.round(beiralM * 100)} cm${
            sobraLateralM >= 0.5
              ? ` e de passar cerca de ${fmtNum(sobraLateralM)} m para o lado da janela de onde vem o sol, porque ele chega de lado`
              : ""
          }.`,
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
 * Estima a temperatura externa compatível com a hora do dia no verão (curva senoidal diurna:
 * mínima às 5h, máxima às 15h), evitando somar a máxima da tarde (ex.: 31 °C) a um pico solar matinal (ex.: 7h15).
 */
export function estimarTemperaturaExternaNaHora(
  horaCivil: number,
  tempMinC: number,
  tempMaxC: number,
): number {
  const h = ((horaCivil % 24) + 24) % 24;
  let frac: number;
  if (h >= 5 && h <= 15) {
    frac = 0.5 * (1 - Math.cos((Math.PI * (h - 5)) / 10));
  } else {
    const dt = h > 15 ? h - 15 : h + 9;
    frac = 0.5 * (1 + Math.cos((Math.PI * dt) / 14));
  }
  return Math.round((tempMinC + (tempMaxC - tempMinC) * Math.max(0, Math.min(1, frac))) * 10) / 10;
}

/**
 * Calcula a irradiância solar de pico na fachada (W/m²) em céu claro pelo modelo de Meinel
 * (DNI = 1361 * 0,7^(AM^0,678)) projetado na normal da fachada (cos θ3D) + premissa adotada de 110 W/m²
 * de radiação difusa vertical.
 * Separa o pico de VERÃO (dezembro a fevereiro) do pico ANUAL (incluindo equinócios e inverno),
 * informando data e horário exatos.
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
}): {
  picoWm2: number;
  dataVeraoLabel: string;
  horaVeraoLabel: string;
  horaVeraoNum: number;
  picoAnualWm2: number;
  dataAnualLabel: string;
  horaAnualLabel: string;
  fonte: string;
} {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte, alturaJanelaM, alturaBaseM } = params;
  const difusaVerticalWm2 = 110;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(azimuteFachada)) {
    return {
      picoWm2: difusaVerticalWm2,
      dataVeraoLabel: "21/12",
      horaVeraoLabel: "12h00",
      horaVeraoNum: 12,
      picoAnualWm2: difusaVerticalWm2,
      dataAnualLabel: "21/12",
      horaAnualLabel: "12h00",
      fonte: "premissa adotada de 110 W/m² de difusa vertical (sem coordenadas)",
    };
  }
  const ano = params.ano ?? 2026;
  const tz = fusoHorarioBrasil(uf, lng);

  const varrerDatas = (datas: [number, number][]) => {
    let best = { wm2: difusaVerticalWm2, mes: datas[0][0], dia: datas[0][1], min: 12 * 60 };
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
        const total = dni * Math.cos(inc.theta3D * RAD) + difusaVerticalWm2;
        if (total > best.wm2) {
          best = { wm2: total, mes, dia, min };
        }
      }
    }
    return {
      wm2: Math.round(best.wm2),
      dataLabel: `${String(best.dia).padStart(2, "0")}/${String(best.mes).padStart(2, "0")}`,
      horaLabel: formatarMinutosHHMM(best.min),
      horaNum: best.min / 60,
    };
  };

  // Pico de verão: apenas datas de verão (dezembro a fevereiro)
  const verao = varrerDatas([
    [12, 21],
    [1, 15],
    [2, 15],
  ]);
  // Pico anual: inclui também equinócio e solstício de inverno
  const anual = varrerDatas([
    [12, 21],
    [1, 15],
    [2, 15],
    [3, 21],
    [6, 21],
  ]);

  return {
    picoWm2: verao.wm2,
    dataVeraoLabel: verao.dataLabel,
    horaVeraoLabel: verao.horaLabel,
    horaVeraoNum: verao.horaNum,
    picoAnualWm2: anual.wm2,
    dataAnualLabel: anual.dataLabel,
    horaAnualLabel: anual.horaLabel,
    fonte: `céu claro no verão (${verao.dataLabel} às ${verao.horaLabel}, modelo Meinel projetado na fachada com obstáculos + premissa adotada de 110 W/m² de difusa vertical)`,
  };
}

/**
 * Calcula o ângulo médio de obstrução em frente à fachada (média ponderada por cos(Δaz) nas
 * direções válidas dentro de ±60° da normal da fachada), evitando usar um único prédio lateral
 * como se cobrisse toda a vista da janela no cálculo de FLD.
 */
export function calcularAnguloObstrucaoMedioFachada(
  perfilHorizonte: PerfilHorizonteBasico[] | null | undefined,
  azimuteFachada: number,
): { anguloMedioGraus: number | null; amostras: number; criterio: string } {
  const criterio = "média ponderada por cos(Δaz) nas direções em frente à janela (±60° da fachada)";
  if (!Array.isArray(perfilHorizonte) || perfilHorizonte.length === 0 || !Number.isFinite(azimuteFachada)) {
    return { anguloMedioGraus: null, amostras: 0, criterio };
  }
  let somaPonderada = 0;
  let somaPesos = 0;
  let amostras = 0;
  // Sem mapa, só há o item inserido: a média conta céu livre fora da largura dele
  const leituras = perfilHorizonte.some((pt) => !ehItemInserido(pt))
    ? perfilHorizonte.filter((pt) => !ehItemInserido(pt))
    : Array.from({ length: 13 }, (_, i) => {
        const azimute = azimuteFachada - 60 + i * 10;
        return {
          azimute,
          anguloObstrucaoGraus: Math.max(
            0,
            ...perfilHorizonte
              .filter((pt) => diferencaAngularGraus(Number(pt.azimute), azimute) <= Number(pt.meiaLarguraGraus))
              .map((pt) => Number(pt.anguloObstrucaoGraus) || 0),
          ),
          referenciaNaoEncontrada: false,
        };
      });
  for (const pt of leituras) {
    if (pt?.referenciaNaoEncontrada) continue;
    const az = Number(pt?.azimute);
    const ang = Number(pt?.anguloObstrucaoGraus);
    if (!Number.isFinite(az) || !Number.isFinite(ang)) continue;
    const diff = Math.abs(((az - azimuteFachada + 540) % 360) - 180);
    if (diff > 60) continue;
    const peso = Math.cos(diff * RAD);
    if (peso <= 0) continue;
    somaPonderada += Math.max(0, ang) * peso;
    somaPesos += peso;
    amostras += 1;
  }
  if (amostras === 0 || somaPesos <= 0) {
    return { anguloMedioGraus: null, amostras: 0, criterio };
  }
  return {
    anguloMedioGraus: Math.round((somaPonderada / somaPesos) * 10) / 10,
    amostras,
    criterio,
  };
}

/** Dados da fachada usados na conta de luz e vidro de cada cômodo; a tela e o relatório usam os mesmos. */
export function contextoLuzFachada(params: {
  lat?: number | null;
  lng?: number | null;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte: PerfilHorizonteBasico[] | null;
  anguloObstrucaoPrincipal?: number | null;
  /** Mínimas mensais da estação; as de dezembro a fevereiro dão a mínima de verão. */
  mesesEstacao?: { mes: number; tempMin: number }[] | null;
  maxVeraoC?: number | null;
}) {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte } = params;
  const obstrucaoMedia = calcularAnguloObstrucaoMedioFachada(perfilHorizonte, azimuteFachada);
  const comPosicao =
    typeof lat === "number" && Number.isFinite(lat) && typeof lng === "number" && Number.isFinite(lng);
  const irradiancia = comPosicao
    ? calcularIrradianciaPicoFachadaWm2({ lat, lng, uf, azimuteFachada, perfilHorizonte })
    : null;
  const solMensal = comPosicao
    ? calcularSolMensalDia15({ lat, lng, uf, azimuteFachada, perfilHorizonte, passoMin: 1 })
    : null;
  const minimasVerao = (params.mesesEstacao ?? [])
    .filter((m) => [12, 1, 2].includes(m.mes))
    .map((m) => m.tempMin);
  const tempExternaPicoVeraoC =
    irradiancia && params.maxVeraoC != null
      ? estimarTemperaturaExternaNaHora(
          irradiancia.horaVeraoNum,
          minimasVerao.length > 0 ? Math.max(...minimasVerao) : 20,
          params.maxVeraoC,
        )
      : null;
  return {
    obstrucaoMedia,
    irradiancia,
    diagnostico: {
      anguloObstrucaoDsmGraus:
        obstrucaoMedia.anguloMedioGraus ?? params.anguloObstrucaoPrincipal ?? null,
      horasSolDiretoMaxDia: solMensal?.maxHorasDia ?? null,
      irradianciaPicoFachadaWm2: irradiancia?.picoWm2 ?? null,
      fonteIrradianciaPico: irradiancia?.fonte ?? null,
      tempExternaPicoVeraoC,
    },
  };
}

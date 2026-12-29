/**
 * Cálculo de posição solar (algoritmo NOAA / Meeus), classificação de incidência 3D na fachada
 * e integração de duração contínua de sol direto em intervalos de 10 minutos.
 *
 * Validado contra pvlib 0.16.2 e SunCalc (tolerância <= 0,2 h no passo de 10 min).
 */

export const LIMITE_INCIDENCIA_VECTORX_GRAUS = 85;

export interface PerfilHorizonteBasico {
  referenciaNaoEncontrada?: boolean;
  azimute?: number;
  anguloObstrucaoGraus?: number | null;
  anguloConstruidoGraus?: number | null;
  anguloComVegetacaoGraus?: number | null;
  distanciaObstaculoMetros?: number | null;
  alturaObstaculoAcimaDoSoloMetros?: number | null;
  /** Só em prédio ou árvore inserido no simulador: metade da largura vista da janela. */
  meiaLarguraGraus?: number;
  /** Leitura do mapa nesta direção antes de um prédio ou árvore ser inserido na frente. */
  semInserido?: PerfilHorizonteBasico;
}

/** Item inserido no simulador: tem largura própria e não é leitura do mapa. */
export const ehItemInserido = (p: PerfilHorizonteBasico | null | undefined): boolean =>
  typeof p?.meiaLarguraGraus === "number";

export interface IntervaloSolar {
  inicioMin: number;
  fimMin: number;
  inicioTexto: string;
  fimTexto: string;
  duracaoHoras: number;
}

export interface ResumoDuracaoEstacao {
  chave: "Verao" | "Outono" | "Inverno" | "Primavera";
  nome: string;
  dataLabel: string;
  horasSolComVizinhos: number;
  horasSolSemVizinhos: number;
  horasRasante: number;
  horasBloqueado: number;
  horasDiurnas: number;
  intervalosComVizinhos: IntervaloSolar[];
  intervalosSemVizinhos: IntervaloSolar[];
}

export interface SugestaoBordaPredio {
  azimuteSugerido: number;
  desvioGraus: number;
  comprimentoM: number;
  distanciaM: number;
}

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export function diferencaAngularGraus(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

export function fusoHorarioBrasil(uf?: string | null, lng?: number | null): number {
  const sigla = String(uf ?? "").trim().toUpperCase();
  const lon = typeof lng === "number" && Number.isFinite(lng) ? lng : -45;
  if (sigla === "PE" && lon > -33.5) return -2;
  if (sigla === "AC") return -5;
  if (sigla === "AM") return lon < -67.5 ? -5 : -4;
  if (sigla === "RR" || sigla === "RO" || sigla === "MT" || sigla === "MS") return -4;
  return -3;
}

export function formatarMinutosHHMM(minTotal: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minTotal)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}h${String(m).padStart(2, "0")}`;
}

export function formatarDuracaoHorasBr(horas: number): string {
  if (!Number.isFinite(horas) || horas <= 0) return "0 h";
  const arred = Math.round(horas * 10) / 10;
  return `${arred.toFixed(1).replace(".", ",")} h`;
}

/** Posição solar (elevação e azimute em graus, 0°=N, 90°=L, 180°=S, 270°=O) pelo algoritmo NOAA / Meeus. */
export function calcularPosicaoSolarNOAA(params: {
  ano: number;
  mes: number;
  dia: number;
  horaCivil: number;
  lat: number;
  lng: number;
  tzOffsetHoras: number;
}): { elevacao: number; azimute: number } {
  const { ano, mes, dia, horaCivil, lat, lng, tzOffsetHoras } = params;
  const utcH = horaCivil - tzOffsetHoras;
  const ms = Date.UTC(ano, mes - 1, dia, 0, 0, 0) + utcH * 3600000;
  const jd = ms / 86400000 + 2440587.5;
  const jc = (jd - 2451545.0) / 36525.0;

  const L0 = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360;
  const M = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);
  const e = 0.016708634 - jc * (0.000042037 + 0.0000001267 * jc);
  const C =
    Math.sin(M * RAD) * (1.914602 - jc * (0.004817 + 0.000014 * jc)) +
    Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * jc) +
    Math.sin(3 * M * RAD) * 0.000289;
  const sunTrueLong = L0 + C;
  const omega = 125.04 - 1934.136 * jc;
  const appLong = sunTrueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const obliq0 =
    23 + (26 + (21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813))) / 60) / 60;
  const obliq = obliq0 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(obliq * RAD) * Math.sin(appLong * RAD)) * DEG;

  const y = Math.tan((obliq / 2) * RAD) ** 2;
  const eot =
    4 *
    DEG *
    (y * Math.sin(2 * L0 * RAD) -
      2 * e * Math.sin(M * RAD) +
      4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) -
      0.5 * y * y * Math.sin(4 * L0 * RAD) -
      1.25 * e * e * Math.sin(2 * M * RAD));

  const tst = (((horaCivil * 60 + eot + 4 * lng - 60 * tzOffsetHoras) % 1440) + 1440) % 1440;
  const ha = tst / 4 < 0 ? tst / 4 + 180 : tst / 4 - 180;

  const sinAlt = Math.max(
    -1,
    Math.min(
      1,
      Math.sin(lat * RAD) * Math.sin(decl * RAD) +
        Math.cos(lat * RAD) * Math.cos(decl * RAD) * Math.cos(ha * RAD),
    ),
  );
  const elevacao = Math.asin(sinAlt) * DEG;
  const zen = 90 - elevacao;
  const denom = Math.cos(lat * RAD) * Math.sin(zen * RAD);
  const cosAz =
    Math.abs(denom) > 1e-6
      ? Math.max(
          -1,
          Math.min(1, (Math.sin(lat * RAD) * Math.cos(zen * RAD) - Math.sin(decl * RAD)) / denom),
        )
      : 0;
  const azimute =
    ha > 0 ? (Math.acos(cosAz) * DEG + 180) % 360 : (540 - Math.acos(cosAz) * DEG) % 360;

  return { elevacao, azimute };
}

/** Ângulo de incidência 3D entre o raio solar e a normal da fachada vertical. */
export function calcularIncidenciaFachada(
  elevacao: number,
  azimuteSol: number,
  azimuteFachada: number,
): { deltaAz: number; theta3D: number; atrasDaFachada: boolean; rasante: boolean; direto: boolean } {
  const deltaAz = diferencaAngularGraus(azimuteSol, azimuteFachada);
  if (elevacao <= 0 || deltaAz >= 90) {
    return {
      deltaAz,
      theta3D: 90 + Math.max(0, deltaAz - 90),
      atrasDaFachada: deltaAz >= 90,
      rasante: false,
      direto: false,
    };
  }
  const cosTheta = Math.cos(elevacao * RAD) * Math.cos(deltaAz * RAD);
  const theta3D = Math.acos(Math.max(-1, Math.min(1, cosTheta))) * DEG;
  const direto = theta3D <= LIMITE_INCIDENCIA_VECTORX_GRAUS;
  return {
    deltaAz,
    theta3D,
    atrasDaFachada: false,
    rasante: !direto,
    direto,
  };
}

/**
 * Detecta o passo angular mediano (em graus) entre os azimutes válidos de um perfil de horizonte.
 * Retorna `2` para perfis de alta resolução (2°), `10` para perfis legados (10°), `15` para modo centro,
 * ou `null` quando não há pontos suficientes para inferir o passo.
 */
export function detectarPassoPerfil(
  perfil: PerfilHorizonteBasico[] | null | undefined,
): number | null {
  if (!Array.isArray(perfil) || perfil.length < 2) return null;
  const azSet = new Set<number>();
  for (const p of perfil) {
    if (
      p &&
      !p.referenciaNaoEncontrada &&
      !ehItemInserido(p) &&
      typeof p.azimute === "number" &&
      Number.isFinite(p.azimute) &&
      typeof p.anguloObstrucaoGraus === "number"
    ) {
      const norm = Math.round((((p.azimute % 360) + 360) % 360) * 100) / 100;
      azSet.add(norm);
    }
  }
  const ordenados = [...azSet].sort((a, b) => a - b);
  if (ordenados.length < 2) return null;

  const passos: number[] = [];
  for (let i = 1; i < ordenados.length; i++) {
    const d = ordenados[i] - ordenados[i - 1];
    if (d > 0.01 && d <= 45) passos.push(d);
  }
  const wrap = 360 - ordenados[ordenados.length - 1] + ordenados[0];
  if (wrap > 0.01 && wrap <= 45) passos.push(wrap);
  if (passos.length === 0) return null;

  passos.sort((a, b) => a - b);
  const meio = Math.floor(passos.length / 2);
  const mediana =
    passos.length % 2 === 1
      ? passos[meio]
      : (passos[meio - 1] + passos[meio]) / 2;
  return Math.round(mediana * 10) / 10;
}

/**
 * Janela angular (± graus) usada para consultar o perfil de horizonte sem perder
 * obstáculos estreitos nem inflar a sombra de vizinhos em perfis de alta resolução.
 * - Perfis com passo <= 2,5° (nova leitura a cada 2°): ±1,5°
 * - Perfis legados com passo de 10° (ou superior): ±8,5° (comportamento preservado)
 */
export function janelaAngularDoPerfil(
  perfil: PerfilHorizonteBasico[] | null | undefined,
): number {
  const passo = detectarPassoPerfil(perfil);
  if (passo == null) return 8.5;
  if (passo <= 2.5) return 1.5;
  return Math.max(1.5, Math.min(8.5, Math.round(passo * 0.85 * 10) / 10));
}

export function encontrarPontoBloqueador(
  azimuteSol: number,
  elevacaoSol: number,
  perfil: PerfilHorizonteBasico[] | null | undefined,
  alturaJanelaM?: number | null,
  alturaBaseM?: number | null,
  janelaGraus?: number,
): PerfilHorizonteBasico | null {
  if (!perfil || perfil.length === 0) return null;
  // O mapa vale na janela angular do passo; o item inserido, só na largura que ele tem
  const candidatos = perfil.map((p) => p?.semInserido ?? p).filter(
    (p) =>
      p &&
      !p.referenciaNaoEncontrada &&
      typeof p.azimute === "number" &&
      typeof p.anguloObstrucaoGraus === "number",
  );
  if (candidatos.length === 0) return null;

  const janela = typeof janelaGraus === "number" ? janelaGraus : janelaAngularDoPerfil(perfil);
  const comDiff = candidatos.map((p) => ({
    p,
    diff: diferencaAngularGraus(p.azimute as number, azimuteSol),
  }));
  const relevantes = comDiff.filter((x) => x.diff <= (x.p.meiaLarguraGraus ?? janela));
  if (relevantes.length === 0) return null;

  let maxAng = 0;
  let bloqueador: PerfilHorizonteBasico | null = null;
  const ajustarAltura =
    typeof alturaJanelaM === "number" &&
    typeof alturaBaseM === "number" &&
    Number.isFinite(alturaJanelaM) &&
    Number.isFinite(alturaBaseM) &&
    Math.abs(alturaJanelaM - alturaBaseM) >= 0.25;

  for (const { p } of relevantes) {
    let ang = Math.max(
      0,
      Number(p.anguloComVegetacaoGraus ?? p.anguloObstrucaoGraus ?? 0),
    );
    if (ajustarAltura) {
      const dist = Number(p.distanciaObstaculoMetros) || 0;
      const altObst = Number(p.alturaObstaculoAcimaDoSoloMetros);
      if (dist > 0 && Number.isFinite(altObst)) {
        const diffH = altObst - (alturaJanelaM as number);
        ang = diffH > 0 ? Math.atan(diffH / dist) * DEG : 0;
      } else if (dist > 0 && ang > 0) {
        const altEst = (alturaBaseM as number) + Math.tan(ang * RAD) * dist;
        const diffH = altEst - (alturaJanelaM as number);
        ang = diffH > 0 ? Math.atan(diffH / dist) * DEG : 0;
      }
    }
    if (ang > maxAng) {
      maxAng = ang;
      bloqueador = p;
    }
  }

  return elevacaoSol <= maxAng ? bloqueador : null;
}

export function obstruidoPeloPerfil(
  azimuteSol: number,
  elevacaoSol: number,
  perfil: PerfilHorizonteBasico[] | null | undefined,
  alturaJanelaM?: number | null,
  alturaBaseM?: number | null,
): boolean {
  return (
    encontrarPontoBloqueador(azimuteSol, elevacaoSol, perfil, alturaJanelaM, alturaBaseM) !== null
  );
}

const DATAS_CHAVE: Array<{
  chave: ResumoDuracaoEstacao["chave"];
  nome: string;
  dataLabel: string;
  mes: number;
  dia: number;
}> = [
  { chave: "Verao", nome: "Verão", dataLabel: "21/dez", mes: 12, dia: 21 },
  { chave: "Outono", nome: "Outono", dataLabel: "20/mar", mes: 3, dia: 20 },
  { chave: "Inverno", nome: "Inverno", dataLabel: "21/jun", mes: 6, dia: 21 },
  { chave: "Primavera", nome: "Primavera", dataLabel: "22/set", mes: 9, dia: 22 },
];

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

/**
 * Integra a duração diária de sol direto nas 4 datas-chave (solstícios e equinócios)
 * em intervalos de 10 minutos (padrão) ou 1 minuto, com e sem obstrução de vizinhos (DSM).
 */
export function calcularDuracaoSolarEstacoes(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  alturaJanelaM?: number | null;
  alturaBaseM?: number | null;
  passoMin?: number;
  ano?: number;
}): Record<ResumoDuracaoEstacao["chave"], ResumoDuracaoEstacao> | null {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte, alturaJanelaM, alturaBaseM } = params;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(azimuteFachada)) {
    return null;
  }
  const passoMin = params.passoMin ?? 1;
  const ano = params.ano ?? 2026;
  const tzOffsetHoras = fusoHorarioBrasil(uf, lng);
  const dtHoras = passoMin / 60;

  const saida = {} as Record<ResumoDuracaoEstacao["chave"], ResumoDuracaoEstacao>;

  for (const data of DATAS_CHAVE) {
    let horasSolSem = 0;
    let horasSolCom = 0;
    let horasRasante = 0;
    let horasBloqueado = 0;
    let horasDiurnas = 0;
    const minSem: number[] = [];
    const minCom: number[] = [];

    for (let min = 0; min < 1440; min += passoMin) {
      // Ponto médio do intervalo [min, min + passoMin]
      const horaMeio = (min + passoMin / 2) / 60;
      const pos = calcularPosicaoSolarNOAA({
        ano,
        mes: data.mes,
        dia: data.dia,
        horaCivil: horaMeio,
        lat,
        lng,
        tzOffsetHoras,
      });
      if (pos.elevacao <= 0) continue;
      horasDiurnas += dtHoras;

      const inc = calcularIncidenciaFachada(pos.elevacao, pos.azimute, azimuteFachada);
      if (inc.rasante) {
        horasRasante += dtHoras;
        continue;
      }
      if (!inc.direto) continue;

      horasSolSem += dtHoras;
      minSem.push(min);

      const bloq = obstruidoPeloPerfil(
        pos.azimute,
        pos.elevacao,
        perfilHorizonte,
        alturaJanelaM,
        alturaBaseM,
      );
      if (bloq) {
        horasBloqueado += dtHoras;
      } else {
        horasSolCom += dtHoras;
        minCom.push(min);
      }
    }

    saida[data.chave] = {
      chave: data.chave,
      nome: data.nome,
      dataLabel: data.dataLabel,
      horasSolComVizinhos: Math.round(horasSolCom * 100) / 100,
      horasSolSemVizinhos: Math.round(horasSolSem * 100) / 100,
      horasRasante: Math.round(horasRasante * 100) / 100,
      horasBloqueado: Math.round(horasBloqueado * 100) / 100,
      horasDiurnas: Math.round(horasDiurnas * 100) / 100,
      intervalosComVizinhos: agruparIntervalos(minCom, passoMin),
      intervalosSemVizinhos: agruparIntervalos(minSem, passoMin),
    };
  }

  return saida;
}

/**
 * Inspeciona o polígono do prédio (`poligonoXY`, em metros relativos ao observador em (0,0))
 * e sugere o azimute da borda principal mais próxima que combina com o azimute nominal informado.
 * Nunca substitui automaticamente sem confirmação do usuário.
 */
export function sugerirBordaRealDoPoligono(
  poligonoXY: number[][] | null | undefined,
  azimuteAtual: number,
  desvioMinimoGraus = 5,
): SugestaoBordaPredio | null {
  if (!Array.isArray(poligonoXY) || poligonoXY.length < 3 || !Number.isFinite(azimuteAtual)) {
    return null;
  }

  // Área com sinal para saber orientação do polígono (horário vs anti-horário)
  let area2 = 0;
  for (let i = 0; i < poligonoXY.length; i++) {
    const [x1, y1] = poligonoXY[i];
    const [x2, y2] = poligonoXY[(i + 1) % poligonoXY.length];
    area2 += x1 * y2 - x2 * y1;
  }
  const ccw = area2 > 0;

  let melhor: SugestaoBordaPredio | null = null;
  let melhorScore = Infinity;

  for (let i = 0; i < poligonoXY.length; i++) {
    const [x1, y1] = poligonoXY[i];
    const [x2, y2] = poligonoXY[(i + 1) % poligonoXY.length];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) continue; // ignora chanfros / reentrâncias pequenas

    // Normal externa da aresta (em coordenadas x=Leste, y=Norte)
    const nx = ccw ? dy / len : -dy / len;
    const ny = ccw ? -dx / len : dx / len;
    const azNormal = ((Math.atan2(nx, ny) * DEG) + 360) % 360;

    // Distância do ponto do observador (0,0) ao segmento
    const t = Math.max(0, Math.min(1, (-x1 * dx - y1 * dy) / (len * len)));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    const dist = Math.hypot(px, py);

    const desvio = diferencaAngularGraus(azNormal, azimuteAtual);
    if (desvio > 35 || dist > 25) continue;

    // Prefere borda mais próxima do observador e mais longa
    const score = dist - Math.min(len, 60) * 0.08;
    if (score < melhorScore) {
      melhorScore = score;
      melhor = {
        azimuteSugerido: Math.round(azNormal * 10) / 10,
        desvioGraus: Math.round(desvio * 10) / 10,
        comprimentoM: Math.round(len * 10) / 10,
        distanciaM: Math.round(dist * 10) / 10,
      };
    }
  }

  if (!melhor || melhor.desvioGraus < desvioMinimoGraus) return null;
  return melhor;
}

/**
 * "Leste" escolhido no botão vale 90°, mas a parede quase nunca aponta exatamente para lá.
 * Devolve a parede detectada (a mais comprida) que olha para esse lado, se houver.
 */
export function paredeDaFachadaEscolhida<T extends { azimute: number; comprimentoMetros?: number }>(
  paredes: T[] | null | undefined,
  azimuteNominal: number,
): T | null {
  return (paredes ?? [])
    .filter((p) => Number.isFinite(p?.azimute) && diferencaAngularGraus(p.azimute, azimuteNominal) < 45)
    .reduce<T | null>(
      (m, p) => (!m || (p.comprimentoMetros ?? 0) > (m.comprimentoMetros ?? 0) ? p : m),
      null,
    );
}

export type OrigemObstaculoCodigo = "proprio_predio" | "vizinho" | "nao_identificado";

export interface OrigemObstaculo {
  codigo: OrigemObstaculoCodigo;
  rotulo: "Próprio prédio ou conjunto" | "Vizinho" | "Não identificado";
}

export function areaPoligonoM2(poligonoXY: number[][] | null | undefined): number | null {
  if (!Array.isArray(poligonoXY) || poligonoXY.length < 3) return null;
  let soma = 0;
  for (let i = 0; i < poligonoXY.length; i++) {
    const a = poligonoXY[i];
    const b = poligonoXY[(i + 1) % poligonoXY.length];
    if (!Array.isArray(a) || !Array.isArray(b)) return null;
    const x1 = Number(a[0]);
    const y1 = Number(a[1]);
    const x2 = Number(b[0]);
    const y2 = Number(b[1]);
    if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
    soma += x1 * y2 - x2 * y1;
  }
  const area = Math.abs(soma) / 2;
  return Number.isFinite(area) && area > 0 ? Math.round(area) : null;
}

function distanciaPontoSegmento(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Verifica se um ponto (x, y) em metros está dentro ou na borda (tolerância) de poligonoXY. */
export function pontoDentroDoPoligono(
  ponto: { x?: number | null; y?: number | null } | null | undefined,
  poligonoXY: number[][] | null | undefined,
  toleranciaM = 1.5,
): boolean {
  if (
    !ponto ||
    typeof ponto.x !== "number" ||
    typeof ponto.y !== "number" ||
    !Number.isFinite(ponto.x) ||
    !Number.isFinite(ponto.y) ||
    !Array.isArray(poligonoXY) ||
    poligonoXY.length < 3
  ) {
    return false;
  }

  const px = ponto.x;
  const py = ponto.y;
  let dentro = false;

  for (let i = 0, j = poligonoXY.length - 1; i < poligonoXY.length; j = i++) {
    const xi = Number(poligonoXY[i][0]);
    const yi = Number(poligonoXY[i][1]);
    const xj = Number(poligonoXY[j][0]);
    const yj = Number(poligonoXY[j][1]);
    if (![xi, yi, xj, yj].every(Number.isFinite)) continue;

    if (distanciaPontoSegmento(px, py, xj, yj, xi, yi) <= toleranciaM) {
      return true;
    }

    const intersecta =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersecta) dentro = !dentro;
  }

  return dentro;
}

/** Classifica a origem do obstáculo: nunca chama de "Vizinho" o que está dentro do próprio polígono. */
export function classificarOrigemObstaculo(
  ponto: { x?: number | null; y?: number | null; mascara?: number | null } | null | undefined,
  poligonoXY: number[][] | null | undefined,
  mascara?: number | null,
): OrigemObstaculo {
  if (pontoDentroDoPoligono(ponto, poligonoXY, 1.5)) {
    return { codigo: "proprio_predio", rotulo: "Próprio prédio ou conjunto" };
  }
  const m = mascara ?? ponto?.mascara ?? null;
  if (m === 1) {
    return { codigo: "vizinho", rotulo: "Vizinho" };
  }
  return { codigo: "nao_identificado", rotulo: "Não identificado" };
}

const DIRECOES_8 = [
  "Norte",
  "Nordeste",
  "Leste",
  "Sudeste",
  "Sul",
  "Sudoeste",
  "Oeste",
  "Noroeste",
] as const;

export function direcaoCardinalDeAzimute(azimute: number): string {
  const idx = Math.round((((azimute % 360) + 360) % 360) / 45) % 8;
  return DIRECOES_8[idx];
}

export interface CoberturaAngularPerfil {
  completa: boolean;
  azimutesFaltantes: number[];
  direcoesFaltantes: string[];
  aviso: string | null;
}

/**
 * Verifica se o perfil DSM cobre todo o campo de visão frontal da fachada (±85°).
 * Evita tratar direções sem leitura como livres após girar a fachada.
 */
export function verificarCoberturaAngularPerfil(
  perfil: PerfilHorizonteBasico[] | null | undefined,
  azimuteFachada: number,
): CoberturaAngularPerfil {
  if (!Array.isArray(perfil) || !perfil.some((p) => !ehItemInserido(p)) || !Number.isFinite(azimuteFachada)) {
    return { completa: true, azimutesFaltantes: [], direcoesFaltantes: [], aviso: null };
  }
  const validos = perfil
    .filter(
      (p) =>
        p &&
        !p.referenciaNaoEncontrada &&
        !ehItemInserido(p) &&
        typeof p.azimute === "number" &&
        typeof p.anguloObstrucaoGraus === "number",
    )
    .map((p) => p.azimute as number);
  const janela = janelaAngularDoPerfil(perfil);
  const azimutesFaltantes: number[] = [];
  const direcoesSet = new Set<string>();
  for (let delta = -85; delta <= 85; delta += 5) {
    const az = (((azimuteFachada + delta) % 360) + 360) % 360;
    const coberto = validos.some((v) => diferencaAngularGraus(v, az) <= janela);
    if (!coberto) {
      const azArred = Math.round(az);
      if (!azimutesFaltantes.includes(azArred)) azimutesFaltantes.push(azArred);
      direcoesSet.add(direcaoCardinalDeAzimute(az));
    }
  }

  const direcoesFaltantes = [...direcoesSet];
  if (azimutesFaltantes.length === 0) {
    return { completa: true, azimutesFaltantes: [], direcoesFaltantes: [], aviso: null };
  }
  const listaDir = direcoesFaltantes.map((d) => d.toLowerCase()).join(", ");
  return {
    completa: false,
    azimutesFaltantes,
    direcoesFaltantes,
    aviso: `Parte do campo de visão não tem leitura de obstáculos (direções sem leitura, no todo ou em parte: ${listaDir}). O cálculo não vê o que há ali, então a janela pode receber menos sol do que o mostrado.`,
  };
}

export interface SolSemLeituraEstacao {
  chave: ResumoDuracaoEstacao["chave"];
  nome: string;
  horas: number;
  intervalos: IntervaloSolar[];
}

/**
 * Horas de sol direto (4 datas-chave) que vêm de direções SEM leitura de obstáculos.
 * Elas entram na conta como sol livre, mas ninguém mediu o que há ali: o relatório precisa avisar.
 * Não altera a duração calculada.
 */
export function calcularSolSemLeitura(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  ano?: number;
}): SolSemLeituraEstacao[] {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte } = params;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !Number.isFinite(azimuteFachada) ||
    !Array.isArray(perfilHorizonte) ||
    !perfilHorizonte.some((p) => !ehItemInserido(p))
  ) {
    return [];
  }
  const ano = params.ano ?? 2026;
  const tz = fusoHorarioBrasil(uf, lng);
  const janela = janelaAngularDoPerfil(perfilHorizonte);
  const lidos = perfilHorizonte
    .filter(
      (p) =>
        p &&
        !p.referenciaNaoEncontrada &&
        !ehItemInserido(p) &&
        typeof p.azimute === "number" &&
        typeof p.anguloObstrucaoGraus === "number",
    )
    .map((p) => p.azimute as number);

  return DATAS_CHAVE.map((data) => {
    const minutos: number[] = [];
    for (let min = 0; min < 24 * 60; min++) {
      const { elevacao, azimute } = calcularPosicaoSolarNOAA({
        ano,
        mes: data.mes,
        dia: data.dia,
        horaCivil: (min + 0.5) / 60,
        lat,
        lng,
        tzOffsetHoras: tz,
      });
      if (elevacao <= 0) continue;
      if (!calcularIncidenciaFachada(elevacao, azimute, azimuteFachada).direto) continue;
      if (lidos.some((az) => diferencaAngularGraus(az, azimute) <= janela)) continue;
      minutos.push(min);
    }
    return {
      chave: data.chave,
      nome: data.nome,
      horas: Math.round((minutos.length / 60) * 100) / 100,
      intervalos: agruparIntervalos(minutos, 1),
    };
  });
}

export interface EfeitoObstaculoPerto {
  /** Direções em que o obstáculo perto tapa o sol na estação mais afetada */
  direcoes: string[];
  distanciaMinM: number;
  estacao: string;
  horasCom: number;
  horasSem: number;
}

/** Obstáculo a menos disso pode ser muro, árvore ou parte do próprio imóvel */
export const DISTANCIA_OBSTACULO_PERTO_M = 5;

/**
 * Quanto o resultado depende de obstáculos colados à janela: refaz a conta sem eles.
 * Só devolve algo quando a diferença passa de 1 hora por dia em alguma estação.
 */
export function calcularEfeitoObstaculoPerto(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
}): EfeitoObstaculoPerto | null {
  // Só o que o mapa mostra: o item inserido foi a própria pessoa que pôs
  const perfil = (Array.isArray(params.perfilHorizonte) ? params.perfilHorizonte : []).map(
    (p) => p?.semInserido ?? p,
  );
  const perto = (p: PerfilHorizonteBasico) => {
    if (ehItemInserido(p)) return false;
    const d = Number(p?.distanciaObstaculoMetros);
    return d > 0 && d < DISTANCIA_OBSTACULO_PERTO_M && Number(p.anguloObstrucaoGraus) > 0;
  };
  if (!perfil.some(perto)) return null;
  const com = calcularDuracaoSolarEstacoes({ ...params, passoMin: 1 });
  const sem = calcularDuracaoSolarEstacoes({
    ...params,
    perfilHorizonte: perfil.map((p) =>
      perto(p) ? { ...p, anguloObstrucaoGraus: 0, anguloComVegetacaoGraus: 0 } : p,
    ),
    passoMin: 1,
  });
  if (!com || !sem) return null;
  const pior = DATAS_CHAVE.map(({ chave, nome }) => ({
    nome,
    com: com[chave].horasSolComVizinhos,
    sem: sem[chave].horasSolComVizinhos,
  })).reduce((m, e) => (e.sem - e.com > m.sem - m.com ? e : m));
  if (pior.sem - pior.com < 1) return null;
  const perdas = calcularPerdaPorSetor({ ...params, passoMin: 1 });
  const pontos = perfil.filter(perto).map((p) => ({
    direcao: direcaoCardinalDeAzimute(Number(p.azimute)),
    d: Number(p.distanciaObstaculoMetros),
  }));
  const pesam = pontos.filter(
    (p) => (perdas[p.direcao]?.porEstacao[pior.nome.toLowerCase()] ?? 0) >= 30,
  );
  const usados = pesam.length ? pesam : pontos;
  return {
    direcoes: [...new Set(usados.map((p) => p.direcao))],
    distanciaMinM: Math.min(...usados.map((p) => p.d)),
    estacao: pior.nome,
    horasCom: pior.com,
    horasSem: pior.sem,
  };
}

export interface PerdaSolarSetor {
  direcao: string;
  totalMinutos: number;
  porEstacao: Record<string, number>;
}

/**
 * Calcula quantos minutos de sol direto cada setor cardinal/intercardinal bloqueia
 * nas 4 datas-chave (passo de 1 min), garantindo coerência entre a duração e a tabela do entorno.
 */
export function calcularPerdaPorSetor(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  alturaJanelaM?: number | null;
  alturaBaseM?: number | null;
  passoMin?: number;
  ano?: number;
}): Record<string, PerdaSolarSetor> {
  const { lat, lng, uf, azimuteFachada, perfilHorizonte, alturaJanelaM, alturaBaseM } = params;
  const saida: Record<string, PerdaSolarSetor> = {};
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !Number.isFinite(azimuteFachada) ||
    !Array.isArray(perfilHorizonte) ||
    perfilHorizonte.length === 0
  ) {
    return saida;
  }

  const passoMin = params.passoMin ?? 1;
  const ano = params.ano ?? 2026;
  const tz = fusoHorarioBrasil(uf, lng);

  for (const data of DATAS_CHAVE) {
    for (let min = 0; min < 24 * 60; min += passoMin) {
      const horaCivil = (min + passoMin / 2) / 60;
      const { elevacao, azimute } = calcularPosicaoSolarNOAA({
        ano,
        mes: data.mes,
        dia: data.dia,
        horaCivil,
        lat,
        lng,
        tzOffsetHoras: tz,
      });
      if (elevacao <= 0) continue;
      const inc = calcularIncidenciaFachada(elevacao, azimute, azimuteFachada);
      if (!inc.direto) continue;
      const bloqueador = encontrarPontoBloqueador(
        azimute,
        elevacao,
        perfilHorizonte,
        alturaJanelaM,
        alturaBaseM,
      );
      if (bloqueador && typeof bloqueador.azimute === "number") {
        const dir = direcaoCardinalDeAzimute(bloqueador.azimute);
        if (!saida[dir]) {
          saida[dir] = { direcao: dir, totalMinutos: 0, porEstacao: {} };
        }
        saida[dir].totalMinutos += passoMin;
        saida[dir].porEstacao[data.nome.toLowerCase()] =
          (saida[dir].porEstacao[data.nome.toLowerCase()] ?? 0) + passoMin;
      }
    }
  }

  return saida;
}

export type PeriodoSolVerao = "manhãs" | "tardes" | "manhãs e fins de tarde";

export interface DescricaoSolSulVerao {
  periodo: PeriodoSolVerao;
  emPeriodo: string; // "nas manhãs" | "nas tardes" | "nas manhãs e fins de tarde"
  fraseEquinocios: string;
  fraseInverno: string;
  resumoCurto: string;
  resumoCompleto: string;
}

/**
 * Classifica o comportamento solar de uma fachada do grupo Sul (150°–210°) a partir das
 * durações e intervalos reais calculados (já com obstáculos), evitando assumir "manhãs"
 * ou "quase nenhum nos equinócios" de forma fixa.
 */
export function descreverSolSulVerao(
  duracoes: Record<ResumoDuracaoEstacao["chave"], ResumoDuracaoEstacao>,
): DescricaoSolSulVerao {
  const verao = duracoes.Verao;
  const durVerao = verao.horasSolComVizinhos;
  const durOutono = duracoes.Outono.horasSolComVizinhos;
  const durPrimavera = duracoes.Primavera.horasSolComVizinhos;
  const durInverno = duracoes.Inverno.horasSolComVizinhos;

  // Meio-dia de corte (12h30 civil ≈ meio-dia solar médio no Brasil)
  const corteMin = 12 * 60 + 30;
  let minAntes = 0;
  let minDepois = 0;
  for (const iv of verao.intervalosComVizinhos) {
    if (iv.inicioMin < corteMin) {
      minAntes += Math.min(iv.fimMin, corteMin) - iv.inicioMin;
    }
    if (iv.fimMin > corteMin) {
      minDepois += iv.fimMin - Math.max(iv.inicioMin, corteMin);
    }
  }
  const totalMin = minAntes + minDepois;
  const periodo: PeriodoSolVerao =
    totalMin <= 0
      ? "manhãs e fins de tarde"
      : minAntes / totalMin >= 0.75
        ? "manhãs"
        : minDepois / totalMin >= 0.75
          ? "tardes"
          : "manhãs e fins de tarde";

  const emPeriodo =
    periodo === "manhãs"
      ? "nas manhãs"
      : periodo === "tardes"
        ? "nas tardes"
        : "nas manhãs e fins de tarde";

  const minEq = Math.min(durOutono, durPrimavera);
  const maxEq = Math.max(durOutono, durPrimavera);
  const fmt = (h: number) => formatarDuracaoHorasBr(h);
  const fraseEquinocios =
    maxEq < 0.05
      ? "nenhum nos equinócios"
      : maxEq < 0.5
        ? `quase nenhum nos equinócios (${fmt(maxEq)})`
        : Math.abs(Math.round(durOutono * 10) - Math.round(durPrimavera * 10)) >= 2
          ? `cerca de ${minEq.toFixed(1).replace(".", ",")} a ${fmt(maxEq)} nos equinócios`
          : `cerca de ${fmt(maxEq)} nos equinócios`;

  const fraseInverno =
    durInverno < 0.05
      ? "nenhum no inverno"
      : durInverno < 0.5
        ? `quase nenhum no inverno (${fmt(durInverno)})`
        : `cerca de ${fmt(durInverno)} no inverno`;

  return {
    periodo,
    emPeriodo,
    fraseEquinocios,
    fraseInverno,
    resumoCurto: `Sol direto ${emPeriodo} de verão; ${fraseEquinocios} e ${fraseInverno}.`,
    resumoCompleto: `Sol direto ${emPeriodo} de verão (cerca de ${fmt(durVerao)}), ${fraseEquinocios} e ${fraseInverno}.`,
  };
}

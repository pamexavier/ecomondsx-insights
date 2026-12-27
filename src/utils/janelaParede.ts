/**
 * Ponto da janela na parede analisada.
 *
 * O serviço de relevo lê o entorno no ponto da parede mais perto do pino, então pôr o pino na
 * janela já dá o resultado dela. Aqui a pessoa também pode marcar a janela ao longo da parede, e o
 * entorno é relido nesse ponto a cada 2°. Com algo alto quase encostado, 1 ou 2 m mudam horas de sol.
 *
 * Sistema local: x = Leste (m), y = Norte (m), origem no pino do imóvel.
 */
import { fechoConvexo, type Modelo3DDsm } from "@/utils/entornoMaquete";
import { criarAmostrador, distanciaAoAnel, type RemocaoEntorno } from "@/utils/remocoesEntorno";
import {
  areaPoligonoM2,
  calcularDuracaoSolarEstacoes,
  calcularIncidenciaFachada,
  diferencaAngularGraus,
  direcaoCardinalDeAzimute,
  formatarMinutosHHMM,
  obstruidoPeloPerfil,
  pontoDentroDoPoligono,
} from "@/utils/duracaoSolar";

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/** Folga entre o pino e o contorno: mapa e satélite costumam ficar desalinhados por cerca de 1 m. */
const PINO_NA_PAREDE_M = 1.5;
export const PASSO_AZIMUTE_GRAUS = 2;
const PASSO_RAIO_M = 0.5;
const DIST_MAX_M = 80;
/** Até onde a falta de medida ainda esconde um obstáculo importante. */
const DIST_SEM_DADO_M = 40;
/** Diferença, em horas por dia, a partir da qual a faixa ao longo da parede é avisada. */
export const LIMITE_VARIACAO_H = 1;
const OBSTACULO_PERTO_M = 5;

export interface ParedeFachada {
  a: [number, number];
  b: [number, number];
  comprimentoM: number;
  azimute: number;
  /** Lado de cada ponta, para a pessoa se localizar (ex.: "Sul" e "Norte"). */
  ladoA: string;
  ladoB: string;
}

/** Parede do contorno que corresponde à fachada: a mais alinhada, longa e perto do ponto do serviço. */
export function paredeDaFachada(
  poligonoXY: number[][] | null | undefined,
  azimuteFachada: number | null | undefined,
  observador?: { x: number; y: number } | null,
): ParedeFachada | null {
  if (!areaPoligonoM2(poligonoXY) || typeof azimuteFachada !== "number") return null;
  const pol = poligonoXY!.map(([x, y]) => [Number(x), Number(y)] as [number, number]);
  let area2 = 0;
  pol.forEach(([x1, y1], i) => {
    const [x2, y2] = pol[(i + 1) % pol.length];
    area2 += x1 * y2 - x2 * y1;
  });
  const sinal = area2 > 0 ? 1 : -1;

  let melhor: ParedeFachada | null = null;
  let melhorNota = -Infinity;
  pol.forEach((a, i) => {
    const b = pol[(i + 1) % pol.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const comp = Math.hypot(dx, dy);
    if (comp < 2.2) return;
    const azimute = (Math.atan2(sinal * dy, -sinal * dx) * DEG + 360) % 360;
    const dif = diferencaAngularGraus(azimute, azimuteFachada);
    if (dif > 30) return;
    const dist = observador ? distanciaAoAnel(observador.x, observador.y, [a, b]) : 0;
    const nota = Math.min(comp, 18) / 18 - dif / 30 - dist * 0.2;
    if (nota <= melhorNota) return;
    melhorNota = nota;
    const rumo = (Math.atan2(dx, dy) * DEG + 360) % 360;
    melhor = {
      a,
      b,
      comprimentoM: comp,
      azimute,
      ladoA: direcaoCardinalDeAzimute(rumo + 180),
      ladoB: direcaoCardinalDeAzimute(rumo),
    };
  });
  return melhor;
}

export interface ParametrosJanela {
  modelo3D: Modelo3DDsm | null | undefined;
  poligonoXY: number[][] | null | undefined;
  parede: ParedeFachada;
  azimuteFachada: number;
  alturaJanelaM: number;
}

export interface LeituraNaJanela {
  observador: { x: number; y: number };
  perfil: any[];
}

/** Lê o entorno a cada 2° a partir de um ponto da parede (0 = ponta A, 1 = ponta B). */
export function lerEntornoNaJanela(p: ParametrosJanela, posicao: number): LeituraNaJanela | null {
  const amostrar = criarAmostrador(p.modelo3D);
  const pol = p.poligonoXY;
  if (!amostrar || !pol) return null;
  const t = Math.max(0, Math.min(1, posicao));
  const { a, b } = p.parede;
  const px = a[0] + t * (b[0] - a[0]);
  const py = a[1] + t * (b[1] - a[1]);
  const nx = Math.sin(p.parede.azimute * RAD);
  const ny = Math.cos(p.parede.azimute * RAD);

  // O telhado passa da parede (beiral): sai dele antes de olhar para fora
  let beiral = 0;
  for (let d = 0; d <= 3; d += 0.25) {
    if (amostrar(px + nx * d, py + ny * d)?.mascara === 1) beiral = d;
  }
  if (beiral >= 3) beiral = 0; // telhado contínuo: é vizinho colado, não beiral
  const ox = px + nx * (beiral + PASSO_RAIO_M);
  const oy = py + ny * (beiral + PASSO_RAIO_M);

  const perfil: any[] = [];
  for (let delta = -90; delta <= 90; delta += PASSO_AZIMUTE_GRAUS) {
    const azimute = Math.round(((((p.azimuteFachada + delta) % 360) + 360) % 360) * 10) / 10;
    const dx = Math.sin(azimute * RAD);
    const dy = Math.cos(azimute * RAD);
    let maior = 0;
    let semDado = 0;
    let total = 0;
    let achado: { x: number; y: number; d: number; h: number; mascara?: number } | null = null;
    for (let d = PASSO_RAIO_M; d <= DIST_MAX_M; d += PASSO_RAIO_M) {
      const x = ox + dx * d;
      const y = oy + dy * d;
      const am = amostrar(x, y);
      if (d <= DIST_SEM_DADO_M) {
        total++;
        if (!am) semDado++;
      }
      if (!am || am.h <= p.alturaJanelaM) continue;
      const avanco = (x - px) * nx + (y - py) * ny - beiral;
      if (avanco <= 0.85) continue;
      if (avanco <= 1.8 && distanciaAoAnel(x, y, pol) <= beiral + 1) continue; // beiral do próprio imóvel
      const ang = Math.atan2(am.h - p.alturaJanelaM, d) * DEG;
      if (ang > maior) {
        maior = ang;
        achado = { x, y, d, h: am.h, mascara: am.mascara };
      }
    }
    if (maior === 0 && semDado > total / 2) {
      perfil.push({
        azimute,
        anguloObstrucaoGraus: null,
        distanciaObstaculoMetros: null,
        alturaObstaculoAcimaDoSoloMetros: null,
        ponto: null,
        aviso: "sem medida de altura nesta direção",
      });
      continue;
    }
    perfil.push({
      azimute,
      anguloObstrucaoGraus: Math.round(maior * 10) / 10,
      // Achou algo perto, mas não há medida do que vem atrás
      ...(semDado > total / 2 ? { medidaIncompleta: true } : {}),
      distanciaObstaculoMetros: achado ? Math.round(achado.d * 10) / 10 : null,
      alturaObstaculoAcimaDoSoloMetros: achado ? Math.round(achado.h * 10) / 10 : null,
      ponto: achado
        ? {
            x: Math.round(achado.x * 10) / 10,
            y: Math.round(achado.y * 10) / 10,
            ...(achado.mascara === undefined ? {} : { mascara: achado.mascara }),
          }
        : null,
    });
  }
  return { observador: { x: ox, y: oy }, perfil };
}

export interface PinoNaParede {
  /** Posição do pino ao longo da parede (0 = ponta A, 1 = ponta B). */
  posicao: number;
  /** O pino está sobre a parede, então deve ter sido posto na janela de propósito. */
  naParede: boolean;
}

/** Projeta o pino (origem do sistema local) na parede. */
export function pinoNaParede(parede: ParedeFachada): PinoNaParede {
  const { a, b, comprimentoM } = parede;
  const ux = (b[0] - a[0]) / comprimentoM;
  const uy = (b[1] - a[1]) / comprimentoM;
  const ao = -a[0] * ux - a[1] * uy;
  const afastado = Math.abs(a[0] * uy - a[1] * ux);
  return {
    posicao: Math.max(0.05, Math.min(0.95, ao / comprimentoM)),
    naParede: afastado <= PINO_NA_PAREDE_M && ao >= 0 && ao <= comprimentoM,
  };
}

const ESTACOES = ["Verao", "Outono", "Inverno", "Primavera"] as const;
const NOMES = { Verao: "verão", Outono: "outono", Inverno: "inverno", Primavera: "primavera" };
export type ChaveEstacao = (typeof ESTACOES)[number];

export interface FaixaEstacao {
  chave: ChaveEstacao;
  nome: string;
  minHoras: number;
  maxHoras: number;
  /** Primeira e última hora com sol em algum ponto da parede. */
  inicioTexto: string | null;
  fimTexto: string | null;
  variaMuito: boolean;
}

/** Compara o sol em cinco pontos da parede. `transformar` aplica retiradas e volumes inseridos. */
export function faixaDeSolNaParede(
  p: ParametrosJanela & { lat: number; lng: number; uf?: string | null },
  transformar: (leitura: LeituraNaJanela) => any[] = (l) => l.perfil,
): FaixaEstacao[] | null {
  const resultados: NonNullable<ReturnType<typeof calcularDuracaoSolarEstacoes>>[] = [];
  for (const posicao of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const leitura = lerEntornoNaJanela(p, posicao);
    if (!leitura) return null;
    const dur = calcularDuracaoSolarEstacoes({
      lat: p.lat,
      lng: p.lng,
      uf: p.uf,
      azimuteFachada: p.azimuteFachada,
      perfilHorizonte: transformar(leitura),
      passoMin: 5,
    });
    if (!dur) return null;
    resultados.push(dur);
  }
  return ESTACOES.map((chave) => {
    const horas = resultados.map((r) => r[chave].horasSolComVizinhos);
    const ivs = resultados
      .flatMap((r) => r[chave].intervalosComVizinhos)
      .filter((i) => i.fimMin - i.inicioMin >= 10);
    const minHoras = Math.min(...horas);
    const maxHoras = Math.max(...horas);
    return {
      chave,
      nome: NOMES[chave],
      minHoras,
      maxHoras,
      inicioTexto: ivs.length
        ? formatarMinutosHHMM(Math.min(...ivs.map((i) => i.inicioMin)))
        : null,
      fimTexto: ivs.length ? formatarMinutosHHMM(Math.max(...ivs.map((i) => i.fimMin))) : null,
      variaMuito: maxHoras - minHoras >= LIMITE_VARIACAO_H,
    };
  });
}

/** Refaz sol e sombra das horas do serviço com o entorno lido no ponto da janela. */
export function recalcularSolarNaJanela(
  calculo: any,
  perfil: any[],
  azimuteFachada: number,
): { calculo: any; percentual: number | null } {
  if (!calculo) return { calculo, percentual: null };
  let diurnas = 0;
  let comSol = 0;
  const novo: Record<string, any> = { ...calculo };
  for (const est of ESTACOES) {
    if (!calculo[est] || typeof calculo[est] !== "object") continue;
    novo[est] = Object.fromEntries(
      Object.entries<any>(calculo[est]).map(([hora, dado]) => {
        const elev = Number(dado?.elevacao);
        const az = Number(dado?.azimute);
        if (!(elev > 0) || !Number.isFinite(az)) return [hora, dado];
        diurnas++;
        const inc = calcularIncidenciaFachada(elev, az, azimuteFachada);
        const bloqueado = inc.direto && obstruidoPeloPerfil(az, elev, perfil);
        if (inc.direto && !bloqueado) comSol++;
        const status = !inc.direto
          ? "Sombra"
          : bloqueado
            ? "Obstruído pelo entorno"
            : elev > 30 && inc.theta3D <= 75
              ? "Pleno Sol"
              : "Meia Sombra";
        return [hora, { ...dado, status, obstruidoReal: bloqueado, incidenciaFachada: inc.direto }];
      }),
    );
  }
  return { calculo: novo, percentual: diurnas ? Math.round((comSol / diurnas) * 1000) / 10 : null };
}

export interface ObstaculoPerto {
  remocao: RemocaoEntorno;
  direcao: string;
  horasGanhas: number;
  estacaoMaisAfetada: string;
}

/**
 * Obstáculo a menos de 5 m que tira sol da janela. O mapa pode ser antigo, então a pessoa
 * confirma se ele ainda existe; a resposta "não" vira uma retirada comum da maquete.
 */
export function obstaculoPertoDaJanela(
  p: ParametrosJanela & { lat: number; lng: number; uf?: string | null },
  perfil: any[],
  recalcular: (remocao: RemocaoEntorno) => any[],
  confirmados: string[] = [],
): ObstaculoPerto | null {
  const amostrar = criarAmostrador(p.modelo3D);
  const pol = p.poligonoXY;
  if (!amostrar || !pol) return null;
  const duracao = (perfilHorizonte: any[]) =>
    calcularDuracaoSolarEstacoes({
      lat: p.lat,
      lng: p.lng,
      uf: p.uf,
      azimuteFachada: p.azimuteFachada,
      perfilHorizonte,
      passoMin: 5,
    });
  const antes = duracao(perfil);
  if (!antes) return null;

  const pertos = perfil
    .filter(
      (i) =>
        i?.ponto &&
        Number(i.distanciaObstaculoMetros) <= OBSTACULO_PERTO_M &&
        Number(i.anguloObstrucaoGraus) >= 15,
    )
    .sort((x, y) => y.anguloObstrucaoGraus - x.anguloObstrucaoGraus);

  let melhor: ObstaculoPerto | null = null;
  const vistos: number[][][] = [];
  for (const item of pertos) {
    const { x: cx, y: cy } = item.ponto;
    if (vistos.some((anel) => distanciaAoAnel(cx, cy, anel) <= 1)) continue;
    const anel = contornoDoVolume(amostrar, cx, cy, p.alturaJanelaM, pol);
    if (!anel) continue;
    vistos.push(anel.pontos);
    // Direção e distância do volume inteiro, vistas da janela, e não só do ponto mais alto
    const dist = Number(item.distanciaObstaculoMetros);
    const jx = cx - Math.sin(item.azimute * RAD) * dist;
    const jy = cy - Math.cos(item.azimute * RAD) * dist;
    const doVolume = perfil
      .filter((i) => i?.ponto && distanciaAoAnel(i.ponto.x, i.ponto.y, anel.pontos) <= 0.5)
      .map((i) => diferencaComSinal(i.azimute, p.azimuteFachada))
      .sort((m, n) => m - n);
    const meio = doVolume[Math.floor(doVolume.length / 2)] ?? 0;
    const direcao = direcaoCardinalDeAzimute(p.azimuteFachada + meio);
    const alturaM = Math.round(anel.alturaM);
    const distanciaM = Math.max(1, Math.round(distanciaAoAnel(jx, jy, anel.pontos)));
    const remocao: RemocaoEntorno = {
      id: `perto:${cx.toFixed(1)}:${cy.toFixed(1)}`,
      tipo: item.ponto.mascara === 1 ? "predio" : "arvore",
      nome: `Obstáculo de ${alturaM} m, a ${distanciaM} m (${direcao.toLowerCase()})`,
      anel: anel.pontos as [number, number][],
      alturaM,
      distanciaM,
      ativo: true,
    };
    // A pessoa já disse que este existe: a pergunta passa para o próximo
    if (confirmados.includes(remocao.id)) continue;
    const depois = duracao(recalcular(remocao));
    if (!depois) continue;
    for (const est of ESTACOES) {
      const ganho = depois[est].horasSolComVizinhos - antes[est].horasSolComVizinhos;
      if (ganho >= 0.5 && ganho > (melhor?.horasGanhas ?? 0)) {
        melhor = { remocao, direcao, horasGanhas: ganho, estacaoMaisAfetada: NOMES[est] };
      }
    }
  }
  return melhor;
}

const diferencaComSinal = (a: number, b: number) => ((a - b + 540) % 360) - 180;

/** Junta as células vizinhas mais altas que a janela, do mesmo tipo, até 8 m do ponto. */
function contornoDoVolume(
  amostrar: NonNullable<ReturnType<typeof criarAmostrador>>,
  cx: number,
  cy: number,
  alturaJanelaM: number,
  poligono: number[][],
): { pontos: number[][]; alturaM: number } | null {
  const passo = 0.75;
  const tipo = amostrar(cx, cy)?.mascara === 1;
  const vistos = new Set<string>(["0,0"]);
  const fila: [number, number][] = [[0, 0]];
  const pts: { x: number; n: number }[] = [];
  let alturaM = 0;
  while (fila.length) {
    const [i, j] = fila.pop()!;
    const x = cx + i * passo;
    const y = cy + j * passo;
    if (Math.hypot(x - cx, y - cy) > 8) continue;
    const am = amostrar(x, y);
    if (!am || am.h <= alturaJanelaM || (am.mascara === 1) !== tipo) continue;
    if (pontoDentroDoPoligono({ x, y }, poligono, 0)) continue;
    pts.push({ x, n: y });
    if (Math.hypot(x - cx, y - cy) <= 4) alturaM = Math.max(alturaM, am.h);
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const chave = `${i + di},${j + dj}`;
      if (!vistos.has(chave)) {
        vistos.add(chave);
        fila.push([i + di, j + dj]);
      }
    }
  }
  if (!pts.length) return null;
  if (pts.length < 3) {
    return {
      pontos: [
        [cx - 1, cy - 1],
        [cx + 1, cy - 1],
        [cx + 1, cy + 1],
        [cx - 1, cy + 1],
      ],
      alturaM,
    };
  }
  return { pontos: fechoConvexo(pts).map((q) => [q.x, q.n]), alturaM };
}

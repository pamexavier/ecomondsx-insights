/**
 * Retirada de prédios e árvores que o relevo de satélite (DSM) ainda mostra, mas que já
 * não existem no local. Vale para o desenho da maquete e para o cálculo de sol e sombra.
 *
 * Sistema local: x = Leste (m), y = Norte (m), origem no pino do imóvel.
 */
import {
  decodificarElevacoesDsm,
  metrosPorGrauLon,
  M_LAT,
  pontoNoPoligono,
  type ArvoreMaquete,
  type EntornoMaquete,
  type LonLat,
  type Modelo3DDsm,
  type PredioMaquete,
} from "@/utils/entornoMaquete";
import {
  calcularIncidenciaFachada,
  encontrarPontoBloqueador,
  obstruidoPeloPerfil,
} from "@/utils/duracaoSolar";

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/** Folga em volta do contorno: mapa e satélite costumam ficar desalinhados por 1 a 2 m. */
const FOLGA_M = 1.5;
const PASSO_RAIO_M = 0.5;
const DIST_MAX_M = 80;

export interface RemocaoEntorno {
  id: string;
  tipo: "predio" | "arvore";
  nome: string;
  /** Contorno retirado, em metros locais. */
  anel: [number, number][];
  alturaM: number;
  distanciaM: number;
  ativo: boolean;
}

type ParamsPerfil = {
  modelo3D: Modelo3DDsm | null | undefined;
  alturaJanelaM: number;
  azimuteFachada?: number | null;
  poligonoImovelXY?: number[][] | null;
};

const paraPontos = (anel: number[][]) => anel.map(([x, y]) => ({ x: Number(x), n: Number(y) }));

export function distanciaAoAnel(x: number, y: number, anel: number[][]): number {
  if (pontoNoPoligono(x, y, paraPontos(anel))) return 0;
  let menor = Infinity;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [ax, ay] = anel[j];
    const [bx, by] = anel[i];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    menor = Math.min(menor, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return menor;
}

/** Retirar uma árvore não tira o telhado que está embaixo ou ao lado da copa. */
const valePara = (r: RemocaoEntorno, mascara?: number) => r.tipo !== "arvore" || mascara !== 1;

export function dentroDaRemocao(
  x: number,
  y: number,
  remocoes: RemocaoEntorno[],
  folgaM = FOLGA_M,
  mascara?: number,
): RemocaoEntorno | null {
  return (
    remocoes.find(
      (r) =>
        r.ativo &&
        r.anel.length >= 3 &&
        valePara(r, mascara) &&
        distanciaAoAnel(x, y, r.anel) <= folgaM,
    ) ?? null
  );
}

/** A retirada só é confiável com a grade do satélite: é ela que mostra o que há atrás. */
export function podeRetirarDoEntorno(modelo: Modelo3DDsm | null | undefined): boolean {
  return criarAmostrador(modelo) !== null;
}

export function criarAmostrador(modelo: Modelo3DDsm | null | undefined) {
  if (!modelo) return null;
  const W = Number(modelo.largura);
  const H = Number(modelo.altura);
  const R = Number(modelo.raioMetros) || 60;
  const passo = Number(modelo.passoMetros) || (2 * R) / (W - 1);
  if (!(W >= 16) || !(H >= 16)) return null;
  const elev = decodificarElevacoesDsm(modelo);
  if (!elev || elev.length < W * H) return null;
  const mascara =
    Array.isArray(modelo.mascaraEdificios) && modelo.mascaraEdificios.length >= W * H
      ? modelo.mascaraEdificios
      : null;
  return (x: number, y: number) => {
    const c = Math.round((x + R) / passo);
    const r = Math.round((R - y) / passo);
    if (c < 0 || r < 0 || c >= W || r >= H) return null;
    const h = elev[r * W + c];
    return Number.isFinite(h) ? { h, mascara: mascara?.[r * W + c] } : null;
  };
}

/**
 * Refaz o horizonte só nas direções em que o obstáculo principal foi retirado: relança o raio
 * na grade do satélite ignorando a área retirada, para achar o que passa a fazer sombra.
 * As outras direções ficam exatamente como vieram do serviço.
 */
export function aplicarRemocoesNoPerfil(
  perfil: any[],
  remocoes: RemocaoEntorno[],
  p: ParamsPerfil,
): any[] {
  const ativas = (remocoes || []).filter((r) => r.ativo);
  if (!ativas.length || !Array.isArray(perfil) || !perfil.length) return perfil || [];
  const amostrar = criarAmostrador(p.modelo3D);
  if (!amostrar) return perfil;

  const proprio =
    Array.isArray(p.poligonoImovelXY) && p.poligonoImovelXY.length >= 3 ? p.poligonoImovelXY : null;
  const temFachada = typeof p.azimuteFachada === "number" && Number.isFinite(p.azimuteFachada);
  const nx = temFachada ? Math.sin(p.azimuteFachada! * RAD) : 0;
  const ny = temFachada ? Math.cos(p.azimuteFachada! * RAD) : 0;

  return perfil.map((item) => {
    const az = Number(item?.azimute);
    const px = Number(item?.ponto?.x ?? NaN);
    const py = Number(item?.ponto?.y ?? NaN);
    const dist = Number(item?.distanciaObstaculoMetros ?? NaN);
    if (item?.referenciaNaoEncontrada || ![az, px, py, dist].every(Number.isFinite)) return item;
    const retirado = dentroDaRemocao(px, py, ativas, FOLGA_M, item.ponto.mascara);
    if (!retirado) return item;

    const dx = Math.sin(az * RAD);
    const dy = Math.cos(az * RAD);
    // O ponto e a distância do serviço dizem de onde o raio saiu (a janela)
    const ox = px - dx * dist;
    const oy = py - dy * dist;

    let maior = 0;
    let achado: { x: number; y: number; d: number; h: number; mascara?: number } | null = null;
    for (let d = PASSO_RAIO_M; d <= DIST_MAX_M; d += PASSO_RAIO_M) {
      const x = ox + dx * d;
      const y = oy + dy * d;
      const a = amostrar(x, y);
      if (!a || a.h <= p.alturaJanelaM) continue;
      const avanco = temFachada ? (x - ox) * nx + (y - oy) * ny : Infinity;
      if (avanco <= 0.85) continue;
      if (proprio && avanco <= 1.8 && distanciaAoAnel(x, y, proprio) <= 1) continue;
      if (!temFachada && proprio && distanciaAoAnel(x, y, proprio) <= 1) continue;
      if (dentroDaRemocao(x, y, ativas, FOLGA_M, a.mascara)) continue;
      const ang = Math.atan2(a.h - p.alturaJanelaM, d) * DEG;
      if (ang > maior) {
        maior = ang;
        achado = { x, y, d, h: a.h, mascara: a.mascara };
      }
    }

    // Retirar algo nunca pode aumentar a sombra (diferenças de amostragem da grade)
    const angulo = Math.min(maior, Number(item.anguloObstrucaoGraus) || 0);
    const {
      anguloComVegetacaoGraus: _veg,
      tipo: _tipo,
      classe: _classe,
      categoria: _categoria,
      tipoObstaculo: _tipoObstaculo,
      alturaObstaculoMetros: _cota,
      ...resto
    } = item;
    return {
      ...resto,
      anguloObstrucaoGraus: Math.round(angulo * 10) / 10,
      distanciaObstaculoMetros: achado ? Math.round(achado.d * 10) / 10 : null,
      alturaObstaculoAcimaDoSoloMetros: achado ? Math.round(achado.h * 10) / 10 : null,
      ponto: achado
        ? {
            x: Math.round(achado.x * 10) / 10,
            y: Math.round(achado.y * 10) / 10,
            ...(achado.mascara === undefined ? {} : { mascara: achado.mascara }),
          }
        : null,
      retirado: retirado.nome,
    };
  });
}

const ESTACOES = ["Verao", "Outono", "Inverno", "Primavera"] as const;

/** Devolve o sol às horas que só estavam bloqueadas pelo que foi retirado. */
export function recalcularSolarComRemocoes(
  calculo: any,
  perfilAntes: any[],
  perfilDepois: any[],
  azimuteFachada: number | null | undefined,
  percentualBase?: number | null,
): { calculo: any; horasGanhas: Record<string, number>; percentual: number | null } {
  const horasGanhas: Record<string, number> = { Verao: 0, Outono: 0, Inverno: 0, Primavera: 0 };
  const percentual =
    typeof percentualBase === "number" && Number.isFinite(percentualBase) ? percentualBase : null;
  if (!calculo || perfilAntes === perfilDepois || typeof azimuteFachada !== "number") {
    return { calculo, horasGanhas, percentual };
  }

  let diurnas = 0;
  let ganhas = 0;
  const novo: Record<string, any> = { ...calculo };
  for (const est of ESTACOES) {
    if (!calculo[est] || typeof calculo[est] !== "object") continue;
    novo[est] = Object.fromEntries(
      Object.entries<any>(calculo[est]).map(([hora, dado]) => {
        const elev = Number(dado?.elevacao);
        const az = Number(dado?.azimute);
        if (!(elev > 0) || !Number.isFinite(az)) return [hora, dado];
        diurnas++;
        const bloqueada =
          dado?.obstruidoReal === true || /obstru|vegeta/i.test(String(dado?.status ?? ""));
        if (
          !bloqueada ||
          !obstruidoPeloPerfil(az, elev, perfilAntes) ||
          obstruidoPeloPerfil(az, elev, perfilDepois)
        ) {
          return [hora, dado];
        }
        const inc = calcularIncidenciaFachada(elev, az, azimuteFachada);
        if (!inc.direto) return [hora, dado];
        ganhas++;
        horasGanhas[est]++;
        return [
          hora,
          {
            ...dado,
            status: elev > 30 && inc.theta3D <= 75 ? "Pleno Sol" : "Meia Sombra",
            obstruidoReal: false,
            incidenciaFachada: true,
          },
        ];
      }),
    );
  }
  return {
    calculo: novo,
    horasGanhas,
    percentual:
      percentual === null || !diurnas
        ? percentual
        : Math.min(100, Math.round(percentual + (ganhas / diurnas) * 100)),
  };
}

const anelLocal = (anel: LonLat[], lat: number, lng: number): [number, number][] => {
  const mLon = metrosPorGrauLon(lat);
  return anel.map(([lo, la]) => [(lo - lng) * mLon, (la - lat) * M_LAT]);
};

const centro = (anel: number[][]): [number, number] => [
  anel.reduce((s, p) => s + p[0], 0) / anel.length,
  anel.reduce((s, p) => s + p[1], 0) / anel.length,
];

/** Cria a retirada a partir do prédio ou da árvore clicada na maquete. */
export function criarRemocao(
  alvo: { tipo: "predio"; item: PredioMaquete } | { tipo: "arvore"; item: ArvoreMaquete },
  lat: number,
  lng: number,
  observador?: { x: number; y: number } | null,
): RemocaoEntorno {
  let anel: [number, number][];
  if (alvo.tipo === "predio") {
    anel = anelLocal(alvo.item.anel, lat, lng);
  } else if (alvo.item.contorno && alvo.item.contorno.length >= 3) {
    // Copa irregular: um círculo deixaria pedaços dela fazendo sombra
    anel = anelLocal(alvo.item.contorno, lat, lng);
  } else {
    const [[cx, cy]] = anelLocal([[alvo.item.lon, alvo.item.lat]], lat, lng);
    const r = Math.max(1.5, alvo.item.copaM / 2);
    anel = Array.from({ length: 16 }, (_, i) => [
      cx + r * Math.cos((i * Math.PI) / 8),
      cy + r * Math.sin((i * Math.PI) / 8),
    ]);
  }
  const ox = Number(observador?.x) || 0;
  const oy = Number(observador?.y) || 0;
  const distanciaM = Math.round(distanciaAoAnel(ox, oy, anel));
  const alturaM = Math.round(alvo.item.alturaM);
  const [cx, cy] = centro(anel);
  return {
    id: `${alvo.tipo}:${cx.toFixed(1)}:${cy.toFixed(1)}`,
    tipo: alvo.tipo,
    nome: `${alvo.tipo === "predio" ? "Prédio" : "Árvore"} de ${alturaM} m, a ${distanciaM} m`,
    anel,
    alturaM,
    distanciaM,
    ativo: true,
  };
}

/**
 * Depois de uma retirada, o que ainda faz sombra nas horas que continuam bloqueadas. Sem isso,
 * a pessoa vê a árvore sumir e as horas iguais, sem saber que há outra atrás dela.
 */
export function oQueAindaBloqueia(
  horas: { azimute: number; elevacao: number }[],
  perfil: any[] | null | undefined,
  entorno: EntornoMaquete | null,
  lat: number,
  lng: number,
  observador?: { x: number; y: number } | null,
  alturaJanelaM?: number,
  alturaBaseM?: number,
): string[] {
  const vizinhos = [
    ...(entorno?.predios ?? []).map((item) => ({ tipo: "predio" as const, item })),
    ...(entorno?.arvores ?? []).map((item) => ({ tipo: "arvore" as const, item })),
  ].map((alvo) => criarRemocao(alvo, lat, lng, observador));
  const nomes = new Set<string>();
  for (const { azimute, elevacao } of horas) {
    const item: any = encontrarPontoBloqueador(
      azimute,
      elevacao,
      perfil,
      alturaJanelaM,
      alturaBaseM,
    );
    const x = Number(item?.ponto?.x ?? NaN);
    const y = Number(item?.ponto?.y ?? NaN);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    let perto: RemocaoEntorno | null = null;
    let menor = FOLGA_M;
    for (const v of vizinhos) {
      const d = distanciaAoAnel(x, y, v.anel);
      if (d < menor) {
        menor = d;
        perto = v;
      }
    }
    nomes.add(perto?.nome ?? `Obstáculo a ${Math.round(Number(item.distanciaObstaculoMetros))} m`);
  }
  return [...nomes];
}

/** Tira do desenho o que foi retirado (pelo centro de cada volume). */
export function filtrarEntornoRetirado(
  entorno: EntornoMaquete,
  remocoes: RemocaoEntorno[],
  lat: number,
  lng: number,
): EntornoMaquete {
  const ativas = (remocoes || []).filter((r) => r.ativo);
  if (!ativas.length) return entorno;
  const retirado = (anel: number[][]) => {
    const [x, y] = centro(anel);
    return dentroDaRemocao(x, y, ativas, 0.5) !== null;
  };
  return {
    ...entorno,
    predios: entorno.predios.filter((b) => !retirado(anelLocal(b.anel, lat, lng))),
    arvores: entorno.arvores.filter((a) => !retirado(anelLocal([[a.lon, a.lat]], lat, lng))),
  };
}

/** Altura do próprio imóvel lida na grade do satélite, a partir do chão dele. */
export function alturaDoImovelNoModelo(
  modelo: Modelo3DDsm | null | undefined,
  poligonoXY: number[][] | null | undefined,
): number | null {
  if (!Array.isArray(poligonoXY) || poligonoXY.length < 3) return null;
  const amostrar = criarAmostrador(modelo);
  if (!amostrar) return null;
  const pts = paraPontos(poligonoXY);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.n);
  const alturas: number[] = [];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.75) {
    for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.75) {
      if (!pontoNoPoligono(x, y, pts)) continue;
      const a = amostrar(x, y);
      if (a) alturas.push(a.h);
    }
  }
  if (alturas.length < 8) return null;
  alturas.sort((a, b) => a - b);
  const h = alturas[Math.floor(alturas.length * 0.8)];
  return h >= 2.5 && h <= 200 ? Math.round(h * 10) / 10 : null;
}

/**
 * Desnível aproximado do chão em volta do imóvel (m). Em cada quadrado de 15 m, o ponto mais
 * baixo costuma ser rua ou quintal; a diferença entre os quadrados é a inclinação do terreno.
 */
export function desnivelDoTerreno(modelo: Modelo3DDsm | null | undefined): number | null {
  const amostrar = criarAmostrador(modelo);
  if (!amostrar) return null;
  const R = Number(modelo!.raioMetros) || 60;
  const minimos: number[] = [];
  for (let bx = -R; bx < R; bx += 15) {
    for (let by = -R; by < R; by += 15) {
      const alturas: number[] = [];
      for (let x = bx; x < bx + 15; x += 1) {
        for (let y = by; y < by + 15; y += 1) {
          const a = amostrar(x, y);
          if (a) alturas.push(a.h);
        }
      }
      if (alturas.length < 60) continue;
      alturas.sort((a, b) => a - b);
      minimos.push(alturas[Math.floor(alturas.length * 0.05)]);
    }
  }
  if (minimos.length < 9) return null;
  minimos.sort((a, b) => a - b);
  // Ignora os extremos: quadrados todos cobertos por telhado e buracos isolados
  const q = (f: number) => minimos[Math.floor((minimos.length - 1) * f)];
  return Math.round((q(0.8) - q(0.1)) * 10) / 10;
}

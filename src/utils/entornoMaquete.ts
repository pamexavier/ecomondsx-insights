/**
 * Entorno em maquete (prédios, árvores e áreas verdes) a partir do OpenStreetMap.
 *
 * Sem dependência de React nem de Cesium. Pode rodar no navegador ou em uma função
 * de servidor (a função `parseOverpass` é pura e pode ser reaproveitada no backend).
 *
 * Sistema local usado nos cálculos: x = Leste (m), n = Norte (m), origem em (lat, lng).
 */

export type LonLat = [number, number];

export type PredioMaquete = {
  id: number;
  /** Anel externo (lon, lat), sem repetir o primeiro ponto no fim. */
  anel: LonLat[];
  /** Pátios internos (buracos), quando houver. */
  furos: LonLat[][];
  alturaM: number;
  /** true quando a altura foi estimada pelo tipo da edificação. */
  estimada: boolean;
  geometriaAproximada?: boolean;
  fonteAltura: "osm" | "tipo" | "dsm" | "usuario";
  tipo: string;
};

export type ArvoreMaquete = {
  lon: number;
  lat: number;
  alturaM: number;
  copaM: number;
  ciclo: "evergreen" | "deciduous" | null;
  /** true para árvores geradas dentro de parques e matas (desenho simplificado). */
  leve: boolean;
  /** Contorno real da copa na grade do satélite, quando há. O desenho usa só centro e copaM. */
  contorno?: LonLat[];
};

export type AreaVerdeMaquete = {
  anel: LonLat[];
  tipo: "parque" | "mata";
};

export type ViaMaquete = {
  anel: LonLat[];
  tipo: string;
};

export type EntornoMaquete = {
  versao: 1;
  fonte?: "OpenStreetMap" | "DSM";
  lat: number;
  lng: number;
  raioM: number;
  geradoEm: number;
  predios: PredioMaquete[];
  arvores: ArvoreMaquete[];
  areasVerdes?: AreaVerdeMaquete[];
  vias?: ViaMaquete[];
};

export const M_LAT = 110574;
export const metrosPorGrauLon = (lat: number) =>
  111320 * Math.cos((lat * Math.PI) / 180);

type Local = { x: number; n: number };

/* ───────────────────────── Geometria auxiliar ───────────────────────── */

function limparAnelLocal(pts: Local[]): Local[] {
  const r: Local[] = [];
  for (const p of pts) {
    const ult = r[r.length - 1];
    if (!ult || Math.abs(ult.x - p.x) > 1e-6 || Math.abs(ult.n - p.n) > 1e-6) {
      r.push(p);
    }
  }
  if (r.length > 1) {
    const a = r[0];
    const b = r[r.length - 1];
    if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.n - b.n) < 1e-6) r.pop();
  }
  return r;
}

function areaLocal(pts: Local[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.n - b.x * a.n;
  }
  return Math.abs(s) / 2;
}

export function pontoNoPoligono(x: number, n: number, pts: Local[]): boolean {
  let dentro = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].n;
    const xj = pts[j].x;
    const yj = pts[j].n;
    if (yi > n !== yj > n && x < ((xj - xi) * (n - yi)) / (yj - yi) + xi) {
      dentro = !dentro;
    }
  }
  return dentro;
}

/* ───────────────────────── Alturas por tipo ───────────────────────── */

const ALTURA_TIPO: Record<string, number> = {
  house: 5,
  detached: 5,
  semidetached_house: 6,
  terrace: 6,
  bungalow: 4,
  residential: 9,
  apartments: 21,
  commercial: 12,
  retail: 8,
  office: 15,
  industrial: 9,
  warehouse: 8,
  garage: 3,
  garages: 3,
  shed: 3,
  roof: 3,
  carport: 3,
  church: 14,
  school: 8,
  hospital: 15,
  hotel: 18,
  yes: 9,
};

function numero(v: unknown): number | null {
  if (v === undefined || v === null) return null;
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function alturaDoPredio(tags: Record<string, string>): {
  alturaM: number;
  estimada: boolean;
  fonteAltura: PredioMaquete["fonteAltura"];
} {
  const h = numero(tags.height);
  if (h !== null && h > 0) return { alturaM: Math.min(h, 200), estimada: false, fonteAltura: "osm" };
  const niveis = numero(tags["building:levels"]);
  if (niveis !== null && niveis > 0) {
    return { alturaM: Math.min(niveis * 3, 200), estimada: false, fonteAltura: "osm" };
  }
  return {
    alturaM: ALTURA_TIPO[tags.building] ?? 9,
    estimada: true,
    fonteAltura: "tipo",
  };
}

/* ───────────────────────── Overpass → entorno ───────────────────────── */

export function montarConsultaOverpass(lat: number, lng: number, raioM: number): string {
  const a = `(around:${raioM},${lat},${lng})`;
  return (
    `[out:json][timeout:25];(` +
    `way["building"]${a};relation["building"]${a};way["highway"]${a};node["natural"="tree"]${a};` +
    `way["natural"="wood"]${a};way["landuse"="forest"]${a};way["leisure"="park"]${a};` +
    `relation["natural"="wood"]${a};relation["landuse"="forest"]${a};relation["leisure"="park"]${a};` +
    `);out geom tags;`
  );
}

/** Converte a resposta bruta do Overpass no formato usado pela maquete. */
export function parseOverpass(
  data: any,
  lat: number,
  lng: number,
  raioM: number,
  orcamentoArvores = 300,
): EntornoMaquete {
  const mLon = metrosPorGrauLon(lat);
  const aLocal = (g: Array<{ lat: number; lon: number }>): Local[] =>
    limparAnelLocal(g.map((p) => ({ x: (p.lon - lng) * mLon, n: (p.lat - lat) * M_LAT })));
  const aLonLat = (r: Local[]): LonLat[] =>
    r.map((p) => [lng + p.x / mLon, lat + p.n / M_LAT] as LonLat);

  const predios: PredioMaquete[] = [];
  const arvores: ArvoreMaquete[] = [];
  const verdes: Array<{ anel: Local[]; mata: boolean }> = [];
  const vias: ViaMaquete[] = [];

  for (const el of data?.elements ?? []) {
    const t: Record<string, string> = el.tags ?? {};

    if (el.type === "node") {
      if (t.natural === "tree" && Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
        const h = numero(t.height) ?? 8;
        const copa = numero(t.diameter_crown) ?? Math.max(4, h * 0.7);
        arvores.push({
          lon: el.lon,
          lat: el.lat,
          alturaM: Math.min(35, Math.max(2, h)),
          copaM: Math.min(25, Math.max(2, copa)),
          ciclo:
            t.leaf_cycle === "deciduous" || t.leaf_cycle === "evergreen"
              ? t.leaf_cycle
              : null,
          leve: false,
        });
      }
      continue;
    }

    const ehPredio = Boolean(t.building) && t.building !== "no";
    const ehVerde =
      t.natural === "wood" || t.landuse === "forest" || t.leisure === "park";
    const ehVia = el.type === "way" && Boolean(t.highway);
    if (!ehPredio && !ehVerde && !ehVia) continue;
    if (ehVia && Array.isArray(el.geometry) && el.geometry.length >= 2) {
      vias.push({ anel: aLonLat(aLocal(el.geometry)), tipo: t.highway });
      continue;
    }

    // way = um anel; relation = anéis externos com buracos
    const aneis: Array<{ anel: Local[]; furos: Local[][] }> = [];
    if (el.type === "way" && Array.isArray(el.geometry) && el.geometry.length >= 4) {
      aneis.push({ anel: aLocal(el.geometry), furos: [] });
    } else if (el.type === "relation" && Array.isArray(el.members)) {
      const externos = el.members.filter(
        (m: any) => m.role === "outer" && Array.isArray(m.geometry) && m.geometry.length >= 4,
      );
      const internos: Local[][] = el.members
        .filter((m: any) => m.role === "inner" && Array.isArray(m.geometry) && m.geometry.length >= 4)
        .map((m: any) => aLocal(m.geometry))
        .filter((r: Local[]) => r.length >= 3);
      for (const o of externos) {
        const anel = aLocal(o.geometry);
        aneis.push({
          anel,
          furos: internos.filter((r) => pontoNoPoligono(r[0].x, r[0].n, anel)),
        });
      }
    }

    for (const { anel, furos } of aneis) {
      if (anel.length < 3 || areaLocal(anel) < 2) continue;
      if (ehPredio) {
        const h = alturaDoPredio(t);
        predios.push({
          id: Number(el.id) || predios.length + 1,
          anel: aLonLat(anel),
          furos: furos.filter((f) => areaLocal(f) >= 1).map(aLonLat),
          alturaM: h.alturaM,
          estimada: h.estimada,
          fonteAltura: h.fonteAltura,
          tipo: t.building,
        });
      } else {
        verdes.push({ anel, mata: t.natural === "wood" || t.landuse === "forest" });
      }
    }
  }

  // Árvores em parques e matas (matas primeiro, para ficarem com o orçamento).
  verdes.sort((a, b) => Number(b.mata) - Number(a.mata));
  let orcamento = orcamentoArvores;
  for (const v of verdes) {
    if (orcamento <= 0) break;
    const espac = v.mata ? 7 : 12;
    let minX = 1e9, maxX = -1e9, minN = 1e9, maxN = -1e9;
    for (const p of v.anel) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minN = Math.min(minN, p.n); maxN = Math.max(maxN, p.n);
    }
    let seed = Math.floor(Math.abs(minX * 13 + minN * 7)) + 11;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let x = minX; x <= maxX && orcamento > 0; x += espac) {
      for (let n = minN; n <= maxN && orcamento > 0; n += espac) {
        const px = x + (rnd() - 0.5) * espac * 0.7;
        const pn = n + (rnd() - 0.5) * espac * 0.7;
        if (Math.hypot(px, pn) > raioM + 20) continue;
        if (!pontoNoPoligono(px, pn, v.anel)) continue;
        arvores.push({
          lon: lng + px / mLon,
          lat: lat + pn / M_LAT,
          alturaM: 7 + rnd() * 4,
          copaM: 5 + rnd() * 3,
          ciclo: null,
          leve: true,
        });
        orcamento--;
      }
    }
  }

  return {
    versao: 1,
    fonte: "OpenStreetMap",
    lat,
    lng,
    raioM,
    geradoEm: Date.now(),
    predios: predios.slice(0, 1500),
    arvores,
    areasVerdes: verdes
      .filter((v) => v.anel.length >= 3)
      .map((v) => ({ anel: aLonLat(v.anel), tipo: v.mata ? "mata" : "parque" })),
    vias: vias.filter((v) => v.anel.length >= 2),
  };
}

/* ───────────────────────── Rede e cache ───────────────────────── */

/** Servidores públicos consultados direto pelo navegador. */
const ENDPOINTS_OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

function comTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<T>((_, rej) => {
      timer = setTimeout(() => rej(new Error(msg)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/**
 * Lê a resposta do Overpass. Os servidores públicos devolvem HTTP 200 também em falhas:
 * ora uma página HTML, ora um JSON vazio com o erro em `remark`.
 */
export function lerRespostaOverpass(texto: string): any {
  if (texto.trim()[0] !== "{") throw new Error("servidor de mapa ocupado");
  const dados = JSON.parse(texto);
  if (!Array.isArray(dados?.elements)) throw new Error("resposta de mapa inválida");
  if (typeof dados.remark === "string" && /error|timed out|out of memory/i.test(dados.remark)) {
    throw new Error("consulta de mapa interrompida: " + dados.remark);
  }
  return dados;
}

/**
 * Primeira resposta válida vence. Cada tentativa começa quando a anterior falha ou demora
 * mais que `intervaloMs`; as restantes são canceladas.
 */
export async function primeiraRespostaValida<T>(
  tentativas: Array<(sinal: AbortSignal) => Promise<T>>,
  { intervaloMs, limiteMs }: { intervaloMs: number; limiteMs: number },
): Promise<T> {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), limiteMs);
  const { signal } = controle;
  const esperar = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  let vez: Promise<unknown> = Promise.resolve();
  try {
    return await Promise.any(
      tentativas.map((tentar) => {
        const minhaVez = vez;
        const resultado = minhaVez.then(() => {
          if (signal.aborted) throw new Error("consulta cancelada");
          return tentar(signal);
        });
        vez = minhaVez.then(() =>
          Promise.race([
            esperar(intervaloMs),
            resultado.then(
              () => new Promise<void>(() => {}),
              () => undefined,
            ),
          ]),
        );
        return resultado;
      }),
    );
  } finally {
    clearTimeout(limite);
    controle.abort();
  }
}

export async function consultarServidorOverpass(
  endpoint: string,
  consulta: string,
  sinal: AbortSignal,
  cabecalhos: Record<string, string> = {},
): Promise<any> {
  const r = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      ...cabecalhos,
    },
    body: "data=" + encodeURIComponent(consulta),
    signal: sinal,
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return lerRespostaOverpass(await r.text());
}

async function consultarEntornoProprio(
  lat: number,
  lng: number,
  raioM: number,
  sinal: AbortSignal,
): Promise<EntornoMaquete> {
  const qs = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    raioM: String(Math.round(raioM)),
  });
  const r = await fetch(`/api/entorno-osm?${qs}`, { signal: sinal });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = (await r.json()) as EntornoMaquete;
  if (j?.versao !== 1 || !Array.isArray(j.predios)) throw new Error("resposta inválida");
  return j;
}

/**
 * Mapas prontos em CDN primeiro: respondem rápido e sempre com o mesmo entorno.
 * Só se falharem ou demorarem entram a rota própria e os servidores de consulta, que
 * vivem lotados (uns recusam IPs de datacenter, outros recusam o navegador).
 */
async function buscarEntornoOsm(
  lat: number,
  lng: number,
  raioM: number,
): Promise<EntornoMaquete> {
  const consulta = montarConsultaOverpass(lat, lng, raioM);
  return primeiraRespostaValida<EntornoMaquete>(
    [
      async (sinal) =>
        (await import("./entornoTiles")).buscarEntornoTiles(lat, lng, raioM, sinal),
      (sinal) => consultarEntornoProprio(lat, lng, raioM, sinal),
      ...ENDPOINTS_OVERPASS.map(
        (ep) => async (sinal: AbortSignal) =>
          parseOverpass(await consultarServidorOverpass(ep, consulta, sinal), lat, lng, raioM),
      ),
    ],
    { intervaloMs: 4000, limiteMs: 28000 },
  );
}

const consultasEmCurso = new Map<string, Promise<EntornoMaquete>>();
const TTL_CACHE_MS = 30 * 24 * 3600 * 1000;
const chaveCache = (lat: number, lng: number, raioM: number) =>
  `vx-entorno-v3:${lat.toFixed(4)},${lng.toFixed(4)},${raioM}`;

function lerCache(chave: string): EntornoMaquete | null {
  try {
    const s = typeof localStorage !== "undefined" ? localStorage.getItem(chave) : null;
    if (!s) return null;
    const e = JSON.parse(s) as EntornoMaquete;
    if (
      e?.versao !== 1 ||
      Date.now() - e.geradoEm > TTL_CACHE_MS ||
      !Array.isArray(e.predios) ||
      e.predios.length === 0
    ) {
      return null;
    }
    return e;
  } catch {
    return null;
  }
}

function gravarCache(chave: string, e: EntornoMaquete) {
  // Nunca grava em cache um resultado vazio (evita travar por 30 dias após falha temporária do Overpass)
  if (!e?.predios?.length) return;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(chave, JSON.stringify(e));
  } catch {
    // cota cheia ou navegação privada: ignora
  }
}

/**
 * Carrega o entorno de um ponto.
 * Ordem: cache local → endpoint próprio (se informado) → mapas prontos (OpenFreeMap) → rota /api/entorno-osm e Overpass direto.
 *
 * Endpoint próprio (recomendado em produção): POST { lat, lng, raioM }
 * e resposta no formato EntornoMaquete (versao 1). Veja o guia de integração.
 */
export async function carregarEntornoMaquete(
  lat: number,
  lng: number,
  raioM = 250,
  opcoes: { endpoint?: string; ignorarCache?: boolean } = {},
): Promise<EntornoMaquete> {
  const chave = chaveCache(lat, lng, raioM);
  const chaveV1 = `vx-entorno-v1:${lat.toFixed(4)},${lng.toFixed(4)},${raioM}`;
  if (!opcoes.ignorarCache) {
    const c = lerCache(chave) || lerCache(chaveV1);
    if (c) return c;
  }

  let entorno: EntornoMaquete;
  if (opcoes.endpoint) {
    const r = await comTimeout(
      fetch(opcoes.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat, lng, raioM }),
      }),
      30000,
      "tempo esgotado",
    );
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = (await r.json()) as EntornoMaquete;
    if (j?.versao !== 1 || !Array.isArray(j.predios)) throw new Error("resposta inválida");
    entorno = j;
  } else {
    // Remontagens do simulador reaproveitam a consulta que já está em andamento
    let emCurso = consultasEmCurso.get(chave);
    if (!emCurso) {
      emCurso = buscarEntornoOsm(lat, lng, raioM).finally(() => consultasEmCurso.delete(chave));
      consultasEmCurso.set(chave, emCurso);
    }
    entorno = await emCurso;
  }
  gravarCache(chave, entorno);
  return entorno;
}

/* ───────────────────────── Integração com o DSM ───────────────────────── */

export type PontoPerfilDSM = {
  referenciaNaoEncontrada?: boolean;
  simulado?: boolean;
  alturaObstaculoAcimaDoSoloMetros?: number;
  ponto?: { x?: number; y?: number; mascara?: number; simulado?: boolean };
  tipo?: string;
  classe?: string;
  categoria?: string;
};

function ehVegetacaoDSM(p: PontoPerfilDSM): boolean {
  const txt = `${p.tipo ?? ""} ${p.classe ?? ""} ${p.categoria ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (txt.includes("veg") || txt.includes("arv") || txt.includes("tree") || txt.includes("copa")) return true;
  return p.ponto?.mascara === 0 && !txt.includes("edif");
}

/**
 * Corrige a altura dos prédios do OSM usando os pontos medidos pelo DSM do backend.
 * Só mexe em prédios cuja altura NÃO veio explícita do mapa. Origem local do DSM
 * (`origem`) é subtraída; se o sistema local do DSM já nasce em (lat, lng), passe null.
 */
export function calibrarAlturasComDSM(
  predios: PredioMaquete[],
  perfil: PontoPerfilDSM[] | null | undefined,
  origem: { x: number; y: number } | null | undefined,
  lat: number,
  lng: number,
): PredioMaquete[] {
  if (!perfil?.length || !predios.length) return predios;
  const mLon = metrosPorGrauLon(lat);
  const ox = Number(origem?.x) || 0;
  const oy = Number(origem?.y) || 0;

  const pts = perfil
    .filter(
      (p) =>
        !p.simulado &&
        !p.ponto?.simulado &&
        !p.referenciaNaoEncontrada &&
        Number.isFinite(Number(p.ponto?.x)) &&
        Number.isFinite(Number(p.ponto?.y)) &&
        Number.isFinite(Number(p.alturaObstaculoAcimaDoSoloMetros)) &&
        !ehVegetacaoDSM(p),
    )
    .map((p) => ({
      x: Number(p.ponto!.x) - ox,
      n: Number(p.ponto!.y) - oy,
      h: Number(p.alturaObstaculoAcimaDoSoloMetros),
    }));
  if (!pts.length) return predios;

  return predios.map((b) => {
    if (b.fonteAltura === "osm" || b.fonteAltura === "usuario") return b;
    const anel: Local[] = b.anel.map(([lo, la]) => ({ x: (lo - lng) * mLon, n: (la - lat) * M_LAT }));
    const dentro = pts.filter((p) => pontoNoPoligono(p.x, p.n, anel));
    if (!dentro.length) return b;
    const h = Math.max(...dentro.map((p) => p.h));
    if (!Number.isFinite(h) || h < 2) return b;
    return { ...b, alturaM: Math.min(60, h), estimada: false, fonteAltura: "dsm" };
  });
}

/** Converte metros locais do DSM (x = Leste, y = Norte) em lon/lat. */
export function xyLocalParaLonLat(
  x: number,
  y: number,
  origem: { x: number; y: number } | null | undefined,
  lat: number,
  lng: number,
): LonLat {
  const e = x - (Number(origem?.x) || 0);
  const n = y - (Number(origem?.y) || 0);
  return [lng + e / metrosPorGrauLon(lat), lat + n / M_LAT];
}

/** Acrescenta à camada as árvores explicitamente classificadas pelo perfil do DSM. */
export function acrescentarVegetacaoDSM(
  entorno: EntornoMaquete,
  perfil: PontoPerfilDSM[] | null | undefined,
  lat: number,
  lng: number,
): EntornoMaquete {
  const textoVegetacao = (p: PontoPerfilDSM) =>
    `${p.tipo ?? ""} ${p.classe ?? ""} ${p.categoria ?? ""}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const existentes = [...entorno.arvores];
  const mLon = metrosPorGrauLon(lat);
  const copas = existentes.flatMap((a) =>
    a.contorno && a.contorno.length >= 3
      ? [a.contorno.map(([lo, la]) => ({ x: (lo - lng) * mLon, n: (la - lat) * M_LAT }))]
      : [],
  );
  for (const p of perfil ?? []) {
    const classe = textoVegetacao(p);
    const vegetacaoPorMascara =
      p.ponto?.mascara === 0 && !/(edif|pred|constru|building)/.test(classe);
    if (
      p.simulado ||
      p.ponto?.simulado ||
      p.referenciaNaoEncontrada ||
      (!/(veg|arv|tree|copa)/.test(classe) && !vegetacaoPorMascara)
    ) continue;
    const x = Number(p.ponto?.x);
    const y = Number(p.ponto?.y);
    const altura = Number(p.alturaObstaculoAcimaDoSoloMetros);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(altura) || altura < 2) continue;
    // O raio bateu em uma copa já desenhada: seria uma segunda árvore no mesmo lugar
    if (copas.some((c) => pontoNoPoligono(x, y, c) || distanciaPontoAoAnelLocal(x, y, c) <= 1.5)) {
      continue;
    }
    const [lon, treeLat] = xyLocalParaLonLat(x, y, null, lat, lng);
    if (existentes.some((a) => Math.hypot((a.lon - lon) * metrosPorGrauLon(lat), (a.lat - treeLat) * M_LAT) < 3)) {
      continue;
    }
    existentes.push({
      lon,
      lat: treeLat,
      alturaM: Math.min(35, altura),
      copaM: Math.min(16, Math.max(3, altura * 0.7)),
      ciclo: null,
      leve: false,
    });
  }
  return { ...entorno, arvores: existentes };
}

/** Fallback espacial simplificado quando o serviço público de mapas está indisponível. */
export function criarEntornoMaqueteDoPerfil(
  perfil: PontoPerfilDSM[] | null | undefined,
  lat: number,
  lng: number,
  raioM: number,
): EntornoMaquete {
  const predios: PredioMaquete[] = [];
  const amostrasPredios: Local[] = [];
  const classificar = (p: PontoPerfilDSM) =>
    `${p.tipo ?? ""} ${p.classe ?? ""} ${p.categoria ?? ""}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  for (const p of perfil ?? []) {
    if (p.simulado || p.ponto?.simulado || p.referenciaNaoEncontrada) continue;
    const x = Number(p.ponto?.x);
    const y = Number(p.ponto?.y);
    const altura = Number(p.alturaObstaculoAcimaDoSoloMetros);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(altura) || altura < 2) continue;
    const classe = classificar(p);
    if (/(veg|arv|tree|copa)/.test(classe) || p.ponto?.mascara === 0) continue;
    if (!/(edif|pred|constru|building)/.test(classe) && p.ponto?.mascara !== 1) continue;
    if (amostrasPredios.some((q) => Math.hypot(q.x - x, q.n - y) < 8)) continue;
    amostrasPredios.push({ x, n: y });
    const meio = 3.5;
    const anel: LonLat[] = [
      [x - meio, y - meio],
      [x + meio, y - meio],
      [x + meio, y + meio],
      [x - meio, y + meio],
    ].map(([e, n]) => xyLocalParaLonLat(e, n, null, lat, lng));
    predios.push({
      id: predios.length + 1,
      anel,
      furos: [],
      alturaM: Math.min(60, altura),
      estimada: false,
      geometriaAproximada: true,
      fonteAltura: "dsm",
      tipo: "DSM",
    });
  }

  const base: EntornoMaquete = {
    versao: 1,
    fonte: "DSM",
    lat,
    lng,
    raioM,
    geradoEm: Date.now(),
    predios,
    arvores: [],
    areasVerdes: [],
    vias: [],
  };
  return acrescentarVegetacaoDSM(base, perfil, lat, lng);
}

/* ───────────── Extração completa da quadra direto da matriz DSM ───────────── */

export type Modelo3DDsm = {
  largura?: number;
  altura?: number;
  raioMetros?: number;
  passoMetros?: number;
  elevacoesB64?: string;
  elevacoesDecimetros?: number[];
  mascaraEdificios?: number[];
  origem?: { x?: number; y?: number };
};

export function decodificarElevacoesDsm(modelo: Modelo3DDsm): Float32Array | null {
  if (Array.isArray(modelo.elevacoesDecimetros) && modelo.elevacoesDecimetros.length > 0) {
    const out = new Float32Array(modelo.elevacoesDecimetros.length);
    for (let i = 0; i < modelo.elevacoesDecimetros.length; i++) {
      const v = modelo.elevacoesDecimetros[i];
      out[i] = v <= -30000 ? NaN : v / 10;
    }
    return out;
  }
  if (typeof modelo.elevacoesB64 === "string" && modelo.elevacoesB64.length > 0) {
    try {
      const bin = atob(modelo.elevacoesB64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const i16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
      const out = new Float32Array(i16.length);
      for (let i = 0; i < i16.length; i++) {
        out[i] = i16[i] <= -30000 ? NaN : i16[i] / 10;
      }
      return out;
    } catch {
      return null;
    }
  }
  return null;
}

export function fechoConvexo(pts: Local[]): Local[] {
  if (pts.length <= 3) return pts;
  const ord = [...pts].sort((a, b) => (a.x === b.x ? a.n - b.n : a.x - b.x));
  const cross = (o: Local, a: Local, b: Local) =>
    (a.x - o.x) * (b.n - o.n) - (a.n - o.n) * (b.x - o.x);
  const lower: Local[] = [];
  for (const p of ord) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Local[] = [];
  for (let i = ord.length - 1; i >= 0; i--) {
    const p = ord[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

function distanciaPontoAoAnelLocal(x: number, n: number, pts: Local[]): number {
  let menor = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const ax = pts[j].x;
    const ay = pts[j].n;
    const bx = pts[i].x;
    const by = pts[i].n;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (n - ay) * dy) / l2)) : 0;
    menor = Math.min(menor, Math.hypot(x - (ax + t * dx), n - (ay + t * dy)));
  }
  return menor;
}

function centroideLocal(pts: Local[]): Local {
  let sx = 0;
  let sn = 0;
  for (const p of pts) {
    sx += p.x;
    sn += p.n;
  }
  return pts.length ? { x: sx / pts.length, n: sn / pts.length } : { x: 0, n: 0 };
}

/**
 * Calibra a altura dos prédios do OSM diretamente sobre a grade completa 3D do satélite (modelo3D),
 * alcançando todos os imóveis da quadra (não apenas os 19 pontos atingidos pelos raios do perfil).
 */
export function calibrarAlturasComModelo3D(
  predios: PredioMaquete[],
  modelo: Modelo3DDsm | null | undefined,
  lat: number,
  lng: number,
): PredioMaquete[] {
  if (!modelo || !predios.length) return predios;
  const W = Number(modelo.largura);
  const H = Number(modelo.altura);
  const R = Number(modelo.raioMetros) || 60;
  const passo = Number(modelo.passoMetros) || (W > 1 ? (2 * R) / (W - 1) : 0.75);
  if (!Number.isFinite(W) || !Number.isFinite(H) || W < 16 || H < 16) return predios;

  const elev = decodificarElevacoesDsm(modelo);
  if (!elev || elev.length < W * H) return predios;

  const validas: number[] = [];
  for (let i = 0; i < W * H; i += 3) {
    const v = elev[i];
    if (Number.isFinite(v) && v > -15 && v < 150) validas.push(v);
  }
  validas.sort((a, b) => a - b);
  const soloRef = validas.length ? validas[Math.floor(validas.length * 0.18)] : 0;
  const mLon = metrosPorGrauLon(lat);

  return predios.map((b) => {
    if (b.fonteAltura === "osm" || b.fonteAltura === "usuario") return b;
    const anel: Local[] = b.anel.map(([lo, la]) => ({
      x: (lo - lng) * mLon,
      n: (la - lat) * M_LAT,
    }));
    if (anel.length < 3) return b;

    let minX = Infinity, maxX = -Infinity, minN = Infinity, maxN = -Infinity;
    for (const p of anel) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.n < minN) minN = p.n;
      if (p.n > maxN) maxN = p.n;
    }
    if (maxX < -R || minX > R || maxN < -R || minN > R) return b;

    const cMin = Math.max(0, Math.floor((minX + R) / passo));
    const cMax = Math.min(W - 1, Math.ceil((maxX + R) / passo));
    const rMin = Math.max(0, Math.floor((R - maxN) / passo));
    const rMax = Math.min(H - 1, Math.ceil((R - minN) / passo));

    const amostras: number[] = [];
    for (let r = rMin; r <= rMax; r++) {
      const y = R - r * passo;
      for (let c = cMin; c <= cMax; c++) {
        const x = -R + c * passo;
        if (!pontoNoPoligono(x, y, anel)) continue;
        const hRel = elev[r * W + c] - soloRef;
        if (Number.isFinite(hRel) && hRel >= 2.2 && hRel < 150) {
          amostras.push(hRel);
        }
      }
    }
    if (amostras.length < 3) return b;
    amostras.sort((a, z) => a - z);
    const hP80 = amostras[Math.floor(amostras.length * 0.8)];
    if (!Number.isFinite(hP80) || hP80 < 2.4) return b;

    return {
      ...b,
      alturaM: Math.min(60, Math.round(hP80 * 10) / 10),
      estimada: false,
      fonteAltura: "dsm",
    };
  });
}

/**
 * Segmenta edificações e árvores reais da quadra diretamente da grade DSM (0,75 m),
 * recortando previamente o polígono do imóvel analisado e subdividindo lotes geminados
 * por máscara e salto de altura para nunca fundir a quadra inteira num único bloco.
 */
export function extrairEntornoDoModelo3D(
  modelo: Modelo3DDsm | null | undefined,
  lat: number,
  lng: number,
  poligonoImovelXY?: number[][] | null,
): EntornoMaquete | null {
  if (!modelo) return null;
  const W = Number(modelo.largura);
  const H = Number(modelo.altura);
  const R = Number(modelo.raioMetros) || 60;
  const passo = Number(modelo.passoMetros) || (W > 1 ? (2 * R) / (W - 1) : 0.75);
  if (!Number.isFinite(W) || !Number.isFinite(H) || W < 16 || H < 16) return null;

  const elev = decodificarElevacoesDsm(modelo);
  if (!elev || elev.length < W * H) return null;

  const temMascara =
    Array.isArray(modelo.mascaraEdificios) && modelo.mascaraEdificios.length >= W * H;
  const mascara = temMascara ? modelo.mascaraEdificios! : null;

  const validas: number[] = [];
  for (let i = 0; i < W * H; i += 3) {
    const v = elev[i];
    if (Number.isFinite(v) && v > -15 && v < 150) validas.push(v);
  }
  validas.sort((a, b) => a - b);
  const soloRef = validas.length ? validas[Math.floor(validas.length * 0.18)] : 0;
  const limiarPredio = soloRef + 2.4;
  const limiarArvore = soloRef + 2.8;

  // A grade de gerarModelo3DCompleto já é amostrada diretamente em torno do pino (lat, lng)
  const mLon = metrosPorGrauLon(lat);
  const paraLonLat = (x: number, n: number): LonLat => [lng + x / mLon, lat + n / M_LAT];

  const anelProprio: Local[] = Array.isArray(poligonoImovelXY)
    ? poligonoImovelXY
        .filter((p) => Number.isFinite(Number(p?.[0])) && Number.isFinite(Number(p?.[1])))
        .map((p) => ({ x: Number(p[0]), n: Number(p[1]) }))
    : [];

  const visitado = new Uint8Array(W * H);
  if (anelProprio.length >= 3) {
    for (let r = 0; r < H; r++) {
      const y = R - r * passo;
      for (let c = 0; c < W; c++) {
        const x = -R + c * passo;
        if (
          pontoNoPoligono(x, y, anelProprio) ||
          distanciaPontoAoAnelLocal(x, y, anelProprio) <= 1.2
        ) {
          visitado[r * W + c] = 1;
        }
      }
    }
  }

  const fila = new Int32Array(W * H);
  const predios: PredioMaquete[] = [];
  const arvores: ArvoreMaquete[] = [];
  const areaCelula = passo * passo;
  const maxJanelaPredio = Math.max(10, Math.round(18 / passo));
  const maxJanelaArvore = Math.max(6, Math.round(10 / passo));
  const saltoParedeM = 2.2;

  // Passada 1: Edificações vizinhas (respeitando máscara de telhado quando presente e degraus de altura)
  for (let r0 = 1; r0 < H - 1; r0++) {
    for (let c0 = 1; c0 < W - 1; c0++) {
      const idx0 = r0 * W + c0;
      if (visitado[idx0]) continue;
      const h0 = elev[idx0];
      if (!Number.isFinite(h0) || h0 < limiarPredio) continue;
      if (mascara && mascara[idx0] !== 1) continue;

      let head = 0;
      let tail = 0;
      fila[tail++] = idx0;
      visitado[idx0] = 1;

      const alturasComp: number[] = [];
      const borda: Local[] = [];
      let count = 0;

      while (head < tail) {
        const idx = fila[head++];
        const r = Math.floor(idx / W);
        const c = idx - r * W;
        const x = -R + c * passo;
        const y = R - r * passo;
        const hAtual = elev[idx];

        alturasComp.push(hAtual - soloRef);
        count++;

        let ehBorda = false;
        const viz = [
          r > 0 ? idx - W : -1,
          r < H - 1 ? idx + W : -1,
          c > 0 ? idx - 1 : -1,
          c < W - 1 ? idx + 1 : -1,
        ];
        for (const vIdx of viz) {
          if (vIdx < 0) {
            ehBorda = true;
            continue;
          }
          const vr = Math.floor(vIdx / W);
          const vc = vIdx - vr * W;
          const hv = elev[vIdx];
          const dentroJanela =
            Math.abs(vr - r0) <= maxJanelaPredio && Math.abs(vc - c0) <= maxJanelaPredio;
          const mesmaClasse = !mascara || mascara[vIdx] === 1;
          const mesmoPatamar = Number.isFinite(hv) && Math.abs(hv - hAtual) <= saltoParedeM;

          if (!Number.isFinite(hv) || hv < limiarPredio || !mesmaClasse || !mesmoPatamar || !dentroJanela) {
            ehBorda = true;
          } else if (!visitado[vIdx]) {
            visitado[vIdx] = 1;
            fila[tail++] = vIdx;
          }
        }
        if (ehBorda) borda.push({ x, n: y });
      }

      const areaM2 = count * areaCelula;
      if (areaM2 < (mascara ? 12 : 22) || borda.length < 3) continue;

      alturasComp.sort((a, b) => a - b);
      const alturaP80 = alturasComp[Math.floor(alturasComp.length * 0.8)] ?? 4;
      const alturaFinal = Math.max(2.6, Math.min(60, Math.round(alturaP80 * 10) / 10));

      const hull = fechoConvexo(borda);
      if (hull.length >= 3 && areaLocal(hull) >= 12) {
        predios.push({
          id: 900000 + predios.length + 1,
          anel: hull.map((p) => paraLonLat(p.x, p.n)),
          furos: [],
          alturaM: alturaFinal,
          estimada: false,
          geometriaAproximada: true,
          fonteAltura: "dsm",
          tipo: "DSM",
        });
      }
    }
  }

  // Passada 2: Copas de árvores e vegetação arbórea (máscara === 0 acima de 2,8 m)
  if (mascara) {
    for (let r0 = 1; r0 < H - 1; r0++) {
      for (let c0 = 1; c0 < W - 1; c0++) {
        const idx0 = r0 * W + c0;
        if (visitado[idx0] || mascara[idx0] !== 0) continue;
        const h0 = elev[idx0];
        if (!Number.isFinite(h0) || h0 < limiarArvore) continue;

        let head = 0;
        let tail = 0;
        fila[tail++] = idx0;
        visitado[idx0] = 1;

        const alturasComp: number[] = [];
        const celulas: Local[] = [];
        let sumX = 0;
        let sumY = 0;
        let count = 0;

        while (head < tail) {
          const idx = fila[head++];
          const r = Math.floor(idx / W);
          const c = idx - r * W;
          const x = -R + c * passo;
          const y = R - r * passo;

          alturasComp.push(elev[idx] - soloRef);
          celulas.push({ x, n: y });
          sumX += x;
          sumY += y;
          count++;

          const viz = [
            r > 0 ? idx - W : -1,
            r < H - 1 ? idx + W : -1,
            c > 0 ? idx - 1 : -1,
            c < W - 1 ? idx + 1 : -1,
          ];
          for (const vIdx of viz) {
            if (vIdx < 0 || visitado[vIdx]) continue;
            const vr = Math.floor(vIdx / W);
            const vc = vIdx - vr * W;
            if (Math.abs(vr - r0) > maxJanelaArvore || Math.abs(vc - c0) > maxJanelaArvore) continue;
            const hv = elev[vIdx];
            if (mascara[vIdx] === 0 && Number.isFinite(hv) && hv >= limiarArvore) {
              visitado[vIdx] = 1;
              fila[tail++] = vIdx;
            }
          }
        }

        const areaM2 = count * areaCelula;
        if (areaM2 < 8 || areaM2 > 220) continue;

        alturasComp.sort((a, b) => a - b);
        const alturaP80 = alturasComp[Math.floor(alturasComp.length * 0.8)] ?? 5;
        const alturaFinal = Math.max(2.8, Math.min(28, Math.round(alturaP80 * 10) / 10));
        const cx = sumX / count;
        const cy = sumY / count;
        const [lonA, latA] = paraLonLat(cx, cy);
        const copaM = Math.max(3.2, Math.min(15, 2 * Math.sqrt(areaM2 / Math.PI)));

        arvores.push({
          lon: lonA,
          lat: latA,
          alturaM: alturaFinal,
          copaM,
          ciclo: null,
          leve: false,
          contorno: fechoConvexo(celulas).map((p) => paraLonLat(p.x, p.n)),
        });
      }
    }
  }

  if (predios.length === 0 && arvores.length === 0) return null;

  return {
    versao: 1,
    fonte: "DSM",
    lat,
    lng,
    raioM: R,
    geradoEm: Date.now(),
    predios,
    arvores,
    areasVerdes: [],
    vias: [],
  };
}

/**
 * Funde de forma complementar os contornos arquitetônicos do OpenStreetMap (com alturas calibradas
 * pela grade 3D) e os volumes/árvores extraídos do DSM apenas nos lotes vazios onde o OSM não tem cobertura.
 */
export function mesclarEntornoOsmComDsm(
  osm: EntornoMaquete,
  dsm: EntornoMaquete | null | undefined,
  lat: number,
  lng: number,
  poligonoImovelXY?: number[][] | null,
): EntornoMaquete {
  if (!dsm || (!dsm.predios.length && !dsm.arvores.length)) return osm;

  const mLon = metrosPorGrauLon(lat);
  const paraLocal = (anel: LonLat[]): Local[] =>
    anel.map(([lo, la]) => ({ x: (lo - lng) * mLon, n: (la - lat) * M_LAT }));

  const anelProprio: Local[] = Array.isArray(poligonoImovelXY)
    ? poligonoImovelXY
        .filter((p) => Number.isFinite(Number(p?.[0])) && Number.isFinite(Number(p?.[1])))
        .map((p) => ({ x: Number(p[0]), n: Number(p[1]) }))
    : [];

  const osmLocais = osm.predios.map((b) => {
    const anel = paraLocal(b.anel);
    return { anel, centro: centroideLocal(anel) };
  });

  const prediosExtras: PredioMaquete[] = [];
  for (const cand of dsm.predios) {
    const anelCand = paraLocal(cand.anel);
    if (anelCand.length < 3) continue;
    const cCand = centroideLocal(anelCand);

    if (anelProprio.length >= 3 && pontoNoPoligono(cCand.x, cCand.n, anelProprio)) {
      continue;
    }

    // Verifica se o lote já está representado por algum polígono do OpenStreetMap
    const cobertoPeloOsm = osmLocais.some(
      (o) =>
        pontoNoPoligono(cCand.x, cCand.n, o.anel) ||
        pontoNoPoligono(o.centro.x, o.centro.n, anelCand) ||
        anelCand.some((v) => pontoNoPoligono(v.x, v.n, o.anel)),
    );
    if (!cobertoPeloOsm) {
      prediosExtras.push(cand);
    }
  }

  const arvoresCombinadas = [...osm.arvores];
  for (const arv of dsm.arvores) {
    const ax = (arv.lon - lng) * mLon;
    const an = (arv.lat - lat) * M_LAT;
    if (anelProprio.length >= 3 && pontoNoPoligono(ax, an, anelProprio)) continue;
    if (osmLocais.some((o) => pontoNoPoligono(ax, an, o.anel))) continue;
    const jaExiste = arvoresCombinadas.findIndex(
      (e) => Math.hypot((e.lon - arv.lon) * mLon, (e.lat - arv.lat) * M_LAT) < 3.5,
    );
    if (jaExiste < 0) {
      arvoresCombinadas.push(arv);
    } else if (arv.contorno && !arvoresCombinadas[jaExiste].contorno) {
      arvoresCombinadas[jaExiste] = { ...arvoresCombinadas[jaExiste], contorno: arv.contorno };
    }
  }

  return {
    ...osm,
    fonte: osm.predios.length > 0 ? "OpenStreetMap" : "DSM",
    raioM: Math.max(osm.raioM || 0, dsm.raioM || 0),
    predios: [...osm.predios, ...prediosExtras],
    arvores: arvoresCombinadas,
  };
}

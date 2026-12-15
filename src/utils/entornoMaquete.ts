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

async function consultarEndpointOverpass(ep: string, consulta: string): Promise<any> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 11000);
  try {
    const r = await fetch(ep, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: "data=" + encodeURIComponent(consulta),
      signal: controller.signal,
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const txt = await r.text();
    if (txt.trim()[0] !== "{") throw new Error("servidor ocupado");
    return JSON.parse(txt);
  } finally {
    window.clearTimeout(timeout);
  }
}

async function consultarOverpass(consulta: string): Promise<any> {
  // Dispara os 2 servidores principais em paralelo para evitar falhas por rate-limit/timeout
  try {
    return await Promise.any([
      consultarEndpointOverpass(ENDPOINTS_OVERPASS[0], consulta),
      consultarEndpointOverpass(ENDPOINTS_OVERPASS[1], consulta),
    ]);
  } catch {
    // Fallback para o 3º servidor se ambos falharem
    return await consultarEndpointOverpass(ENDPOINTS_OVERPASS[2], consulta);
  }
}

const TTL_CACHE_MS = 30 * 24 * 3600 * 1000;
const chaveCache = (lat: number, lng: number, raioM: number) =>
  `vx-entorno-v2:${lat.toFixed(4)},${lng.toFixed(4)},${raioM}`;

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
 * Ordem: cache local → endpoint próprio (se informado) → Overpass direto.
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
    // 1. Tenta primeiro o proxy/cache próprio (/api/entorno-osm no Cloudflare Worker)
    let viaProxy: EntornoMaquete | null = null;
    try {
      const qs = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        raioM: String(Math.round(raioM)),
      });
      const r = await comTimeout(
        fetch(`/api/entorno-osm?${qs.toString()}`),
        16000,
        "tempo esgotado no proxy OSM",
      );
      if (r.ok) {
        const j = (await r.json()) as EntornoMaquete;
        if (j?.versao === 1 && Array.isArray(j.predios)) {
          viaProxy = j;
        }
      }
    } catch {
      viaProxy = null;
    }

    if (viaProxy) {
      entorno = viaProxy;
    } else {
      // 2. Fallback direto no Overpass se o proxy falhar
      const data = await consultarOverpass(montarConsultaOverpass(lat, lng, raioM));
      entorno = parseOverpass(data, lat, lng, raioM);
    }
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

function decodificarElevacoesDsm(modelo: Modelo3DDsm): Float32Array | null {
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

function fechoConvexo(pts: Local[]): Local[] {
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

/**
 * Segmenta edificações e árvores reais da quadra diretamente da grade DSM (0,75 m),
 * garantindo vizinhos 3D mesmo em bairros sem polígonos no OpenStreetMap.
 */
export function extrairEntornoDoModelo3D(
  modelo: Modelo3DDsm | null | undefined,
  lat: number,
  lng: number,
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
  const limiarAltura = soloRef + 2.4;

  const ox = Number(modelo.origem?.x) || 0;
  const oy = Number(modelo.origem?.y) || 0;
  const mLon = metrosPorGrauLon(lat);
  const paraLonLat = (x: number, n: number): LonLat => [lng + (x - ox) / mLon, lat + (n - oy) / M_LAT];

  const visitado = new Uint8Array(W * H);
  const fila = new Int32Array(W * H);
  const predios: PredioMaquete[] = [];
  const arvores: ArvoreMaquete[] = [];
  const areaCelula = passo * passo;

  for (let r0 = 1; r0 < H - 1; r0++) {
    for (let c0 = 1; c0 < W - 1; c0++) {
      const idx0 = r0 * W + c0;
      if (visitado[idx0]) continue;
      const h0 = elev[idx0];
      if (!Number.isFinite(h0) || h0 < limiarAltura) continue;

      let head = 0;
      let tail = 0;
      fila[tail++] = idx0;
      visitado[idx0] = 1;

      const alturasComp: number[] = [];
      const borda: Local[] = [];
      let sumX = 0;
      let sumY = 0;
      let count = 0;
      let countMascara = 0;

      while (head < tail) {
        const idx = fila[head++];
        const r = Math.floor(idx / W);
        const c = idx - r * W;
        const x = -R + c * passo;
        const y = R - r * passo;
        const hRel = elev[idx] - soloRef;

        alturasComp.push(hRel);
        sumX += x;
        sumY += y;
        count++;
        if (mascara && mascara[idx] === 1) countMascara++;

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
          const hv = elev[vIdx];
          if (!Number.isFinite(hv) || hv < limiarAltura) {
            ehBorda = true;
          } else if (!visitado[vIdx]) {
            visitado[vIdx] = 1;
            fila[tail++] = vIdx;
          }
        }
        if (ehBorda) borda.push({ x, n: y });
      }

      const areaM2 = count * areaCelula;
      if (areaM2 < 10) continue;

      alturasComp.sort((a, b) => a - b);
      const alturaP80 = alturasComp[Math.floor(alturasComp.length * 0.8)] ?? 4;
      const alturaFinal = Math.max(2.6, Math.min(60, Math.round(alturaP80 * 10) / 10));

      const ehPredio = mascara ? countMascara / count >= 0.35 : areaM2 >= 22;

      if (ehPredio && borda.length >= 3) {
        const hull = fechoConvexo(borda);
        if (hull.length >= 3 && areaLocal(hull) >= 14) {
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
      } else if (areaM2 >= 10 && areaM2 <= 180) {
        const cx = sumX / count;
        const cy = sumY / count;
        const [lonA, latA] = paraLonLat(cx, cy);
        const copaM = Math.max(3, Math.min(16, 2 * Math.sqrt(areaM2 / Math.PI)));
        arvores.push({
          lon: lonA,
          lat: latA,
          alturaM: Math.min(28, alturaFinal),
          copaM,
          ciclo: null,
          leve: false,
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

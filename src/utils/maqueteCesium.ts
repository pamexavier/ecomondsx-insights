/**
 * Maquete 3D de arquitetura dentro do viewer Cesium: base redonda, quadras com calçada,
 * prédios com janelas e platibanda, casas com telhado, árvores com copa irregular e o
 * imóvel em terracota, tudo projetando e recebendo as sombras do sol do Cesium.
 *
 * O cenário inteiro vira poucas malhas em metros locais (x = Leste, y = Norte, z = altura),
 * então é leve mesmo com centenas de prédios. O que muda com o controle de andar (faixa,
 * seta e volume acima do telhado) fica separado e é refeito sem tocar no cenário.
 */
import type { ArvoreMaquete, EntornoMaquete, LonLat, PredioMaquete } from "./entornoMaquete";
import { M_LAT, metrosPorGrauLon } from "./entornoMaquete";

export type AlvoMaquete =
  { tipo: "predio"; item: PredioMaquete } | { tipo: "arvore"; item: ArvoreMaquete };

export type ParamsMaquete = {
  longitude: number;
  latitude: number;
  /** Altura elipsoidal do chão (m). Todos os volumes nascem daqui. */
  alturaSoloM: number;
  raioM: number;
  imovel: { anel: LonLat[] | null; alturaM: number };
  alturaJanelaM?: number;
  azimuteFachada?: number;
  /** Posição da janela em metros locais. */
  observador?: { x: number; y: number } | null;
  entorno: EntornoMaquete;
  /** Contornos (metros locais) do que o usuário retirou: ficam tracejados no chão. */
  retirados?: [number, number][][];
  sombras: boolean;
  estacao: string;
};

export type ControleMaquete = {
  mostrar(v: boolean): void;
  definirSombras(v: boolean): void;
  definirEstacao(estacao: string): void;
  definirAlturaJanela(alturaM: number): void;
  /** Identifica o vizinho a partir do resultado de `scene.pick`. */
  alvoDoClique(escolhido: any): AlvoMaquete | null;
  destacar(alvo: AlvoMaquete | null): void;
  destruir(): void;
  imovelComContorno: boolean;
};

type P2 = [number, number];
type P3 = [number, number, number];
type Cor = [number, number, number];

const hex = (h: string): Cor => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const COR = {
  base: hex("#ECEEE6"),
  lateralBase: hex("#CFC8B8"),
  calcada: hex("#F6F5EF"),
  rua: hex("#B7BEBC"),
  faixaRua: hex("#F4F5F2"),
  parque: hex("#B4D0A3"),
  mata: hex("#A3C095"),
  tronco: hex("#8A6A4E"),
  galho: hex("#A08669"),
  imovel: hex("#D0694A"),
  cobertura: hex("#E8957A"),
  destaque: hex("#F2B632"),
};
const PAREDES = ["#FBF9F4", "#F4EFE5", "#EDEEE9", "#F7F2EA", "#E9E6DD"].map(hex);
const TELHAS = ["#D9BFA8", "#CFB49E", "#DEC8B4"].map(hex);
const COPAS = ["#7FA86F", "#8FB67A", "#6F9A68", "#9ABD80"].map(hex);
const COPAS_CADUCAS = ["#B5BE72", "#C2C47C", "#A9B56B"].map(hex);

/* ───────────────────────── Aparência (luz, janelas) ───────────────────────── */

const VERTEX = `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec3 normal;
in vec2 st;
in vec4 color;
in float batchId;
out vec3 v_positionEC;
out vec3 v_normalEC;
out vec2 v_st;
out vec4 v_color;
void main() {
  vec4 p = czm_computePosition();
  v_positionEC = (czm_modelViewRelativeToEye * p).xyz;
  v_normalEC = czm_normal * normal;
  v_st = st;
  v_color = color;
  gl_Position = czm_modelViewProjectionRelativeToEye * p;
}`;

// st: x em módulos de janela e y em andares. st negativo = superfície sem janelas.
const FRAGMENT = `
in vec3 v_positionEC;
in vec3 v_normalEC;
in vec2 v_st;
in vec4 v_color;
void main() {
  vec3 n = normalize(v_normalEC);
  if (dot(n, -v_positionEC) < 0.0) n = -n;
  vec3 cor = v_color.rgb;
  if (v_st.x >= 0.0) {
    vec2 f = fract(v_st);
    vec2 w = max(fwidth(v_st), vec2(1e-4));
    float nitidez = 1.0 - smoothstep(0.18, 0.5, max(w.x, w.y));
    vec2 a = smoothstep(vec2(0.24, 0.30) - w, vec2(0.24, 0.30) + w, f);
    vec2 b = 1.0 - smoothstep(vec2(0.76, 0.78) - w, vec2(0.76, 0.78) + w, f);
    float janela = mix(0.25, a.x * a.y * b.x * b.y, nitidez);
    float laje = (1.0 - smoothstep(0.035, 0.035 + w.y, f.y)) * nitidez;
    cor = mix(cor, cor * vec3(0.56, 0.68, 0.74), janela);
    cor = mix(cor, cor * 0.86, laje);
    cor *= mix(0.84, 1.0, smoothstep(0.0, 1.4, v_st.y));
  }
  vec3 cimaWC = normalize((czm_inverseView * vec4(v_positionEC, 1.0)).xyz);
  vec3 cima = normalize((czm_view * vec4(cimaWC, 0.0)).xyz);
  float ceu = 0.5 + 0.5 * dot(n, cima);
  float sol = max(dot(n, czm_lightDirectionEC), 0.0);
  vec3 luz = mix(vec3(0.60, 0.61, 0.64), vec3(0.82, 0.83, 0.85), ceu)
           + vec3(0.34, 0.30, 0.22) * sol * mix(1.0, 0.45, max(dot(n, cima), 0.0));
  out_FragColor = vec4(min(cor * luz, vec3(1.0)), 1.0);
}`;

/* ───────────────────────── Geometria auxiliar ───────────────────────── */

class Malha {
  pos: number[] = [];
  nor: number[] = [];
  st: number[] = [];
  idx: number[] = [];

  vertice(p: P3, n: P3, u = -1, v = -1) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.st.push(u, v);
    return this.pos.length / 3 - 1;
  }

  /** Face plana com normal calculada. */
  face(pts: P3[], st?: P2[]) {
    const [a, b, c] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    const nn: P3 = [n[0] / l, n[1] / l, n[2] / l];
    const i0 = this.pos.length / 3;
    pts.forEach((p, i) => this.vertice(p, nn, st?.[i][0], st?.[i][1]));
    for (let i = 1; i < pts.length - 1; i++) this.idx.push(i0, i0 + i, i0 + i + 1);
  }

  /** Polígono horizontal, com pátios internos se houver. */
  laje(Cesium: any, anel: P2[], z: number, furos: P2[][] = []) {
    const todos = [anel, ...furos];
    const plano = todos.flat().map(([x, y]) => new Cesium.Cartesian2(x, y));
    const inicios: number[] = [];
    let n = anel.length;
    for (const f of furos) {
      inicios.push(n);
      n += f.length;
    }
    const tri: number[] = Cesium.PolygonPipeline.triangulate(plano, inicios);
    const i0 = this.pos.length / 3;
    for (const p of plano) this.vertice([p.x, p.y, z], [0, 0, 1]);
    for (const t of tri) this.idx.push(i0 + t);
  }

  paredes(anel: P2[], z0: number, z1: number, comJanelas: boolean) {
    const andares = Math.max(1, Math.round((z1 - Math.max(0, z0)) / 3));
    for (let i = 0; i < anel.length; i++) {
      const a = anel[i];
      const b = anel[(i + 1) % anel.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05) continue;
      const mod = Math.round(l / 2.8);
      this.face(
        [
          [a[0], a[1], z0],
          [b[0], b[1], z0],
          [b[0], b[1], z1],
          [a[0], a[1], z1],
        ],
        comJanelas && mod >= 1
          ? [
              [0, 0],
              [mod, 0],
              [mod, andares],
              [0, andares],
            ]
          : undefined,
      );
    }
  }

  /** Cone truncado fino (tronco ou galho). */
  haste(a: P3, b: P3, r0: number, r1: number, lados = 6) {
    const anel = (p: P3, r: number, i: number): P3 => {
      const t = (i / lados) * Math.PI * 2;
      return [p[0] + Math.cos(t) * r, p[1] + Math.sin(t) * r, p[2]];
    };
    for (let i = 0; i < lados; i++) {
      this.face([anel(a, r0, i), anel(a, r0, i + 1), anel(b, r1, i + 1), anel(b, r1, i)]);
    }
  }
}

const areaAssinada = (a: P2[]) =>
  a.reduce((s, p, i) => {
    const q = a[(i + 1) % a.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0) / 2;

function limparAnel(a: P2[]): P2[] {
  const r = a.filter((p, i) => {
    const q = a[(i + a.length - 1) % a.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05;
  });
  return areaAssinada(r) < 0 ? r.reverse() : r;
}

const centroide = (a: P2[]): P2 => [
  a.reduce((s, p) => s + p[0], 0) / a.length,
  a.reduce((s, p) => s + p[1], 0) / a.length,
];

function dentro(x: number, y: number, a: P2[]): boolean {
  let d = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [xi, yi] = a[i];
    const [xj, yj] = a[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

/** Menor retângulo que envolve o contorno: centro, direção do lado maior e meias medidas. */
function retanguloEnvolvente(a: P2[]) {
  let melhor: { c: P2; ang: number; hl: number; hw: number; area: number } | null = null;
  for (let i = 0; i < a.length; i++) {
    const b = a[(i + 1) % a.length];
    const ang = Math.atan2(b[1] - a[i][1], b[0] - a[i][0]);
    const co = Math.cos(ang);
    const se = Math.sin(ang);
    const u = a.map((p) => p[0] * co + p[1] * se);
    const v = a.map((p) => -p[0] * se + p[1] * co);
    const u0 = Math.min(...u);
    const u1 = Math.max(...u);
    const v0 = Math.min(...v);
    const v1 = Math.max(...v);
    const area = (u1 - u0) * (v1 - v0);
    if (melhor && area >= melhor.area) continue;
    const cu = (u0 + u1) / 2;
    const cv = (v0 + v1) / 2;
    const deitado = u1 - u0 >= v1 - v0;
    melhor = {
      c: [cu * co - cv * se, cu * se + cv * co],
      ang: deitado ? ang : ang + Math.PI / 2,
      hl: Math.max(u1 - u0, v1 - v0) / 2,
      hw: Math.min(u1 - u0, v1 - v0) / 2,
      area,
    };
  }
  return melhor!;
}

/** Recorta um polígono pelo círculo da base (Sutherland-Hodgman contra 48 lados). */
function recortarNoCirculo(anel: P2[], R: number): P2[] {
  let r = anel;
  const N = 48;
  for (let i = 0; i < N && r.length; i++) {
    const t = ((i + 0.5) / N) * Math.PI * 2;
    const nx = Math.cos(t);
    const ny = Math.sin(t);
    const lim = R * Math.cos(Math.PI / N);
    const d = (p: P2) => p[0] * nx + p[1] * ny - lim;
    const saida: P2[] = [];
    for (let k = 0; k < r.length; k++) {
      const p = r[k];
      const q = r[(k + 1) % r.length];
      const dp = d(p);
      const dq = d(q);
      if (dp <= 0) saida.push(p);
      if (dp <= 0 !== dq <= 0) {
        const f = dp / (dp - dq);
        saida.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      }
    }
    r = saida;
  }
  return r;
}

/** Trechos da linha que ficam dentro da base. */
function trechosNoCirculo(linha: P2[], R: number): [P2, P2][] {
  const r: [P2, P2][] = [];
  for (let i = 0; i < linha.length - 1; i++) {
    const [ax, ay] = linha[i];
    const dx = linha[i + 1][0] - ax;
    const dy = linha[i + 1][1] - ay;
    const A = dx * dx + dy * dy;
    if (A < 1e-4) continue;
    const B = 2 * (ax * dx + ay * dy);
    const D = B * B - 4 * A * (ax * ax + ay * ay - R * R);
    if (D <= 0) continue;
    const t0 = Math.max(0, (-B - Math.sqrt(D)) / (2 * A));
    const t1 = Math.min(1, (-B + Math.sqrt(D)) / (2 * A));
    if (t1 > t0)
      r.push([
        [ax + dx * t0, ay + dy * t0],
        [ax + dx * t1, ay + dy * t1],
      ]);
  }
  return r;
}

const circulo = (R: number, n: number, c: P2 = [0, 0]): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [c[0] + Math.cos(t) * R, c[1] + Math.sin(t) * R];
  });

/** Icosaedro dividido uma vez: 42 vértices, base de todas as copas. */
const ESFERA = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v: P3[] = (
    [
      [-1, t, 0],
      [1, t, 0],
      [-1, -t, 0],
      [1, -t, 0],
      [0, -1, t],
      [0, 1, t],
      [0, -1, -t],
      [0, 1, -t],
      [t, 0, -1],
      [t, 0, 1],
      [-t, 0, -1],
      [-t, 0, 1],
    ] as P3[]
  ).map((p) => {
    const l = Math.hypot(...p);
    return [p[0] / l, p[1] / l, p[2] / l];
  });
  const f = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  const meio = new Map<string, number>();
  const m = (a: number, b: number) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    if (!meio.has(k)) {
      const p: P3 = [v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]];
      const l = Math.hypot(...p);
      meio.set(k, v.push([p[0] / l, p[1] / l, p[2] / l]) - 1);
    }
    return meio.get(k)!;
  };
  const faces = f.flatMap(([a, b, c]) => {
    const ab = m(a, b);
    const bc = m(b, c);
    const ca = m(c, a);
    return [
      [a, ab, ca],
      [b, bc, ab],
      [c, ca, bc],
      [ab, bc, ca],
    ];
  });
  return { v, faces };
})();

/** Sorteio fixo por posição: a mesma árvore sai sempre com a mesma forma e cor. */
const sorteio = (x: number, y: number, k: number) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

function copa(m: Malha, c: P3, rx: number, rz: number, semente: number) {
  const i0 = m.pos.length / 3;
  for (const [x, y, z] of ESFERA.v) {
    const k = 0.86 + 0.28 * sorteio(x + semente, y + z, semente);
    m.vertice([c[0] + x * rx * k, c[1] + y * rx * k, c[2] + z * rz * k], [x, y, z]);
  }
  for (const f of ESFERA.faces) m.idx.push(i0 + f[0], i0 + f[1], i0 + f[2]);
}

/* ───────────────────────── Maquete ───────────────────────── */

export function criarMaquete(Cesium: any, viewer: any, p: ParamsMaquete): ControleMaquete {
  const mLon = metrosPorGrauLon(p.latitude);
  const local = (anel: LonLat[]): P2[] =>
    limparAnel(anel.map(([lo, la]) => [(lo - p.longitude) * mLon, (la - p.latitude) * M_LAT]));
  const origem = Cesium.Cartesian3.fromDegrees(p.longitude, p.latitude, p.alturaSoloM);
  const enu = Cesium.Transforms.eastNorthUpToFixedFrame(origem);
  const mundo = (x: number, y: number, z: number) =>
    Cesium.Matrix4.multiplyByPoint(enu, new Cesium.Cartesian3(x, y, z), new Cesium.Cartesian3());

  // O ajuste padrão do Cesium é para relevo; na maquete ele risca os telhados com sombra falsa
  const ajusteSombra = viewer.shadowMap?._primitiveBias;
  const ajusteOriginal = ajusteSombra ? { ...ajusteSombra } : null;
  const escuridaoOriginal = viewer.shadowMap?.darkness;
  const ajustarSombra = (naMaquete: boolean) => {
    if (viewer.shadowMap) viewer.shadowMap.darkness = naMaquete ? 0.66 : escuridaoOriginal;
    if (!ajusteSombra) return;
    Object.assign(
      ajusteSombra,
      naMaquete ? { normalOffsetScale: 1.2, depthBias: 0.0002 } : ajusteOriginal,
    );
  };
  ajustarSombra(true);

  const SM = Cesium.ShadowMode;
  let sombras = p.sombras;
  let visivel = true;
  let estacao = p.estacao;
  let alturaJanela = p.alturaJanelaM ?? 1.5;

  const aparencia = () =>
    new Cesium.Appearance({
      translucent: false,
      closed: false,
      vertexShaderSource: VERTEX,
      fragmentShaderSource: FRAGMENT,
      renderState: { depthTest: { enabled: true }, depthMask: true, cull: { enabled: false } },
    });

  type Peca = { malha: Malha; cor: Cor; id?: unknown };
  const primitivos: Array<{ prim: any; projeta: boolean }> = [];
  const modoSombra = (projeta: boolean) =>
    !sombras ? SM.DISABLED : projeta ? SM.ENABLED : SM.RECEIVE_ONLY;

  const adicionar = (pecas: Peca[], projeta: boolean, selecionavel = false) => {
    const uteis = pecas.filter((q) => q.malha.idx.length > 0);
    if (!uteis.length) return null;
    const instancias = uteis.map(({ malha, cor, id }) => {
      const attr = (valores: number[], n: number, tipo: any, Arr: any) =>
        new Cesium.GeometryAttribute({
          componentDatatype: tipo,
          componentsPerAttribute: n,
          values: new Arr(valores),
        });
      const D = Cesium.ComponentDatatype;
      const posicoes = attr(malha.pos, 3, D.DOUBLE, Float64Array);
      return new Cesium.GeometryInstance({
        id,
        geometry: new Cesium.Geometry({
          attributes: {
            position: posicoes,
            normal: attr(malha.nor, 3, D.FLOAT, Float32Array),
            st: attr(malha.st, 2, D.FLOAT, Float32Array),
          },
          indices: Cesium.IndexDatatype.createTypedArray(malha.pos.length / 3, malha.idx),
          primitiveType: Cesium.PrimitiveType.TRIANGLES,
          boundingSphere: Cesium.BoundingSphere.fromVertices(malha.pos),
        }),
        modelMatrix: enu,
        attributes: {
          color: new Cesium.ColorGeometryInstanceAttribute(...cor.map((v) => v / 255), 1),
        },
      });
    });
    const prim = viewer.scene.primitives.add(
      new Cesium.Primitive({
        geometryInstances: instancias,
        appearance: aparencia(),
        asynchronous: false,
        compressVertices: false,
        allowPicking: selecionavel,
        shadows: modoSombra(projeta),
        show: visivel,
      }),
    );
    primitivos.push({ prim, projeta });
    return prim;
  };
  const remover = (prim: any) => {
    const i = primitivos.findIndex((q) => q.prim === prim);
    if (i >= 0) primitivos.splice(i, 1);
    if (prim) viewer.scene.primitives.remove(prim);
  };

  /* Base redonda, como uma maquete sobre a mesa */
  const R = Math.max(p.raioM, 80) + 22;
  const naBase = ([x, y]: P2, folga = 0) => Math.hypot(x, y) < R - folga;
  const chao: Peca[] = [];
  const base = new Malha();
  base.laje(Cesium, circulo(R, 96), 0);
  chao.push({ malha: base, cor: COR.base });
  const lateral = new Malha();
  lateral.paredes(circulo(R, 96), -3.2, 0, false);
  chao.push({ malha: lateral, cor: COR.lateralBase });

  for (const tipo of ["parque", "mata"] as const) {
    const m = new Malha();
    for (const area of p.entorno.areasVerdes ?? []) {
      if (area.tipo !== tipo || area.anel.length < 3) continue;
      const anel = recortarNoCirculo(local(area.anel), R);
      if (anel.length >= 3) m.laje(Cesium, anel, tipo === "mata" ? 0.05 : 0.03);
    }
    chao.push({ malha: m, cor: COR[tipo] });
  }

  const calcada = new Malha();
  const rua = new Malha();
  const faixa = new Malha();
  const tira = (m: Malha, a: P2, b: P2, larg: number, z: number, pontas: boolean) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (-(b[1] - a[1]) / l) * (larg / 2);
    const ny = ((b[0] - a[0]) / l) * (larg / 2);
    m.face([
      [a[0] - nx, a[1] - ny, z],
      [b[0] - nx, b[1] - ny, z],
      [b[0] + nx, b[1] + ny, z],
      [a[0] + nx, a[1] + ny, z],
    ]);
    // Discos nas emendas: curvas e cruzamentos saem arredondados, sem buracos
    if (pontas) {
      for (const q of [a, b]) {
        if (naBase(q, larg / 2)) {
          m.face(circulo(larg / 2, 14, q).map(([x, y]) => [x, y, z] as P3));
        }
      }
    }
  };
  for (const via of p.entorno.vias ?? []) {
    if (via.anel.length < 2) continue;
    const linha: P2[] = via.anel.map(([lo, la]) => [
      (lo - p.longitude) * mLon,
      (la - p.latitude) * M_LAT,
    ]);
    const aPe = /footway|path|cycleway|steps|pedestrian/.test(via.tipo);
    const larg = /motorway|trunk/.test(via.tipo)
      ? 12
      : /primary|secondary/.test(via.tipo)
        ? 9.5
        : 7;
    for (const [a, b] of trechosNoCirculo(linha, R - 0.2)) {
      if (aPe) {
        tira(calcada, a, b, 2.2, 0.08, true);
        continue;
      }
      tira(calcada, a, b, larg + 4.4, 0.08, true);
      tira(rua, a, b, larg, 0.13, true);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 3; d + 2 < l - 3; d += 5) {
        const q = (t: number): P2 => [
          a[0] + ((b[0] - a[0]) * t) / l,
          a[1] + ((b[1] - a[1]) * t) / l,
        ];
        tira(faixa, q(d), q(d + 2), 0.22, 0.17, false);
      }
    }
  }
  chao.push({ malha: calcada, cor: COR.calcada });
  chao.push({ malha: rua, cor: COR.rua });
  chao.push({ malha: faixa, cor: COR.faixaRua });

  /* Imóvel: contorno do satélite ou, na falta dele, o do mapa que contém o pino */
  const noPino = p.entorno.predios.find((b) => b.anel.length >= 3 && dentro(0, 0, local(b.anel)));
  const anelImovel =
    p.imovel.anel && p.imovel.anel.length >= 3
      ? local(p.imovel.anel)
      : noPino
        ? local(noPino.anel)
        : [];
  const imovelComContorno = anelImovel.length >= 3;
  const centro: P2 = imovelComContorno ? centroide(anelImovel) : [0, 0];
  const alturaImovel = p.imovel.alturaM;

  const volume = (anel: P2[], furos: P2[][], h: number): { paredes: Malha; topo: Malha } => {
    const paredes = new Malha();
    const topo = new Malha();
    const platibanda = h > 4 ? 0.6 : 0.2;
    for (const a of [anel, ...furos]) paredes.paredes(a, 0, h, true);
    topo.laje(Cesium, anel, h - platibanda, furos);
    return { paredes, topo };
  };

  const imovelPecas: Peca[] = [];
  if (imovelComContorno) {
    const v = volume(anelImovel, [], alturaImovel);
    imovelPecas.push({ malha: v.paredes, cor: COR.imovel }, { malha: v.topo, cor: COR.cobertura });
  }

  /* Vizinhos */
  const predios: Peca[] = [];
  const alvos = new Map<string, { alvo: AlvoMaquete; cores: Array<[string, Cor]>; prim?: any }>();
  p.entorno.predios.forEach((b, i) => {
    if (b.anel.length < 3) return;
    const anel = local(b.anel);
    if (anel.length < 3) return;
    const c = centroide(anel);
    if (!naBase(c, 4) || !anel.every((q) => naBase(q, 0.5))) return;
    // evita duplicar o próprio imóvel
    if (imovelComContorno && (dentro(c[0], c[1], anelImovel) || dentro(centro[0], centro[1], anel)))
      return;
    const h = Math.max(2.6, b.alturaM);
    const parede = PAREDES[Math.floor(sorteio(c[0], c[1], 1) * PAREDES.length)];
    const chave = `p${i}`;
    const cores: Array<[string, Cor]> = [];
    const peca = (sufixo: string, malha: Malha, cor: Cor) => {
      predios.push({ malha, cor, id: `${chave}|${sufixo}` });
      cores.push([`${chave}|${sufixo}`, cor]);
    };
    try {
      const ret = retanguloEnvolvente(anel);
      const area = Math.abs(areaAssinada(anel));
      const ehCasa =
        h <= 8.5 &&
        area < 320 &&
        area / ret.area > 0.82 &&
        b.furos.length === 0 &&
        !/industrial|warehouse|garage|shed|roof|carport|commercial|retail/.test(
          b.tipo.toLowerCase(),
        );
      if (ehCasa) {
        // Telhado de quatro águas; a cumeeira fica na altura medida do prédio
        const sobe = Math.min(2.4, h * 0.32, ret.hw * 0.6);
        const beiral = h - sobe;
        const paredes = new Malha();
        paredes.paredes(anel, 0, beiral, true);
        const co = Math.cos(ret.ang);
        const se = Math.sin(ret.ang);
        const q = (u: number, v: number, z: number): P3 => [
          ret.c[0] + u * co - v * se,
          ret.c[1] + u * se + v * co,
          z,
        ];
        const L = ret.hl + 0.45;
        const W = ret.hw + 0.45;
        const cume = Math.max(0.05, ret.hl - ret.hw);
        const telhado = new Malha();
        telhado.face([q(-L, -W, beiral), q(L, -W, beiral), q(cume, 0, h), q(-cume, 0, h)]);
        telhado.face([q(L, W, beiral), q(-L, W, beiral), q(-cume, 0, h), q(cume, 0, h)]);
        telhado.face([q(L, -W, beiral), q(L, W, beiral), q(cume, 0, h)]);
        telhado.face([q(-L, W, beiral), q(-L, -W, beiral), q(-cume, 0, h)]);
        peca("a", paredes, parede);
        peca("b", telhado, TELHAS[Math.floor(sorteio(c[0], c[1], 2) * TELHAS.length)]);
      } else {
        const v = volume(anel, b.furos.filter((f) => f.length >= 3).map(local), h);
        peca("a", v.paredes, parede);
        peca("b", v.topo, parede.map((x) => x * 0.95) as Cor);
      }
      alvos.set(chave, { alvo: { tipo: "predio", item: b }, cores });
    } catch {
      // contorno inválido: ignora este prédio
    }
  });

  /* Árvores */
  const montarArvores = (): Peca[] => {
    const pecas: Peca[] = [];
    p.entorno.arvores.forEach((a, i) => {
      const x = (a.lon - p.longitude) * mLon;
      const y = (a.lat - p.latitude) * M_LAT;
      if (!naBase([x, y], a.copaM / 2)) return;
      const r = Math.max(1, a.copaM / 2);
      const h = Math.max(2, a.alturaM);
      const s = sorteio(x, y, 3) * 10;
      const nua = a.ciclo === "deciduous" && estacao === "Inverno";
      const zCopa = h * (a.leve ? 0.26 : 0.34);
      const chave = `a${i}`;
      const cores: Array<[string, Cor]> = [];
      const peca = (sufixo: string, malha: Malha, cor: Cor) => {
        pecas.push({ malha, cor, id: `${chave}|${sufixo}` });
        cores.push([`${chave}|${sufixo}`, cor]);
      };
      const tronco = new Malha();
      const rt = Math.max(0.16, a.copaM / 26);
      if (nua) {
        tronco.haste([x, y, 0], [x, y, h * 0.55], rt, rt * 0.6);
        for (let k = 0; k < 7; k++) {
          const t = (k / 7) * Math.PI * 2 + s;
          const z0 = h * (0.34 + 0.03 * k);
          tronco.haste(
            [x, y, z0],
            [x + Math.cos(t) * r * 0.8, y + Math.sin(t) * r * 0.8, Math.min(h, z0 + h * 0.42)],
            rt * 0.5,
            0.04,
            4,
          );
        }
        peca("t", tronco, COR.galho);
      } else {
        const paleta = a.ciclo === "deciduous" ? COPAS_CADUCAS : COPAS;
        const verde = new Malha();
        const hz = (h - zCopa) / 2;
        if (a.leve) {
          copa(verde, [x, y, zCopa + hz], r, hz, s);
        } else {
          tronco.haste([x, y, 0], [x, y, zCopa + hz * 0.6], rt, rt * 0.7);
          peca("t", tronco, COR.tronco);
          copa(verde, [x, y, zCopa + hz * 1.12], r * 0.78, hz * 0.88, s);
          for (let k = 0; k < 3; k++) {
            const t = s + (k * Math.PI * 2) / 3;
            const d = r * 0.42;
            copa(
              verde,
              [x + Math.cos(t) * d, y + Math.sin(t) * d, zCopa + hz * (0.72 + 0.12 * k)],
              r * 0.58,
              hz * 0.62,
              s + k + 1,
            );
          }
        }
        peca("c", verde, paleta[Math.floor(sorteio(x, y, 4) * paleta.length)]);
      }
      alvos.set(chave, { alvo: { tipo: "arvore", item: a }, cores });
    });
    return pecas;
  };

  const ds = new Cesium.CustomDataSource("maquete-vectorx");
  viewer.dataSources.add(ds);

  let primArvores: any = null;
  let destacado: AlvoMaquete | null = null;

  const desmontar = () => {
    ajustarSombra(false);
    for (const { prim } of [...primitivos]) remover(prim);
    try {
      viewer.dataSources.remove(ds, true);
    } catch {
      // viewer já destruído
    }
  };

  const pintar = (alvo: AlvoMaquete | null, aceso: boolean) => {
    if (!alvo) return;
    const reg = [...alvos.values()].find((r) => r.alvo.item === alvo.item);
    if (!reg?.prim) return;
    for (const [id, cor] of reg.cores) {
      const attrs = reg.prim.getGeometryInstanceAttributes(id);
      if (attrs) {
        attrs.color = Cesium.ColorGeometryInstanceAttribute.toValue(
          Cesium.Color.fromBytes(...(aceso ? COR.destaque : cor), 255),
        );
      }
    }
  };

  const plantarArvores = () => {
    if (primArvores) remover(primArvores);
    primArvores = adicionar(montarArvores(), true, true);
    for (const [k, r] of alvos) if (k.startsWith("a")) r.prim = primArvores;
  };

  /* Partes que acompanham o controle de andar */
  const anel3D = (anel: P2[], z: number) => [...anel, anel[0]].map(([x, y]) => mundo(x, y, z));
  const montarAndar = () => {
    ds.entities.suspendEvents();
    ds.entities.removeAll();
    const css = (c: string, a = 1) => Cesium.Color.fromCssColorString(c).withAlpha(a);
    for (const r of p.retirados ?? []) {
      if (r.length < 3) continue;
      ds.entities.add({
        polyline: {
          positions: anel3D(r, 0.4),
          width: 2.5,
          material: new Cesium.PolylineDashMaterialProperty({
            color: css("#8E3D20"),
            dashLength: 12,
          }),
        },
      });
    }
    if (!imovelComContorno) {
      ds.entities.add({
        position: mundo(0, 0, 1.5),
        point: {
          pixelSize: 12,
          color: css("#C86D51"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 3,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
    } else {
      const folga = anelImovel.map(([x, y]): P2 => {
        const l = Math.hypot(x - centro[0], y - centro[1]) || 1;
        return [x + ((x - centro[0]) / l) * 0.15, y + ((y - centro[1]) / l) * 0.15];
      });
      ds.entities.add({
        polyline: { positions: anel3D(folga, alturaJanela), width: 5, material: css("#F4B942") },
      });
      if (alturaJanela > alturaImovel) {
        // Andar testado acima do telhado: volume transparente até a janela
        const topo = alturaJanela + 1.5;
        ds.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(anelImovel.map(([x, y]) => mundo(x, y, 0))),
            height: p.alturaSoloM + alturaImovel,
            extrudedHeight: p.alturaSoloM + topo,
            material: css("#D0694A", 0.28),
            outline: true,
            outlineColor: css("#8E3D20", 0.8),
          },
        });
      }
    }
    if (typeof p.azimuteFachada === "number") {
      const az = (p.azimuteFachada * Math.PI) / 180;
      const o = p.observador ?? { x: centro[0], y: centro[1] };
      const z = imovelComContorno ? alturaJanela : 2;
      ds.entities.add({
        polyline: {
          positions: [
            mundo(o.x, o.y, z),
            mundo(o.x + Math.sin(az) * 12, o.y + Math.cos(az) * 12, z),
          ],
          width: 9,
          material: new Cesium.PolylineArrowMaterialProperty(css("#0F766E")),
        },
      });
    }
    ds.entities.resumeEvents();
  };

  try {
    adicionar(chao, false);
    adicionar(imovelPecas, true);
    const primPredios = adicionar(predios, true, true);
    for (const [k, r] of alvos) if (k.startsWith("p")) r.prim = primPredios;
    plantarArvores();
    montarAndar();
  } catch (erro) {
    desmontar();
    throw erro;
  }

  const temCaducas = p.entorno.arvores.some((a) => a.ciclo === "deciduous");

  return {
    imovelComContorno,
    mostrar(v) {
      visivel = v;
      ds.show = v;
      ajustarSombra(v);
      for (const { prim } of primitivos) prim.show = v;
    },
    definirSombras(v) {
      sombras = v;
      for (const { prim, projeta } of primitivos) prim.shadows = modoSombra(projeta);
    },
    definirEstacao(nova) {
      const mudaFolhas = temCaducas && (nova === "Inverno") !== (estacao === "Inverno");
      estacao = nova;
      if (mudaFolhas) plantarArvores();
    },
    definirAlturaJanela(h) {
      if (h === alturaJanela) return;
      alturaJanela = h;
      montarAndar();
    },
    alvoDoClique(escolhido) {
      const id = escolhido?.id;
      return typeof id === "string" ? (alvos.get(id.split("|")[0])?.alvo ?? null) : null;
    },
    destacar(alvo) {
      pintar(destacado, false);
      destacado = alvo;
      pintar(alvo, true);
    },
    destruir: desmontar,
  };
}

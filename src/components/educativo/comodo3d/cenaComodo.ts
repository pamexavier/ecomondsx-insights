import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type {
  EnvoltoriaKey,
  OrientacaoKey,
  PosicaoJanelaKey,
  TipoComodoKey,
} from "@/data/wellness";
import { solNaFachadaEmMarco } from "@/utils/solMarcoComodo";
import { CAMADAS_PAREDE } from "./camadasParede";

/**
 * Corte 3D do cômodo. Medidas em metros: a fachada fica em x = 0 e olha para +x,
 * o cômodo ocupa x de -D a 0 e z de -L a 0, e o corte é o plano z = 0.
 *
 * A imagem é a média de várias amostras com a luz em posições um pouco diferentes,
 * o que dá sombra macia de maquete. Quando a soma termina, nada mais é desenhado.
 */
export type DadosCena = {
  hora: number;
  orientacao: OrientacaoKey;
  tipoComodo: TipoComodoKey;
  corParede: string;
  envoltoria: EnvoltoriaKey;
  percentualVidro: number;
  reducaoSolarBrise: number;
  intensidadeSolar: number;
  posicaoJanelas: PosicaoJanelaKey;
  larguraFachadaM: number;
  profundidadeM: number;
  peDireitoM: number;
};

const AMOSTRAS = 96;
const PAREDE_COMUM = 0.15;
const LAJE = 0.16;

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Sequência de Halton: espalha as amostras sem repetir sempre o mesmo canto. */
function halton(i: number, base: number) {
  let f = 1;
  let r = 0;
  for (let n = i; n > 0; n = Math.floor(n / base)) {
    f /= base;
    r += f * (n % base);
  }
  return r;
}

type Janela = { z0: number; z1: number; y0: number; y1: number };

/** Reparte a área de vidro escolhida em uma ou duas janelas que cabem na fachada. */
export function calcularJanelas(d: {
  larguraFachadaM: number;
  peDireitoM: number;
  percentualVidro: number;
  posicaoJanelas: PosicaoJanelaKey;
}): Janela[] {
  const L = d.larguraFachadaM;
  const H = d.peDireitoM;
  const area = L * H * (limitar(d.percentualVidro, 0, 80) / 100);
  if (area < 0.02) return [];
  const qtd = d.posicaoJanelas === "distribuidas" ? 2 : 1;
  const larguraMax = L * 0.94;
  const alturaIdeal =
    d.posicaoJanelas === "altas" ? 0.6 : d.posicaoJanelas === "baixas" ? H * 0.78 : 1.3;
  let altura = Math.min(alturaIdeal, Math.sqrt(area / qtd) * 1.3);
  if (area / altura > larguraMax) altura = area / larguraMax;
  altura = Math.min(altura, H * 0.9);
  const largura = area / altura;
  let y0 =
    d.posicaoJanelas === "altas"
      ? H - 0.3 - altura
      : d.posicaoJanelas === "baixas"
        ? 0.04
        : Math.max(0.9, 2.15 - altura);
  y0 = limitar(y0, 0.04, Math.max(0.04, H - altura - 0.1));
  const cada = largura / qtd;
  const vao = (L - largura) / (qtd + 1);
  return Array.from({ length: qtd }, (_, i) => {
    const z1 = -(vao + i * (cada + vao));
    return { z0: z1 - cada, z1, y0, y1: y0 + altura };
  });
}

function texturaMadeira() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const tons = [
    "#C9A780",
    "#C2A077",
    "#CFAF8A",
    "#BF9B72",
    "#C7A57D",
    "#CBAA84",
    "#C4A27A",
    "#CDAC86",
  ];
  for (let i = 0; i < 8; i++) {
    const y = i * 64;
    g.fillStyle = tons[i];
    g.fillRect(0, y, 512, 64);
    g.strokeStyle = "rgba(110,76,42,.10)";
    for (let k = 0; k < 7; k++) {
      const yy = y + 6 + k * 8 + halton(i * 7 + k + 1, 3) * 5;
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(170, yy + 4, 340, yy - 4, 512, yy);
      g.stroke();
    }
    g.fillStyle = "rgba(84,56,30,.42)";
    g.fillRect(0, y, 512, 1.6);
    g.fillRect(Math.floor(halton(i + 1, 2) * 500), y, 1.6, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function texturaPiso() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#DAD9D3";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#B9B8B1";
  g.lineWidth = 3;
  g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const QUAD_VS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const SOMA_FS = `varying vec2 v; uniform sampler2D a; uniform sampler2D b; uniform float k;
void main(){ gl_FragColor = mix(texture2D(a, v), min(texture2D(b, v), vec4(6.)), k); }`;
const FINAL_FS = `varying vec2 v; uniform sampler2D a;
vec3 curva(vec3 x){ vec3 s = max(x - .72, 0.); return min(x, .72) + .28 * (1. - exp(-s / .28)); }
void main(){
  vec3 c = curva(texture2D(a, v).rgb);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  gl_FragColor = vec4(c, 1.);
}`;

export function criarCenaComodo(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "low-power",
  });
  // Soma em meia precisão: sem isso, o aparelho fica com o desenho simples.
  const gl = renderer.getContext();
  if (
    !gl.getExtension("EXT_color_buffer_float") &&
    !gl.getExtension("EXT_color_buffer_half_float")
  ) {
    renderer.dispose();
    throw new Error("sem alvo de meia precisão");
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 4 / 3, 0.5, 120);
  const madeira = texturaMadeira();
  const ladrilho = texturaPiso();

  const luz = new THREE.DirectionalLight("#fff", 1);
  luz.castShadow = true;
  luz.shadow.mapSize.set(1536, 1536);
  luz.shadow.bias = -0.0004;
  luz.shadow.normalBias = 0.012;
  const ambiente = new THREE.HemisphereLight("#fff", "#e8dccb", 1);
  const rebatida = new THREE.PointLight("#ffd9a0", 0, 9, 1.6);
  const abajur = new THREE.PointLight("#ffc27a", 0, 11, 1.5);
  // A luminária só faz sombra à noite, e a sombra dela não muda entre as amostras.
  abajur.shadow.mapSize.set(512, 512);
  abajur.shadow.radius = 4;
  abajur.shadow.bias = -0.004;
  abajur.shadow.camera.near = 0.12;
  abajur.shadow.autoUpdate = false;
  cena.add(luz, luz.target, ambiente, rebatida, abajur);

  let modelo = new THREE.Group();
  cena.add(modelo);
  let parede: THREE.Object3D | null = null; // fecha o corte só para a sombra do sol
  let cupula: THREE.MeshStandardMaterial | null = null;
  let dados: DadosCena | null = null;
  let chaveModelo = "";
  let raio = 6;
  const centro = new THREE.Vector3();
  const sol = new THREE.Vector3();
  let forcaSol = 0;
  let dia = 1;

  /* ── soma das amostras ── */
  const opcoesAlvo = { type: THREE.HalfFloatType, depthBuffer: false };
  const amostra = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  let somaA = new THREE.WebGLRenderTarget(4, 4, opcoesAlvo);
  let somaB = new THREE.WebGLRenderTarget(4, 4, opcoesAlvo);
  const cenaQuad = new THREE.Scene();
  const camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  cenaQuad.add(quad);
  const matSoma = new THREE.ShaderMaterial({
    vertexShader: QUAD_VS,
    fragmentShader: SOMA_FS,
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
    depthTest: false,
  });
  const matFinal = new THREE.ShaderMaterial({
    vertexShader: QUAD_VS,
    fragmentShader: FINAL_FS,
    uniforms: { a: { value: null } },
    depthTest: false,
  });
  let feitas = 0;
  let quadro = 0;
  let largura = 0;
  let altura = 0;

  const ceu = document.createElement("canvas");
  ceu.width = 4;
  ceu.height = 256;
  const texCeu = new THREE.CanvasTexture(ceu);
  texCeu.colorSpace = THREE.SRGBColorSpace;
  cena.background = texCeu;

  function limparModelo() {
    modelo.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
    });
    cena.remove(modelo);
    modelo = new THREE.Group();
    cena.add(modelo);
  }

  const fosco = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.92, metalness: 0, ...extra });

  function bloco(
    pai: THREE.Object3D,
    [lx, ly, lz]: number[],
    [x, y, z]: number[], // centro em x e z, base em y
    mat: THREE.Material,
    canto = 0,
  ) {
    const r = Math.min(canto, lx / 2.01, ly / 2.01, lz / 2.01);
    const m = new THREE.Mesh(
      r > 0 ? new RoundedBoxGeometry(lx, ly, lz, 4, r) : new THREE.BoxGeometry(lx, ly, lz),
      mat,
    );
    m.position.set(x, y + ly / 2, z);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  }

  function cilindro(
    pai: THREE.Object3D,
    raioTopo: number,
    raioBase: number,
    alt: number,
    [x, y, z]: number[],
    mat: THREE.Material,
  ) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(raioTopo, raioBase, alt, 40), mat);
    m.position.set(x, y + alt / 2, z);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  }

  function luminaria(pai: THREE.Object3D, x: number, base: number, z: number, alt: number) {
    const metal = fosco("#3B413E", { roughness: 0.5 });
    cilindro(pai, 0.13, 0.13, 0.02, [x, base, z], metal);
    cilindro(pai, 0.011, 0.011, alt - 0.2, [x, base, z], metal);
    cupula = fosco("#F3E6D0", { emissive: new THREE.Color("#FFC987"), emissiveIntensity: 0 });
    const c = cilindro(pai, 0.13, 0.19, 0.24, [x, base + alt - 0.24, z], cupula);
    c.castShadow = false;
    abajur.position.set(x + 0.05, base + alt - 0.1, z + 0.28);
  }

  function planta(pai: THREE.Object3D, x: number, z: number, e = 1) {
    cilindro(pai, 0.17 * e, 0.13 * e, 0.32 * e, [x, 0, z], fosco("#D8D2C6"));
    const folha = new THREE.Shape();
    folha.moveTo(0, 0);
    folha.bezierCurveTo(0.1, 0.16, 0.09, 0.42, 0, 0.62);
    folha.bezierCurveTo(-0.09, 0.42, -0.1, 0.16, 0, 0);
    const verdes = ["#5E7F63", "#6F9072", "#4F7056"];
    for (let i = 0; i < 15; i++) {
      const geo = new THREE.ShapeGeometry(folha, 10);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, -1.1 * p.getY(k) ** 2);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, fosco(verdes[i % 3], { side: THREE.DoubleSide }));
      m.rotation.set(0.1 + (i % 4) * 0.2, i * 2.4, 0, "YXZ");
      m.scale.setScalar((0.95 + halton(i + 1, 2) * 0.55) * e);
      m.position.set(x, 0.3 * e, z);
      m.castShadow = m.receiveShadow = true;
      pai.add(m);
    }
  }

  function quadroParede(
    pai: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    l: number,
    a: number,
  ) {
    bloco(pai, [l, a, 0.03], [x, y, z], fosco("#3F4A45", { roughness: 0.6 }));
    bloco(pai, [l - 0.05, a - 0.05, 0.034], [x, y + 0.025, z], fosco("#F4F0E6"));
    bloco(pai, [l * 0.5, a * 0.34, 0.037], [x - l * 0.06, y + a * 0.2, z], fosco("#8FA896"));
    bloco(pai, [l * 0.28, a * 0.26, 0.039], [x + l * 0.16, y + a * 0.42, z], fosco("#C9805F"));
  }

  function mobiliar(d: DadosCena, D: number, L: number, H: number) {
    const g = new THREE.Group();
    modelo.add(g);
    const tecido = fosco("#8D9C93");
    const tecidoClaro = fosco("#A5B1A9");
    const linho = fosco("#F1ECE2");
    const nogueira = fosco("#8A6446", { roughness: 0.7 });
    const carvalho = fosco("#BD9669", { roughness: 0.7 });
    const escuro = fosco("#353C39", { roughness: 0.55 });
    const barro = fosco("#C07A5A");
    const branco = fosco("#F6F4EF", { roughness: 0.45 });
    // Em cômodo muito pequeno, os móveis encolhem juntos para não atravessar a parede.
    const e = (larg: number, fundo: number) => Math.min(1, D / larg, L / fundo);

    if (d.tipoComodo !== "banheiro") {
      // Ar-condicionado na parede do fundo
      bloco(g, [0.86, 0.28, 0.2], [-D * 0.62, H - 0.48, -L + 0.1], branco, 0.05);
      bloco(g, [0.74, 0.018, 0.01], [-D * 0.62, H - 0.45, -L + 0.202], escuro);
    }

    if (d.tipoComodo === "sala") {
      const s = e(3.6, 3.4);
      g.scale.set(s, 1, s);
      const X = -D / s;
      const Z = -L / s;
      const zc = Math.max(Z / 2, -2.0);
      bloco(g, [2.5, 0.014, 2.6], [X + 1.95, 0, zc], fosco("#E4DCCB"), 0.006);
      // Sofá encostado na parede oposta à janela
      bloco(g, [0.92, 0.3, 2.2], [X + 0.54, 0.12, zc], tecido, 0.06);
      bloco(g, [0.24, 0.66, 2.2], [X + 0.18, 0.14, zc], tecido, 0.08);
      for (const sz of [-1, 1]) {
        bloco(g, [0.9, 0.46, 0.2], [X + 0.54, 0.12, zc + sz * 1.02], tecido, 0.07);
        bloco(g, [0.68, 0.17, 0.9], [X + 0.63, 0.4, zc + sz * 0.455], tecidoClaro, 0.06);
        bloco(
          g,
          [0.18, 0.44, 0.84],
          [X + 0.38, 0.52, zc + sz * 0.455],
          tecidoClaro,
          0.08,
        ).rotation.z = 0.16;
      }
      bloco(g, [0.14, 0.38, 0.4], [X + 0.52, 0.55, zc + 0.66], barro, 0.06).rotation.z = 0.28;
      bloco(g, [0.14, 0.34, 0.36], [X + 0.52, 0.55, zc - 0.7], linho, 0.06).rotation.z = 0.28;
      // Mesa de centro
      cilindro(g, 0.46, 0.46, 0.04, [X + 1.95, 0.34, zc], carvalho);
      cilindro(g, 0.17, 0.25, 0.34, [X + 1.95, 0, zc], carvalho);
      cilindro(g, 0.05, 0.065, 0.15, [X + 1.84, 0.38, zc - 0.08], branco);
      bloco(g, [0.26, 0.03, 0.19], [X + 2.1, 0.38, zc + 0.1], barro, 0.005);
      // Aparador, quadro e planta ao fundo
      bloco(g, [1.6, 0.5, 0.4], [X + 1.25, 0.14, Z + 0.24], nogueira, 0.015);
      bloco(g, [1.45, 0.14, 0.3], [X + 1.25, 0, Z + 0.22], escuro);
      quadroParede(g, X + 1.25, 1.1, Z + 0.02, 1.15, 0.78);
      planta(g, Math.min(X + 2.45, -0.45), Z + 0.5, 1.2);
      luminaria(g, X + 0.34, 0, zc - 1.5, 1.6);
    } else if (d.tipoComodo === "quarto") {
      const s = e(2.9, 3);
      g.scale.set(s, 1, s);
      const X = -D / s;
      const Z = -L / s;
      const xc = X * 0.53;
      bloco(g, [2.5, 0.014, 1.7], [xc, 0, Z + 1.75], fosco("#DDD5C6"), 0.006);
      bloco(g, [1.72, 1.05, 0.08], [xc, 0, Z + 0.05], nogueira, 0.03);
      bloco(g, [1.62, 0.26, 2.0], [xc, 0.06, Z + 1.1], nogueira, 0.03);
      bloco(g, [1.56, 0.24, 1.94], [xc, 0.3, Z + 1.1], linho, 0.08);
      bloco(g, [1.66, 0.16, 1.3], [xc, 0.43, Z + 1.47], tecidoClaro, 0.07);
      bloco(g, [1.68, 0.1, 0.44], [xc, 0.52, Z + 1.72], tecido, 0.045);
      for (const sx of [-1, 1]) {
        bloco(g, [0.66, 0.17, 0.42], [xc + sx * 0.38, 0.52, Z + 0.34], branco, 0.08).rotation.x =
          -0.3;
        bloco(g, [0.4, 0.42, 0.36], [xc + sx * 1.1, 0.08, Z + 0.22], carvalho, 0.02);
      }
      quadroParede(g, xc, 1.45, Z + 0.02, 1.0, 0.6);
      luminaria(g, xc - 1.1, 0.5, Z + 0.24, 0.46);
      if (X < -3) planta(g, -0.36, Z + 0.36, 0.85);
    } else if (d.tipoComodo === "escritorio") {
      const s = e(2.9, 2.9);
      g.scale.set(s, 1, s);
      const X = -D / s;
      const Z = -L / s;
      const zc = Math.max(Z / 2, -2.0);
      bloco(g, [2.0, 0.014, 2.3], [X + 1.35, 0, zc], fosco("#D5D8D0"), 0.006);
      // Mesa de lado para a janela: a tela não fica contra a luz
      bloco(g, [0.72, 0.035, 1.6], [X + 0.38, 0.71, zc], carvalho, 0.01);
      for (const sz of [-1, 1]) {
        bloco(g, [0.6, 0.71, 0.035], [X + 0.38, 0, zc + sz * 0.7], escuro);
      }
      bloco(g, [0.03, 0.38, 0.66], [X + 0.2, 0.87, zc], escuro, 0.012);
      bloco(g, [0.004, 0.33, 0.61], [X + 0.217, 0.895, zc], fosco("#9DB7C4", { roughness: 0.35 }));
      bloco(g, [0.16, 0.14, 0.05], [X + 0.18, 0.745, zc], escuro);
      bloco(g, [0.14, 0.016, 0.42], [X + 0.52, 0.745, zc], branco, 0.006);
      cilindro(g, 0.035, 0.03, 0.09, [X + 0.55, 0.745, zc + 0.5], barro);
      // Cadeira
      const cx = X + 1.05;
      cilindro(g, 0.25, 0.27, 0.03, [cx, 0.03, zc], escuro);
      cilindro(g, 0.025, 0.025, 0.4, [cx, 0.05, zc], escuro);
      bloco(g, [0.48, 0.08, 0.48], [cx, 0.44, zc], tecido, 0.035);
      bloco(g, [0.07, 0.5, 0.44], [cx + 0.23, 0.58, zc], tecido, 0.03).rotation.z = -0.12;
      // Estante ao fundo
      const ex = X / 2;
      bloco(g, [1.5, 1.7, 0.02], [ex, 0, Z + 0.02], nogueira);
      for (const sx of [-0.75, 0, 0.75])
        bloco(g, [0.03, 1.7, 0.3], [ex + sx, 0, Z + 0.16], nogueira);
      const cores = ["#C07A5A", "#8FA896", "#E6DCC8", "#5E7F63", "#B9A88C"];
      for (let k = 0; k < 5; k++) {
        const y = k * 0.4175;
        bloco(g, [1.5, 0.03, 0.3], [ex, y, Z + 0.16], nogueira);
        if (k === 4) continue;
        for (let c = 0; c < 2; c++) {
          for (let b = 0; b < 4 + ((k + c) % 3) * 2; b++) {
            const a = 0.2 + halton(k * 9 + b + c * 4 + 1, 2) * 0.13;
            bloco(
              g,
              [0.042, a, 0.19],
              [ex - 0.7 + c * 0.75 + b * 0.047 + (k % 2) * 0.16, y + 0.03, Z + 0.17],
              fosco(cores[(b + k + c) % 5]),
            );
          }
        }
      }
      planta(g, -0.42, Z + 0.45, 1);
      luminaria(g, X + 0.3, 0, zc - 1.15, 1.55);
    } else {
      const s = e(1.9, 2.3);
      g.scale.set(s, 1, s);
      const X = -D / s;
      const Z = -L / s;
      const louca = fosco("#FBFAF7", { roughness: 0.3 });
      // Bancada com cuba e espelho na parede oposta à janela
      bloco(g, [0.48, 0.46, 0.95], [X + 0.25, 0.36, -0.95], carvalho, 0.012);
      bloco(g, [0.5, 0.035, 0.98], [X + 0.26, 0.82, -0.95], louca, 0.008);
      cilindro(g, 0.19, 0.14, 0.12, [X + 0.27, 0.855, -0.95], louca);
      cilindro(g, 0.165, 0.165, 0.004, [X + 0.27, 0.972, -0.95], fosco("#C9D2CF"));
      cilindro(g, 0.012, 0.012, 0.26, [X + 0.07, 0.855, -0.95], escuro);
      bloco(g, [0.14, 0.02, 0.022], [X + 0.13, 1.1, -0.95], escuro);
      const espelho = cilindro(
        g,
        0.36,
        0.36,
        0.02,
        [X + 0.014, 1.55, -0.95],
        fosco("#C6D5D4", { roughness: 0.15, metalness: 0.15 }),
      );
      espelho.rotation.z = Math.PI / 2;
      // Box ao fundo
      bloco(g, [D / s, 0.03, 0.85], [X / 2, 0, Z + 0.43], fosco("#C8CBC4"));
      const vidro = bloco(
        g,
        [D / s - 0.75, 1.95, 0.012],
        [X + (D / s - 0.75) / 2, 0.03, Z + 0.86],
        new THREE.MeshStandardMaterial({
          color: "#CFE3E2",
          transparent: true,
          opacity: 0.25,
          roughness: 1,
          depthWrite: false,
        }),
      );
      vidro.castShadow = vidro.receiveShadow = false;
      cilindro(g, 0.012, 0.012, 1.1, [X / 2, 0.98, Z + 0.06], escuro);
      cilindro(g, 0.11, 0.11, 0.02, [X / 2, 2.06, Z + 0.24], escuro);
      bloco(g, [0.02, 0.02, 0.2], [X / 2, 2.08, Z + 0.15], escuro);
      // Vaso
      const vx = -0.42;
      bloco(g, [0.36, 0.36, 0.16], [vx, 0.4, Z + 0.98], louca, 0.03);
      cilindro(g, 0.17, 0.12, 0.38, [vx, 0, Z + 1.24], louca).scale.z = 1.35;
      cilindro(g, 0.185, 0.185, 0.035, [vx, 0.38, Z + 1.24], louca).scale.z = 1.35;
      abajur.position.set(X / 2, H - 0.3, -L / 2);
      cupula = null;
    }
  }

  function montar(d: DadosCena) {
    limparModelo();
    const D = limitar(d.profundidadeM, 1.2, 14);
    const L = limitar(d.larguraFachadaM, 1.2, 14);
    const H = limitar(d.peDireitoM, 2, 6);
    const camadas = CAMADAS_PAREDE[d.envoltoria];
    const t = camadas.reduce((s, c) => s + c.cm, 0) / 100;
    const P = PAREDE_COMUM;
    const banho = d.tipoComodo === "banheiro";

    const interno = fosco(banho ? "#EEF0EC" : "#F5F1E8");
    const externo = fosco(d.corParede);
    const concreto = fosco("#D9DAD5");

    /* base de maquete */
    const folga = 0.95;
    const bx0 = -D - P - folga;
    const bx1 = t + 1.7;
    const bz0 = -L - P - folga;
    const bz1 = 0.5;
    bloco(
      modelo,
      [bx1 - bx0, 0.14, bz1 - bz0],
      [(bx0 + bx1) / 2, -0.3, (bz0 + bz1) / 2],
      fosco("#B7C2B1"),
      0.05,
    );
    bloco(modelo, [1.1, 0.02, L + P], [t + 0.55, -0.165, (-L - P) / 2], fosco("#CFCDC4"), 0.008);
    for (const [x, z, e] of [
      [bx0 + 0.5, bz0 + 0.5, 0.42],
      [bx0 + 1.5, bz0 + 0.45, 0.32],
      [bx1 - 0.35, bz0 + 0.4, 0.3],
    ]) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(e, 4), fosco("#93A88F"));
      m.scale.y = 0.8;
      m.position.set(x, -0.16 + e * 0.62, z);
      m.castShadow = m.receiveShadow = true;
      modelo.add(m);
    }

    /* piso, cobertura e paredes */
    bloco(modelo, [D + P + t, 0.15, L + P], [(t - D - P) / 2, -0.16, (-L - P) / 2], concreto);
    const tex = (banho ? ladrilho : madeira).clone();
    tex.repeat.set(banho ? D / 0.45 : D / 1.5, banho ? L / 0.45 : L / 1.5);
    tex.needsUpdate = true;
    const piso = new THREE.Mesh(
      new THREE.PlaneGeometry(D, L),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }),
    );
    piso.rotation.x = -Math.PI / 2;
    piso.position.set(-D / 2, 0.001, -L / 2);
    piso.receiveShadow = true;
    modelo.add(piso);

    bloco(
      modelo,
      [D + P + t + 0.16, LAJE, L + P + 0.08],
      [(t - D - P) / 2, H, (-L - P - 0.08) / 2],
      fosco("#ECEBE5"),
    );
    bloco(
      modelo,
      [D + P + t + 0.2, 0.035, L + P + 0.1],
      [(t - D - P) / 2, H + LAJE, (-L - P - 0.1) / 2],
      fosco("#A9B0AB"),
    );
    bloco(modelo, [P, H, L + P], [-D - P / 2, 0, (-L - P) / 2], interno);
    bloco(modelo, [D + 0.002, H, P], [-D / 2, 0, -L - P / 2], interno);
    bloco(modelo, [D, 0.07, 0.014], [-D / 2, 0, -L + 0.007], fosco("#FFFFFF"));
    bloco(modelo, [0.014, 0.07, L], [-D + 0.007, 0, -L / 2], fosco("#FFFFFF"));

    /* fachada: uma pele interna clara e o resto na cor da tinta */
    const janelas = calcularJanelas({ ...d, larguraFachadaM: L, peDireitoM: H });
    const pele = (x0: number, esp: number, mat: THREE.Material) => {
      const forma2d = new THREE.Shape(
        [
          [0, 0],
          [L + P, 0],
          [L + P, H],
          [0, H],
        ].map(([a, b]) => new THREE.Vector2(a, b)),
      );
      for (const j of janelas) {
        forma2d.holes.push(
          new THREE.Path(
            [
              [-j.z1, j.y0],
              [-j.z1, j.y1],
              [-j.z0, j.y1],
              [-j.z0, j.y0],
            ].map(([a, b]) => new THREE.Vector2(a, b)),
          ),
        );
      }
      const m = new THREE.Mesh(
        new THREE.ExtrudeGeometry(forma2d, { depth: esp, bevelEnabled: false }),
        mat,
      );
      // O desenho é feito de frente e girado: a largura vira o fundo (-z), a espessura vira +x.
      m.rotation.y = Math.PI / 2;
      m.position.x = x0;
      m.castShadow = m.receiveShadow = true;
      modelo.add(m);
    };
    pele(0, 0.02, interno);
    pele(0.02, t - 0.02, externo);

    /* esquadria, vidro e proteção */
    const aluminio = fosco("#3A423F", { roughness: 0.5 });
    const xv = t * 0.55;
    for (const j of janelas) {
      const lz = j.z1 - j.z0;
      const ly = j.y1 - j.y0;
      const zc = (j.z0 + j.z1) / 2;
      const q = 0.045;
      bloco(modelo, [0.06, q, lz], [xv, j.y0, zc], aluminio);
      bloco(modelo, [0.06, q, lz], [xv, j.y1 - q, zc], aluminio);
      const folhas = Math.max(1, Math.round(lz / 1.05));
      for (let i = 0; i <= folhas; i++) {
        const z = j.z0 + q / 2 + ((lz - q) * i) / folhas;
        bloco(modelo, [0.06, ly, q], [xv, j.y0, z], aluminio);
      }
      const vidro = bloco(
        modelo,
        [0.012, ly, lz],
        [xv, j.y0, zc],
        new THREE.MeshStandardMaterial({
          color: "#A9CDD6",
          transparent: true,
          opacity: 0.24,
          roughness: 0.08,
          depthWrite: false,
        }),
      );
      vidro.castShadow = vidro.receiveShadow = false;
      bloco(
        modelo,
        [t + 0.05, 0.03, lz + 0.06],
        [t / 2 + 0.025, j.y0 - 0.03, zc],
        fosco("#E6E4DC"),
      );

      if (d.reducaoSolarBrise > 0 && d.reducaoSolarBrise < 55) {
        const prof = limitar(d.reducaoSolarBrise / 50, 0.2, 1.1);
        bloco(
          modelo,
          [prof, 0.07, lz + 0.4],
          [t + prof / 2, Math.min(j.y1 + 0.06, H - 0.1), zc],
          fosco("#E9E7DF"),
          0.01,
        );
      } else if (d.reducaoSolarBrise >= 55) {
        const lamina = fosco("#B98A5E", { roughness: 0.7 });
        const passo = 0.19;
        const n = Math.max(2, Math.ceil((ly + 0.1) / passo));
        for (let i = 0; i < n; i++) {
          const m = bloco(
            modelo,
            [0.2, 0.025, lz + 0.16],
            [t + 0.2, j.y0 + 0.02 + (i * (ly + 0.06)) / (n - 1), zc],
            lamina,
          );
          m.rotation.z = -limitar((d.reducaoSolarBrise - 50) / 60, 0.1, 0.75);
        }
        const mont = Math.max(1, Math.round(lz / 1.5));
        for (let i = 0; i <= mont; i++) {
          bloco(
            modelo,
            [0.035, ly + 0.2, 0.035],
            [t + 0.2, j.y0 - 0.06, j.z0 - 0.06 + ((lz + 0.12) * i) / mont],
            aluminio,
          );
        }
      }
    }

    /* faces cortadas, com as camadas da parede em medida real */
    const face = (x0: number, x1: number, y0: number, y1: number, cor: string, z = 0.004) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0, y1 - y0),
        new THREE.MeshBasicMaterial({ color: cor }),
      );
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
      m.userData.corte = true;
      modelo.add(m);
    };
    face(-D - P, t, -0.16, 0, "#59635F");
    face(-D - P - 0.08, t + 0.08, H, H + LAJE, "#59635F", 0.006);
    face(-D - P, -D, 0, H, "#59635F");
    let x = t;
    for (const c of camadas) {
      face(x - c.cm / 100, x, 0, H, c.cor);
      x -= c.cm / 100;
    }
    face(t - 0.012, t, 0, H, d.corParede, 0.006);

    mobiliar(d, D, L, H);

    const fecha = new THREE.Mesh(
      new THREE.PlaneGeometry(D + P + t, H + LAJE),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }),
    );
    fecha.position.set((t - D - P) / 2, (H + LAJE) / 2, 0.001);
    fecha.castShadow = true;
    modelo.add(fecha);
    parede = fecha;

    const caixa = new THREE.Box3(
      new THREE.Vector3(bx0, -0.3, bz0),
      new THREE.Vector3(bx1, H + LAJE, bz1),
    );
    caixa.getCenter(centro);
    raio = caixa.getSize(new THREE.Vector3()).length() / 2;
    enquadrar(caixa);
  }

  let caixaAtual: THREE.Box3 | null = null;
  const dirCamera = new THREE.Vector3();
  /** Aproxima a câmera até a maquete encher o quadro, com folga para os rótulos no alto. */
  function enquadrar(caixa: THREE.Box3) {
    caixaAtual = caixa;
    const az = 0.4;
    const el = 0.15;
    dirCamera.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camera.aspect = largura && altura ? largura / altura : 4 / 3;
    const cantos: THREE.Vector3[] = [];
    for (const a of [caixa.min.x, caixa.max.x])
      for (const b of [caixa.min.y, caixa.max.y])
        for (const c of [caixa.min.z, caixa.max.z]) cantos.push(new THREE.Vector3(a, b, c));
    const alvo = centro.clone();
    let dist = raio * 6;
    const topo = 0.64;
    for (let i = 0; i < 14; i++) {
      camera.position.copy(alvo).addScaledVector(dirCamera, dist);
      camera.lookAt(alvo);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const p = cantos.map((c) => c.clone().project(camera));
      const xs = p.map((q) => q.x);
      const ys = p.map((q) => q.y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const mov = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2 - (topo - 0.93) / 2, 0);
      const meiaAlt = Math.tan((camera.fov * Math.PI) / 360) * dist;
      alvo.add(
        new THREE.Vector3(mov.x * meiaAlt * camera.aspect, mov.y * meiaAlt, 0).applyQuaternion(
          camera.quaternion,
        ),
      );
      dist *= Math.max((x1 - x0) / 1.88, (y1 - y0) / (topo + 0.93));
    }
    camera.near = Math.max(0.1, dist - raio * 2);
    camera.far = dist + raio * 3;
    camera.updateProjectionMatrix();
  }

  function iluminar(d: DadosCena) {
    const s = solNaFachadaEmMarco(d.hora, d.orientacao);
    // Quem olha o corte tem a fachada à direita: o fundo do desenho é a direita de quem está na rua.
    sol.set(s.fora, s.cima, -s.direita).normalize();
    dia = limitar(s.cima / 0.3, 0, 1);
    forcaSol = s.acimaDoHorizonte ? 4.3 * limitar(s.cima / 0.22, 0, 1) ** 0.6 : 0;

    const baixo = 1 - limitar(s.cima / 0.45, 0, 1);
    const mistura = (a: string, b: string, k: number) =>
      new THREE.Color(a).lerp(new THREE.Color(b), k);
    const topo = mistura("#1B2836", "#D3E3EA", dia);
    const base = mistura("#33424F", "#F3F2EC", dia);
    if (dia > 0) base.lerp(new THREE.Color("#F4DCC2"), baixo * dia * 0.75);
    const g = ceu.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, `#${topo.getHexString()}`);
    grad.addColorStop(1, `#${base.getHexString()}`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
    texCeu.needsUpdate = true;

    ambiente.color.copy(mistura("#4A5C74", "#F4F7FA", dia));
    ambiente.groundColor.copy(mistura("#2C3340", "#E9DECF", dia));
    ambiente.intensity = 0.6 + 0.6 * dia;

    const noite = 1 - dia;
    abajur.intensity = 7 * noite;
    abajur.castShadow = noite > 0;
    if (cupula) cupula.emissiveIntensity = 1.5 * noite;

    // Luz que a mancha de sol devolve para o cômodo
    const entra = s.bateNaFachada ? s.fora * limitar(s.cima / 0.22, 0, 1) : 0;
    const passa = 1 - (d.reducaoSolarBrise / 100) * 0.85;
    rebatida.intensity =
      d.tipoComodo === "banheiro"
        ? 0
        : 2 * limitar(d.profundidadeM / 4.5, 0.25, 1) * entra * passa * (d.percentualVidro / 40);
    const alcance =
      s.cima > 0.05 ? limitar((1.5 * s.fora) / s.cima, 0.3, d.profundidadeM * 0.7) : 1;
    rebatida.position.set(-alcance, 0.5, -d.larguraFachadaM / 2);

    modelo.traverse((o) => {
      if (!o.userData.corte) return;
      const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
      o.userData.cor ??= m.color.clone();
      m.color.copy(o.userData.cor).multiplyScalar(0.45 + 0.55 * dia);
    });
  }

  const corSol = new THREE.Color();
  const dir = new THREE.Vector3();
  const u = new THREE.Vector3();
  const w = new THREE.Vector3();
  function amostrar(i: number) {
    const ehSol = i % 2 === 0;
    const k = Math.floor(i / 2) + 1;
    const a = halton(k, 2);
    const b = halton(k, 3) * Math.PI * 2;
    if (parede) parede.visible = ehSol;
    if (i === 1) abajur.shadow.needsUpdate = true;
    if (ehSol) {
      dir.copy(sol);
      const baixo = 1 - limitar(sol.y / 0.5, 0, 1);
      corSol.set("#FFF3DF").lerp(new THREE.Color("#FFC98C"), baixo * 0.7);
      luz.color.copy(corSol);
      luz.intensity = forcaSol * 2;
    } else {
      // Céu: vem do lado aberto do corte, de posições espalhadas
      dir.set(0.22, 0.5, 0.95).normalize();
      luz.color.set(dia > 0.3 ? "#F7FAFF" : "#8FA6C8");
      luz.intensity = (0.25 + 1.45 * dia) * 2;
    }
    u.set(0, 1, 0).cross(dir).normalize();
    w.copy(dir).cross(u);
    const abertura = ehSol ? 0.012 : 0.95;
    luz.shadow.radius = ehSol ? 1 : 5;
    const r = Math.sqrt(a) * abertura;
    dir
      .addScaledVector(u, Math.cos(b) * r)
      .addScaledVector(w, Math.sin(b) * r)
      .normalize();
    if (!ehSol && dir.y < 0.06) dir.setY(0.06).normalize();
    luz.target.position.copy(centro);
    luz.position.copy(centro).addScaledVector(dir, raio * 2);
    const sc = luz.shadow.camera;
    sc.left = sc.bottom = -raio;
    sc.right = sc.top = raio;
    sc.near = raio * 0.5;
    sc.far = raio * 3.5;
    sc.updateProjectionMatrix();
    camera.setViewOffset(
      amostra.width,
      amostra.height,
      halton(i + 1, 2) - 0.5,
      halton(i + 1, 3) - 0.5,
      amostra.width,
      amostra.height,
    );

    renderer.setRenderTarget(amostra);
    renderer.render(cena, camera);
    matSoma.uniforms.a.value = somaA.texture;
    matSoma.uniforms.b.value = amostra.texture;
    matSoma.uniforms.k.value = 1 / (i + 1);
    quad.material = matSoma;
    renderer.setRenderTarget(somaB);
    renderer.render(cenaQuad, camQuad);
    [somaA, somaB] = [somaB, somaA];
  }

  function passo() {
    quadro = 0;
    if (!dados || !largura || !altura) return;
    const inicio = performance.now();
    // Poucas por quadro, para não travar o toque em celular mais simples.
    const limite = Math.min(AMOSTRAS, feitas + 4);
    // Sempre em pares (sol + céu), para o brilho não oscilar enquanto a imagem se forma.
    do {
      amostrar(feitas++);
      amostrar(feitas++);
    } while (feitas < 6 || (feitas < limite && performance.now() - inicio < 8));
    matFinal.uniforms.a.value = somaA.texture;
    quad.material = matFinal;
    renderer.setRenderTarget(null);
    renderer.render(cenaQuad, camQuad);
    canvas.dataset.pronto = feitas >= AMOSTRAS ? "sim" : "nao";
    if (feitas < AMOSTRAS) quadro = requestAnimationFrame(passo);
  }

  function recomecar() {
    feitas = 0;
    canvas.dataset.pronto = "nao";
    if (!quadro) quadro = requestAnimationFrame(passo);
  }

  return {
    atualizar(d: DadosCena) {
      dados = d;
      const { hora: _h, orientacao: _o, intensidadeSolar: _i, ...forma } = d;
      const chave = JSON.stringify(forma);
      if (chave !== chaveModelo) {
        chaveModelo = chave;
        montar(d);
      }
      iluminar(d);
      recomecar();
    },
    redimensionar(l: number, a: number) {
      if (!l || !a || (l === largura && a === altura)) return;
      largura = l;
      altura = a;
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(l, a, false);
      const t = renderer.getDrawingBufferSize(new THREE.Vector2());
      for (const alvo of [amostra, somaA, somaB]) alvo.setSize(t.x, t.y);
      if (caixaAtual) enquadrar(caixaAtual);
      recomecar();
    },
    destruir() {
      if (quadro) cancelAnimationFrame(quadro);
      limparModelo();
      for (const x of [
        amostra,
        somaA,
        somaB,
        matSoma,
        matFinal,
        quad.geometry,
        texCeu,
        madeira,
        ladrilho,
      ])
        x.dispose();
      luz.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}

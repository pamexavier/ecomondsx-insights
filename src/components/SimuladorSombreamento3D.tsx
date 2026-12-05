import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { toast } from "sonner";
import {
  Play,
  Pause,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sun,
  Building2,
  Cloud,
  Layers,
  TreePine,
  Camera,
  Maximize2,
  Minimize2,
  Compass,
  Orbit,
  Minus,
  Plus,
  Clock,
  Info,
  Satellite,
  FilePlus2,
  Flame,
} from "lucide-react";
import { formatarNumero } from "@/utils/calculosBioclimaticos";

const CORES_ESTACAO: Record<string, string> = {
  Verao: "#F59E0B",
  Outono: "#DC2626",
  Inverno: "#3B82F6",
  Primavera: "#10B981",
};

const ROTULO_ESTACAO: Record<string, string> = {
  Verao: "Verão",
  Outono: "Outono",
  Inverno: "Inverno",
  Primavera: "Primavera",
};

const ROSA_NOME = [
  "Norte",
  "Norte-nordeste",
  "Nordeste",
  "Leste-nordeste",
  "Leste",
  "Leste-sudeste",
  "Sudeste",
  "Sul-sudeste",
  "Sul",
  "Sul-sudoeste",
  "Sudoeste",
  "Oeste-sudoeste",
  "Oeste",
  "Oeste-noroeste",
  "Noroeste",
  "Norte-noroeste",
];

const AZ_NOMINAL: Record<string, number> = {
  norte: 0,
  nordeste: 45,
  leste: 90,
  sudeste: 135,
  sul: 180,
  sudoeste: 225,
  oeste: 270,
  noroeste: 315,
};

const norm360 = (g: number) => ((g % 360) + 360) % 360;
const diffAngular = (a: number, b: number) =>
  Math.abs(((a - b + 540) % 360) - 180);
const rad = (g: number) => (g * Math.PI) / 180;

const dirAz = (az: number) =>
  new THREE.Vector3(Math.sin(rad(az)), 0, -Math.cos(rad(az)));

const posSol = (az: number, el: number, R = 82, cx = 0, cz = 0) =>
  new THREE.Vector3(
    cx + R * Math.cos(rad(el)) * Math.sin(rad(az)),
    Math.max(2, R * Math.sin(rad(el))),
    cz - R * Math.cos(rad(el)) * Math.cos(rad(az)),
  );

function nomeOrientacao(az: number) {
  return ROSA_NOME[Math.round(norm360(az) / 22.5) % 16];
}

function formatarHoraDecimal(hora: number): string {
  if (!Number.isFinite(hora)) return "—";
  const totalMin = Math.round(hora * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function interpolarAzimute(az1: number, az2: number, t: number): number {
  const delta = (((az2 - az1 + 540) % 360) - 180);
  return norm360(az1 + delta * t);
}

function lerpColorHex(hexA: string, hexB: string, t: number): THREE.Color {
  return new THREE.Color(hexA).lerp(new THREE.Color(hexB), Math.max(0, Math.min(1, t)));
}

function atualizarCeuDinamico(
  canvas: HTMLCanvasElement,
  elevacao: number,
): { fogColor: THREE.Color; sunColor: THREE.Color; skyHex: number; groundHex: number } {
  const el = Math.max(0, Math.min(90, Number.isFinite(elevacao) ? elevacao : 35));
  // tGolden: 0 = baixa elevação (golden hour), 1 = sol alto (estúdio claro)
  const tLow = Math.max(0, Math.min(1, (el - 4) / 22));
  const tHigh = Math.max(0, Math.min(1, (el - 26) / 34));

  const zenite = lerpColorHex("#6B8BB8", "#9EC7E8", tLow).lerp(
    new THREE.Color("#88BAE4"),
    tHigh * 0.5,
  );
  const meio = lerpColorHex("#DFC8BA", "#DCECF8", tLow).lerp(
    new THREE.Color("#D5E9F7"),
    tHigh * 0.4,
  );
  const horizonte = lerpColorHex("#F5CFA8", "#EFF5F2", tLow).lerp(
    new THREE.Color("#F3F8F5"),
    tHigh * 0.4,
  );

  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, `#${zenite.getHexString()}`);
    grad.addColorStop(0.52, `#${meio.getHexString()}`);
    grad.addColorStop(1, `#${horizonte.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const sunColor = lerpColorHex("#FFB673", "#FFF2D6", tLow).lerp(
    new THREE.Color("#FFFDF6"),
    tHigh * 0.65,
  );
  const fogColor = horizonte.clone().lerp(meio, 0.25);
  const skyLightColor = lerpColorHex("#FFE4CC", "#FFFFFF", tLow);
  const groundLightColor = lerpColorHex("#C8B8A6", "#D4E1D9", tLow);

  return {
    fogColor,
    sunColor,
    skyHex: skyLightColor.getHex(),
    groundHex: groundLightColor.getHex(),
  };
}

function criarRotuloHoraArco(txt: string, cor: string) {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 40;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(15, 23, 42, 0.78)";
  g.beginPath();
  g.roundRect(4, 4, 88, 32, 16);
  g.fill();
  g.strokeStyle = cor;
  g.lineWidth = 2;
  g.stroke();
  g.font = "bold 20px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#F8FAFC";
  g.fillText(txt, 48, 21);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }),
  );
  s.scale.set(5.4, 2.25, 1);
  return s;
}

function criarAnelBussola(raio: number, azFachada: number, minH: number) {
  const g = new THREE.Group();
  const rAnel = raio + 1.0;

  // Anel técnico discreto na borda do plinto
  const anel = new THREE.Mesh(
    new THREE.RingGeometry(rAnel - 0.14, rAnel + 0.14, 128),
    new THREE.MeshBasicMaterial({
      color: "#64748B",
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  anel.rotation.x = -Math.PI / 2;
  anel.position.y = minH + 0.08;
  g.add(anel);

  // Marcações de grau a cada 15° (maiores a cada 45°)
  const tickPos: number[] = [];
  for (let az = 0; az < 360; az += 15) {
    const d = dirAz(az);
    const maior = az % 45 === 0;
    const r0 = rAnel - (maior ? 1.15 : 0.55);
    const r1 = rAnel + (maior ? 0.65 : 0.25);
    const y = minH + 0.1;
    tickPos.push(d.x * r0, y, d.z * r0, d.x * r1, y, d.z * r1);
  }
  const geoTicks = new THREE.BufferGeometry();
  geoTicks.setAttribute("position", new THREE.Float32BufferAttribute(tickPos, 3));
  g.add(
    new THREE.LineSegments(
      geoTicks,
      new THREE.LineBasicMaterial({
        color: "#475569",
        transparent: true,
        opacity: 0.55,
      }),
    ),
  );

  // Vetor indicador da orientação da fachada na borda do anel
  const dF = dirAz(azFachada);
  const setaPos = [
    dF.x * (rAnel - 2.2),
    minH + 0.16,
    dF.z * (rAnel - 2.2),
    dF.x * (rAnel + 1.4),
    minH + 0.16,
    dF.z * (rAnel + 1.4),
  ];
  const geoSeta = new THREE.BufferGeometry();
  geoSeta.setAttribute("position", new THREE.Float32BufferAttribute(setaPos, 3));
  g.add(
    new THREE.Line(
      geoSeta,
      new THREE.LineBasicMaterial({ color: "#F59E0B" }),
    ),
  );
  const ponta = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 1.9, 12),
    new THREE.MeshBasicMaterial({ color: "#F59E0B" }),
  );
  ponta.position.set(dF.x * (rAnel + 1.6), minH + 0.2, dF.z * (rAnel + 1.6));
  ponta.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(dF.x, 0, dF.z).normalize(),
  );
  g.add(ponta);

  return g;
}

type EstadoPonto = "sol" | "bloqueado" | "sem";

function decodificarElevacoes(modelo3D: any): Int16Array | null {
  if (!modelo3D) return null;
  const cols = Number(modelo3D.largura);
  const rows = Number(modelo3D.altura);
  if (!(cols > 1 && rows > 1)) return null;
  const esperado = cols * rows;

  if (typeof modelo3D.elevacoesB64 === "string" && modelo3D.elevacoesB64.length > 0) {
    try {
      const bin = atob(modelo3D.elevacoesB64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const arr = new Int16Array(bytes.buffer);
      return arr.length === esperado ? arr : null;
    } catch {
      return null;
    }
  }

  if (
    Array.isArray(modelo3D.elevacoesDecimetros) &&
    modelo3D.elevacoesDecimetros.length === esperado
  ) {
    return Int16Array.from(modelo3D.elevacoesDecimetros);
  }
  return null;
}

function decodificarMascaraEdificios(
  modelo3D: any,
  esperado: number,
): Uint8Array | null {
  if (
    Array.isArray(modelo3D?.mascaraEdificios) &&
    modelo3D.mascaraEdificios.length === esperado
  ) {
    return Uint8Array.from(modelo3D.mascaraEdificios);
  }

  if (
    typeof modelo3D?.mascaraEdificiosB64 === "string" &&
    modelo3D.mascaraEdificiosB64.length > 0
  ) {
    try {
      const bin = atob(modelo3D.mascaraEdificiosB64);
      const mascara = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) mascara[i] = bin.charCodeAt(i);
      return mascara.length === esperado ? mascara : null;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Limpa a malha DSM sem perder o formato dos telhados:
 * Preenche pequenos vazios, remove picos isolados e suaviza sem apagar bordas de telhado.
 */
function limparElevacoesDSM(
  bruto: Int16Array | null,
  cols: number,
  rows: number,
): Int16Array | null {
  if (!bruto || cols < 3 || rows < 3) return bruto;
  const NODATA = -32768;

  const preencherFalhasLocais = (src: Int16Array) => {
    let atual = src;
    for (let passada = 0; passada < 2; passada++) {
      const proxima = atual.slice();
      let preenchidos = 0;
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          const idx = r * cols + c;
          if (atual[idx] !== NODATA) continue;

          const vizinhos: number[] = [];
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const valor = atual[(r + dr) * cols + c + dc];
              if (valor !== NODATA) vizinhos.push(valor);
            }
          }
          if (vizinhos.length < 5) continue;

          vizinhos.sort((a, b) => a - b);
          proxima[idx] = vizinhos[Math.floor(vizinhos.length / 2)];
          preenchidos++;
        }
      }
      if (preenchidos === 0) break;
      atual = proxima;
    }
    return atual;
  };

  const mediana3x3 = (src: Int16Array) => {
    const out = new Int16Array(src.length);
    const viz = new Int16Array(9);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const v0 = src[idx];
        if (v0 === NODATA) {
          out[idx] = NODATA;
          continue;
        }
        let n = 0;
        for (let dr = -1; dr <= 1; dr++) {
          const rr = r + dr;
          if (rr < 0 || rr >= rows) continue;
          for (let dc = -1; dc <= 1; dc++) {
            const cc = c + dc;
            if (cc < 0 || cc >= cols) continue;
            const val = src[rr * cols + cc];
            if (val !== NODATA) viz[n++] = val;
          }
        }
        if (n === 0) {
          out[idx] = v0;
        } else {
          // Insertion sort rápido em até 9 elementos
          for (let i = 1; i < n; i++) {
            const k = viz[i];
            let j = i - 1;
            while (j >= 0 && viz[j] > k) {
              viz[j + 1] = viz[j];
              j--;
            }
            viz[j + 1] = k;
          }
          out[idx] = viz[n >> 1];
        }
      }
    }
    return out;
  };

  // Duas passadas de mediana eliminam postes e espinhos sem arredondar quinas de telhado
  const semEspinhos = mediana3x3(mediana3x3(preencherFalhasLocais(bruto)));

  // Suavização bilateral leve (limiar 12 dm = 1,2 m) para alisar pistas e telhados
  const limpo = new Int16Array(semEspinhos.length);
  const LIMIAR_DM = 12;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const v0 = semEspinhos[idx];
      if (v0 === NODATA) {
        limpo[idx] = NODATA;
        continue;
      }
      let soma = 0;
      let peso = 0;
      for (let dr = -1; dr <= 1; dr++) {
        const rr = r + dr;
        if (rr < 0 || rr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const cc = c + dc;
          if (cc < 0 || cc >= cols) continue;
          const val = semEspinhos[rr * cols + cc];
          if (val !== NODATA && Math.abs(val - v0) <= LIMIAR_DM) {
            const w = dr === 0 && dc === 0 ? 2 : 1;
            soma += val * w;
            peso += w;
          }
        }
      }
      limpo[idx] = peso > 0 ? Math.round(soma / peso) : v0;
    }
  }
  return limpo;
}

function amostrarAlturaMalha(
  elev: Int16Array | null,
  cols: number,
  rows: number,
  raio: number,
  passo: number,
  xm: number,
  ym: number,
): number {
  if (!elev) return 0;
  const c = Math.round((xm + raio) / passo);
  const r = Math.round((raio - ym) / passo);
  if (c < 0 || c >= cols || r < 0 || r >= rows) return 0;
  const v = elev[r * cols + c];
  return v === -32768 ? 0 : v / 10;
}

function pontoDentroPoligono(x: number, y: number, poligono: number[][]) {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const xi = Number(poligono[i]?.[0]);
    const yi = Number(poligono[i]?.[1]);
    const xj = Number(poligono[j]?.[0]);
    const yj = Number(poligono[j]?.[1]);
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      dentro = !dentro;
    }
  }
  return dentro;
}

function areaPoligonoXY(poligono: number[][]) {
  if (poligono.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < poligono.length; i++) {
    const atual = poligono[i];
    const proximo = poligono[(i + 1) % poligono.length];
    area +=
      Number(atual?.[0]) * Number(proximo?.[1]) -
      Number(proximo?.[0]) * Number(atual?.[1]);
  }
  return Math.abs(area) / 2;
}

function liberar(obj: THREE.Object3D) {
  obj.traverse((o: any) => {
    o.geometry?.dispose?.();
    const m = o.material;
    if (m) {
      (Array.isArray(m) ? m : [m]).forEach((mm: any) => {
        mm.map?.dispose?.();
        mm.alphaMap?.dispose?.();
        mm.dispose?.();
      });
    }
  });
}

function limpar(grupo: THREE.Group) {
  while (grupo.children.length) {
    const c = grupo.children[0];
    grupo.remove(c);
    liberar(c);
  }
}

function criarBrilhoSol() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,250,210,1)");
  gr.addColorStop(0.3, "rgba(253,224,71,0.7)");
  gr.addColorStop(0.68, "rgba(245,158,11,0.18)");
  gr.addColorStop(1, "rgba(245,158,11,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }),
  );
  s.scale.set(24, 24, 1);
  return s;
}

function rotuloCardeal(txt: string, cor: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.beginPath();
  g.arc(32, 32, 24, 0, Math.PI * 2);
  g.fillStyle = "rgba(15, 23, 42, 0.78)";
  g.fill();
  g.font = "bold 28px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = cor;
  g.fillText(txt, 32, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }),
  );
  s.scale.set(4.2, 4.2, 1);
  return s;
}

/* ────────────────────────────────────────────────────────────────────────
   ENTORNO REALISTA: árvores, casas com telhado, prédios com janelas,
   rua com calçadas, postes e raio solar animado.
   Determinístico (mesma semente = mesmo entorno).
──────────────────────────────────────────────────────────────────────── */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VERDES = ["#4F8A4B", "#5E9B52", "#3F7A45", "#6BA85A", "#4A8247"];

function criarArvore(
  rng: () => number,
  altura = 7,
  tipo?: "copa" | "pinus",
) {
  const g = new THREE.Group();
  const t = tipo ?? (rng() < 0.75 ? "copa" : "pinus");
  const alturaTronco = altura * (t === "copa" ? 0.38 : 0.25);
  const tronco = new THREE.Mesh(
    new THREE.CylinderGeometry(altura * 0.025, altura * 0.04, alturaTronco, 7),
    new THREE.MeshStandardMaterial({ color: "#7A5A3C", roughness: 1 }),
  );
  tronco.position.y = alturaTronco / 2;
  tronco.castShadow = true;
  g.add(tronco);

  const matCopa = new THREE.MeshStandardMaterial({
    color: VERDES[Math.floor(rng() * VERDES.length)],
    roughness: 0.95,
    flatShading: true,
  });

  if (t === "copa") {
    const n = 3 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const r = altura * (0.2 + rng() * 0.08);
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), matCopa);
      blob.position.set(
        (rng() - 0.5) * altura * 0.28,
        alturaTronco + r * 0.9 + rng() * altura * 0.22,
        (rng() - 0.5) * altura * 0.28,
      );
      blob.scale.y = 0.88;
      blob.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      blob.castShadow = true;
      blob.receiveShadow = true;
      g.add(blob);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const r = altura * (0.24 - i * 0.05);
      const h = altura * 0.42;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), matCopa);
      cone.position.y = alturaTronco + h * 0.45 + i * h * 0.5;
      cone.castShadow = true;
      g.add(cone);
    }
  }
  g.scale.setScalar(0.9 + rng() * 0.25);
  return g;
}

const PAREDES = ["#F1E6D3", "#EBD9C0", "#E4E8DC", "#F4EDE0", "#E8D5C4", "#DDE6E8"];
const TELHADOS = ["#B5543A", "#A64B35", "#8E4A3A", "#9C5B45"];

function criarCasa(rng: () => number, w: number, d: number, h: number) {
  const g = new THREE.Group();
  const parede = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color: PAREDES[Math.floor(rng() * PAREDES.length)],
      roughness: 0.92,
    }),
  );
  parede.position.y = h / 2;
  parede.castShadow = true;
  parede.receiveShadow = true;
  g.add(parede);

  const hTel = Math.min(w, d) * 0.3 + 0.6;
  const beiral = 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 - beiral, 0);
  shape.lineTo(w / 2 + beiral, 0);
  shape.lineTo(0, hTel);
  shape.closePath();
  const geoTel = new THREE.ExtrudeGeometry(shape, {
    depth: d + beiral * 2,
    bevelEnabled: false,
  });
  geoTel.translate(0, 0, -(d + beiral * 2) / 2);
  const telhado = new THREE.Mesh(
    geoTel,
    new THREE.MeshStandardMaterial({
      color: TELHADOS[Math.floor(rng() * TELHADOS.length)],
      roughness: 0.85,
      flatShading: true,
    }),
  );
  telhado.position.y = h;
  telhado.castShadow = true;
  telhado.receiveShadow = true;
  g.add(telhado);

  const matVidro = new THREE.MeshStandardMaterial({
    color: "#7FA3B8",
    roughness: 0.2,
    metalness: 0.3,
  });
  const porta = new THREE.Mesh(
    new THREE.BoxGeometry(1, 2.1, 0.08),
    new THREE.MeshStandardMaterial({ color: "#6B4A33", roughness: 0.8 }),
  );
  porta.position.set(-w * 0.18, 1.05, d / 2 + 0.03);
  g.add(porta);
  for (const fx of [0.22, 0.38]) {
    const jan = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.08), matVidro);
    jan.position.set(w * fx, h * 0.55, d / 2 + 0.03);
    g.add(jan);
  }
  return g;
}

let texJanelas: THREE.CanvasTexture | null = null;
function texturaJanelas() {
  if (texJanelas) return texJanelas;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#D9DEDB";
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#6F8FA3";
  g.fillRect(10, 14, 44, 30);
  g.fillStyle = "rgba(255,255,255,0.35)";
  g.fillRect(10, 14, 44, 8);
  g.fillStyle = "#B8C0BC";
  g.fillRect(8, 46, 48, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  texJanelas = tex;
  return tex;
}

function criarPredio(w: number, h: number, d: number) {
  const andares = Math.max(1, Math.round(h / 3));
  const lado = (rx: number) => {
    const t = texturaJanelas().clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, Math.round(rx / 3)), andares);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  };
  const topo = new THREE.MeshStandardMaterial({ color: "#BFC7C3", roughness: 0.95 });
  const mats = [lado(d), lado(d), topo, topo, lado(w), lado(w)];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.position.y = h / 2;
  m.castShadow = true;
  m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  const cx = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.3, 1.6, d * 0.3),
    new THREE.MeshStandardMaterial({ color: "#A9B2AE", roughness: 0.9 }),
  );
  cx.position.y = h + 0.8;
  cx.castShadow = true;
  g.add(cx);
  return g;
}

function criarRua(comprimento: number, largura = 7) {
  const g = new THREE.Group();
  const asfalto = new THREE.Mesh(
    new THREE.PlaneGeometry(comprimento, largura),
    new THREE.MeshStandardMaterial({ color: "#5C6468", roughness: 0.95 }),
  );
  asfalto.rotation.x = -Math.PI / 2;
  asfalto.position.y = 0.03;
  asfalto.receiveShadow = true;
  g.add(asfalto);

  for (const sinal of [-1, 1]) {
    const calcada = new THREE.Mesh(
      new THREE.PlaneGeometry(comprimento, 2.2),
      new THREE.MeshStandardMaterial({ color: "#C9CDC8", roughness: 1 }),
    );
    calcada.rotation.x = -Math.PI / 2;
    calcada.position.set(0, 0.06, sinal * (largura / 2 + 1.1));
    calcada.receiveShadow = true;
    g.add(calcada);
  }
  const matFaixa = new THREE.MeshBasicMaterial({ color: "#F2E7A6" });
  for (let x = -comprimento / 2 + 3; x < comprimento / 2 - 2; x += 5) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.18), matFaixa);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x, 0.045, 0);
    g.add(f);
  }
  return g;
}

function criarPoste() {
  const g = new THREE.Group();
  const haste = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 6, 6),
    new THREE.MeshStandardMaterial({
      color: "#6B7280",
      roughness: 0.6,
      metalness: 0.4,
    }),
  );
  haste.position.y = 3;
  haste.castShadow = true;
  g.add(haste);
  return g;
}

function criarEntornoRealista(op: {
  raio: number;
  centro: THREE.Vector3;
  direcaoFachada: THREE.Vector3;
  poligonoXY: number[][];
  evitar?: { x: number; z: number; r: number }[];
  semente?: number;
}) {
  const rng = mulberry32(op.semente ?? 20240);
  const raiz = new THREE.Group();
  const f = op.direcaoFachada.clone().setY(0).normalize();
  const u = new THREE.Vector3(-f.z, 0, f.x);
  const theta = Math.atan2(-u.z, u.x);

  let proj = 8;
  if (op.poligonoXY.length >= 3) {
    proj = Math.max(
      ...op.poligonoXY.map(
        ([x, y]) =>
          (Number(x) - op.centro.x) * f.x + (-Number(y) - op.centro.z) * f.z,
      ),
    );
  }
  const dRua = Math.max(11, proj + 7);
  const rua = criarRua(
    Math.max(
      10,
      2 * Math.sqrt(Math.max(0, op.raio ** 2 - dRua ** 2)) * 0.97,
    ),
  );
  rua.position.set(
    op.centro.x + f.x * dRua,
    0,
    op.centro.z + f.z * dRua,
  );
  rua.rotation.y = theta;
  raiz.add(rua);

  const proibido = (x: number, z: number, folga: number) => {
    if (op.poligonoXY.length >= 3) {
      const testes = [
        [0, 0],
        [folga, 0],
        [-folga, 0],
        [0, folga],
        [0, -folga],
      ];
      for (const [dx, dz] of testes) {
        if (pontoDentroPoligono(x + dx, -(z + dz), op.poligonoXY)) return true;
      }
    }
    if (Math.hypot(x - op.centro.x, z - op.centro.z) < 8 + folga * 0.5) {
      return true;
    }
    return (op.evitar ?? []).some(
      (o) => Math.hypot(x - o.x, z - o.z) < o.r + folga,
    );
  };
  const dentroTerreno = (x: number, z: number, m = 4) =>
    Math.hypot(x - op.centro.x, z - op.centro.z) < op.raio - m;
  const noLocal = (s: number, t: number) =>
    new THREE.Vector3(
      op.centro.x + u.x * s + f.x * t,
      0,
      op.centro.z + u.z * s + f.z * t,
    );

  const fileiras = [
    { t: dRua + 4 + 7, olha: -1 },
    { t: dRua - 4 - 8, olha: +1 },
    { t: -(proj + 14), olha: -1 },
  ];
  for (const fi of fileiras) {
    let s = -op.raio;
    while (s < op.raio) {
      const w = 7 + rng() * 5;
      const d = 8 + rng() * 4;
      s += w / 2 + 2 + rng() * 3;
      const p = noLocal(s, fi.t);
      const ehPredio = fi.t > dRua && rng() < 0.12 && Math.abs(fi.t) > 25;
      const h = ehPredio ? 9 + rng() * 8 : 3 + rng() * 2.6;
      const sCentro = s;
      s += w / 2;
      if (
        !dentroTerreno(p.x, p.z, 6) ||
        proibido(p.x, p.z, Math.max(w, d) * 0.7)
      ) {
        continue;
      }
      const casa = ehPredio
        ? criarPredio(w, h, d)
        : criarCasa(rng, w, d, h);
      casa.position.set(p.x, 0, p.z);
      casa.rotation.y =
        theta +
        (fi.olha === -1 ? Math.PI / 2 : -Math.PI / 2) +
        (rng() - 0.5) * 0.03;
      raiz.add(casa);

      if (rng() < 0.55) {
        const q = noLocal(
          sCentro + (rng() - 0.5) * w,
          fi.t - fi.olha * (d / 2 + 3.5),
        );
        if (dentroTerreno(q.x, q.z, 3) && !proibido(q.x, q.z, 2)) {
          const arv = criarArvore(rng, 5 + rng() * 3);
          arv.position.set(q.x, 0, q.z);
          raiz.add(arv);
        }
      }
    }
  }

  for (const lado of [-1, 1]) {
    const t = dRua + lado * 4.9;
    let idx = 0;
    for (let s = -op.raio; s < op.raio; s += 9 + rng() * 3) {
      const p = noLocal(s, t);
      if (!dentroTerreno(p.x, p.z, 3) || proibido(p.x, p.z, 1.5)) continue;
      if (idx++ % 3 === 2) {
        const poste = criarPoste();
        poste.position.set(p.x, 0, p.z);
        raiz.add(poste);
      } else {
        const arv = criarArvore(rng, 5.5 + rng() * 2.5, "copa");
        arv.position.set(p.x, 0, p.z);
        raiz.add(arv);
      }
    }
  }

  let tentativas = 0;
  let colocadas = 0;
  while (colocadas < 36 && tentativas < 400) {
    tentativas++;
    const ang = rng() * Math.PI * 2;
    const r = 10 + rng() * Math.max(1, op.raio - 14);
    const x = op.centro.x + Math.cos(ang) * r;
    const z = op.centro.z + Math.sin(ang) * r;
    if (!dentroTerreno(x, z, 3) || proibido(x, z, 3)) continue;
    const tLocal = (x - op.centro.x) * f.x + (z - op.centro.z) * f.z;
    if (Math.abs(tLocal - dRua) < 6.5) continue;
    const arv = criarArvore(rng, 5 + rng() * 5);
    arv.position.set(x, 0, z);
    raiz.add(arv);
    colocadas++;
  }

  return raiz;
}

/**
 * Raio solar animado: feixe translúcido (aditivo) + partículas de luz
 * viajando do sol até a janela. Se bloqueado, as partículas morrem no meio.
 */
function criarRaioSolar(
  origem: THREE.Vector3,
  destino: THREE.Vector3,
  cor: string,
  bloqueado: boolean,
) {
  const g = new THREE.Group();
  const dir = destino.clone().sub(origem);
  const comp = dir.length();
  const unit = dir.clone().normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    unit,
  );
  const meio = origem.clone().add(destino).multiplyScalar(0.5);
  const corThree = new THREE.Color(cor);

  [
    { r0: 0.35, r1: 1.4, op: 0.16 },
    { r0: 0.18, r1: 0.7, op: 0.22 },
  ].forEach((c) => {
    const feixe = new THREE.Mesh(
      new THREE.CylinderGeometry(c.r0, c.r1, comp, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: corThree,
        transparent: true,
        opacity: bloqueado ? c.op * 0.55 : c.op,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    feixe.position.copy(meio);
    feixe.quaternion.copy(quat);
    feixe.rotateZ(Math.PI); // lado fino no sol, largo na janela
    g.add(feixe);
  });

  const N = 38;
  const pos = new Float32Array(N * 3);
  const fase = Float32Array.from({ length: N }, () => Math.random());
  const off = Array.from({ length: N }, () => [
    (Math.random() - 0.5) * 1.6,
    (Math.random() - 0.5) * 1.6,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: corThree,
      size: 4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  pts.frustumCulled = false;
  g.add(pts);

  const lado1 = new THREE.Vector3()
    .crossVectors(unit, new THREE.Vector3(0, 1, 0))
    .normalize();
  if (lado1.lengthSq() < 0.01) lado1.set(1, 0, 0);
  const lado2 = new THREE.Vector3().crossVectors(unit, lado1).normalize();

  const animar = (tempo: number) => {
    for (let i = 0; i < N; i++) {
      const k = (fase[i] + tempo * 0.12) % 1;
      const kk = bloqueado ? k * 0.6 : k;
      const alarg = 0.2 + kk * 1.0;
      pos[i * 3] =
        origem.x + dir.x * kk + (lado1.x * off[i][0] + lado2.x * off[i][1]) * alarg;
      pos[i * 3 + 1] =
        origem.y + dir.y * kk + (lado1.y * off[i][0] + lado2.y * off[i][1]) * alarg;
      pos[i * 3 + 2] =
        origem.z + dir.z * kk + (lado1.z * off[i][0] + lado2.z * off[i][1]) * alarg;
    }
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  };
  animar(0);
  return { group: g, animar };
}

function caixaOrientada(pts: { x: number; z: number }[]) {
  let melhor: {
    area: number;
    cx: number;
    cz: number;
    cu: number;
    cv: number;
    ux: number;
    uz: number;
    vx: number;
    vz: number;
  } | null = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.01) continue;
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    const vx = -uz;
    const vz = ux;
    let minU = Infinity,
      maxU = -Infinity,
      minV = Infinity,
      maxV = -Infinity;
    pts.forEach((p) => {
      const u = p.x * ux + p.z * uz;
      const v = p.x * vx + p.z * vz;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    });
    const area = (maxU - minU) * (maxV - minV);
    if (!melhor || area < melhor.area) {
      const mu = (minU + maxU) / 2;
      const mv = (minV + maxV) / 2;
      melhor = {
        area,
        cx: ux * mu + vx * mv,
        cz: uz * mu + vz * mv,
        cu: maxU - minU,
        cv: maxV - minV,
        ux,
        uz,
        vx,
        vz,
      };
    }
  }
  if (!melhor) return null;
  const longoEmU = melhor.cu >= melhor.cv;
  return {
    cx: melhor.cx,
    cz: melhor.cz,
    L: Math.max(melhor.cu, melhor.cv),
    W: Math.min(melhor.cu, melhor.cv),
    dirX: longoEmU ? melhor.ux : melhor.vx,
    dirZ: longoEmU ? melhor.uz : melhor.vz,
  };
}

/** Imóvel analisado: paredes no polígono real + telhado de duas águas. */
function criarCasaImovel(poligonoXY: number[][], alturaParede: number) {
  const g = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(Number(poligonoXY[0][0]), Number(poligonoXY[0][1]));
  for (let i = 1; i < poligonoXY.length; i++) {
    shape.lineTo(Number(poligonoXY[i][0]), Number(poligonoXY[i][1]));
  }
  shape.closePath();

  const geoParede = new THREE.ExtrudeGeometry(shape, {
    depth: alturaParede,
    bevelEnabled: false,
  });
  geoParede.rotateX(-Math.PI / 2);
  const paredes = new THREE.Mesh(
    geoParede,
    new THREE.MeshStandardMaterial({ color: "#F4EBDC", roughness: 0.92 }),
  );
  paredes.castShadow = true;
  paredes.receiveShadow = true;
  g.add(paredes);

  const pts = poligonoXY.map(([x, y]) => ({ x: Number(x), z: -Number(y) }));
  const caixa = caixaOrientada(pts);
  let alturaTelhado = 0;

  if (caixa) {
    const { cx, cz, L, W, dirX, dirZ } = caixa;
    const beiral = 0.45;
    alturaTelhado = Math.min(2.4, Math.max(1.2, W * 0.28));

    const tri = new THREE.Shape();
    tri.moveTo(-W / 2 - beiral, 0);
    tri.lineTo(W / 2 + beiral, 0);
    tri.lineTo(0, alturaTelhado);
    tri.closePath();
    const geoTel = new THREE.ExtrudeGeometry(tri, {
      depth: L + beiral * 2,
      bevelEnabled: false,
    });
    geoTel.translate(0, 0, -(L + beiral * 2) / 2);

    const telhado = new THREE.Mesh(
      geoTel,
      new THREE.MeshStandardMaterial({
        color: "#B5543A",
        roughness: 0.85,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
    );
    telhado.position.set(cx, alturaParede, cz);
    telhado.rotation.y = Math.atan2(dirX, dirZ);
    telhado.castShadow = true;
    telhado.receiveShadow = true;
    g.add(telhado);
  }

  return { group: g, alturaTotal: alturaParede + alturaTelhado };
}

/** Piso claro do lote, para o imóvel se destacar do entorno. */
function criarLote(poligonoXY: number[][]) {
  const shape = new THREE.Shape();
  shape.moveTo(Number(poligonoXY[0][0]), Number(poligonoXY[0][1]));
  for (let i = 1; i < poligonoXY.length; i++) {
    shape.lineTo(Number(poligonoXY[i][0]), Number(poligonoXY[i][1]));
  }
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: "#EADFC8", roughness: 1 }),
  );
  m.position.y = 0.05;
  m.receiveShadow = true;
  return m;
}

type PerfilHorizonteItem = {
  referenciaNaoEncontrada?: boolean;
  azimute?: number;
  ponto?: { x?: number; y?: number };
  distanciaObstaculoMetros?: number;
  alturaObstaculoAcimaDoSoloMetros?: number;
  anguloObstrucaoGraus?: number;
  tipo?: string;
  classe?: string;
  categoria?: string;
};

type AmostraSolar = {
  hora: number;
  azimute: number;
  elevacao: number;
  obstruidoReal?: boolean;
  status?: string;
};

type TipoObstaculo = "edificacao" | "vegetacao" | "indefinido";

type ObstaculoClassificado = {
  origem: PerfilHorizonteItem;
  tipo: TipoObstaculo;
  x: number;
  y: number;
  altura: number;
  largura: number;
  profundidade: number;
  raioCopa: number;
};

const ROTULO_TIPO: Record<TipoObstaculo, string> = {
  edificacao: "Edificação",
  vegetacao: "Vegetação",
  indefinido: "Obstáculo",
};

const COR_TIPO: Record<TipoObstaculo, string> = {
  edificacao: "#BE123C",
  vegetacao: "#15803D",
  indefinido: "#EA580C",
};

const LEGENDA_MAQUETE = [
  { rotulo: "Imóvel", cor: "#F59E0B" },
  { rotulo: "Edificação", cor: COR_TIPO.edificacao },
  { rotulo: "Vegetação", cor: COR_TIPO.vegetacao },
  { rotulo: "Obstáculo", cor: COR_TIPO.indefinido },
];

function regiaoConectada(
  inicio: number,
  aceita: (i: number) => boolean,
  cols: number,
  rows: number,
  max = 6000,
) {
  if (
    !Number.isInteger(inicio) ||
    inicio < 0 ||
    inicio >= cols * rows ||
    cols < 1 ||
    rows < 1 ||
    !aceita(inicio)
  ) {
    return [];
  }

  const visto = new Set<number>([inicio]);
  const pilha = [inicio];
  const out: number[] = [];
  const vizinhos: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (pilha.length > 0 && out.length < max) {
    const i = pilha.pop()!;
    out.push(i);
    const r = Math.floor(i / cols);
    const c = i % cols;
    for (const [dr, dc] of vizinhos) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
      const j = rr * cols + cc;
      if (visto.has(j) || !aceita(j)) continue;
      visto.add(j);
      pilha.push(j);
    }
  }
  return out;
}

function classificarObstaculoDSM(
  obs: PerfilHorizonteItem,
  ctx: {
    elev: Int16Array | null;
    mascara: Uint8Array | null;
    cols: number;
    rows: number;
    raio: number;
    passo: number;
    janela: THREE.Vector3;
    alturaJanela: number;
  },
): ObstaculoClassificado | null {
  const { elev, mascara, cols, rows, raio, passo, janela, alturaJanela } = ctx;
  const NODATA = -32768;
  const az = Number(obs?.azimute);
  const dist = Number(obs?.distanciaObstaculoMetros);
  if (!Number.isFinite(az) || !Number.isFinite(dist) || dist <= 0) return null;

  let x = Number(obs?.ponto?.x);
  let y = Number(obs?.ponto?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    const d = dirAz(az);
    x = janela.x + d.x * dist;
    y = -(janela.z + d.z * dist);
  }

  const altBruta = obs?.alturaObstaculoAcimaDoSoloMetros;
  const ang = Number(obs?.anguloObstrucaoGraus) || 0;
  let altura =
    altBruta !== null &&
    altBruta !== undefined &&
    Number.isFinite(Number(altBruta))
      ? Number(altBruta)
      : alturaJanela + Math.tan(rad(ang)) * dist;
  altura = Math.max(1, Math.min(45, altura));

  let tipo: TipoObstaculo = "indefinido";
  let largura = 6;
  let profundidade = 6;
  let raioCopa = Math.min(6, Math.max(2, altura * 0.3));
  let cx = x;
  let cy = y;

  const dica = [obs?.tipo, obs?.classe, obs?.categoria]
    .find((valor) => typeof valor === "string" && valor.trim())
    ?.toLowerCase() ?? "";
  const tipoInformado = dica.length > 0;
  if (/veg|arvor|árvor|tree/.test(dica)) tipo = "vegetacao";
  else if (/edif|build|pred/.test(dica)) tipo = "edificacao";

  const mascaraValida =
    elev &&
    mascara &&
    mascara.length === elev.length &&
    elev.length === cols * rows
      ? mascara
      : null;

  if (elev && elev.length === cols * rows && cols > 1 && rows > 1) {
    const c0 = Math.round((x + raio) / passo);
    const r0 = Math.round((raio - y) / passo);
    const janelaBusca = Math.max(1, Math.round(2.5 / passo));
    let validos = 0;
    let emMascara = 0;
    let topoVeg = -1;
    let topoVegH = -Infinity;
    let topoEdif = -1;
    let topoEdifH = -Infinity;
    const amostrasSolo: number[] = [];
    let rugosidadeTotal = 0;
    let paresRugosidade = 0;

    for (let dr = -janelaBusca; dr <= janelaBusca; dr++) {
      for (let dc = -janelaBusca; dc <= janelaBusca; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= rows - 1 || c < 0 || c >= cols - 1) continue;
        const i = r * cols + c;
        const v = elev[i];
        if (v === NODATA) continue;
        validos++;

        const ehEdificio = !!mascaraValida?.[i];
        const distanciaLocal = Math.hypot(dc * passo, dr * passo);
        if (
          !ehEdificio &&
          distanciaLocal >= Math.max(1.5, passo) &&
          distanciaLocal <= 2.5
        ) {
          amostrasSolo.push(v);
        }
        if (ehEdificio) {
          emMascara++;
          if (v > topoEdifH) {
            topoEdifH = v;
            topoEdif = i;
          }
        } else if (v > topoVegH) {
          topoVegH = v;
          topoVeg = i;
        }

        if (elev[i + 1] !== NODATA) {
          rugosidadeTotal += Math.abs(elev[i + 1] - v) / 10;
          paresRugosidade++;
        }
        if (elev[i + cols] !== NODATA) {
          rugosidadeTotal += Math.abs(elev[i + cols] - v) / 10;
          paresRugosidade++;
        }
      }
    }

    const alturaAcimaDoSolo = (topo: number) => {
      if (amostrasSolo.length < 3) return null;
      const ordenadas = [...amostrasSolo].sort((a, b) => a - b);
      const solo = ordenadas[Math.floor((ordenadas.length - 1) * 0.25)];
      const medida = (topo - solo) / 10;
      return medida > 1 ? medida : null;
    };

    if (validos > 0 && !tipoInformado && tipo === "indefinido") {
      if (mascaraValida) {
        tipo = emMascara / validos >= 0.4 ? "edificacao" : "vegetacao";
      } else {
        const rugosidade = paresRugosidade
          ? rugosidadeTotal / paresRugosidade
          : 0;
        if (rugosidade >= 0.35 && altura <= 25) tipo = "vegetacao";
      }
    }

    const celulaParaXY = (i: number) => ({
      x: -raio + (i % cols) * passo,
      y: raio - Math.floor(i / cols) * passo,
    });

    if (tipo === "edificacao" && mascaraValida && topoEdif >= 0) {
      const p0 = celulaParaXY(topoEdif);
      const regiao = regiaoConectada(
        topoEdif,
        (i) => {
          if (!mascaraValida[i] || elev[i] === NODATA) return false;
          const p = celulaParaXY(i);
          return Math.hypot(p.x - p0.x, p.y - p0.y) <= 25;
        },
        cols,
        rows,
      );
      let minC = Infinity;
      let maxC = -Infinity;
      let minR = Infinity;
      let maxR = -Infinity;
      regiao.forEach((i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
      });

      if (regiao.length > 0) {
        largura = Math.max(4, Math.min(40, (maxC - minC + 1) * passo));
        profundidade = Math.max(4, Math.min(40, (maxR - minR + 1) * passo));
        cx = -raio + ((minC + maxC) / 2) * passo;
        cy = raio - ((minR + maxR) / 2) * passo;
        const alturaDsm = alturaAcimaDoSolo(topoEdifH);
        if (alturaDsm !== null) altura = Math.min(45, alturaDsm);
      }
    } else if (tipo === "vegetacao" && topoVeg >= 0) {
      const limiar = topoVegH * 0.55;
      const p0 = celulaParaXY(topoVeg);
      const regiao = regiaoConectada(
        topoVeg,
        (i) => {
          if (elev[i] === NODATA || elev[i] < limiar) return false;
          if (mascaraValida?.[i]) return false;
          const p = celulaParaXY(i);
          return Math.hypot(p.x - p0.x, p.y - p0.y) <= 9;
        },
        cols,
        rows,
        2500,
      );

      if (regiao.length >= 3) {
        let sx = 0;
        let sy = 0;
        regiao.forEach((i) => {
          const p = celulaParaXY(i);
          sx += p.x;
          sy += p.y;
        });
        cx = sx / regiao.length;
        cy = sy / regiao.length;
        raioCopa = Math.max(
          1.5,
          Math.min(8, Math.sqrt((regiao.length * passo * passo) / Math.PI)),
        );
      }
      const alturaDsm = alturaAcimaDoSolo(topoVegH);
      if (alturaDsm !== null) altura = Math.min(35, alturaDsm);
    }
  }

  return {
    origem: obs,
    tipo,
    x: cx,
    y: cy,
    altura,
    largura,
    profundidade,
    raioCopa,
  };
}

/** Árvore com copa dimensionada pela região de elevação do DSM. */
function criarArvoreDSM(altura: number, raioCopa: number, semente: number) {
  const rng = mulberry32(semente);
  const g = new THREE.Group();
  const hTronco = Math.max(1.2, altura * 0.32);
  const rTronco = Math.max(0.15, Math.min(0.45, raioCopa * 0.1));

  const tronco = new THREE.Mesh(
    new THREE.CylinderGeometry(rTronco * 0.75, rTronco, hTronco, 8),
    new THREE.MeshStandardMaterial({ color: "#6F5136", roughness: 1 }),
  );
  tronco.position.y = hTronco / 2;
  tronco.castShadow = true;
  g.add(tronco);

  const verde = VERDES[Math.floor(rng() * VERDES.length)];
  const materialCopa = new THREE.MeshStandardMaterial({
    color: verde,
    roughness: 0.95,
    flatShading: true,
  });
  const meiaCopa = Math.max(0.8, (altura - hTronco) / 2);
  const centroY = hTronco + meiaCopa * 0.95;

  const principal = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), materialCopa);
  principal.scale.set(raioCopa, meiaCopa, raioCopa);
  principal.position.y = centroY;
  principal.castShadow = true;
  principal.receiveShadow = true;
  g.add(principal);

  for (let i = 0; i < 4; i++) {
    const ang = rng() * Math.PI * 2;
    const escala = 0.45 + rng() * 0.25;
    const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), materialCopa);
    copa.scale.set(raioCopa * 0.55, meiaCopa * 0.55, raioCopa * 0.55);
    copa.position.set(
      Math.cos(ang) * raioCopa * escala,
      centroY + (rng() - 0.4) * meiaCopa * 0.6,
      Math.sin(ang) * raioCopa * escala,
    );
    copa.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    copa.castShadow = true;
    g.add(copa);
  }
  return g;
}

/** Volume translúcido quando o tipo do obstáculo não pôde ser identificado. */
function criarGabarito(w: number, h: number, d: number, cor: string) {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(w, h, d);
  const caixa = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: cor,
      transparent: true,
      opacity: 0.35,
      roughness: 0.8,
    }),
  );
  caixa.position.y = h / 2;
  caixa.castShadow = true;
  const borda = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: cor }),
  );
  borda.position.y = h / 2;
  g.add(caixa, borda);
  return g;
}

function rotuloObstaculo(txt: string, cor: string) {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 72;
  const ctx = c.getContext("2d");
  if (!ctx) return new THREE.Group();
  ctx.fillStyle = "rgba(15,23,42,0.85)";
  ctx.beginPath();
  ctx.roundRect(4, 8, 312, 52, 14);
  ctx.fill();
  ctx.fillStyle = cor;
  ctx.fillRect(4, 8, 8, 52);
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(txt, 166, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }),
  );
  sprite.scale.set(10, 2.3, 1);
  return sprite;
}

/* ────────────────────────────────────────────────────────────────────────
   GRÁFICO SEMICIRCULAR DE OBSTRUÇÃO DO HORIZONTE (SVG PURO · CARTA 180°)
──────────────────────────────────────────────────────────────────────── */
function GraficoHorizonteSemicircular({
  perfil,
  azReal,
  alturaJanelaM,
  alturaBaseM,
  pontoSolAtual,
  amostrasEstacao,
  estacao,
  estadoHorario,
  principal,
  tipoPrincipal,
}: {
  perfil?: PerfilHorizonteItem[] | null;
  azReal: number;
  alturaJanelaM: number;
  alturaBaseM: number;
  pontoSolAtual: { hora: number; azimute: number; elevacao: number } | null;
  amostrasEstacao?: AmostraSolar[];
  estacao?: string;
  estadoHorario?: EstadoPonto;
  principal: PerfilHorizonteItem | null;
  tipoPrincipal?: TipoObstaculo | null;
}) {
  const cx = 140;
  const cy = 122;
  const R = 98;

  const pontosFrontais = useMemo(() => {
    return (perfil || [])
      .filter(
        (p): p is PerfilHorizonteItem & { azimute: number } =>
          !p?.referenciaNaoEncontrada && typeof p?.azimute === "number",
      )
      .map((p) => {
        const off = ((p.azimute - azReal + 540) % 360) - 180;
        const dist = Number(p.distanciaObstaculoMetros) || 0;
        const altSolo = Number(p.alturaObstaculoAcimaDoSoloMetros);
        let ang = Math.max(0, Number(p.anguloObstrucaoGraus) || 0);

        if (dist > 0 && Number.isFinite(altSolo)) {
          const dif = altSolo - alturaJanelaM;
          ang = dif > 0 ? (Math.atan(dif / dist) * 180) / Math.PI : 0;
        } else if (dist > 0 && ang > 0) {
          const altEstimada = alturaBaseM + Math.tan(rad(ang)) * dist;
          const dif = altEstimada - alturaJanelaM;
          ang = dif > 0 ? (Math.atan(dif / dist) * 180) / Math.PI : 0;
        }
        return { az: p.azimute, off, ang };
      })
      .filter((p) => Math.abs(p.off) <= 91)
      .sort((a, b) => a.off - b.off);
  }, [perfil, azReal, alturaJanelaM, alturaBaseM]);

  const toXY = (offDeg: number, elevDeg: number) => {
    const r = R * (1 - Math.min(90, Math.max(0, elevDeg)) / 90);
    const a = rad(offDeg);
    return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) };
  };

  const pathObstrucao = useMemo(() => {
    if (pontosFrontais.length < 2) return "";
    const arcoExterno = pontosFrontais.map((p) => toXY(p.off, 0));
    const curvaInterna = [...pontosFrontais]
      .reverse()
      .map((p) => toXY(p.off, p.ang));
    const pts = [...arcoExterno, ...curvaInterna];
    return (
      `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} ` +
      pts
        .slice(1)
        .map((q) => `L ${q.x.toFixed(1)} ${q.y.toFixed(1)}`)
        .join(" ") +
      " Z"
    );
  }, [pontosFrontais]);

  const trajetoriaFrontal = useMemo(() => {
    const lista = Array.isArray(amostrasEstacao) ? amostrasEstacao : [];
    const segmentos: Array<Array<{ x: number; y: number; hora: number }>> = [];
    let atual: Array<{ x: number; y: number; hora: number }> = [];

    lista.forEach((am) => {
      const az = Number(am.azimute);
      const el = Number(am.elevacao);
      if (!Number.isFinite(az) || !Number.isFinite(el) || el <= 0) {
        if (atual.length > 0) {
          segmentos.push(atual);
          atual = [];
        }
        return;
      }
      const off = ((az - azReal + 540) % 360) - 180;
      if (Math.abs(off) <= 90) {
        const pt = toXY(off, el);
        atual.push({ ...pt, hora: am.hora });
      } else if (atual.length > 0) {
        segmentos.push(atual);
        atual = [];
      }
    });
    if (atual.length > 0) segmentos.push(atual);
    return segmentos;
  }, [amostrasEstacao, azReal]);

  const solPos = useMemo(() => {
    if (!pontoSolAtual) return null;
    const az = Number(pontoSolAtual.azimute);
    const el = Number(pontoSolAtual.elevacao);
    if (!Number.isFinite(az) || !Number.isFinite(el) || el <= 0) return null;
    const off = ((az - azReal + 540) % 360) - 180;
    if (Math.abs(off) > 90) return null;
    return toXY(off, el);
  }, [pontoSolAtual, azReal]);

  const corArco = (estacao && CORES_ESTACAO[estacao]) || "#F59E0B";
  const corSolPonto =
    estadoHorario === "bloqueado"
      ? "#E11D48"
      : estadoHorario === "sol"
        ? "#F59E0B"
        : "#64748B";

  return (
    <div className="rounded-xl border border-[#DCE4DF] bg-white p-3 shadow-2xs">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-[#18221F] flex items-center gap-1.5">
          <Compass className="size-3 text-[#255841]" />
          Horizonte Solar (180°)
        </span>
        {principal ? (
          <span className="rounded-md bg-[#0F172A] px-2 py-0.5 text-[9px] font-mono font-bold text-rose-300 truncate">
            Máx. {formatarNumero(principal.anguloObstrucaoGraus, 1)}° ·{" "}
            {formatarNumero(principal.distanciaObstaculoMetros, 0)}m
            {tipoPrincipal ? ` · ${ROTULO_TIPO[tipoPrincipal]}` : ""}
          </span>
        ) : (
          <span className="rounded-md bg-[#EBF3EE] px-2 py-0.5 text-[9px] font-mono font-bold text-[#255841]">
            Horizonte livre
          </span>
        )}
      </div>

      <svg viewBox="0 0 280 140" className="w-full h-auto">
        <defs>
          <radialGradient id="vxSkyDomeGrad" cx="50%" cy="100%" r="100%">
            <stop offset="0%" stopColor="#F5FAF7" />
            <stop offset="65%" stopColor="#E6F3EB" />
            <stop offset="100%" stopColor="#D6E9DF" />
          </radialGradient>
          <linearGradient id="vxObsGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FB7185" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#BE123C" stopOpacity="0.44" />
          </linearGradient>
        </defs>

        <path
          d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy} Z`}
          fill="url(#vxSkyDomeGrad)"
          stroke="#B9CEC2"
          strokeWidth="1.1"
        />

        {[30, 60].map((el) => {
          const r = R * (1 - el / 90);
          return (
            <g key={el}>
              <path
                d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                fill="none"
                stroke="#B9CEC2"
                strokeDasharray="3 3"
                strokeWidth="0.85"
              />
              <text x={cx + 3} y={cy - r + 9} fontSize="7.5" fill="#52605B" fontWeight="700">
                {el}°
              </text>
            </g>
          );
        })}

        {[-60, -30, 0, 30, 60].map((off) => {
          const p = toXY(off, 0);
          return (
            <line
              key={off}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke={off === 0 ? "#8AB29D" : "#C9DBD0"}
              strokeWidth={off === 0 ? "1.1" : "0.75"}
            />
          );
        })}

        {pathObstrucao && (
          <path
            d={pathObstrucao}
            fill="url(#vxObsGrad)"
            stroke="#E11D48"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        )}

        {/* Trajetória solar da estação dentro do campo visual da fachada */}
        {trajetoriaFrontal.map((seg, idx) => {
          if (seg.length === 1) {
            return (
              <circle
                key={idx}
                cx={seg[0].x}
                cy={seg[0].y}
                r="2.2"
                fill={corArco}
                fillOpacity="0.8"
              />
            );
          }
          const d = seg
            .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
            .join(" ");
          return (
            <g key={idx}>
              <path
                d={d}
                fill="none"
                stroke={corArco}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeDasharray="3.5 2.5"
                strokeOpacity="0.9"
              />
              {seg.map((pt) => (
                <circle
                  key={pt.hora}
                  cx={pt.x}
                  cy={pt.y}
                  r="1.7"
                  fill="#FFFFFF"
                  stroke={corArco}
                  strokeWidth="1"
                />
              ))}
            </g>
          );
        })}

        {solPos ? (
          <g>
            <circle cx={solPos.x} cy={solPos.y} r="9" fill={corSolPonto} fillOpacity="0.22" />
            <circle cx={solPos.x} cy={solPos.y} r="5.5" fill={corSolPonto} fillOpacity="0.35" />
            <circle
              cx={solPos.x}
              cy={solPos.y}
              r="3.8"
              fill={corSolPonto}
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          </g>
        ) : (
          <g>
            <rect
              x={cx - 54}
              y={cy - 24}
              width="108"
              height="16"
              rx="8"
              fill="#0F172A"
              fillOpacity="0.78"
            />
            <text
              x={cx}
              y={cy - 13.5}
              textAnchor="middle"
              fontSize="7.5"
              fill="#E2E8F0"
              fontWeight="700"
            >
              Sol atrás da fachada
            </text>
          </g>
        )}

        <circle cx={cx} cy={cy} r="3.6" fill="#255841" stroke="#FFFFFF" strokeWidth="1.3" />
        <text x={cx - R} y={cy + 13} textAnchor="start" fontSize="7.8" fill="#64748B" fontWeight="700">
          -90°
        </text>
        <text x={cx} y={cy + 13} textAnchor="middle" fontSize="8.2" fill="#255841" fontWeight="800">
          FACHADA ({Math.round(azReal)}°)
        </text>
        <text x={cx + R} y={cy + 13} textAnchor="end" fontSize="7.8" fill="#64748B" fontWeight="700">
          +90°
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[9px] font-semibold text-[#52605B] mt-0.5">
        <span className="flex items-center gap-1">
          <i className="size-2 rounded-xs bg-[#D6E9DF] border border-[#3A7D5E]/40" />
          Céu livre
        </span>
        <span className="flex items-center gap-1">
          <i className="size-2 rounded-xs bg-rose-400" />
          Obstrução DSM
        </span>
        <span className="flex items-center gap-1">
          <i
            className="w-3 h-0.5 rounded-full"
            style={{ backgroundColor: corArco }}
          />
          Arco {estacao ? ROTULO_ESTACAO[estacao] : "solar"}
        </span>
        <span className="flex items-center gap-1">
          <i className="size-2 rounded-full" style={{ backgroundColor: corSolPonto }} />
          Sol atual
        </span>
      </div>
    </div>
  );
}

export type CapturaSimulador3D = {
  dataUrl: string;
  estacao: string;
  hora: string;
  alturaJanelaM: number;
  modoVisual: "dsm" | "maquete";
  texturaSatelite: boolean;
  mapaFluxoSolar?: boolean;
  orientacao: string;
  azimute: number;
  status: EstadoPonto;
  statusLabel: string;
  azimuteSolar: number | null;
  elevacaoSolar: number | null;
};

/* ────────────────────────────────────────────────────────────────────────
   SIMULADOR 3D COM MALHA DSM LIMPA + SATÉLITE 3D + ENTORNO REALISTA
──────────────────────────────────────────────────────────────────────── */
export default function SimuladorSombreamento3D({
  calculoSolar,
  obstrucao,
  fachadaAtual,
  perfilHorizonte,
  azimuteFachadaUsado,
  alturaJanela,
  horizonte,
  onEnviarParaLaudo,
}: any) {
  const [estacao, setEstacao] = useState<
    "Verao" | "Outono" | "Inverno" | "Primavera"
  >("Verao");
  const [horaSlider, setHoraSlider] = useState<number>(10);
  const [reproduzindo, setReproduzindo] = useState(false);
  const [velocidadeAnim, setVelocidadeAnim] = useState<0.5 | 1 | 2>(1);
  const [mostrarRaios, setMostrarRaios] = useState(false);
  const [mostrarEntorno, setMostrarEntorno] = useState(true);
  const [mostrarArcos, setMostrarArcos] = useState(true);
  const [texturaDSM, setTexturaDSM] = useState<"satelite" | "fluxo" | "relevo">(
    "satelite",
  );
  const [mostrarLegenda, setMostrarLegenda] = useState(true);
  const [telaCheia, setTelaCheia] = useState(false);
  const [modoVisual, setModoVisual] = useState<"dsm" | "maquete">("maquete");
  const [vistaAtiva, setVistaAtiva] = useState<
    "perspectiva" | "fachada" | "planta" | "janela"
  >("perspectiva");
  const [cenaPronta, setCenaPronta] = useState(0);

  const alturaBaseInicial = Math.max(
    1.5,
    Number(alturaJanela ?? obstrucao?.alturaJanelaUsada) || 1.5,
  );
  const [alturaJanelaSim, setAlturaJanelaSim] =
    useState<number>(alturaBaseInicial);

  useEffect(() => {
    setAlturaJanelaSim(alturaBaseInicial);
  }, [alturaBaseInicial]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const three = useRef<any>(null);

  const chaveFachada = String(fachadaAtual ?? "sul")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const azReal =
    typeof azimuteFachadaUsado === "number"
      ? azimuteFachadaUsado
      : AZ_NOMINAL[chaveFachada] ?? 180;
  const nomeOrient = nomeOrientacao(azReal);

  const respostaHorizonte = Array.isArray(horizonte) ? horizonte[0] : horizonte;
  const mapaHorizonte = respostaHorizonte?.mapa;
  const modelo3D = respostaHorizonte?.modelo3D ?? mapaHorizonte?.modelo3D;
  const imagemMapaAerea =
    typeof mapaHorizonte?.imagem === "string" &&
    mapaHorizonte.imagem.startsWith("data:image")
      ? (mapaHorizonte.imagem as string)
      : null;
  const imagemFluxoSolar =
    typeof mapaHorizonte?.imagemFluxoSolar === "string" &&
    mapaHorizonte.imagemFluxoSolar.startsWith("data:image")
      ? (mapaHorizonte.imagemFluxoSolar as string)
      : null;
  const escalaFluxoSolar = mapaHorizonte?.escalaFluxoSolar ?? {
    minKwhKw: 450,
    maxKwhKw: 1750,
  };
  const raioImagemAerea = Number(mapaHorizonte?.raioMetros) || 60;
  const temSateliteRGB = Boolean(imagemMapaAerea);
  const temFluxoSolar = Boolean(imagemFluxoSolar);
  const texturaDSMEfetiva: "satelite" | "fluxo" | "relevo" =
    texturaDSM === "fluxo" && temFluxoSolar
      ? "fluxo"
      : texturaDSM === "satelite" && temSateliteRGB
        ? "satelite"
        : "relevo";

  const raioMapa = Number(modelo3D?.raioMetros ?? mapaHorizonte?.raioMetros) || 60;
  const passoMalha = Number(modelo3D?.passoMetros) || 0.75;
  const colsMalha = Number(modelo3D?.largura) || 0;
  const rowsMalha = Number(modelo3D?.altura) || 0;

  const elevacoes = useMemo(() => {
    const bruto = decodificarElevacoes(modelo3D);
    return limparElevacoesDSM(bruto, colsMalha, rowsMalha);
  }, [modelo3D, colsMalha, rowsMalha]);
  const mascaraEdificios = useMemo(
    () => decodificarMascaraEdificios(modelo3D, colsMalha * rowsMalha),
    [modelo3D, colsMalha, rowsMalha],
  );
  const temMalha3D = elevacoes !== null;

  const poligonoXY: number[][] = useMemo(
    () =>
      Array.isArray(mapaHorizonte?.poligonoXY)
        ? mapaHorizonte.poligonoXY.filter(
            (p: number[]) =>
              Number.isFinite(Number(p?.[0])) && Number.isFinite(Number(p?.[1])),
          )
        : [],
    [mapaHorizonte?.poligonoXY],
  );
  const areaImovelM2 = useMemo(
    () => areaPoligonoXY(poligonoXY),
    [poligonoXY],
  );
  const alturaImovelM = useMemo(() => {
    const informada = Number(
      modelo3D?.alturaPredioMetros ?? mapaHorizonte?.alturaPredioMetros,
    );
    if (Number.isFinite(informada) && informada > 0) return informada;
    if (!elevacoes || poligonoXY.length < 3) return null;

    const alturasTelhado: number[] = [];
    const alturasImovel: number[] = [];
    for (let r = 0; r < rowsMalha; r++) {
      const y = raioMapa - r * passoMalha;
      for (let c = 0; c < colsMalha; c++) {
        const x = -raioMapa + c * passoMalha;
        if (!pontoDentroPoligono(x, y, poligonoXY)) continue;
        const idx = r * colsMalha + c;
        const decimetros = elevacoes[idx];
        if (decimetros === -32768) continue;
        const altura = decimetros / 10;
        alturasImovel.push(altura);
        if (mascaraEdificios?.[idx]) alturasTelhado.push(altura);
      }
    }

    const amostras =
      alturasTelhado.length >= 3 ? alturasTelhado : alturasImovel;
    if (amostras.length === 0) return null;
    amostras.sort((a, b) => a - b);
    const mediana = amostras[Math.floor(amostras.length / 2)];
    return mediana > 0.5 ? Math.min(mediana, 30) : null;
  }, [
    modelo3D,
    mapaHorizonte?.alturaPredioMetros,
    elevacoes,
    poligonoXY,
    mascaraEdificios,
    colsMalha,
    rowsMalha,
    raioMapa,
    passoMalha,
  ]);
  const alturaImovelEstimada = !(alturaImovelM && alturaImovelM >= 2.6);
  const alturaParedeCasa = alturaImovelEstimada
    ? 2.8
    : Math.max(2.7, (alturaImovelM as number) * 0.85);

  const centroPredio = useMemo(() => {
    if (poligonoXY.length >= 3) {
      const mx =
        poligonoXY.reduce((s, q) => s + Number(q[0] || 0), 0) /
        poligonoXY.length;
      const my =
        poligonoXY.reduce((s, q) => s + Number(q[1] || 0), 0) /
        poligonoXY.length;
      return new THREE.Vector3(mx, 0, -my);
    }
    const orig = mapaHorizonte?.origem;
    if (orig && Number.isFinite(orig.x) && Number.isFinite(orig.y)) {
      return new THREE.Vector3(orig.x, 0, -orig.y);
    }
    return new THREE.Vector3(0, 0, 0);
  }, [poligonoXY, mapaHorizonte?.origem]);

  const janelaPonto = useMemo(() => {
    const obs = mapaHorizonte?.observador;
    if (obs && Number.isFinite(obs.x) && Number.isFinite(obs.y)) {
      return new THREE.Vector3(obs.x, alturaJanelaSim, -obs.y);
    }
    const d = dirAz(azReal);
    return new THREE.Vector3(
      centroPredio.x + d.x * 6,
      alturaJanelaSim,
      centroPredio.z + d.z * 6,
    );
  }, [mapaHorizonte?.observador, alturaJanelaSim, azReal, centroPredio]);

  const amostrasPorEstacao = useMemo(() => {
    const mapa: Record<"Verao" | "Outono" | "Inverno" | "Primavera", AmostraSolar[]> = {
      Verao: [],
      Outono: [],
      Inverno: [],
      Primavera: [],
    };
    (["Verao", "Outono", "Inverno", "Primavera"] as const).forEach((est) => {
      const bruto = calculoSolar?.[est] || {};
      mapa[est] = Object.entries(bruto)
        .map(([k, v]: [string, any]) => ({
          hora: parseInt(k.replace("h", ""), 10),
          ...v,
        }))
        .filter((d) => Number.isFinite(d.hora) && Number(d.elevacao) > 0)
        .sort((a, b) => a.hora - b.hora);
    });
    return mapa;
  }, [calculoSolar]);

  const amostrasEstacao = amostrasPorEstacao[estacao];

  useEffect(() => {
    if (!amostrasEstacao.length) return;
    const minH = amostrasEstacao[0].hora;
    const maxH = amostrasEstacao[amostrasEstacao.length - 1].hora;
    if (horaSlider < minH || horaSlider > maxH) {
      setHoraSlider(
        amostrasEstacao[Math.floor(amostrasEstacao.length / 2)]?.hora ?? minH,
      );
    }
  }, [amostrasEstacao]);

  useEffect(() => {
    if (!reproduzindo || amostrasEstacao.length < 2) return;
    const minH = amostrasEstacao[0].hora;
    const maxH = amostrasEstacao[amostrasEstacao.length - 1].hora;
    const passoHora = velocidadeAnim === 2 ? 0.16 : velocidadeAnim === 0.5 ? 0.05 : 0.08;
    const timer = setInterval(() => {
      setHoraSlider((h) =>
        h + passoHora > maxH ? minH : Number((h + passoHora).toFixed(2)),
      );
    }, 55);
    return () => clearInterval(timer);
  }, [reproduzindo, amostrasEstacao, velocidadeAnim]);

  const pontoAtual = useMemo(() => {
    if (!amostrasEstacao.length) return null;
    return amostrasEstacao.reduce((prev, curr) =>
      Math.abs(curr.hora - horaSlider) < Math.abs(prev.hora - horaSlider)
        ? curr
        : prev,
    );
  }, [amostrasEstacao, horaSlider]);

  const solInterpolado = useMemo(() => {
    if (!amostrasEstacao.length) return null;
    if (amostrasEstacao.length === 1) {
      return {
        hora: amostrasEstacao[0].hora,
        azimute: Number(amostrasEstacao[0].azimute) || 0,
        elevacao: Number(amostrasEstacao[0].elevacao) || 0,
      };
    }
    const h = Math.max(
      amostrasEstacao[0].hora,
      Math.min(amostrasEstacao[amostrasEstacao.length - 1].hora, horaSlider),
    );
    let idx = 0;
    while (idx < amostrasEstacao.length - 2 && amostrasEstacao[idx + 1].hora < h) {
      idx++;
    }
    const a = amostrasEstacao[idx];
    const b = amostrasEstacao[idx + 1];
    const span = b.hora - a.hora || 1;
    const t = Math.max(0, Math.min(1, (h - a.hora) / span));
    return {
      hora: h,
      azimute: interpolarAzimute(Number(a.azimute) || 0, Number(b.azimute) || 0, t),
      elevacao:
        (Number(a.elevacao) || 0) +
        ((Number(b.elevacao) || 0) - (Number(a.elevacao) || 0)) * t,
    };
  }, [amostrasEstacao, horaSlider]);

  const obstaculos3D = useMemo(() => {
    const lista: PerfilHorizonteItem[] = Array.isArray(perfilHorizonte)
      ? perfilHorizonte
      : [];
    const candidatos = lista
      .filter(
        (p) =>
          !p?.referenciaNaoEncontrada &&
          typeof p?.anguloObstrucaoGraus === "number" &&
          Number(p.anguloObstrucaoGraus) >= 3 &&
          Number(p.distanciaObstaculoMetros) > 3 &&
          diffAngular(Number(p.azimute), azReal) <= 95,
      )
      .sort(
        (a, b) =>
          Number(b.anguloObstrucaoGraus) - Number(a.anguloObstrucaoGraus),
      );

    const agrupados: PerfilHorizonteItem[] = [];
    candidatos.forEach((p) => {
      if (agrupados.length >= 4) return;
      const px = Number(p?.ponto?.x);
      const py = Number(p?.ponto?.y);
      const temPonto = Number.isFinite(px) && Number.isFinite(py);
      const repetido = agrupados.some((q) => {
        const qx = Number(q?.ponto?.x);
        const qy = Number(q?.ponto?.y);
        if (temPonto && Number.isFinite(qx) && Number.isFinite(qy)) {
          return Math.hypot(px - qx, py - qy) < 10;
        }
        return diffAngular(Number(p.azimute), Number(q.azimute)) < 20;
      });
      if (!repetido) agrupados.push(p);
    });
    return agrupados;
  }, [perfilHorizonte, azReal]);

  const obstaculoPrincipal = obstaculos3D[0] ?? null;

  const obstaculosClassificados = useMemo(
    () =>
      obstaculos3D
        .map((obstaculo) =>
          classificarObstaculoDSM(obstaculo, {
            elev: elevacoes,
            mascara: mascaraEdificios,
            cols: colsMalha,
            rows: rowsMalha,
            raio: raioMapa,
            passo: passoMalha,
            janela: janelaPonto,
            alturaJanela: alturaJanelaSim,
          }),
        )
        .filter(
          (obstaculo): obstaculo is ObstaculoClassificado =>
            obstaculo !== null,
        ),
    [
      obstaculos3D,
      elevacoes,
      mascaraEdificios,
      colsMalha,
      rowsMalha,
      raioMapa,
      passoMalha,
      janelaPonto,
      alturaJanelaSim,
    ],
  );
  const tipoPrincipal = obstaculosClassificados[0]?.tipo ?? null;

  const resumoDSM = useMemo(() => {
    const pontos = Array.isArray(perfilHorizonte) ? perfilHorizonte : [];
    const frontais = pontos.filter(
      (p) =>
        typeof p?.anguloObstrucaoGraus === "number" &&
        diffAngular(Number(p.azimute), azReal) <= 90,
    );
    const obstruidos = frontais.filter((p) => {
      const dist = Number(p.distanciaObstaculoMetros) || 0;
      const altSolo = Number(p.alturaObstaculoAcimaDoSoloMetros);
      if (dist > 0 && Number.isFinite(altSolo)) {
        const ang =
          altSolo > alturaJanelaSim
            ? (Math.atan((altSolo - alturaJanelaSim) / dist) * 180) / Math.PI
            : 0;
        return ang >= 4;
      }
      return p.anguloObstrucaoGraus >= 4;
    });
    return {
      total: frontais.length,
      bloqueios: obstruidos.length,
      percentualObstrucao: frontais.length
        ? Math.round((obstruidos.length / frontais.length) * 100)
        : 0,
    };
  }, [perfilHorizonte, azReal, alturaJanelaSim]);

  const avaliarEstadoNoInstante = useCallback(
    (azSol: number, elSol: number, amostraRef?: AmostraSolar | null): EstadoPonto => {
      const naFrente = diffAngular(azSol, azReal) < 88 && elSol > 0;
      if (!naFrente) return "sem";

      const perfil: PerfilHorizonteItem[] = Array.isArray(perfilHorizonte)
        ? perfilHorizonte
        : [];
      const setorProximo = perfil.find(
        (p) =>
          typeof p?.azimute === "number" &&
          diffAngular(p.azimute, azSol) <= 10 &&
          typeof p?.anguloObstrucaoGraus === "number",
      );

      if (setorProximo) {
        const dist = Number(setorProximo.distanciaObstaculoMetros) || 0;
        const altSolo = Number(setorProximo.alturaObstaculoAcimaDoSoloMetros);
        let angObs = Number(setorProximo.anguloObstrucaoGraus) || 0;
        if (dist > 0 && Number.isFinite(altSolo)) {
          angObs =
            altSolo > alturaJanelaSim
              ? (Math.atan((altSolo - alturaJanelaSim) / dist) * 180) / Math.PI
              : 0;
        }
        if (angObs >= elSol) return "bloqueado";
      } else if (
        amostraRef &&
        alturaJanelaSim <= alturaBaseInicial + 0.5 &&
        (amostraRef.obstruidoReal === true ||
          String(amostraRef.status || "").includes("obstru"))
      ) {
        return "bloqueado";
      }
      return "sol";
    },
    [azReal, perfilHorizonte, alturaJanelaSim, alturaBaseInicial],
  );

  const estadoHorario = useMemo<EstadoPonto>(() => {
    if (!solInterpolado) return "sem";
    return avaliarEstadoNoInstante(
      solInterpolado.azimute,
      solInterpolado.elevacao,
      pontoAtual,
    );
  }, [solInterpolado, pontoAtual, avaliarEstadoNoInstante]);

  const timelineHoras = useMemo(
    () =>
      amostrasEstacao.map((am) => ({
        hora: am.hora,
        azimute: Number(am.azimute) || 0,
        elevacao: Number(am.elevacao) || 0,
        estado: avaliarEstadoNoInstante(
          Number(am.azimute) || 0,
          Number(am.elevacao) || 0,
          am,
        ),
      })),
    [amostrasEstacao, avaliarEstadoNoInstante],
  );

  const resumoEstacoes = useMemo(() => {
    const out: Record<
      "Verao" | "Outono" | "Inverno" | "Primavera",
      { sol: number; bloqueado: number; total: number }
    > = {
      Verao: { sol: 0, bloqueado: 0, total: 0 },
      Outono: { sol: 0, bloqueado: 0, total: 0 },
      Inverno: { sol: 0, bloqueado: 0, total: 0 },
      Primavera: { sol: 0, bloqueado: 0, total: 0 },
    };
    (["Verao", "Outono", "Inverno", "Primavera"] as const).forEach((est) => {
      const lista = amostrasPorEstacao[est];
      let sol = 0;
      let bloqueado = 0;
      lista.forEach((am) => {
        const st = avaliarEstadoNoInstante(
          Number(am.azimute) || 0,
          Number(am.elevacao) || 0,
          am,
        );
        if (st === "sol") sol++;
        else if (st === "bloqueado") bloqueado++;
      });
      out[est] = { sol, bloqueado, total: lista.length };
    });
    return out;
  }, [amostrasPorEstacao, avaliarEstadoNoInstante]);

  const obstaculoDirecional = useMemo(() => {
    if (!solInterpolado) return null;
    return (
      obstaculosClassificados.find(
        (obstaculo) =>
          diffAngular(
            Number(obstaculo.origem.azimute),
            Number(solInterpolado.azimute),
          ) <= 12,
      ) ?? null
    );
  }, [obstaculosClassificados, solInterpolado]);
  const tipoBloqueador = obstaculoDirecional?.tipo ?? tipoPrincipal;

  // ───────────── Vistas de câmera com transição suave ─────────────
  const irPara = useCallback(
    (tipo: "perspectiva" | "fachada" | "planta" | "janela", imediato = false) => {
      setVistaAtiva(tipo);
      const t = three.current;
      if (!t) return;
      const d = dirAz(azReal);
      const endPos = new THREE.Vector3();
      const endTarget = new THREE.Vector3();

      if (tipo === "planta") {
        endPos.set(centroPredio.x, 96, centroPredio.z + 0.01);
        endTarget.set(centroPredio.x, 2, centroPredio.z);
      } else if (tipo === "janela") {
        endPos.copy(janelaPonto).addScaledVector(d, 0.85);
        endTarget.copy(janelaPonto).addScaledVector(d, 20);
      } else if (tipo === "fachada") {
        endPos.set(
          centroPredio.x + d.x * 34,
          Math.max(10, alturaJanelaSim + 6),
          centroPredio.z + d.z * 34,
        );
        endTarget.set(centroPredio.x, Math.max(2.5, alturaJanelaSim * 0.75), centroPredio.z);
      } else {
        const dd = dirAz(azReal + 28);
        endPos.set(
          centroPredio.x + dd.x * 38,
          26,
          centroPredio.z + dd.z * 38,
        );
        endTarget.set(centroPredio.x, 2.5, centroPredio.z);
      }

      if (imediato) {
        t.camAnim = null;
        t.camera.position.copy(endPos);
        t.controls.target.copy(endTarget);
        t.controls.update();
      } else {
        t.camAnim = {
          startPos: t.camera.position.clone(),
          endPos,
          startTarget: t.controls.target.clone(),
          endTarget,
          startTime: performance.now(),
          duration: 520,
        };
      }
    },
    [azReal, centroPredio, janelaPonto, alturaJanelaSim],
  );

  const zoomar = (fator: number) => {
    const t = three.current;
    if (!t) return;
    t.camAnim = null;
    t.camera.position
      .sub(t.controls.target)
      .multiplyScalar(fator)
      .add(t.controls.target);
    t.controls.update();
  };

  const alternarTelaCheia = useCallback(async () => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      toast.error("Não foi possível alternar para tela cheia neste navegador.");
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setTelaCheia(document.fullscreenElement === rootRef.current);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const capturarImagem = useCallback(() => {
    const t = three.current;
    if (!t) return;
    try {
      t.renderer.render(t.scene, t.camera);
      const srcCanvas = t.renderer.domElement as HTMLCanvasElement;
      const out = document.createElement("canvas");
      const footerH = 68;
      out.width = srcCanvas.width;
      out.height = srcCanvas.height + footerH;
      const ctx = out.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(srcCanvas, 0, 0);

      // Faixa técnica executiva no rodapé da captura
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, srcCanvas.height, out.width, footerH);
      ctx.fillStyle = "#255841";
      ctx.fillRect(0, srcCanvas.height, 8, footerH);

      const statusTexto =
        estadoHorario === "sol"
          ? "SOL DIRETO NA FACHADA"
          : estadoHorario === "bloqueado"
            ? `BLOQUEIO POR ${(tipoBloqueador ? ROTULO_TIPO[tipoBloqueador] : "ENTORNO").toUpperCase()}`
            : "SOMBRA PRÓPRIA";

      const horaFmt = formatarHoraDecimal(horaSlider);
      const modoStamp =
        modoVisual === "maquete"
          ? "MAQUETE ARQUITETÔNICA"
          : texturaDSMEfetiva === "fluxo"
            ? "MALHA DSM · FLUXO SOLAR ANUAL"
            : texturaDSMEfetiva === "satelite"
              ? "SATÉLITE 3D · MALHA DSM"
              : "MALHA DSM · HIPSOMETRIA";
      ctx.fillStyle = "#86EFAC";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText(
        `VECTOR-X · SIMULAÇÃO 3D (${modoStamp})`,
        24,
        srcCanvas.height + 26,
      );

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "600 15px monospace";
      ctx.fillText(
        `${nomeOrient} (${Math.round(azReal)}°) · ${ROTULO_ESTACAO[estacao]} ${horaFmt}h · Janela ${formatarNumero(alturaJanelaSim, 1)}m · ${statusTexto}`,
        24,
        srcCanvas.height + 50,
      );

      const link = document.createElement("a");
      const slugEst = estacao.toLowerCase();
      const slugHora = horaFmt.replace(":", "h");
      link.download = `vectorx-simulador-3d-${slugEst}-${slugHora}.png`;
      link.href = out.toDataURL("image/png");
      link.click();
      toast.success("Captura 3D salva em PNG de alta resolução.");
    } catch {
      toast.error("Não foi possível exportar a imagem da cena 3D.");
    }
  }, [
    estadoHorario,
    tipoBloqueador,
    horaSlider,
    modoVisual,
    texturaDSMEfetiva,
    nomeOrient,
    azReal,
    estacao,
    alturaJanelaSim,
  ]);

  const enviarParaLaudo = useCallback(() => {
    const t = three.current;
    if (!t || typeof onEnviarParaLaudo !== "function") return;
    try {
      t.renderer.render(t.scene, t.camera);
      const srcCanvas = t.renderer.domElement as HTMLCanvasElement;
      const dataUrl = srcCanvas.toDataURL("image/png");
      const statusLabel =
        estadoHorario === "sol"
          ? "Sol Direto na Fachada"
          : estadoHorario === "bloqueado"
            ? tipoBloqueador
              ? `Sombra por ${ROTULO_TIPO[tipoBloqueador]}`
              : "Sombra do Entorno (DSM)"
            : "Sombra Própria";

      const payload: CapturaSimulador3D = {
        dataUrl,
        estacao: ROTULO_ESTACAO[estacao],
        hora: formatarHoraDecimal(horaSlider),
        alturaJanelaM: alturaJanelaSim,
        modoVisual,
        texturaSatelite: modoVisual === "dsm" && texturaDSMEfetiva === "satelite",
        mapaFluxoSolar: modoVisual === "dsm" && texturaDSMEfetiva === "fluxo",
        orientacao: nomeOrient,
        azimute: Math.round(azReal),
        status: estadoHorario,
        statusLabel,
        azimuteSolar: solInterpolado ? solInterpolado.azimute : null,
        elevacaoSolar: solInterpolado ? solInterpolado.elevacao : null,
      };
      onEnviarParaLaudo(payload);
      toast.success("Vista 3D adicionada ao Laudo A4! Já pronta para o PDF.");
    } catch {
      toast.error("Não foi possível capturar a vista 3D para o laudo.");
    }
  }, [
    onEnviarParaLaudo,
    estadoHorario,
    tipoBloqueador,
    estacao,
    horaSlider,
    alturaJanelaSim,
    modoVisual,
    texturaDSMEfetiva,
    nomeOrient,
    azReal,
    solInterpolado,
  ]);

  // Atalhos de teclado quando o simulador está em foco
  const onKeyDownSimulador = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setReproduzindo((r) => !r);
      } else if (e.key === "ArrowRight" && amostrasEstacao.length) {
        e.preventDefault();
        setReproduzindo(false);
        const maxH = amostrasEstacao[amostrasEstacao.length - 1].hora;
        setHoraSlider((h) => Math.min(maxH, Number((h + 0.25).toFixed(2))));
      } else if (e.key === "ArrowLeft" && amostrasEstacao.length) {
        e.preventDefault();
        setReproduzindo(false);
        const minH = amostrasEstacao[0].hora;
        setHoraSlider((h) => Math.max(minH, Number((h - 0.25).toFixed(2))));
      } else if (e.key === "1") {
        irPara("perspectiva");
      } else if (e.key === "2") {
        irPara("fachada");
      } else if (e.key === "3") {
        irPara("planta");
      } else if (e.key === "4") {
        irPara("janela");
      } else if (e.key.toLowerCase() === "f") {
        alternarTelaCheia();
      }
    },
    [amostrasEstacao, irPara, alternarTelaCheia],
  );

  // ───────────── 1. Renderer, Céu Dinâmico de Estúdio e Sombras Suaves ─────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.cssText =
      "position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:none;";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 2;
    skyCanvas.height = 256;
    const initSky = atualizarCeuDinamico(skyCanvas, 42);
    const sky = new THREE.CanvasTexture(skyCanvas);
    sky.colorSpace = THREE.SRGBColorSpace;
    scene.background = sky;
    const fog = new THREE.Fog(initSky.fogColor, 155, 360);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 650);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 7;
    controls.maxDistance = 165;

    const cancelarAnimCamera = () => {
      if (three.current) three.current.camAnim = null;
    };
    controls.addEventListener("start", cancelarAnimCamera);

    // Luz ambiente equilibrada: áreas sombreadas permanecem legíveis
    const hemi = new THREE.HemisphereLight(initSky.skyHex, initSky.groundHex, 1.25);
    scene.add(hemi);

    const sol = new THREE.DirectionalLight(initSky.sunColor, 1.65);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.radius = 2.8;
    const sc = sol.shadow.camera;
    sc.left = -74;
    sc.right = 74;
    sc.top = 74;
    sc.bottom = -74;
    sc.near = 5;
    sc.far = 270;
    sol.shadow.bias = -0.0008;
    sol.shadow.normalBias = 0.28;
    scene.add(sol, sol.target);

    const grupoSolo = new THREE.Group();
    const grupoCena = new THREE.Group();
    const grupoSol = new THREE.Group();
    scene.add(grupoSolo, grupoCena, grupoSol);

    let lastW = 0;
    let lastH = 0;
    const redimensionar = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    redimensionar();
    const ro = new ResizeObserver(redimensionar);
    ro.observe(el);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const cur = three.current;
      if (cur?.camAnim) {
        const a = cur.camAnim;
        const p = Math.min(1, (performance.now() - a.startTime) / a.duration);
        const ease = 1 - Math.pow(1 - p, 3);
        camera.position.lerpVectors(a.startPos, a.endPos, ease);
        controls.target.lerpVectors(a.startTarget, a.endTarget, ease);
        if (p >= 1) cur.camAnim = null;
      }
      controls.update();
      cur?.animar?.(performance.now() / 1000);
      renderer.render(scene, camera);
    };
    loop();

    three.current = {
      renderer,
      scene,
      camera,
      controls,
      sol,
      hemi,
      fog,
      sky,
      skyCanvas,
      grupoSolo,
      grupoCena,
      grupoSol,
      animar: null,
      camAnim: null,
    };
    setCenaPronta((n) => n + 1);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.removeEventListener("start", cancelarAnimCamera);
      controls.dispose();
      [grupoSolo, grupoCena, grupoSol].forEach(liberar);
      sky.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      three.current = null;
    };
  }, []);

  // ───────────── 2. Maquete 3D (terreno, imóvel, entorno realista) ─────────────
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    limpar(t.grupoSolo);

    const imagemTexturaDSM =
      modoVisual === "dsm"
        ? texturaDSMEfetiva === "fluxo"
          ? imagemFluxoSolar
          : texturaDSMEfetiva === "satelite"
            ? imagemMapaAerea
            : null
        : null;
    const texturaMapaAtiva = Boolean(imagemTexturaDSM);
    const raioCorte = texturaMapaAtiva
      ? Math.min(raioMapa * 0.96, raioImagemAerea * 0.98)
      : raioMapa * 0.96;

    const construirMaquete = () => {
      if (!three.current) return;

      let minH = 0;

      if (modoVisual === "maquete") {
        // gramado
        const terreno = new THREE.Mesh(
          new THREE.CircleGeometry(raioCorte, 96),
          new THREE.MeshStandardMaterial({
            color: "#CFE3C4",
            roughness: 1,
          }),
        );
        terreno.rotation.x = -Math.PI / 2;
        terreno.position.y = -0.08;
        terreno.receiveShadow = true;
        t.grupoSolo.add(terreno);

        for (let raio = 10; raio < raioCorte; raio += 10) {
          const guia = new THREE.Mesh(
            new THREE.RingGeometry(raio, raio + 0.07, 96),
            new THREE.MeshBasicMaterial({
              color: "#9FB89A",
              transparent: true,
              opacity: 0.4,
              side: THREE.DoubleSide,
            }),
          );
          guia.rotation.x = -Math.PI / 2;
          guia.position.y = 0.015;
          t.grupoSolo.add(guia);
        }

        if (poligonoXY.length >= 3) {
          t.grupoSolo.add(criarLote(poligonoXY));
          t.grupoSolo.add(
            criarCasaImovel(poligonoXY, alturaParedeCasa).group,
          );
        }

        // Obstáculos reais do DSM, diferenciados por tipo e dimensões.
        const posicoesObstaculos: { x: number; z: number; r: number }[] = [];
        obstaculosClassificados.forEach((obstaculo, idx) => {
          const z = -obstaculo.y;
          if (
            Math.hypot(
              obstaculo.x - centroPredio.x,
              z - centroPredio.z,
            ) > raioCorte
          ) {
            return;
          }

          let objeto: THREE.Object3D;
          if (obstaculo.tipo === "vegetacao") {
            objeto = criarArvoreDSM(
              obstaculo.altura,
              obstaculo.raioCopa,
              1000 + idx,
            );
          } else if (obstaculo.tipo === "edificacao") {
            objeto = criarPredio(
              obstaculo.largura,
              obstaculo.altura,
              obstaculo.profundidade,
            );
          } else {
            objeto = criarGabarito(
              obstaculo.largura,
              obstaculo.altura,
              obstaculo.profundidade,
              COR_TIPO.indefinido,
            );
          }
          objeto.position.set(obstaculo.x, 0, z);
          t.grupoSolo.add(objeto);

          const etiqueta = rotuloObstaculo(
            `${ROTULO_TIPO[obstaculo.tipo]} · ${formatarNumero(obstaculo.altura, 0)} m`,
            COR_TIPO[obstaculo.tipo],
          );
          etiqueta.position.set(obstaculo.x, obstaculo.altura + 2.5, z);
          t.grupoSolo.add(etiqueta);

          posicoesObstaculos.push({
            x: obstaculo.x,
            z,
            r: Math.max(
              obstaculo.largura,
              obstaculo.profundidade,
              obstaculo.raioCopa * 2,
            ),
          });
        });

        // Entorno decorativo: casas, árvores, rua, postes
        if (mostrarEntorno) {
          t.grupoSolo.add(
            criarEntornoRealista({
              raio: raioCorte,
              centro: centroPredio,
              direcaoFachada: dirAz(azReal),
              poligonoXY,
              evitar: posicoesObstaculos,
            }),
          );
        }
      } else if (temMalha3D && elevacoes) {
        const positions = new Float32Array(colsMalha * rowsMalha * 3);
        const uvs = new Float32Array(colsMalha * rowsMalha * 2);

        for (let r = 0; r < rowsMalha; r++) {
          const ym = raioMapa - r * passoMalha;
          for (let c = 0; c < colsMalha; c++) {
            const xm = -raioMapa + c * passoMalha;
            const i = r * colsMalha + c;
            const hDec = elevacoes[i];
            const hMetros = hDec === -32768 ? 0 : hDec / 10;

            if (hDec !== -32768 && Math.hypot(xm, ym) <= raioCorte && hMetros < minH) {
              minH = hMetros;
            }

            positions[i * 3] = xm;
            positions[i * 3 + 1] = hMetros;
            positions[i * 3 + 2] = -ym;

            if (texturaMapaAtiva) {
              uvs[i * 2] = Math.max(
                0,
                Math.min(1, (xm + raioImagemAerea) / (2 * raioImagemAerea)),
              );
              uvs[i * 2 + 1] = Math.max(
                0,
                Math.min(1, (ym + raioImagemAerea) / (2 * raioImagemAerea)),
              );
            } else {
              uvs[i * 2] = c / (colsMalha - 1);
              uvs[i * 2 + 1] = 1 - r / (rowsMalha - 1);
            }
          }
        }

        const indicesTopo: number[] = [];
        const indicesParede: number[] = [];

        const classificarTriangulo = (i0: number, i1: number, i2: number) => {
          if (!mascaraEdificios) {
            // Sem máscara explícita, evita inferir fachadas a partir de ruído do DSM.
            indicesTopo.push(i0, i1, i2);
            return;
          }

          const b0 = mascaraEdificios[i0] !== 0;
          const b1 = mascaraEdificios[i1] !== 0;
          const b2 = mascaraEdificios[i2] !== 0;
          const mascaraMista = (b0 || b1 || b2) && !(b0 && b1 && b2);
          const h0 = positions[i0 * 3 + 1];
          const h1 = positions[i1 * 3 + 1];
          const h2 = positions[i2 * 3 + 1];
          const salto = Math.max(h0, h1, h2) - Math.min(h0, h1, h2);
          if (mascaraMista && salto >= 1.5) {
            indicesParede.push(i0, i1, i2);
          } else {
            indicesTopo.push(i0, i1, i2);
          }
        };

        for (let r = 0; r < rowsMalha - 1; r++) {
          const ym = raioMapa - (r + 0.5) * passoMalha;
          for (let c = 0; c < colsMalha - 1; c++) {
            const xm = -raioMapa + (c + 0.5) * passoMalha;
            if (Math.hypot(xm, ym) > raioCorte) continue;

            const a = r * colsMalha + c;
            const b = a + 1;
            const d1 = a + colsMalha;
            const d2 = d1 + 1;
            if (
              elevacoes[a] === -32768 ||
              elevacoes[b] === -32768 ||
              elevacoes[d1] === -32768 ||
              elevacoes[d2] === -32768
            ) {
              continue;
            }
            classificarTriangulo(a, d1, b);
            classificarTriangulo(b, d1, d2);
          }
        }

        // 1) Telhados e ruas com sombreado hipsométrico arquitetônico sutil
        if (indicesTopo.length > 0) {
          let maxH = minH + 1;
          for (let i = 0; i < elevacoes.length; i++) {
            const hDec = elevacoes[i];
            if (hDec !== -32768) {
              const hm = hDec / 10;
              if (hm > maxH) maxH = hm;
            }
          }
          const spanH = Math.max(4, maxH - minH);
          const colors = new Float32Array(colsMalha * rowsMalha * 3);
          const cSolo = new THREE.Color("#DCE6DF");
          const cMedio = new THREE.Color("#EDF3EF");
          const cAlto = new THREE.Color("#FAFBF9");
          const cEdif = new THREE.Color("#EFECE4");
          const tmp = new THREE.Color();

          for (let i = 0; i < colsMalha * rowsMalha; i++) {
            const h = positions[i * 3 + 1];
            const t = Math.max(0, Math.min(1, (h - minH) / spanH));
            if (mascaraEdificios?.[i]) {
              tmp.copy(cEdif).lerp(cAlto, t * 0.55);
            } else if (t < 0.35) {
              tmp.copy(cSolo).lerp(cMedio, t / 0.35);
            } else {
              tmp.copy(cMedio).lerp(cAlto, (t - 0.35) / 0.65);
            }
            colors[i * 3] = tmp.r;
            colors[i * 3 + 1] = tmp.g;
            colors[i * 3 + 2] = tmp.b;
          }

          const geoTopo = new THREE.BufferGeometry();
          geoTopo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
          geoTopo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
          if (!texturaMapaAtiva) {
            geoTopo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          }
          geoTopo.setIndex(indicesTopo);
          geoTopo.computeVertexNormals();

          let matTopo: THREE.MeshStandardMaterial;
          if (texturaMapaAtiva && imagemTexturaDSM) {
            const texSat = new THREE.TextureLoader().load(imagemTexturaDSM);
            texSat.colorSpace = THREE.SRGBColorSpace;
            texSat.wrapS = THREE.ClampToEdgeWrapping;
            texSat.wrapT = THREE.ClampToEdgeWrapping;
            texSat.anisotropy = Math.min(8, t.renderer.capabilities.getMaxAnisotropy());
            matTopo = new THREE.MeshStandardMaterial({
              map: texSat,
              color: "#FFFFFF",
              roughness: texturaDSMEfetiva === "fluxo" ? 0.88 : 0.92,
              metalness: 0.0,
            });
          } else {
            matTopo = new THREE.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.86,
              metalness: 0.0,
            });
          }

          const meshTopo = new THREE.Mesh(geoTopo, matTopo);
          meshTopo.castShadow = true;
          meshTopo.receiveShadow = true;
          t.grupoSolo.add(meshTopo);
        }

        // 2) Paredes verticais limpas
        if (indicesParede.length > 0) {
          const geoParede = new THREE.BufferGeometry();
          geoParede.setAttribute(
            "position",
            new THREE.BufferAttribute(positions.slice(), 3),
          );
          geoParede.setIndex(indicesParede);
          geoParede.computeVertexNormals();

          const meshParede = new THREE.Mesh(
            geoParede,
            new THREE.MeshStandardMaterial({
              color: "#D6DFDA",
              roughness: 0.95,
              metalness: 0.0,
              flatShading: true,
            }),
          );
          meshParede.castShadow = true;
          meshParede.receiveShadow = true;
          t.grupoSolo.add(meshParede);
        }
      } else {
        const disco = new THREE.Mesh(
          new THREE.CircleGeometry(raioCorte, 72),
          new THREE.MeshStandardMaterial({
            color: "#E6ECE9",
            roughness: 0.95,
          }),
        );
        disco.rotation.x = -Math.PI / 2;
        disco.position.y = 0.02;
        disco.receiveShadow = true;
        t.grupoSolo.add(disco);
      }

      // Base circular de maquete abaixo da cota mais baixa
      const plinto = new THREE.Mesh(
        new THREE.CylinderGeometry(raioCorte + 0.5, raioCorte + 1.3, 2.8, 96),
        new THREE.MeshStandardMaterial({
          color: "#CBD5E1",
          roughness: 0.88,
          metalness: 0.04,
        }),
      );
      plinto.position.y =
        minH - (modoVisual === "maquete" ? 1.48 : 1.65);
      plinto.receiveShadow = true;
      t.grupoSolo.add(plinto);

      // Anel técnico de bússola + vetor de orientação da fachada
      t.grupoSolo.add(criarAnelBussola(raioCorte, azReal, minH));

      // Pontos cardeais discretos na borda
      [
        { l: "N", az: 0, cor: "#F87171" },
        { l: "L", az: 90, cor: "#E2E8F0" },
        { l: "S", az: 180, cor: "#E2E8F0" },
        { l: "O", az: 270, cor: "#E2E8F0" },
      ].forEach((card) => {
        const s = rotuloCardeal(card.l, card.cor);
        const d = dirAz(card.az);
        s.position.set(
          d.x * (raioCorte + 3.4),
          minH + 2.4,
          d.z * (raioCorte + 3.4),
        );
        t.grupoSolo.add(s);
      });
    };

    construirMaquete();
  }, [
    cenaPronta,
    modoVisual,
    mostrarEntorno,
    azReal,
    temMalha3D,
    elevacoes,
    mascaraEdificios,
    poligonoXY,
    alturaParedeCasa,
    obstaculosClassificados,
    janelaPonto,
    centroPredio,
    alturaJanelaSim,
    colsMalha,
    rowsMalha,
    raioMapa,
    passoMalha,
    texturaDSMEfetiva,
    imagemMapaAerea,
    imagemFluxoSolar,
    raioImagemAerea,
  ]);

  // ───────────── 3. Contorno do Imóvel + Raios Opcionais ─────────────
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    limpar(t.grupoCena);
    const g: THREE.Group = t.grupoCena;

    // Contorno dourado acompanhando a altura real do telhado do imóvel
    if (poligonoXY.length >= 3) {
      const ptsContorno = poligonoXY.map(([x, y]) => {
        const h = temMalha3D
          ? amostrarAlturaMalha(
              elevacoes,
              colsMalha,
              rowsMalha,
              raioMapa,
              passoMalha,
              x,
              y,
            )
          : 0.3;
        return new THREE.Vector3(
          x,
          modoVisual === "maquete" ? 0.12 : h + 0.55,
          -y,
        );
      });
      ptsContorno.push(ptsContorno[0].clone());

      g.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(ptsContorno),
          new THREE.LineBasicMaterial({ color: "#F59E0B" }),
        ),
      );
    }

    // Marcadores nos obstáculos + leque de raios (só com "Raios DSM" ligado)
    if (mostrarRaios) {
      obstaculosClassificados.forEach((obstaculo, idx) => {
        const px = obstaculo.x;
        const py = obstaculo.y;
        const hTopo = obstaculo.altura;

        const ehPrincipal = idx === 0;
        const cor = COR_TIPO[obstaculo.tipo];
        const haste = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(px, hTopo, -py),
            new THREE.Vector3(px, hTopo + 2.8, -py),
          ]),
          new THREE.LineBasicMaterial({ color: cor }),
        );
        const esfera = new THREE.Mesh(
          new THREE.SphereGeometry(ehPrincipal ? 0.8 : 0.55, 16, 16),
          new THREE.MeshBasicMaterial({ color: cor }),
        );
        esfera.position.set(px, hTopo + 3.0, -py);
        g.add(haste, esfera);
      });

      const perfil: PerfilHorizonteItem[] = Array.isArray(perfilHorizonte)
        ? perfilHorizonte
        : [];
      const pos: number[] = [];
      const cor: number[] = [];
      const rosa = new THREE.Color("#F43F5E");
      const verde = new THREE.Color("#10B981");

      perfil.forEach((p) => {
        const az = Number(p?.azimute);
        if (!Number.isFinite(az) || diffAngular(az, azReal) > 90) return;
        const dist = Number(p?.distanciaObstaculoMetros) || 0;
        const altSolo = Number(p?.alturaObstaculoAcimaDoSoloMetros);
        let ang = p?.referenciaNaoEncontrada
          ? 0
          : Math.max(0, Number(p?.anguloObstrucaoGraus) || 0);
        if (dist > 0 && Number.isFinite(altSolo)) {
          ang =
            altSolo > alturaJanelaSim
              ? (Math.atan((altSolo - alturaJanelaSim) / dist) * 180) / Math.PI
              : 0;
        }
        const temObs = ang >= 3 && dist > 0;
        const d = temObs ? Math.min(54, dist) : 24;
        const dir = dirAz(az);
        pos.push(
          janelaPonto.x,
          janelaPonto.y,
          janelaPonto.z,
          janelaPonto.x + dir.x * d,
          Math.max(0.2, janelaPonto.y + Math.tan(rad(ang)) * d),
          janelaPonto.z + dir.z * d,
        );
        const c = temObs ? rosa : verde;
        cor.push(c.r, c.g, c.b, c.r, c.g, c.b);
      });

      if (pos.length) {
        const geoRaios = new THREE.BufferGeometry();
        geoRaios.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geoRaios.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
        g.add(
          new THREE.LineSegments(
            geoRaios,
            new THREE.LineBasicMaterial({
              vertexColors: true,
              transparent: true,
              opacity: 0.34,
            }),
          ),
        );
      }
    }
  }, [
    cenaPronta,
    poligonoXY,
    temMalha3D,
    elevacoes,
    colsMalha,
    rowsMalha,
    raioMapa,
    passoMalha,
    mostrarRaios,
    obstaculosClassificados,
    perfilHorizonte,
    azReal,
    alturaJanelaSim,
    janelaPonto,
    modoVisual,
  ]);

  // ───────────── 4. Sol, Arco Sazonal, Pino da Janela, Raio Animado e Luz ─────────────
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    limpar(t.grupoSol);
    t.animar = null;
    const g: THREE.Group = t.grupoSol;

    const corJanela =
      estadoHorario === "sol"
        ? "#F59E0B"
        : estadoHorario === "bloqueado"
          ? "#E11D48"
          : "#255841";

    const pinoJanela = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 18, 18),
      new THREE.MeshBasicMaterial({ color: corJanela }),
    );
    pinoJanela.position.copy(janelaPonto);
    g.add(pinoJanela);

    const hasteJanela = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(janelaPonto.x, 0, janelaPonto.z),
        janelaPonto.clone(),
      ]),
      new THREE.LineBasicMaterial({ color: "#FFFFFF" }),
    );
    g.add(hasteJanela);

    const dFachada = dirAz(azReal);
    const caixilho = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.3, 0.15),
      new THREE.MeshStandardMaterial({
        color: "#7FA3B8",
        roughness: 0.2,
        metalness: 0.3,
        transparent: true,
        opacity: 0.85,
      }),
    );
    caixilho.position.copy(janelaPonto);
    caixilho.rotation.y = Math.atan2(dFachada.x, dFachada.z);
    g.add(caixilho);

    if (mostrarArcos) {
      // Arcos comparativos sutis das demais estações (referência solstícios/equinócios)
      (["Verao", "Inverno"] as const).forEach((estRef) => {
        if (estRef === estacao) return;
        const listaRef = amostrasPorEstacao[estRef];
        if (listaRef.length < 2) return;
        const ptsRef = listaRef.map((am) =>
          posSol(
            Number(am.azimute) || 0,
            Number(am.elevacao) || 0,
            66,
            centroPredio.x,
            centroPredio.z,
          ),
        );
        const curvaRef = new THREE.CatmullRomCurve3(ptsRef);
        g.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(curvaRef, 40, 0.11, 6, false),
            new THREE.MeshBasicMaterial({
              color: CORES_ESTACAO[estRef],
              transparent: true,
              opacity: 0.22,
            }),
          ),
        );
      });

      // Arco principal da estação ativa + marcadores de horário
      if (amostrasEstacao.length > 1) {
        const pts = amostrasEstacao.map((am) =>
          posSol(
            Number(am.azimute) || 0,
            Number(am.elevacao) || 0,
            66,
            centroPredio.x,
            centroPredio.z,
          ),
        );
        const curva = new THREE.CatmullRomCurve3(pts);
        const corEst = CORES_ESTACAO[estacao];
        g.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(curva, 56, 0.25, 8, false),
            new THREE.MeshBasicMaterial({
              color: corEst,
              transparent: true,
              opacity: 0.78,
            }),
          ),
        );
        g.add(
          new THREE.Points(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.PointsMaterial({
              color: "#FFFFFF",
              size: 5.5,
              sizeAttenuation: false,
            }),
          ),
        );

        // Etiquetas discretas nos horários chave (09h, 12h, 15h)
        amostrasEstacao.forEach((am, idx) => {
          if (am.hora === 9 || am.hora === 12 || am.hora === 15) {
            const pHora = pts[idx];
            const rot = criarRotuloHoraArco(`${String(am.hora).padStart(2, "0")}h`, corEst);
            rot.position.set(pHora.x, pHora.y + 3.4, pHora.z);
            g.add(rot);
          }
        });
      }
    }

    if (solInterpolado) {
      const azAtual = solInterpolado.azimute;
      const elAtual = solInterpolado.elevacao;

      // Atualiza atmosfera (céu, névoa e temperatura de cor da luz solar)
      const atm = atualizarCeuDinamico(t.skyCanvas, elAtual);
      t.sky.needsUpdate = true;
      t.fog.color.copy(atm.fogColor);
      t.hemi.color.setHex(atm.skyHex);
      t.hemi.groundColor.setHex(atm.groundHex);
      t.hemi.intensity = 1.05 + Math.min(0.32, Math.sin(rad(elAtual)) * 0.35);
      t.sol.color.copy(atm.sunColor);

      const p = posSol(azAtual, elAtual, 66, centroPredio.x, centroPredio.z);
      const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(2.35, 24, 24),
        new THREE.MeshBasicMaterial({ color: "#FEF08A" }),
      );
      esfera.position.copy(p);
      const halo = criarBrilhoSol();
      halo.position.copy(p);
      g.add(esfera, halo);

      // Raio solar animado (feixe + partículas)
      const corRaio =
        estadoHorario === "sol"
          ? "#FBBF24"
          : estadoHorario === "bloqueado"
            ? COR_TIPO[tipoBloqueador ?? "indefinido"]
            : "#94A3B8";
      const { group: feixe, animar } = criarRaioSolar(
        p,
        janelaPonto,
        corRaio,
        estadoHorario === "bloqueado",
      );
      g.add(feixe);
      t.animar = animar;

      const pLuz = posSol(azAtual, elAtual, 128, centroPredio.x, centroPredio.z);
      t.sol.position.copy(pLuz);
      t.sol.target.position.copy(centroPredio);
      t.sol.target.updateMatrixWorld();

      const margemSombra = Math.max(66, raioMapa * 1.15);
      const sc = t.sol.shadow.camera;
      if (sc.right !== margemSombra) {
        sc.left = -margemSombra;
        sc.right = margemSombra;
        sc.top = margemSombra;
        sc.bottom = -margemSombra;
        sc.updateProjectionMatrix();
      }

      t.sol.intensity = Math.max(
        0.75,
        Math.min(1.9, Math.sin(rad(elAtual)) * 2.15),
      );
    }
  }, [
    cenaPronta,
    amostrasEstacao,
    amostrasPorEstacao,
    mostrarArcos,
    solInterpolado,
    estacao,
    estadoHorario,
    tipoBloqueador,
    janelaPonto,
    centroPredio,
    raioMapa,
    azReal,
  ]);

  useEffect(() => {
    if (!cenaPronta) return;
    irPara("perspectiva", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cenaPronta, azReal, centroPredio.x, centroPredio.z]);

  const horaMin = amostrasEstacao[0]?.hora ?? 6;
  const horaMax = amostrasEstacao[amostrasEstacao.length - 1]?.hora ?? 18;
  const irParaHorario = (alvo: number) => {
    setReproduzindo(false);
    setHoraSlider(Math.max(horaMin, Math.min(horaMax, alvo)));
  };
  const resumoAtualEstacao = resumoEstacoes[estacao];
  const horaFormatada = formatarHoraDecimal(horaSlider);
  const pavimentoAtual = Math.max(1, Math.round(alturaJanelaSim / 3));

  const btnVista = (ativo: boolean) =>
    `px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
      ativo
        ? "bg-[#255841] text-white shadow-xs"
        : "text-[#18221F] hover:bg-white/90"
    }`;

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDownSimulador}
      className={`bg-[#F7FAF8] overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[#3A7D5E]/50 ${
        telaCheia
          ? "fixed inset-0 z-50 flex flex-col"
          : "rounded-2xl border border-[#DCE4DF] shadow-sm"
      }`}
    >
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 ${
          telaCheia ? "flex-1 min-h-0" : ""
        }`}
      >
        {/* ── COLUNA ESQUERDA (8 cols): MAQUETE 3D + LINHA DO TEMPO INTELIGENTE ── */}
        <div
          className={`lg:col-span-8 bg-[#DCEAF5] flex flex-col overflow-hidden ${
            telaCheia ? "h-full min-h-0" : ""
          }`}
        >
          <div
            className={`relative w-full overflow-hidden ${
              telaCheia ? "flex-1 min-h-[360px]" : "h-[460px] sm:h-[540px]"
            }`}
          >
            <div
              ref={containerRef}
              className="absolute inset-0 cursor-grab active:cursor-grabbing"
            />

            {/* Barra superior flutuante (Telemetria + Controles de Estúdio) */}
            <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 pointer-events-none">
              <div className="max-w-[48%] bg-[#0F172A]/84 backdrop-blur-md border border-white/15 rounded-xl px-3 py-2 text-white shadow-md">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`size-1.5 rounded-full shrink-0 ${
                      estadoHorario === "sol"
                        ? "bg-amber-400"
                        : estadoHorario === "bloqueado"
                          ? "bg-rose-400"
                          : "bg-slate-400"
                    }`}
                  />
                  <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-emerald-300 truncate">
                    {modoVisual === "maquete"
                      ? "MAQUETE 3D · MEDIDAS REAIS"
                      : texturaDSMEfetiva === "fluxo"
                        ? "FLUXO SOLAR 3D · RADIAÇÃO ANUAL"
                        : texturaDSMEfetiva === "satelite"
                          ? "SATÉLITE 3D · RELEVO DSM REAL"
                          : "TERRENO DSM 3D · HIPSOMETRIA"}
                  </span>
                </div>
                <strong className="text-[11.5px] font-bold block truncate mt-0.5">
                  {nomeOrient} ({Math.round(azReal)}°) · {ROTULO_ESTACAO[estacao]}{" "}
                  <span className="font-mono text-amber-200">{horaFormatada}</span>
                </strong>
                {solInterpolado && (
                  <span className="text-[9px] font-mono text-slate-300 block mt-0.5">
                    Az {formatarNumero(solInterpolado.azimute, 0)}° · El{" "}
                    {formatarNumero(solInterpolado.elevacao, 1)}° · Janela{" "}
                    {formatarNumero(alturaJanelaSim, 1)}m
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5 pointer-events-auto">
                {/* Seletor segmentado Maquete / DSM */}
                <div className="inline-flex items-center rounded-xl bg-[#0F172A]/78 backdrop-blur-md border border-white/15 p-0.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setModoVisual("maquete")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      modoVisual === "maquete"
                        ? "bg-[#255841] text-white shadow-xs"
                        : "text-slate-200 hover:text-white"
                    }`}
                    title="Visualização arquitetônica com polígono real e entorno"
                  >
                    <Building2 className="size-3" />
                    Maquete
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoVisual("dsm")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      modoVisual === "dsm"
                        ? "bg-[#255841] text-white shadow-xs"
                        : "text-slate-200 hover:text-white"
                    }`}
                    title="Malha digital de superfície (DSM) por satélite"
                  >
                    <Layers className="size-3" />
                    DSM
                  </button>
                </div>

                {/* Camadas de visualização */}
                <div className="inline-flex items-center gap-1 rounded-xl bg-white/90 backdrop-blur-md border border-white/80 p-0.5 shadow-sm">
                  {modoVisual === "maquete" && (
                    <button
                      type="button"
                      onClick={() => setMostrarEntorno((v) => !v)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        mostrarEntorno
                          ? "bg-emerald-700 text-white"
                          : "text-[#52605B] hover:bg-slate-100"
                      }`}
                      title="Mostrar/ocultar entorno ilustrativo (casas, árvores e rua)"
                    >
                      <TreePine className="size-3" />
                      <span className="hidden sm:inline">Entorno</span>
                    </button>
                  )}

                  {modoVisual === "dsm" && temSateliteRGB && (
                    <button
                      type="button"
                      onClick={() =>
                        setTexturaDSM((cur) =>
                          cur === "satelite" ? "relevo" : "satelite",
                        )
                      }
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        texturaDSMEfetiva === "satelite"
                          ? "bg-[#255841] text-white"
                          : "text-[#52605B] hover:bg-slate-100"
                      }`}
                      title="Alternar foto aérea real (Satélite 3D) e relevo hipsométrico"
                    >
                      <Satellite className="size-3" />
                      <span className="hidden sm:inline">Satélite</span>
                    </button>
                  )}

                  {modoVisual === "dsm" && temFluxoSolar && (
                    <button
                      type="button"
                      onClick={() =>
                        setTexturaDSM((cur) =>
                          cur === "fluxo"
                            ? temSateliteRGB
                              ? "satelite"
                              : "relevo"
                            : "fluxo",
                        )
                      }
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        texturaDSMEfetiva === "fluxo"
                          ? "bg-orange-600 text-white"
                          : "text-[#52605B] hover:bg-slate-100"
                      }`}
                      title="Projetar mapa de radiação solar anual real (kWh/kW·ano) sobre o relevo 3D"
                    >
                      <Flame className="size-3" />
                      <span className="hidden sm:inline">Fluxo Solar</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setMostrarArcos((v) => !v)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      mostrarArcos
                        ? "bg-amber-600 text-white"
                        : "text-[#52605B] hover:bg-slate-100"
                    }`}
                    title="Mostrar/ocultar arcos solares sazonais e horários"
                  >
                    <Orbit className="size-3" />
                    <span className="hidden sm:inline">Arcos</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMostrarRaios((v) => !v)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      mostrarRaios
                        ? "bg-rose-600 text-white"
                        : "text-[#52605B] hover:bg-slate-100"
                    }`}
                    title="Mostrar/ocultar leque de raios de obstrução DSM"
                  >
                    <Eye className="size-3" />
                    <span className="hidden sm:inline">Raios</span>
                  </button>
                </div>

                {/* Ferramentas de câmera e exportação */}
                <div className="inline-flex items-center gap-0.5 rounded-xl bg-white/92 backdrop-blur-md border border-white/80 p-0.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => zoomar(0.82)}
                    className="p-1.5 rounded-lg text-[#18221F] hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Aproximar zoom"
                  >
                    <ZoomIn className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => zoomar(1.22)}
                    className="p-1.5 rounded-lg text-[#18221F] hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Afastar zoom"
                  >
                    <ZoomOut className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => irPara("perspectiva")}
                    className="p-1.5 rounded-lg text-[#18221F] hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Resetar câmera"
                  >
                    <RotateCcw className="size-3.5" />
                  </button>
                  <span className="w-px h-4 bg-slate-200 mx-0.5" />
                  <button
                    type="button"
                    onClick={capturarImagem}
                    className="p-1.5 rounded-lg text-[#255841] hover:bg-[#EBF3EE] transition-colors cursor-pointer"
                    title="Salvar captura PNG em alta resolução"
                  >
                    <Camera className="size-3.5" />
                  </button>
                  {typeof onEnviarParaLaudo === "function" && (
                    <button
                      type="button"
                      onClick={enviarParaLaudo}
                      className="px-2 py-1 rounded-lg bg-[#255841] text-white hover:bg-[#1D4633] text-[10.5px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      title="Incluir esta vista 3D como página no Laudo A4 / PDF"
                    >
                      <FilePlus2 className="size-3" />
                      <span className="hidden md:inline">+ Laudo</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={alternarTelaCheia}
                    className="p-1.5 rounded-lg text-[#18221F] hover:bg-slate-100 transition-colors cursor-pointer"
                    title={telaCheia ? "Sair da tela cheia (F)" : "Tela cheia (F)"}
                  >
                    {telaCheia ? (
                      <Minimize2 className="size-3.5" />
                    ) : (
                      <Maximize2 className="size-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Escala térmica quando Fluxo Solar 3D está ativo */}
            {modoVisual === "dsm" && texturaDSMEfetiva === "fluxo" && (
              <div className="absolute left-3 top-[88px] z-10 pointer-events-none">
                <div className="rounded-lg border border-white/15 bg-[#0F172A]/82 backdrop-blur-md px-2.5 py-1.5 text-white shadow-sm">
                  <p className="text-[8.5px] font-mono uppercase tracking-wider text-amber-200">
                    Fluxo solar anual (kWh/kW·ano)
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[9px] font-mono text-slate-300">
                      {formatarNumero(escalaFluxoSolar?.minKwhKw ?? 450, 0)}
                    </span>
                    <div
                      className="h-2 w-28 rounded-full border border-white/20"
                      style={{
                        background:
                          "linear-gradient(90deg, #160B39 0%, #65156E 28%, #C73D4C 56%, #F68E23 80%, #FCEB58 100%)",
                      }}
                    />
                    <span className="text-[9px] font-mono text-amber-200 font-bold">
                      {formatarNumero(escalaFluxoSolar?.maxKwhKw ?? 1750, 0)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Legenda compacta colapsável da maquete */}
            {modoVisual === "maquete" && (
              <div className="absolute left-3 top-[88px] z-10 pointer-events-auto">
                {mostrarLegenda ? (
                  <div
                    role="group"
                    aria-label="Legenda da maquete"
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-white/15 bg-[#0F172A]/78 backdrop-blur-md px-2.5 py-1.5 text-[9px] font-medium text-white shadow-sm"
                  >
                    {LEGENDA_MAQUETE.map((item) => (
                      <span key={item.rotulo} className="flex items-center gap-1">
                        <i
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: item.cor }}
                        />
                        {item.rotulo}
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => setMostrarLegenda(false)}
                      className="ml-1 text-[9px] text-slate-300 hover:text-white font-bold cursor-pointer"
                      title="Ocultar legenda"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMostrarLegenda(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0F172A]/72 backdrop-blur-md px-2 py-1 text-[9px] font-bold text-slate-200 hover:text-white cursor-pointer"
                  >
                    <Info className="size-3 text-emerald-300" />
                    Legenda
                  </button>
                )}
              </div>
            )}

            {/* Barra inferior flutuante: Vistas de câmera + Selo técnico */}
            <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
              <div className="inline-flex items-center gap-0.5 rounded-xl bg-white/88 backdrop-blur-md border border-white/80 p-1 shadow-sm pointer-events-auto">
                <button
                  type="button"
                  onClick={() => irPara("perspectiva")}
                  className={btnVista(vistaAtiva === "perspectiva")}
                  title="Vista 3/4 arquitetônica (Tecla 1)"
                >
                  Perspectiva
                </button>
                <button
                  type="button"
                  onClick={() => irPara("fachada")}
                  className={btnVista(vistaAtiva === "fachada")}
                  title="Elevação frontal da fachada analisada (Tecla 2)"
                >
                  Fachada
                </button>
                <button
                  type="button"
                  onClick={() => irPara("planta")}
                  className={btnVista(vistaAtiva === "planta")}
                  title="Vista superior em planta (Tecla 3)"
                >
                  Planta
                </button>
                <button
                  type="button"
                  onClick={() => irPara("janela")}
                  className={btnVista(vistaAtiva === "janela")}
                  title="Visão do observador a partir da janela (Tecla 4)"
                >
                  Da janela
                </button>
              </div>

              <div className="max-w-[54%] whitespace-normal bg-[#0F172A]/78 backdrop-blur-md border border-white/15 rounded-lg px-2.5 py-1.5 text-[8.5px] leading-tight font-mono text-slate-200 shadow-xs">
                {modoVisual === "maquete" ? (
                  <>
                    <span>
                      {alturaImovelEstimada
                        ? "ALT. ESTIMADA"
                        : `${formatarNumero(alturaImovelM as number, 1)}m`}{" "}
                      ·{" "}
                      {areaImovelM2 > 0
                        ? `${formatarNumero(areaImovelM2, 0)}m²`
                        : "ÁREA S/D"}{" "}
                      · ANÉIS 10m
                    </span>
                    <span className="block pt-0.5 text-slate-300">
                      Obstáculos: DSM · Entorno: ilustrativo
                    </span>
                  </>
                ) : temMalha3D ? (
                  <span>
                    DSM 3D ({formatarNumero(passoMalha, 2)}m/pixel) · Raio{" "}
                    {Math.round(raioMapa)}m
                  </span>
                ) : (
                  "DSM indisponível · terreno ilustrativo"
                )}
              </div>
            </div>
          </div>

          {/* ── CONSOLE INFERIOR DE LINHA DO TEMPO SOLAR ── */}
          <div className="bg-white px-4 py-3 border-t border-[#DCE4DF] space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReproduzindo((r) => !r)}
                  className="px-3 py-1.5 rounded-lg bg-[#255841] hover:bg-[#1D4633] text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                >
                  {reproduzindo ? (
                    <>
                      <Pause className="size-3.5" /> Pausar
                    </>
                  ) : (
                    <>
                      <Play className="size-3.5" /> Animar
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setVelocidadeAnim((v) => (v === 1 ? 2 : v === 2 ? 0.5 : 1))
                  }
                  className="px-2 py-1.5 rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] hover:bg-[#EBF3EE] text-[11px] font-mono font-bold text-[#18221F] transition-colors cursor-pointer"
                  title="Alterar velocidade da animação solar"
                >
                  {velocidadeAnim}×
                </button>

                <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#F7FAF8] border border-[#DCE4DF] px-2.5 py-1">
                  <Clock className="size-3.5 text-[#3A7D5E]" />
                  <span className="text-xs font-mono font-black text-[#18221F] tabular-nums">
                    {horaFormatada}h
                  </span>
                </div>
              </div>

              {/* Atalhos rápidos de período */}
              <div className="flex items-center gap-1">
                {[
                  { label: "Manhã", hora: 9 },
                  { label: "Meio-dia", hora: 12 },
                  { label: "Tarde", hora: 16 },
                ].map((preset) => {
                  const ativo = Math.abs(horaSlider - preset.hora) < 0.4;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => irParaHorario(preset.hora)}
                      className={`px-2 py-1 rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer ${
                        ativo
                          ? "bg-[#EBF3EE] border-[#3A7D5E]/40 text-[#255841]"
                          : "bg-white border-[#DCE4DF] text-[#52605B] hover:bg-[#F7FAF8]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Faixa colorida interativa de incidência solar por hora */}
            {timelineHoras.length > 0 && (
              <div className="space-y-1.5">
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${timelineHoras.length}, minmax(0, 1fr))`,
                  }}
                >
                  {timelineHoras.map((item) => {
                    const selecionada = Math.round(horaSlider) === item.hora;
                    const corBarra =
                      item.estado === "sol"
                        ? "bg-amber-400"
                        : item.estado === "bloqueado"
                          ? "bg-rose-500"
                          : "bg-slate-300";
                    const rotuloEstado =
                      item.estado === "sol"
                        ? "Sol direto"
                        : item.estado === "bloqueado"
                          ? "Bloqueado pelo entorno"
                          : "Sombra própria";

                    return (
                      <button
                        key={item.hora}
                        type="button"
                        onClick={() => irParaHorario(item.hora)}
                        title={`${item.hora}:00h · ${rotuloEstado} (El ${formatarNumero(item.elevacao, 0)}°)`}
                        className={`group flex flex-col items-center gap-1 rounded-md py-1 px-0.5 transition-all cursor-pointer ${
                          selecionada
                            ? "bg-[#EBF3EE] ring-1 ring-[#255841]"
                            : "hover:bg-[#F7FAF8]"
                        }`}
                      >
                        <span
                          className={`w-full h-1.5 rounded-full transition-transform ${corBarra} ${
                            selecionada ? "scale-y-125" : "opacity-85 group-hover:opacity-100"
                          }`}
                        />
                        <span
                          className={`text-[9px] font-mono leading-none tabular-nums ${
                            selecionada
                              ? "font-black text-[#255841]"
                              : "font-medium text-[#7A8883]"
                          }`}
                        >
                          {String(item.hora).padStart(2, "0")}h
                        </span>
                      </button>
                    );
                  })}
                </div>

                <input
                  type="range"
                  min={horaMin}
                  max={horaMax}
                  step={0.25}
                  value={horaSlider}
                  onChange={(e) => {
                    setReproduzindo(false);
                    setHoraSlider(Number(e.target.value));
                  }}
                  aria-label="Horário solar"
                  className="w-full h-1.5 accent-[#255841] cursor-pointer"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] text-[#7A8883]">
                  <div className="flex items-center gap-3 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <i className="size-2 rounded-full bg-amber-400" /> Sol direto
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <i className="size-2 rounded-full bg-rose-500" /> Bloqueio DSM
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <i className="size-2 rounded-full bg-slate-300" /> Sombra própria
                    </span>
                  </div>
                  <span className="hidden sm:inline font-mono text-[8.5px]">
                    Espaço: animar · ←/→: 15 min · 1–4: câmeras · F: tela cheia
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── COLUNA DIREITA (4 cols): PAINEL EXECUTIVO ── */}
        <div
          className={`lg:col-span-4 bg-[#F7FAF8] border-t lg:border-t-0 lg:border-l border-[#DCE4DF] p-4 flex flex-col justify-between gap-3 ${
            telaCheia ? "overflow-y-auto" : ""
          }`}
        >
          <div className="space-y-3">
            {/* Seletor de estações com resumo de horas de sol direto */}
            <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-xl border border-[#DCE4DF] shadow-2xs">
              {(["Verao", "Outono", "Inverno", "Primavera"] as const).map(
                (est) => {
                  const ativo = estacao === est;
                  const stats = resumoEstacoes[est];
                  return (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setEstacao(est)}
                      className={`py-1.5 px-1 rounded-lg transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                        ativo
                          ? "bg-[#255841] text-white shadow-xs"
                          : "text-[#52605B] hover:bg-[#F7FAF8] hover:text-[#18221F]"
                      }`}
                    >
                      <span className="flex items-center gap-1 text-[10.5px] font-bold leading-none">
                        <span
                          className="size-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: ativo
                              ? "#FFFFFF"
                              : CORES_ESTACAO[est],
                          }}
                        />
                        {ROTULO_ESTACAO[est]}
                      </span>
                      <span
                        className={`text-[9px] font-mono leading-none ${
                          ativo ? "text-emerald-200" : "text-[#7A8883]"
                        }`}
                      >
                        {stats.sol}h sol
                      </span>
                    </button>
                  );
                },
              )}
            </div>

            {/* Controle de Altura da Janela / Pavimento */}
            <div className="rounded-xl border border-[#DCE4DF] bg-white p-3 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-xs mb-2">
                <span className="font-bold text-[#18221F]">
                  Altura da Janela
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setAlturaJanelaSim((h) => Math.max(1.5, Number((h - 0.5).toFixed(1))))
                    }
                    className="size-6 rounded-md border border-[#DCE4DF] bg-[#F7FAF8] hover:bg-[#EBF3EE] flex items-center justify-center text-[#18221F] cursor-pointer"
                    title="Reduzir 0,5 m"
                  >
                    <Minus className="size-3" />
                  </button>
                  <span className="font-mono font-black text-[#255841] bg-[#EBF3EE] px-2 py-0.5 rounded-md tabular-nums">
                    {formatarNumero(alturaJanelaSim, 1)} m{" "}
                    <span className="font-normal text-[10px] text-[#52605B]">
                      (~{pavimentoAtual}º pav.)
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAlturaJanelaSim((h) => Math.min(24, Number((h + 0.5).toFixed(1))))
                    }
                    className="size-6 rounded-md border border-[#DCE4DF] bg-[#F7FAF8] hover:bg-[#EBF3EE] flex items-center justify-center text-[#18221F] cursor-pointer"
                    title="Aumentar 0,5 m"
                  >
                    <Plus className="size-3" />
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={1.5}
                max={24}
                step={0.5}
                value={alturaJanelaSim}
                onChange={(e) => setAlturaJanelaSim(Number(e.target.value))}
                aria-label="Altura da janela em metros"
                className="w-full accent-[#255841] cursor-pointer"
              />

              <div className="grid grid-cols-4 gap-1 mt-2">
                {[
                  { label: "Térreo", m: 1.5 },
                  { label: "2º pav.", m: 6 },
                  { label: "4º pav.", m: 12 },
                  { label: "8º pav.", m: 24 },
                ].map((pav) => {
                  const ativo = Math.abs(alturaJanelaSim - pav.m) < 0.26;
                  return (
                    <button
                      key={pav.label}
                      type="button"
                      onClick={() => setAlturaJanelaSim(pav.m)}
                      className={`py-1 rounded-md text-[9.5px] font-mono font-bold border transition-colors cursor-pointer ${
                        ativo
                          ? "bg-[#255841] border-[#255841] text-white"
                          : "bg-[#F7FAF8] border-[#DCE4DF] text-[#52605B] hover:bg-[#EBF3EE]"
                      }`}
                    >
                      {pav.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Carta Semicircular 180° com Trajetória Solar + Obstrução DSM */}
            <GraficoHorizonteSemicircular
              perfil={perfilHorizonte}
              azReal={azReal}
              alturaJanelaM={alturaJanelaSim}
              alturaBaseM={alturaBaseInicial}
              pontoSolAtual={solInterpolado}
              amostrasEstacao={amostrasEstacao}
              estacao={estacao}
              estadoHorario={estadoHorario}
              principal={obstaculoPrincipal}
              tipoPrincipal={tipoPrincipal}
            />

            {/* Card Executivo de Diagnóstico no Instante */}
            <div
              className={`rounded-xl border border-[#DCE4DF] border-l-4 bg-white p-3.5 space-y-2.5 shadow-2xs ${
                estadoHorario === "sol"
                  ? "border-l-amber-500"
                  : estadoHorario === "bloqueado"
                    ? tipoBloqueador === "vegetacao"
                      ? "border-l-green-600"
                      : tipoBloqueador === "indefinido"
                        ? "border-l-orange-500"
                        : "border-l-rose-600"
                    : "border-l-slate-400"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {estadoHorario === "sol" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-200 px-2.5 py-1 text-[10.5px] font-black text-amber-900">
                    <Sun className="size-3.5 text-amber-600" />
                    Sol Direto na Fachada
                  </span>
                ) : estadoHorario === "bloqueado" ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-black ${
                      tipoBloqueador === "vegetacao"
                        ? "border-green-200 bg-green-100 text-green-900"
                        : tipoBloqueador === "indefinido"
                          ? "border-orange-200 bg-orange-100 text-orange-900"
                          : "border-rose-200 bg-rose-100 text-rose-900"
                    }`}
                  >
                    {tipoBloqueador === "vegetacao" ? (
                      <TreePine className="size-3.5 text-green-700" />
                    ) : tipoBloqueador === "indefinido" ? (
                      <Cloud className="size-3.5 text-orange-700" />
                    ) : (
                      <Building2 className="size-3.5 text-rose-700" />
                    )}
                    {tipoBloqueador
                      ? `Sombra por ${ROTULO_TIPO[tipoBloqueador]}`
                      : "Sombra do Entorno (DSM)"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-[10.5px] font-black text-slate-700">
                    <Cloud className="size-3.5 text-slate-500" />
                    Sombra Própria
                  </span>
                )}

                <span className="text-[10px] font-mono font-bold text-[#7A8883]">
                  {horaFormatada}h
                </span>
              </div>

              <p className="text-[11px] text-[#52605B] leading-relaxed">
                {estadoHorario === "sol"
                  ? `Às ${horaFormatada}h (${ROTULO_ESTACAO[estacao]}), os raios solares atingem diretamente a fachada a ${formatarNumero(
                      alturaJanelaSim,
                      1,
                    )} m de altura.`
                  : estadoHorario === "bloqueado"
                    ? tipoBloqueador === "vegetacao"
                      ? `Às ${horaFormatada}h, o sol estaria de frente para a fachada, mas a copa de vegetação do entorno bloqueia a incidência nesta altura. Em espécies caducifólias, esse bloqueio diminui no inverno.`
                      : `Às ${horaFormatada}h, o sol estaria de frente para a fachada, mas ${tipoBloqueador === "edificacao" ? "uma edificação" : "um obstáculo"} do entorno bloqueia a incidência nesta altura.`
                    : `Às ${horaFormatada}h, o sol está atrás do plano da fachada (${formatarNumero(
                        solInterpolado?.azimute,
                        0,
                      )}°), mantendo o ambiente protegido de sol direto.`}
              </p>

              {estadoHorario === "bloqueado" && obstaculoDirecional && (
                <div className="rounded-lg bg-rose-50/80 border border-rose-200/80 px-2.5 py-1.5 text-[10px] font-mono text-rose-900 flex items-center justify-between">
                  <span>{ROTULO_TIPO[obstaculoDirecional.tipo]} bloqueante</span>
                  <strong>
                    Alt. {formatarNumero(obstaculoDirecional.altura, 1)}m · Dist.{" "}
                    {formatarNumero(
                      obstaculoDirecional.origem.distanciaObstaculoMetros,
                      0,
                    )}
                    m
                  </strong>
                </div>
              )}

              {/* Grid 2x2 de Telemetria */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#EEF3F0]">
                <div className="rounded-lg bg-[#F7FAF8] border border-[#E6EFE9] px-2.5 py-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#7A8883] block">
                    Azimute Solar
                  </span>
                  <strong className="text-xs font-mono font-black text-[#18221F] tabular-nums">
                    {solInterpolado
                      ? `${formatarNumero(solInterpolado.azimute, 1)}°`
                      : "—"}
                  </strong>
                </div>
                <div className="rounded-lg bg-[#F7FAF8] border border-[#E6EFE9] px-2.5 py-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#7A8883] block">
                    Elevação Solar
                  </span>
                  <strong className="text-xs font-mono font-black text-[#18221F] tabular-nums">
                    {solInterpolado
                      ? `${formatarNumero(solInterpolado.elevacao, 1)}°`
                      : "—"}
                  </strong>
                </div>
                <div className="rounded-lg bg-[#F7FAF8] border border-[#E6EFE9] px-2.5 py-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#7A8883] block">
                    Obstrução 180°
                  </span>
                  <strong className="text-xs font-mono font-black text-rose-700 tabular-nums">
                    {resumoDSM.percentualObstrucao}%{" "}
                    <span className="text-[9.5px] font-semibold text-[#7A8883]">
                      ({resumoDSM.bloqueios}/{resumoDSM.total})
                    </span>
                  </strong>
                </div>
                <div className="rounded-lg bg-[#F7FAF8] border border-[#E6EFE9] px-2.5 py-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#7A8883] block">
                    Dia ({ROTULO_ESTACAO[estacao]})
                  </span>
                  <strong className="text-xs font-mono font-black text-[#255841] tabular-nums">
                    {resumoAtualEstacao.sol}h sol
                    {resumoAtualEstacao.bloqueado > 0 && (
                      <span className="text-[9.5px] font-bold text-rose-700">
                        {" "}
                        · {resumoAtualEstacao.bloqueado}h blq
                      </span>
                    )}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-[#7A8883] leading-snug">
            A maquete mostra o imóvel pela área e altura medidas. Casas,
            árvores e ruas do entorno são <strong>ilustrativas</strong> e não
            alteram o cálculo; só os obstáculos identificados no DSM contam.
          </p>
        </div>
      </div>
    </div>
  );
}
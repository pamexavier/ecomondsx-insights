import { useState, useEffect, useRef, useMemo, useCallback } from "react";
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
  Camera,
  Maximize2,
  Minimize2,
  Compass,
  Orbit,
  Minus,
  Plus,
  Clock,
  Satellite,
  FilePlus2,
  Flame,
  SunDim,
  Globe,
  Columns2,
  SlidersHorizontal,
  ChevronDown,
  ArrowLeft,
  X,
} from "lucide-react";
import { formatarNumero } from "@/utils/calculosBioclimaticos";
import { obterEstadoBloqueioSolarNaAltura } from "@/utils/estadoBloqueioSolar";
import type { AlvoMaquete } from "@/utils/maqueteCesium";
import {
  alturaDoImovelNoModelo,
  criarRemocao,
  desnivelDoTerreno,
  filtrarEntornoRetirado,
  oQueAindaBloqueia,
  podeRetirarDoEntorno,
  type RemocaoEntorno,
} from "@/utils/remocoesEntorno";
import PalcoGoogle3D, {
  type EstadoMapaPredios,
  type PalcoGoogle3DHandle,
  type VistaGoogle3D,
} from "@/components/PalcoGoogle3D";
import { useSimulacaoRuntimeConfig } from "@/components/GateAcessoLaudo";
import {
  carregarEntornoMaquete,
  calibrarAlturasComDSM,
  calibrarAlturasComModelo3D,
  acrescentarVegetacaoDSM,
  criarEntornoMaqueteDoPerfil,
  extrairEntornoDoModelo3D,
  mesclarEntornoOsmComDsm,
  xyLocalParaLonLat,
  type EntornoMaquete,
} from "@/utils/entornoMaquete";

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_3D_TILES_KEY ||
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
  "";

/* ────────────────────────────────────────────────────────────────────────
   CONSTANTES & GEOMETRIA SOLAR
──────────────────────────────────────────────────────────────────────── */
const CORES_ESTACAO: Record<string, string> = {
  Verao: "#F59E0B",
  Outono: "#DC2626",
  Inverno: "#2563EB",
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

type EstadoPonto = "sol" | "bloqueado" | "sem";
type TipoObstaculo = "edificacao" | "vegetacao" | "indefinido";
type CamadaMapa = "google3d" | "satelite" | "fluxo" | "tecnico";
type Enquadramento = "imovel" | "quadra" | "entorno";

type PerfilHorizonteItem = {
  referenciaNaoEncontrada?: boolean;
  azimute?: number;
  ponto?: { x?: number; y?: number; mascara?: number };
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
  incidenciaFachada?: boolean;
  status?: string;
};

type ObstaculoMapa = {
  origem: PerfilHorizonteItem;
  tipo: TipoObstaculo;
  x: number; // metros Leste (+E)
  y: number; // metros Norte (+N)
  altura: number;
  raioM: number;
  azimute: number;
  distancia: number;
  angulo: number;
};

const SEM_REMOCOES: RemocaoEntorno[] = [];
/** A partir deste desnível, a maquete plana pode desenhar sombras diferentes do cálculo. */
const DESNIVEL_AVISO_M = 4;

/** Abaixo disso a maquete parece vazia e o usuário precisa ser avisado. */
const MIN_PREDIOS_ENTORNO = 3;

export type CapturaSimulador3D = {
  dataUrl: string;
  estacao: string;
  hora: string;
  alturaJanelaM: number;
  modoVisual: "dsm" | "maquete";
  fonteMaquete?: "osm" | "dsm";
  /** A maquete foi capturada sem todos os prédios vizinhos. */
  entornoParcial?: boolean;
  texturaSatelite: boolean;
  mapaFluxoSolar?: boolean;
  orientacao: string;
  azimute: number;
  status: EstadoPonto;
  statusLabel: string;
  azimuteSolar: number | null;
  elevacaoSolar: number | null;
};

const ROTULO_TIPO: Record<TipoObstaculo, string> = {
  edificacao: "Edificação",
  vegetacao: "Vegetação",
  indefinido: "Obstáculo",
};

const COR_TIPO: Record<TipoObstaculo, string> = {
  edificacao: "#E11D48",
  vegetacao: "#15803D",
  indefinido: "#EA580C",
};

const norm360 = (g: number) => ((g % 360) + 360) % 360;
const diffAngular = (a: number, b: number) =>
  Math.abs(((a - b + 540) % 360) - 180);
const rad = (g: number) => (g * Math.PI) / 180;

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

function areaPoligonoXY(poligono: number[][]) {
  if (poligono.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < poligono.length; i++) {
    const a = poligono[i];
    const b = poligono[(i + 1) % poligono.length];
    area += Number(a?.[0]) * Number(b?.[1]) - Number(b?.[0]) * Number(a?.[1]);
  }
  return Math.abs(area) / 2;
}

/** Envoltória convexa 2D (Andrew's monotone chain) para projetar a sombra real do polígono. */
function convexHull2D(pts: Array<[number, number]>): Array<[number, number]> {
  if (pts.length <= 3) return pts;
  const sorted = [...pts].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: Array<[number, number]> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Projeta a sombra de um polígono (em coords SVG: x = +E, y = -N) para o vetor (dx, dy). */
function projetarSombraPoligono(
  poligonoSvg: Array<[number, number]>,
  dxSvg: number,
  dySvg: number,
): Array<[number, number]> {
  if (poligonoSvg.length < 3) return [];
  const combinados: Array<[number, number]> = [
    ...poligonoSvg,
    ...poligonoSvg.map(([x, y]): [number, number] => [x + dxSvg, y + dySvg]),
  ];
  return convexHull2D(combinados);
}

function classificarTipoObstaculo(obs: PerfilHorizonteItem): TipoObstaculo {
  const txt = `${obs?.tipo ?? ""} ${obs?.classe ?? ""} ${obs?.categoria ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (txt.includes("edif") || txt.includes("pred") || txt.includes("constru") || txt.includes("building")) {
    return "edificacao";
  }
  if (txt.includes("veg") || txt.includes("arv") || txt.includes("tree") || txt.includes("copa")) {
    return "vegetacao";
  }
  if (obs?.ponto?.mascara === 1) return "edificacao";
  if (obs?.ponto?.mascara === 0) return "vegetacao";
  return "indefinido";
}

/* ────────────────────────────────────────────────────────────────────────
   GRÁFICO SEMICIRCULAR DE OBSTRUÇÃO DO HORIZONTE (CARTA 180°)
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
  obstrucaoSolar,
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
  obstrucaoSolar?: {
    distanciaMetros?: number;
    anguloObstrucaoGraus?: number;
    direcao?: string;
    mascara?: number | null;
  } | null;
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
      .filter((p) => Math.abs(p.off) <= 92)
      .sort((a, b) => a.off - b.off);
  }, [perfil, azReal, alturaJanelaM, alturaBaseM]);

  const polar = (offDeg: number, elevDeg: number) => {
    const r = Math.max(4, R * (1 - Math.min(90, Math.max(0, elevDeg)) / 90));
    const a = rad(offDeg - 90);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  };

  const pathObstrucao = useMemo(() => {
    if (pontosFrontais.length < 2) return "";
    const pts = pontosFrontais.map((p) => polar(p.off, p.ang));
    const ini = polar(-90, 0);
    const fim = polar(90, 0);
    return (
      `M ${ini.x.toFixed(1)} ${ini.y.toFixed(1)} ` +
      pts.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") +
      ` L ${fim.x.toFixed(1)} ${fim.y.toFixed(1)}` +
      ` A ${R} ${R} 0 0 0 ${ini.x.toFixed(1)} ${ini.y.toFixed(1)} Z`
    );
  }, [pontosFrontais]);

  const segmentosArco = useMemo(() => {
    const lista = (amostrasEstacao || [])
      .map((am) => {
        const off = ((Number(am.azimute) - azReal + 540) % 360) - 180;
        const el = Number(am.elevacao) || 0;
        return { hora: am.hora, off, el };
      })
      .filter((p) => p.el > 0 && Math.abs(p.off) <= 90);

    const grupos: Array<Array<{ x: number; y: number; hora: number }>> = [];
    let atual: Array<{ x: number; y: number; hora: number }> = [];
    lista.forEach((p, idx) => {
      const pt = { ...polar(p.off, p.el), hora: p.hora };
      if (idx > 0 && Math.abs(p.off - lista[idx - 1].off) > 40) {
        if (atual.length) grupos.push(atual);
        atual = [pt];
      } else {
        atual.push(pt);
      }
    });
    if (atual.length) grupos.push(atual);
    return grupos;
  }, [amostrasEstacao, azReal]);

  const solPos = useMemo(() => {
    if (!pontoSolAtual) return null;
    const off = ((pontoSolAtual.azimute - azReal + 540) % 360) - 180;
    if (Math.abs(off) > 90 || pontoSolAtual.elevacao <= 0) return null;
    return polar(off, pontoSolAtual.elevacao);
  }, [pontoSolAtual, azReal]);

  const corArco = (estacao && CORES_ESTACAO[estacao]) || "#F59E0B";
  const corSolPonto =
    estadoHorario === "bloqueado"
      ? "#E11D48"
      : estadoHorario === "sol"
        ? "#F59E0B"
        : "#64748B";

  const picoAng = pontosFrontais.reduce((m, p) => Math.max(m, p.ang), 0);
  const pctCeuLivre = useMemo(() => {
    if (!pontosFrontais.length) return 100;
    const mediaAng =
      pontosFrontais.reduce((s, p) => s + Math.min(90, p.ang), 0) /
      pontosFrontais.length;
    return Math.max(0, Math.min(100, Math.round((1 - mediaAng / 90) * 100)));
  }, [pontosFrontais]);

  const uid = useMemo(() => `hz-${Math.round(azReal)}`, [azReal]);

  return (
    <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
      <div className="flex items-center justify-between gap-2 mb-1">
        <p className="text-[9.5px] font-black uppercase tracking-wider text-[#255841] flex items-center gap-1.5">
          <Compass className="size-3.5 text-[#3A7D5E]" />
          Máscara de Céu (180° Frontal)
        </p>
        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/20 px-1.5 py-0.5 text-[8.5px] font-mono font-bold text-[#255841]">
            {pctCeuLivre}% céu livre
          </span>
          <span
            title="Maior elevação de obstáculo no campo visual frontal de 180° nesta altura da janela (pode estar fora do trajeto solar)."
            className="text-[8.5px] font-mono font-bold text-rose-700 underline decoration-dotted cursor-help"
          >
            Pico 180°: {formatarNumero(picoAng, 1)}°
          </span>
        </div>
      </div>

      {(() => {
        const naCotaOriginal = Math.abs(alturaJanelaM - alturaBaseM) < 0.25;
        if (naCotaOriginal && obstrucaoSolar && typeof obstrucaoSolar.anguloObstrucaoGraus === "number") {
          const tipoSol =
            obstrucaoSolar.mascara === 1
              ? "Edificação"
              : obstrucaoSolar.mascara === 0
                ? "Vegetação"
                : "Obstáculo";
          return (
            <p className="text-[9.5px] text-[#52605B] mb-1.5">
              Bloqueio no trajeto solar:{" "}
              <strong className="text-[#18221F]">{tipoSol}</strong> a{" "}
              {formatarNumero(obstrucaoSolar.distanciaMetros, 0)}m (
              {formatarNumero(obstrucaoSolar.anguloObstrucaoGraus, 1)}°)
            </p>
          );
        }
        if (principal) {
          const dist = Number(principal.distanciaObstaculoMetros) || 0;
          const altSolo = Number(principal.alturaObstaculoAcimaDoSoloMetros);
          let angAjustado = Number(principal.anguloObstrucaoGraus) || 0;
          if (dist > 0 && Number.isFinite(altSolo)) {
            const dif = altSolo - alturaJanelaM;
            angAjustado = dif > 0 ? (Math.atan(dif / dist) * 180) / Math.PI : 0;
          }
          return (
            <p className="text-[9.5px] text-[#52605B] mb-1.5">
              Maior obstáculo frontal:{" "}
              <strong className="text-[#18221F]">
                {tipoPrincipal ? ROTULO_TIPO[tipoPrincipal] : "Obstáculo"}
              </strong>{" "}
              a {formatarNumero(principal.distanciaObstaculoMetros, 0)}m (
              {formatarNumero(angAjustado, 1)}°)
            </p>
          );
        }
        return null;
      })()}

      <svg
        viewBox="0 0 280 142"
        className="w-full h-auto block"
        role="img"
        aria-label="Carta semicircular de obstrução do horizonte na fachada"
      >
        <defs>
          <radialGradient id={`${uid}-sky`} cx="50%" cy="100%" r="100%">
            <stop offset="0%" stopColor="#F5FAF7" />
            <stop offset="100%" stopColor="#DCECE3" />
          </radialGradient>
          <clipPath id={`${uid}-clip`}>
            <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy} Z`} />
          </clipPath>
        </defs>

        <path
          d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy} Z`}
          fill={`url(#${uid}-sky)`}
          stroke="#CBD5E1"
          strokeWidth="1.2"
        />

        {[30, 60].map((el) => {
          const r = R * (1 - el / 90);
          return (
            <g key={el}>
              <path
                d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="0.7"
                strokeDasharray="2.5 2.5"
                strokeOpacity="0.65"
              />
              <text
                x={cx + 3}
                y={cy - r + 8}
                fontSize="7"
                fill="#64748B"
                fontFamily="monospace"
                fontWeight="700"
              >
                {el}°
              </text>
            </g>
          );
        })}

        {[-60, -30, 0, 30, 60].map((ang) => {
          const p = polar(ang, 0);
          return (
            <line
              key={ang}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke={ang === 0 ? "#255841" : "#94A3B8"}
              strokeWidth={ang === 0 ? "1" : "0.6"}
              strokeDasharray={ang === 0 ? "3 2" : "2 3"}
              strokeOpacity={ang === 0 ? "0.55" : "0.45"}
            />
          );
        })}

        {pathObstrucao && (
          <path
            d={pathObstrucao}
            clipPath={`url(#${uid}-clip)`}
            fill="#F43F5E"
            fillOpacity="0.34"
            stroke="#BE123C"
            strokeWidth="1.4"
          />
        )}

        {segmentosArco.map((seg, sIdx) => {
          if (seg.length < 2) return null;
          const dPath = seg
            .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
            .join(" ");
          return (
            <g key={sIdx}>
              <path
                d={dPath}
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
              fill="#FFFFFF"
              fillOpacity="0.92"
              stroke="#CBD5E1"
              strokeWidth="0.8"
            />
            <text
              x={cx}
              y={cy - 13.5}
              textAnchor="middle"
              fontSize="7.5"
              fill="#334155"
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
          Vizinhos
        </span>
        <span className="flex items-center gap-1">
          <i className="w-3 h-0.5 rounded-full" style={{ backgroundColor: corArco }} />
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

/* ────────────────────────────────────────────────────────────────────────
   ESTÚDIO SOLAR INTERATIVO — ESTILO SUNCALC / GOOGLE SOLAR
   Mapa aéreo nítido em tela cheia + projeção real de sombras + arcos vetoriais
──────────────────────────────────────────────────────────────────────── */
export default function SimuladorSombreamento3D({
  googleMapsApiKey,
  calculoSolar,
  obstrucao,
  fachadaAtual,
  latitude,
  longitude,
  uf,
  perfilHorizonte,
  azimuteFachadaUsado,
  alturaJanela,
  alturaJanelaSelecionada,
  onAlturaJanelaChange,
  horizonte,
  prediosSimulados,
  remocoes = SEM_REMOCOES,
  onChangeRemocoes,
  onInserir,
  onEnviarParaLaudo,
}: any) {
  const runtimeConfig = useSimulacaoRuntimeConfig();
  const googleApiKeyEfetiva =
    googleMapsApiKey ||
    runtimeConfig.google3DTilesKey ||
    runtimeConfig.googleMapsApiKey ||
    GOOGLE_MAPS_API_KEY;
  const latNum = Number(latitude);
  const lngNum = Number(longitude);
  const temGoogle3D =
    Boolean(googleApiKeyEfetiva) &&
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    (Math.abs(latNum) > 0.001 || Math.abs(lngNum) > 0.001);

  const [estacao, setEstacao] = useState<
    "Verao" | "Outono" | "Inverno" | "Primavera"
  >("Verao");
  const [horaSlider, setHoraSlider] = useState<number>(10);
  const [reproduzindo, setReproduzindo] = useState(false);
  const [velocidadeAnim, setVelocidadeAnim] = useState<0.5 | 1 | 2>(1);
  const [camadaMapa, setCamadaMapa] = useState<CamadaMapa>(
    temGoogle3D ? "google3d" : "satelite",
  );
  const [modoMaquete, setModoMaquete] = useState<boolean>(temGoogle3D);
  const [entornoMaquete, setEntornoMaquete] = useState<EntornoMaquete | null>(null);
  const [estadoEntornoMaquete, setEstadoEntornoMaquete] = useState<
    "inativo" | "carregando" | "pronto" | "erro"
  >(temGoogle3D ? "carregando" : "inativo");
  const [mapaPredios, setMapaPredios] = useState<EstadoMapaPredios>("buscando");
  const [tentativaEntorno, setTentativaEntorno] = useState(0);
  const [camada2D, setCamada2D] = useState<"satelite" | "fluxo" | "tecnico">(
    "satelite",
  );
  const [menuOpcoesMobileAberto, setMenuOpcoesMobileAberto] = useState(false);
  const [painelTecnicoMobileAberto, setPainelTecnicoMobileAberto] = useState(false);
  const [ladoALado, setLadoALado] = useState(false);
  const [google3DMontado, setGoogle3DMontado] = useState<boolean>(temGoogle3D);
  const [mostrarArcos, setMostrarArcos] = useState(true);
  const [mostrarSombras, setMostrarSombras] = useState(true);
  const [mostrarRaios, setMostrarRaios] = useState(false);
  const [telaCheia, setTelaCheia] = useState(false);
  const [enquadramento, setEnquadramento] = useState<Enquadramento>("quadra");
  const [vista3DAtiva, setVista3DAtiva] =
    useState<VistaGoogle3D>("fachada");

  const google3DRef = useRef<PalcoGoogle3DHandle | null>(null);

  // Controle interativo de zoom e pan no mapa aéreo
  const [zoom, setZoom] = useState<number>(1.35);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const arrastandoRef = useRef<{
    ativo: boolean;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
  }>({ ativo: false, startClientX: 0, startClientY: 0, startPanX: 0, startPanY: 0 });
  const [arrastando, setArrastando] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const alturaBaseInicial = Math.max(
    1.5,
    Number(alturaJanela ?? obstrucao?.alturaJanelaUsada) || 1.5,
  );
  const alturaJanelaSim =
    Number(alturaJanelaSelecionada) || alturaBaseInicial;

  const chaveFachada = String(fachadaAtual ?? "sul")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const azReal =
    typeof azimuteFachadaUsado === "number"
      ? azimuteFachadaUsado
      : AZ_NOMINAL[chaveFachada] ?? 180;
  const nomeOrient = nomeOrientacao(azReal);

  // Dados geoespaciais do microsserviço DSM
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
  const raioMapa = Number(mapaHorizonte?.raioMetros ?? modelo3D?.raioMetros) || 60;

  const perfilHorizonteRef = useRef(perfilHorizonte);
  perfilHorizonteRef.current = perfilHorizonte;
  const modelo3DRef = useRef(modelo3D);
  modelo3DRef.current = modelo3D;
  const poligonoXYBruto = useMemo(
    () =>
      Array.isArray(mapaHorizonte?.poligonoXY)
        ? mapaHorizonte.poligonoXY.filter(
            (p: number[]) =>
              Number.isFinite(Number(p?.[0])) && Number.isFinite(Number(p?.[1])),
          )
        : [],
    [mapaHorizonte?.poligonoXY],
  );
  const [vizinhoSelecionado, setVizinhoSelecionado] = useState<AlvoMaquete | null>(null);
  const podeRetirar = useMemo(() => podeRetirarDoEntorno(modelo3D), [modelo3D]);
  const desnivelM = useMemo(() => desnivelDoTerreno(modelo3D), [modelo3D]);
  const remocoesAtivas = useMemo(
    () => (remocoes as RemocaoEntorno[]).filter((r) => r.ativo),
    [remocoes],
  );
  const entornoVisivel = useMemo(
    () =>
      entornoMaquete
        ? filtrarEntornoRetirado(entornoMaquete, remocoesAtivas, latNum, lngNum)
        : null,
    [entornoMaquete, remocoesAtivas, latNum, lngNum],
  );
  const contornosRetirados = useMemo(() => remocoesAtivas.map((r) => r.anel), [remocoesAtivas]);
  useEffect(() => {
    setVizinhoSelecionado(null);
  }, [entornoVisivel, modoMaquete]);

  const observadorMapa = mapaHorizonte?.observador ?? null;
  const remocaoSelecionada = useMemo(
    () =>
      vizinhoSelecionado
        ? criarRemocao(vizinhoSelecionado, latNum, lngNum, observadorMapa)
        : null,
    [vizinhoSelecionado, latNum, lngNum, observadorMapa],
  );

  const poligonoXYRef = useRef(poligonoXYBruto);
  poligonoXYRef.current = poligonoXYBruto;

  useEffect(() => {
    if (!modoMaquete || !Number.isFinite(latNum) || !Number.isFinite(lngNum)) return;
    let cancelado = false;

    const perfilInicial = Array.isArray(perfilHorizonteRef.current)
      ? perfilHorizonteRef.current
      : [];
    const dsmInicial = extrairEntornoDoModelo3D(
      modelo3DRef.current,
      latNum,
      lngNum,
      poligonoXYRef.current,
    );

    // Se já temos a matriz 3D do satélite em memória, libera a maquete instantaneamente
    // sem travar esperando os servidores externos do Overpass (OSM entra logo em seguida enriquecendo vias e lotes)
    if (dsmInicial && (dsmInicial.predios.length > 0 || dsmInicial.arvores.length > 0)) {
      setEntornoMaquete(acrescentarVegetacaoDSM(dsmInicial, perfilInicial, latNum, lngNum));
      setEstadoEntornoMaquete("pronto");
    } else {
      setEstadoEntornoMaquete("carregando");
    }

    const raioConsulta = Math.max(80, Math.min(180, raioMapa * 2));
    setMapaPredios("buscando");
    const aguardar = (ms: number) => new Promise((r) => setTimeout(r, ms));
    carregarEntornoMaquete(latNum, lngNum, raioConsulta)
      .catch(async (erro) => {
        // Falhas dos servidores de mapa costumam ser passageiras: tenta mais uma vez sozinho
        await aguardar(3000);
        if (cancelado) throw erro;
        return carregarEntornoMaquete(latNum, lngNum, raioConsulta);
      })
      .then((entorno) => {
        if (cancelado) return;
        const perfilDSM = Array.isArray(perfilHorizonteRef.current)
          ? perfilHorizonteRef.current
          : [];
        const modeloAtual = modelo3DRef.current;
        const polyAtual = poligonoXYRef.current;

        const prediosComMatriz = calibrarAlturasComModelo3D(
          entorno.predios,
          modeloAtual,
          latNum,
          lngNum,
        );
        const prediosCalibrados = calibrarAlturasComDSM(
          prediosComMatriz,
          perfilDSM,
          null,
          latNum,
          lngNum,
        );
        const osmCalibrado = { ...entorno, predios: prediosCalibrados };

        // Preenche todos os lotes não mapeados no OpenStreetMap com os volumes reais da matriz DSM
        const dsmMatriz = extrairEntornoDoModelo3D(
          modeloAtual,
          latNum,
          lngNum,
          polyAtual,
        );
        const dsmComplementar =
          dsmMatriz && (dsmMatriz.predios.length > 0 || dsmMatriz.arvores.length > 0)
            ? dsmMatriz
            : osmCalibrado.predios.length < 3 && perfilDSM.length > 0
              ? criarEntornoMaqueteDoPerfil(perfilDSM, latNum, lngNum, entorno.raioM)
              : null;

        // As copas da grade entram antes das do perfil, para a mesma árvore não aparecer duas vezes
        const visual = acrescentarVegetacaoDSM(
          mesclarEntornoOsmComDsm(osmCalibrado, dsmComplementar, latNum, lngNum, polyAtual),
          perfilDSM,
          latNum,
          lngNum,
        );

        if (
          !visual.predios.length &&
          !visual.arvores.length &&
          !visual.areasVerdes?.length &&
          !visual.vias?.length
        ) {
          throw new Error("Sem geometria disponível para a maquete.");
        }
        setEntornoMaquete(visual);
        setEstadoEntornoMaquete("pronto");
        setMapaPredios(visual.predios.length < MIN_PREDIOS_ENTORNO ? "poucos" : "completo");
      })
      .catch(() => {
        if (cancelado) return;
        setMapaPredios("falhou");
        const perfilDSM = Array.isArray(perfilHorizonteRef.current)
          ? perfilHorizonteRef.current
          : [];
        const dsmMatriz = extrairEntornoDoModelo3D(
          modelo3DRef.current,
          latNum,
          lngNum,
          poligonoXYRef.current,
        );
        const fallback =
          dsmMatriz && (dsmMatriz.predios.length > 0 || dsmMatriz.arvores.length > 0)
            ? acrescentarVegetacaoDSM(dsmMatriz, perfilDSM, latNum, lngNum)
            : criarEntornoMaqueteDoPerfil(perfilDSM, latNum, lngNum, raioConsulta);
        if (!fallback.predios.length && !fallback.arvores.length) {
          setEstadoEntornoMaquete("erro");
          return;
        }
        setEntornoMaquete(fallback);
        setEstadoEntornoMaquete("pronto");
      });
    return () => {
      cancelado = true;
    };
  }, [
    modoMaquete,
    latNum,
    lngNum,
    raioMapa,
    Boolean(modelo3D),
    poligonoXYBruto.length,
    tentativaEntorno,
  ]);

  // Foto de satélite atual (Google Static Maps) alinhada metricamente ao ponto (lat, lng),
  // evitando divergência quando a ortofoto do DSM é antiga (ex: 2012), com fallback automático.
  const [erroSateliteAtual, setErroSateliteAtual] = useState(false);
  useEffect(() => {
    setErroSateliteAtual(false);
  }, [latNum, lngNum]);

  const urlSateliteAtual =
    temGoogle3D && !erroSateliteAtual
      ? `https://maps.googleapis.com/maps/api/staticmap?center=${latNum.toFixed(6)},${lngNum.toFixed(6)}&zoom=19&size=640x640&scale=2&maptype=satellite&key=${encodeURIComponent(googleApiKeyEfetiva)}`
      : null;
  const meioAlcanceSateliteAtualM = Number.isFinite(latNum)
    ? ((640 * 156543.03392 * Math.cos((latNum * Math.PI) / 180)) / Math.pow(2, 19)) / 2
    : raioMapa;
  const usarSateliteAtual = Boolean(urlSateliteAtual);

  const temSateliteRGB = Boolean(urlSateliteAtual || imagemMapaAerea);
  const temFluxoSolar = Boolean(imagemFluxoSolar);

  const camadaEfetiva: CamadaMapa =
    camadaMapa === "google3d" && temGoogle3D
      ? "google3d"
      : camadaMapa === "fluxo" && temFluxoSolar
        ? "fluxo"
        : camadaMapa === "satelite" && temSateliteRGB
          ? "satelite"
          : "tecnico";
  const ehGoogle3D = camadaEfetiva === "google3d";
  const modoLadoALado = ladoALado && temGoogle3D;
  const mostrarPainel3D = ehGoogle3D || modoLadoALado;
  const mostrarPainel2D = !ehGoogle3D || modoLadoALado;
  const camadaSvgAtiva: "satelite" | "fluxo" | "tecnico" = modoLadoALado
    ? camada2D === "fluxo" && temFluxoSolar
      ? "fluxo"
      : camada2D === "tecnico"
        ? "tecnico"
        : temSateliteRGB
          ? "satelite"
          : "tecnico"
    : camadaEfetiva === "fluxo"
      ? "fluxo"
      : camadaEfetiva === "satelite"
        ? "satelite"
        : "tecnico";

  useEffect(() => {
    if (mostrarPainel3D && temGoogle3D) {
      setGoogle3DMontado(true);
    }
  }, [mostrarPainel3D, temGoogle3D]);

  // Polígono do imóvel (metros: x = Leste, y = Norte)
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
  const poligonoImovelLL: [number, number][] = useMemo(
    () => {
      if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return [];
      return poligonoXY.map(([x, y]) =>
        xyLocalParaLonLat(Number(x), Number(y), null, latNum, lngNum),
      );
    },
    [poligonoXY, latNum, lngNum],
  );
  const poligonoSvg: Array<[number, number]> = useMemo(
    () => poligonoXY.map(([x, y]) => [Number(x), -Number(y)]),
    [poligonoXY],
  );
  const areaImovelM2 = useMemo(() => areaPoligonoXY(poligonoXY), [poligonoXY]);

  const alturaPredioM = useMemo(() => {
    const informada = Number(
      modelo3D?.alturaPredioMetros ?? mapaHorizonte?.alturaPredioMetros,
    );
    if (Number.isFinite(informada) && informada >= 2.5) return informada;
    // Sem altura informada: lê no satélite; se não der, supõe um andar acima da janela original.
    // Não acompanha o controle de andar, senão o imóvel cresceria junto com o teste.
    return Math.max(
      alturaDoImovelNoModelo(modelo3D, poligonoXY) ?? 0,
      alturaBaseInicial + 2.5,
      4.5,
    );
  }, [modelo3D, mapaHorizonte?.alturaPredioMetros, poligonoXY, alturaBaseInicial]);
  const alturaMaxJanelaM = Math.ceil(Math.max(36, alturaPredioM, alturaBaseInicial + 6));

  // Centro do imóvel e posição da janela em coordenadas SVG (x = +E, y = -N)
  const centroSvg = useMemo(() => {
    if (poligonoSvg.length >= 3) {
      const mx = poligonoSvg.reduce((s, p) => s + p[0], 0) / poligonoSvg.length;
      const my = poligonoSvg.reduce((s, p) => s + p[1], 0) / poligonoSvg.length;
      return { x: mx, y: my };
    }
    const orig = mapaHorizonte?.origem;
    if (orig && Number.isFinite(orig.x) && Number.isFinite(orig.y)) {
      return { x: Number(orig.x), y: -Number(orig.y) };
    }
    return { x: 0, y: 0 };
  }, [poligonoSvg, mapaHorizonte?.origem]);

  const obsSvg = useMemo(() => {
    const obs = mapaHorizonte?.observador;
    if (obs && Number.isFinite(obs.x) && Number.isFinite(obs.y)) {
      return { x: Number(obs.x), y: -Number(obs.y) };
    }
    const a = rad(azReal);
    return {
      x: centroSvg.x + Math.sin(a) * 6,
      y: centroSvg.y - Math.cos(a) * 6,
    };
  }, [mapaHorizonte?.observador, centroSvg, azReal]);

  // Amostras solares por estação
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
    setHoraSlider((h) => (h < minH || h > maxH ? Math.round((minH + maxH) / 2) : h));
  }, [amostrasEstacao]);

  useEffect(() => {
    if (!reproduzindo || !amostrasEstacao.length) return;
    const minH = amostrasEstacao[0].hora;
    const maxH = amostrasEstacao[amostrasEstacao.length - 1].hora;
    const stepMs = Math.round(140 / velocidadeAnim);
    const id = setInterval(() => {
      setHoraSlider((h) => {
        const next = Number((h + 0.15).toFixed(2));
        return next > maxH ? minH : next;
      });
    }, stepMs);
    return () => clearInterval(id);
  }, [reproduzindo, amostrasEstacao, velocidadeAnim]);

  // Posição solar interpolada continuamente
  const solInterpolado = useMemo(() => {
    if (!amostrasEstacao.length) return null;
    if (horaSlider <= amostrasEstacao[0].hora) {
      return {
        hora: horaSlider,
        azimute: Number(amostrasEstacao[0].azimute) || 0,
        elevacao: Number(amostrasEstacao[0].elevacao) || 0,
      };
    }
    const last = amostrasEstacao[amostrasEstacao.length - 1];
    if (horaSlider >= last.hora) {
      return {
        hora: horaSlider,
        azimute: Number(last.azimute) || 0,
        elevacao: Number(last.elevacao) || 0,
      };
    }
    for (let i = 0; i < amostrasEstacao.length - 1; i++) {
      const a = amostrasEstacao[i];
      const b = amostrasEstacao[i + 1];
      if (horaSlider >= a.hora && horaSlider <= b.hora) {
        const span = Math.max(0.0001, b.hora - a.hora);
        const t = (horaSlider - a.hora) / span;
        return {
          hora: horaSlider,
          azimute: interpolarAzimute(Number(a.azimute) || 0, Number(b.azimute) || 0, t),
          elevacao:
            (Number(a.elevacao) || 0) +
            ((Number(b.elevacao) || 0) - (Number(a.elevacao) || 0)) * t,
        };
      }
    }
    return null;
  }, [amostrasEstacao, horaSlider]);

  const pontoAtual = useMemo(() => {
    if (!amostrasEstacao.length) return null;
    return amostrasEstacao.reduce((melhor, cur) =>
      Math.abs(cur.hora - horaSlider) < Math.abs(melhor.hora - horaSlider)
        ? cur
        : melhor,
    );
  }, [amostrasEstacao, horaSlider]);

  // Obstáculos reais do DSM na frente da fachada (agrupados para não poluir o mapa)
  const obstaculosReais = useMemo<ObstaculoMapa[]>(() => {
    const lista: PerfilHorizonteItem[] = Array.isArray(perfilHorizonte)
      ? perfilHorizonte
      : [];
    const candidatos = lista
      .filter(
        (p) =>
          p &&
          !p.referenciaNaoEncontrada &&
          typeof p.azimute === "number" &&
          typeof p.anguloObstrucaoGraus === "number" &&
          p.anguloObstrucaoGraus >= 4 &&
          diffAngular(p.azimute, azReal) <= 95,
      )
      .sort((a, b) => (b.anguloObstrucaoGraus ?? 0) - (a.anguloObstrucaoGraus ?? 0));

    const selecionados: ObstaculoMapa[] = [];
    for (const obs of candidatos) {
      const az = Number(obs.azimute);
      const dist = Number(obs.distanciaObstaculoMetros) || 20;
      const ang = Number(obs.anguloObstrucaoGraus) || 0;
      const px = Number.isFinite(Number(obs?.ponto?.x))
        ? Number(obs.ponto!.x)
        : obsSvg.x + Math.sin(rad(az)) * dist;
      const py = Number.isFinite(Number(obs?.ponto?.y))
        ? Number(obs.ponto!.y)
        : -obsSvg.y + Math.cos(rad(az)) * dist;

      if (selecionados.some((s) => Math.hypot(s.x - px, s.y - py) < 8)) {
        continue;
      }

      const altBruta = Number(obs.alturaObstaculoAcimaDoSoloMetros);
      const altura = Number.isFinite(altBruta)
        ? Math.max(2, Math.min(45, altBruta))
        : Math.max(2, Math.min(45, alturaBaseInicial + Math.tan(rad(ang)) * dist));
      const tipo = classificarTipoObstaculo(obs);

      selecionados.push({
        origem: obs,
        tipo,
        x: px,
        y: py,
        altura,
        raioM: tipo === "vegetacao" ? 4.2 : 5.6,
        azimute: az,
        distancia: dist,
        angulo: ang,
      });
      if (selecionados.length >= 6) break;
    }
    return selecionados;
  }, [perfilHorizonte, azReal, obsSvg, alturaBaseInicial]);

  const principalObs = obstaculosReais[0] ?? null;

  // Avaliação física do estado solar na janela
  const avaliarEstadoNoInstante = useCallback(
    (azSol: number, elSol: number, amostraRef?: AmostraSolar | null): EstadoPonto => {
      const estado = obterEstadoBloqueioSolarNaAltura(
        { ...amostraRef, azimute: azSol, elevacao: elSol },
        {
          azimuteFachada: azReal,
          alturaJanela: alturaJanelaSim,
          alturaBase: alturaBaseInicial,
          perfilHorizonte: Array.isArray(perfilHorizonte)
            ? perfilHorizonte
            : [],
        },
      );
      return estado === "rasante" ? "sem" : estado;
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

  const obstaculoDirecional = useMemo(() => {
    if (!solInterpolado) return null;
    return (
      obstaculosReais.find((o) => diffAngular(o.azimute, solInterpolado.azimute) <= 16) ??
      null
    );
  }, [obstaculosReais, solInterpolado]);

  const tipoBloqueador = obstaculoDirecional?.tipo ?? principalObs?.tipo ?? null;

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

  const avisoRetirada = useMemo(() => {
    if (!remocoesAtivas.length) return null;
    const bloqueadas = timelineHoras.filter((h) => h.estado === "bloqueado");
    const nomes = oQueAindaBloqueia(
      bloqueadas,
      perfilHorizonte,
      entornoVisivel,
      latNum,
      lngNum,
      observadorMapa,
      alturaJanelaSim,
      alturaBaseInicial,
    );
    if (!nomes.length) return null;
    const horas = bloqueadas.map((h) => `${h.hora}h`).join(", ");
    const quando = `${estacao === "Primavera" ? "Na" : "No"} ${ROTULO_ESTACAO[estacao].toLowerCase()}`;
    return `${quando}, ainda há sombra às ${horas}: ${nomes.join("; ")}. Se algum não existe mais, retire também.`;
  }, [
    remocoesAtivas,
    timelineHoras,
    perfilHorizonte,
    entornoVisivel,
    latNum,
    lngNum,
    observadorMapa,
    alturaJanelaSim,
    alturaBaseInicial,
    estacao,
  ]);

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

  // ── Enquadramento e Pan/Zoom no mapa aéreo (viewBox dinâmico em metros) ──
  const aplicarEnquadramento = useCallback((alvo: Enquadramento) => {
    setEnquadramento(alvo);
    setPan({ x: 0, y: 0 });
    if (alvo === "imovel") setZoom(2.05);
    else if (alvo === "quadra") setZoom(1.35);
    else setZoom(0.96);
  }, []);

  const zoomar = useCallback((fator: number) => {
    setZoom((z) => Math.max(0.85, Math.min(3.6, Number((z * fator).toFixed(2)))));
  }, []);

  const aspectoPalco = 16 / 10.5;
  const viewH = (raioMapa * 1.92) / zoom;
  const viewW = viewH * aspectoPalco;
  const viewX = centroSvg.x + pan.x - viewW / 2;
  const viewY = centroSvg.y + pan.y - viewH / 2;
  // Unidade proporcional ao viewBox para traços e textos sempre nítidos em qualquer zoom
  const u = viewW / 100;

  const onPointerDownMapa = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastandoRef.current = {
      ativo: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
    };
    setArrastando(true);
  };

  const onPointerMoveMapa = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!arrastandoRef.current.ativo || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dx = ((e.clientX - arrastandoRef.current.startClientX) / rect.width) * viewW;
    const dy = ((e.clientY - arrastandoRef.current.startClientY) / rect.height) * viewH;
    const lim = raioMapa * 0.72;
    setPan({
      x: Math.max(-lim, Math.min(lim, arrastandoRef.current.startPanX - dx)),
      y: Math.max(-lim, Math.min(lim, arrastandoRef.current.startPanY - dy)),
    });
  };

  const onPointerUpMapa = (e: React.PointerEvent<SVGSVGElement>) => {
    if (arrastandoRef.current.ativo) {
      arrastandoRef.current.ativo = false;
      setArrastando(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const onWheelMapa = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    zoomar(e.deltaY < 0 ? 1.14 : 0.88);
  };

  // ── Projeção física de sombras reais no mapa aéreo ──
  const sombraImovelPontos = useMemo(() => {
    if (!mostrarSombras || !solInterpolado || solInterpolado.elevacao <= 1 || poligonoSvg.length < 3) {
      return "";
    }
    const azSombra = rad(norm360(solInterpolado.azimute + 180));
    const elClamped = Math.max(7, solInterpolado.elevacao);
    const comp = Math.min(44, alturaPredioM / Math.tan(rad(elClamped)));
    const dx = Math.sin(azSombra) * comp;
    const dy = -Math.cos(azSombra) * comp;
    const hull = projetarSombraPoligono(poligonoSvg, dx, dy);
    return hull.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  }, [mostrarSombras, solInterpolado, poligonoSvg, alturaPredioM]);

  const sombrasObstaculos = useMemo(() => {
    if (!mostrarSombras || !solInterpolado || solInterpolado.elevacao <= 1) return [];
    const azSombra = rad(norm360(solInterpolado.azimute + 180));
    const elClamped = Math.max(8, solInterpolado.elevacao);
    return obstaculosReais.map((obs) => {
      const comp = Math.min(42, obs.altura / Math.tan(rad(elClamped)));
      const ox = obs.x;
      const oy = -obs.y;
      const r = obs.raioM;
      const base: Array<[number, number]> = [
        [ox - r, oy - r],
        [ox + r, oy - r],
        [ox + r, oy + r],
        [ox - r, oy + r],
      ];
      const dx = Math.sin(azSombra) * comp;
      const dy = -Math.cos(azSombra) * comp;
      const hull = projetarSombraPoligono(base, dx, dy);
      return {
        key: `${obs.azimute}-${obs.distancia}`,
        points: hull.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" "),
      };
    });
  }, [mostrarSombras, solInterpolado, obstaculosReais]);

  // ── Geometria SunCalc (anel solar, arcos sazonais, raios nascer/pôr/sol atual) ──
  const raioBussola = Math.min(raioMapa * 0.72, Math.max(22, viewH * 0.36));
  const pontoNoAnel = useCallback(
    (az: number, r = raioBussola) => ({
      x: obsSvg.x + Math.sin(rad(az)) * r,
      y: obsSvg.y - Math.cos(rad(az)) * r,
    }),
    [obsSvg, raioBussola],
  );

  // Curva SunCalc projetada em estereografia suave no anel (sol mais alto = mais perto do centro)
  const pontoArcoSunCalc = useCallback(
    (az: number, el: number) => {
      const fator = 0.34 + 0.66 * Math.cos(rad(Math.max(0, Math.min(90, el))));
      const r = raioBussola * fator;
      return {
        x: obsSvg.x + Math.sin(rad(az)) * r,
        y: obsSvg.y - Math.cos(rad(az)) * r,
      };
    },
    [obsSvg, raioBussola],
  );

  const arcoEstacaoPath = useMemo(() => {
    if (amostrasEstacao.length < 2) return "";
    return amostrasEstacao
      .map((am, i) => {
        const pt = pontoArcoSunCalc(Number(am.azimute) || 0, Number(am.elevacao) || 0);
        return `${i === 0 ? "M" : "L"} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`;
      })
      .join(" ");
  }, [amostrasEstacao, pontoArcoSunCalc]);

  const coneFachadaPath = useMemo(() => {
    const r = raioBussola * 0.88;
    const a1 = rad(azReal - 90);
    const a2 = rad(azReal + 90);
    return `M ${obsSvg.x} ${obsSvg.y} L ${(obsSvg.x + r * Math.sin(a1)).toFixed(2)} ${(obsSvg.y - r * Math.cos(a1)).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(obsSvg.x + r * Math.sin(a2)).toFixed(2)} ${(obsSvg.y - r * Math.cos(a2)).toFixed(2)} Z`;
  }, [obsSvg, azReal, raioBussola]);

  const solPontoMapa = useMemo(() => {
    if (!solInterpolado) return null;
    return pontoArcoSunCalc(solInterpolado.azimute, solInterpolado.elevacao);
  }, [solInterpolado, pontoArcoSunCalc]);

  const solBordaMapa = useMemo(() => {
    if (!solInterpolado) return null;
    return pontoNoAnel(solInterpolado.azimute, raioBussola);
  }, [solInterpolado, pontoNoAnel, raioBussola]);

  const nascerSol = amostrasEstacao[0] ?? null;
  const porSol = amostrasEstacao[amostrasEstacao.length - 1] ?? null;

  // ── Rasterização nítida (Google 3D Canvas ou SVG SunCalc) para PNG / Relatório A4 ──
  const renderizarMapaParaDataUrl = useCallback(
    async (comRodape: boolean): Promise<string | null> => {
      const desenharRodape = (
        ctx: CanvasRenderingContext2D,
        W: number,
        H: number,
        footerH: number,
      ) => {
        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, H, W, footerH);
        ctx.fillStyle = "#255841";
        ctx.fillRect(0, H, 10, footerH);

        const statusTexto =
          estadoHorario === "sol"
            ? "SOL DIRETO NA FACHADA"
            : estadoHorario === "bloqueado"
              ? `BLOQUEIO POR ${(tipoBloqueador ? ROTULO_TIPO[tipoBloqueador] : "ENTORNO").toUpperCase()}`
              : "SOMBRA PRÓPRIA";

        const modoLabel =
          camadaEfetiva === "google3d"
            ? "GOOGLE 3D FOTOREALÍSTICO + SOMBRAS REAIS"
            : camadaEfetiva === "fluxo"
              ? "MAPA DE FLUXO SOLAR ANUAL"
              : camadaEfetiva === "satelite"
                ? "SATÉLITE AÉREO + PROJEÇÃO DE SOMBRA"
                : "PLANTA TÉCNICA SOLAR";

        ctx.fillStyle = "#86EFAC";
        ctx.font = "bold 16px sans-serif";
        ctx.fillText(`VECTOR-X · ESTÚDIO SOLAR (${modoLabel})`, 28, H + 30);

        ctx.fillStyle = "#F8FAFC";
        ctx.font = "600 17px monospace";
        ctx.fillText(
          `${nomeOrient} (${Math.round(azReal)}°) · ${ROTULO_ESTACAO[estacao]} ${formatarHoraDecimal(horaSlider)}h · Janela ${formatarNumero(alturaJanelaSim, 1)}m · ${statusTexto}`,
          28,
          H + 56,
        );
      };

      if (ehGoogle3D) {
        const raw = google3DRef.current?.capturarDataUrl();
        if (!raw) return null;
        if (!comRodape) return raw;
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = raw;
        });
        const footerH = 76;
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height + footerH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0);
        desenharRodape(ctx, img.width, img.height, footerH);
        return canvas.toDataURL("image/png");
      }

      const svgEl = svgRef.current;
      if (!svgEl) return null;

      const clone = svgEl.cloneNode(true) as SVGSVGElement;
      const W = 1600;
      const H = 1050;
      clone.setAttribute("width", String(W));
      clone.setAttribute("height", String(H));
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

      const svgXml = new XMLSerializer().serializeToString(clone);
      const blob = new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);

      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });

        const footerH = comRodape ? 76 : 0;
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H + footerH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        ctx.fillStyle = "#F4F7F5";
        ctx.fillRect(0, 0, W, H + footerH);
        ctx.drawImage(img, 0, 0, W, H);

        if (comRodape) {
          desenharRodape(ctx, W, H, footerH);
        }

        return canvas.toDataURL("image/png");
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [
      ehGoogle3D,
      estadoHorario,
      tipoBloqueador,
      camadaEfetiva,
      nomeOrient,
      azReal,
      estacao,
      horaSlider,
      alturaJanelaSim,
      modoMaquete,
    ],
  );

  const capturarImagem = useCallback(async () => {
    try {
      const dataUrl = await renderizarMapaParaDataUrl(true);
      if (!dataUrl) throw new Error("canvas vazio");
      const link = document.createElement("a");
      const slugHora = formatarHoraDecimal(horaSlider).replace(":", "h");
      link.download = `vectorx-estudo-solar-${estacao.toLowerCase()}-${slugHora}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Estudo solar salvo em PNG de alta resolução.");
    } catch {
      toast.error("Não foi possível exportar a imagem do estudo solar.");
    }
  }, [renderizarMapaParaDataUrl, estacao, horaSlider]);

  const enviarParaLaudo = useCallback(async () => {
    if (typeof onEnviarParaLaudo !== "function") return;
    try {
      const dataUrl = await renderizarMapaParaDataUrl(false);
      if (!dataUrl) throw new Error("canvas vazio");
      const statusLabel =
        estadoHorario === "sol"
          ? "Sol Direto na Fachada"
          : estadoHorario === "bloqueado"
            ? tipoBloqueador
              ? `Sombra por ${ROTULO_TIPO[tipoBloqueador]}`
              : "Sombra do Entorno"
            : "Sombra Própria";

      const payload: CapturaSimulador3D = {
        dataUrl,
        estacao: ROTULO_ESTACAO[estacao],
        hora: formatarHoraDecimal(horaSlider),
        alturaJanelaM: alturaJanelaSim,
        modoVisual: modoMaquete ? "maquete" : "dsm",
        fonteMaquete: modoMaquete
          ? entornoMaquete?.fonte === "OpenStreetMap"
            ? "osm"
            : "dsm"
          : undefined,
        entornoParcial: modoMaquete && mapaPredios !== "completo",
        texturaSatelite:
          !modoMaquete &&
          (camadaEfetiva === "satelite" || camadaEfetiva === "google3d"),
        mapaFluxoSolar: camadaEfetiva === "fluxo",
        orientacao: nomeOrient,
        azimute: Math.round(azReal),
        status: estadoHorario,
        statusLabel,
        azimuteSolar: solInterpolado ? solInterpolado.azimute : null,
        elevacaoSolar: solInterpolado ? solInterpolado.elevacao : null,
      };
      onEnviarParaLaudo(payload);
      toast.success("Estudo solar adicionado ao Relatório A4! Já pronto para o PDF.");
    } catch {
      toast.error("Não foi possível incluir o estudo solar no relatório.");
    }
  }, [
    onEnviarParaLaudo,
    renderizarMapaParaDataUrl,
    estadoHorario,
    tipoBloqueador,
    modoMaquete,
    entornoMaquete,
    mapaPredios,
    estacao,
    horaSlider,
    alturaJanelaSim,
    camadaEfetiva,
    nomeOrient,
    azReal,
    solInterpolado,
  ]);

  const alternarTelaCheia = useCallback(async () => {
    const el = rootRef.current;
    if (telaCheia) {
      setTelaCheia(false);
      if (typeof document !== "undefined" && document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      return;
    }

    setTelaCheia(true);
    if (el && typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
      } catch {
        // Fallback em overlay fixed 100dvh já está ativo (ex.: Safari iOS)
      }
    }
  }, [telaCheia]);

  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement === rootRef.current) {
        setTelaCheia(true);
      } else if (document.fullscreenElement === null) {
        // Quando sai do fullscreen nativo (Esc ou botão Voltar do Android), fecha também o overlay
        setTelaCheia(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    if (!telaCheia) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setTelaCheia(false);
      }
    };
    window.addEventListener("keydown", onKeyEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyEsc);
    };
  }, [telaCheia]);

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
        aplicarEnquadramento("imovel");
      } else if (e.key === "2") {
        aplicarEnquadramento("quadra");
      } else if (e.key === "3") {
        aplicarEnquadramento("entorno");
      } else if (e.key.toLowerCase() === "f") {
        alternarTelaCheia();
      }
    },
    [amostrasEstacao, aplicarEnquadramento, alternarTelaCheia],
  );

  const horaMin = amostrasEstacao[0]?.hora ?? 6;
  const horaMax = amostrasEstacao[amostrasEstacao.length - 1]?.hora ?? 18;
  const irParaHorario = (alvo: number) => {
    setReproduzindo(false);
    setHoraSlider(Math.max(horaMin, Math.min(horaMax, alvo)));
  };
  const resumoAtualEstacao = resumoEstacoes[estacao];
  const fraseResumo = `${estacao === "Primavera" ? "Na" : "No"} ${ROTULO_ESTACAO[
    estacao
  ].toLowerCase()}, esta janela recebe ${
    resumoAtualEstacao.sol ? `cerca de ${resumoAtualEstacao.sol} h de sol direto` : "nenhum sol direto"
  }.${
    resumoAtualEstacao.bloqueado
      ? ` A sombra dos vizinhos tira cerca de ${resumoAtualEstacao.bloqueado} h.`
      : ""
  }`;
  const horaFormatada = formatarHoraDecimal(horaSlider);
  const pavimentoRelativo = (alturaJanelaSim - 1.5) / 3;
  const rotuloPavimento = (pavimento: number) =>
    pavimento === 0 ? "Térreo" : `${pavimento}º andar`;
  const rotuloAndarAtual =
    Math.abs(pavimentoRelativo - Math.round(pavimentoRelativo)) < 0.05
      ? rotuloPavimento(Math.round(pavimentoRelativo))
      : `perto: ${rotuloPavimento(Math.max(0, Math.round(pavimentoRelativo)))}`;
  const corEstacaoAtiva = CORES_ESTACAO[estacao];
  const escalaMetros = viewW > 85 ? 20 : viewW > 45 ? 10 : 5;
  const ehMapaClaro = camadaSvgAtiva === "tecnico";
  const corRaioSol =
    estadoHorario === "sol"
      ? "#F59E0B"
      : estadoHorario === "bloqueado"
        ? "#F43F5E"
        : "#94A3B8";

  const btnFoco = (ativo: boolean) =>
    `px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
      ativo
        ? "bg-[#255841] text-white shadow-xs"
        : "text-[#18221F] hover:bg-[#F4F7F3]"
    }`;

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDownSimulador}
      className={`bg-[#F7FAF8] overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[#3A7D5E]/50 ${
        telaCheia
          ? "fixed inset-0 z-[9999] h-[100dvh] w-screen flex flex-col"
          : "rounded-2xl border border-[#DCE4DF] shadow-sm"
      }`}
    >
      {/* Barra fixa de saída da Tela Cheia (sempre visível no celular e no desktop!) */}
      {telaCheia && (
        <div className="bg-[#18221F] text-white px-3 py-2 flex items-center justify-between gap-2 shrink-0 border-b border-white/10">
          <button
            type="button"
            onClick={alternarTelaCheia}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 active:bg-white/30 px-3 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="size-3.5" />
            Voltar
          </button>
          <span className="text-[11px] font-bold text-emerald-100 truncate">
            {nomeOrient} ({Math.round(azReal)}°) · {ROTULO_ESTACAO[estacao]} {horaFormatada}h
          </span>
          <button
            type="button"
            onClick={alternarTelaCheia}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Fechar tela cheia"
            title="Sair da tela cheia (Esc)"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div
        className={
          telaCheia
            ? "flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12"
            : "grid grid-cols-1 lg:grid-cols-12"
        }
      >
        {/* ── COLUNA ESQUERDA (9 cols em XL): MAPA SOLAR SUNCALC / GOOGLE SOLAR + TIMELINE ── */}
        <div
          className={`lg:col-span-8 xl:col-span-9 bg-[#0F172A] flex flex-col overflow-hidden ${
            telaCheia ? "flex-1 min-h-0 h-full" : ""
          }`}
        >
          {/* Barra Limpa de Camadas e Filtros ACIMA do palco 3D (1 linha compacta no celular + menu recolhível) */}
          <div className="bg-white border-b border-[#DCE4DF] px-2 sm:px-3.5 py-1.5 sm:py-2 flex items-center justify-between gap-1.5 shrink-0">
            <div className="inline-flex items-center min-w-0 flex-1 sm:flex-initial max-w-full overflow-x-auto custom-scrollbar-hide rounded-xl bg-[#F4F7F3] border border-[#DCE4DF] p-0.5">
              {temGoogle3D && (
                <button
                  type="button"
                  onClick={() => {
                    setLadoALado(false);
                    setModoMaquete(false);
                    setCamadaMapa("google3d");
                  }}
                  className={`px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${
                    !modoMaquete && !modoLadoALado && camadaEfetiva === "google3d"
                      ? "bg-[#255841] text-white shadow-xs"
                      : "text-[#52605B] hover:bg-white hover:text-[#18221F]"
                  }`}
                  title="Cidade 3D fotorealística do Google com sol e sombras em tempo real"
                >
                  <Globe className="size-3 shrink-0" />
                  3D Real
                </button>
              )}
              {temGoogle3D && (
                <button
                  type="button"
                  onClick={() => {
                    setLadoALado(false);
                    setModoMaquete(true);
                    setCamadaMapa("google3d");
                  }}
                  className={`px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${
                    modoMaquete && !modoLadoALado && camadaEfetiva === "google3d"
                      ? "bg-[#255841] text-white shadow-xs"
                      : "text-[#52605B] hover:bg-white hover:text-[#18221F]"
                  }`}
                  title="Maquete do entorno, com o sol e as sombras de cada hora"
                >
                  <Layers className="size-3 shrink-0" />
                  Maquete
                </button>
              )}
              {temGoogle3D && (
                <button
                  type="button"
                  onClick={() => {
                    setModoMaquete(false);
                    setLadoALado((v) => !v);
                  }}
                  className={`hidden md:flex px-2 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-all items-center gap-1 cursor-pointer ${
                    modoLadoALado
                      ? "bg-[#18221F] text-white shadow-xs"
                      : "text-[#52605B] hover:bg-white hover:text-[#18221F]"
                  }`}
                  title="Comparar 3D Real e Satélite/Fluxo sincronizados lado a lado sem consumir sessões extras"
                >
                  <Columns2 className="size-3 shrink-0" />
                  <span className="hidden xl:inline">Lado a Lado</span>
                </button>
              )}
              {temSateliteRGB && (
                <button
                  type="button"
                  onClick={() => {
                    setCamada2D("satelite");
                    if (!modoLadoALado) setCamadaMapa("satelite");
                  }}
                  className={`px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${
                    (modoLadoALado && camadaSvgAtiva === "satelite") ||
                    (!modoLadoALado && camadaEfetiva === "satelite")
                      ? "bg-[#255841] text-white shadow-xs"
                      : "text-[#52605B] hover:bg-white hover:text-[#18221F]"
                  }`}
                  title="Foto aérea real (ortofoto de satélite)"
                >
                  <Satellite className="size-3 shrink-0" />
                  Satélite
                </button>
              )}
              {temFluxoSolar && (
                <button
                  type="button"
                  onClick={() => {
                    setCamada2D("fluxo");
                    if (!modoLadoALado) setCamadaMapa("fluxo");
                  }}
                  className={`px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${
                    (modoLadoALado && camadaSvgAtiva === "fluxo") ||
                    (!modoLadoALado && camadaEfetiva === "fluxo")
                      ? "bg-amber-600 text-white shadow-xs"
                      : "text-[#52605B] hover:bg-white hover:text-[#18221F]"
                  }`}
                  title="Mapa térmico real de radiação solar anual (kWh/kW·ano)"
                >
                  <Flame className="size-3 shrink-0" />
                  Fluxo
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCamada2D("tecnico");
                  if (!modoLadoALado) setCamadaMapa("tecnico");
                }}
                className={`px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${
                  (modoLadoALado && camadaSvgAtiva === "tecnico") ||
                  (!modoLadoALado && camadaEfetiva === "tecnico")
                    ? "bg-[#255841] text-white shadow-xs"
                    : "text-[#52605B] hover:bg-white hover:text-[#18221F]"
                }`}
                title="Mapa técnico limpo com malha métrica CAD"
              >
                <Layers className="size-3 shrink-0" />
                Técnico
              </button>
            </div>

            {/* Botão recolhível de opções no Mobile (libera o palco!) */}
            <button
              type="button"
              onClick={() => setMenuOpcoesMobileAberto((v) => !v)}
              className={`sm:hidden shrink-0 px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                menuOpcoesMobileAberto
                  ? "bg-[#255841] text-white border-[#255841]"
                  : "bg-[#F4F7F3] text-[#18221F] border-[#DCE4DF]"
              }`}
              aria-expanded={menuOpcoesMobileAberto}
              title="Mostrar ou recolher opções de visualização"
            >
              <SlidersHorizontal className="size-3" />
              <span>Opções</span>
            </button>

            <div className="hidden sm:inline-flex items-center gap-0.5 rounded-xl bg-[#F4F7F3] border border-[#DCE4DF] p-0.5">
              <button
                type="button"
                onClick={() => setMostrarSombras((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  mostrarSombras
                    ? "bg-[#18221F] text-white"
                    : "text-[#52605B] hover:bg-white"
                }`}
                title="Ativar/ocultar projeção de sombras em tempo real"
              >
                <SunDim className="size-3" />
                <span>Sombras</span>
              </button>
              <button
                type="button"
                onClick={() => setMostrarArcos((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  mostrarArcos
                    ? "bg-amber-600 text-white"
                    : "text-[#52605B] hover:bg-white"
                }`}
                title="Mostrar/ocultar bússola e trajetórias solares"
              >
                <Orbit className="size-3" />
                <span>Arcos</span>
              </button>
              {mostrarPainel2D && (
                <button
                  type="button"
                  onClick={() => setMostrarRaios((v) => !v)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    mostrarRaios
                      ? "bg-rose-600 text-white"
                      : "text-[#52605B] hover:bg-white"
                  }`}
                  title="Mostrar ou ocultar as linhas até cada obstáculo"
                >
                  <Eye className="size-3" />
                  <span>Raios</span>
                </button>
              )}
            </div>
          </div>

          {/* Gaveta recolhível de Opções no Mobile (Sombras/Arcos, Vistas e Captura/PDF) */}
          {menuOpcoesMobileAberto && (
            <div className="sm:hidden bg-[#F7FAF8] border-b border-[#DCE4DF] px-2.5 py-2 space-y-2 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMostrarSombras((v) => !v)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border flex items-center gap-1 cursor-pointer ${
                      mostrarSombras
                        ? "bg-[#18221F] text-white border-[#18221F]"
                        : "bg-white text-[#52605B] border-[#DCE4DF]"
                    }`}
                  >
                    <SunDim className="size-3" /> Sombras
                  </button>
                  <button
                    type="button"
                    onClick={() => setMostrarArcos((v) => !v)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border flex items-center gap-1 cursor-pointer ${
                      mostrarArcos
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-white text-[#52605B] border-[#DCE4DF]"
                    }`}
                  >
                    <Orbit className="size-3" /> Arcos
                  </button>
                  {mostrarPainel2D && (
                    <button
                      type="button"
                      onClick={() => setMostrarRaios((v) => !v)}
                      className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border flex items-center gap-1 cursor-pointer ${
                        mostrarRaios
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-white text-[#52605B] border-[#DCE4DF]"
                      }`}
                    >
                      <Eye className="size-3" /> Raios
                    </button>
                  )}
                </div>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={capturarImagem}
                    className="px-2 py-1 rounded-lg border border-[#DCE4DF] bg-white text-[#255841] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Camera className="size-3" /> PNG
                  </button>
                  {typeof onEnviarParaLaudo === "function" && (
                    <button
                      type="button"
                      onClick={enviarParaLaudo}
                      className="px-2 py-1 rounded-lg bg-[#255841] text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <FilePlus2 className="size-3" /> PDF
                    </button>
                  )}
                </div>
              </div>

              {mostrarPainel3D && (
                <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar-hide">
                  {(
                    [
                      ["fachada", "Fachada"],
                      ["perspectiva", "3D Cidade"],
                      ["topo", "Topo"],
                      ["vizinhanca", "Vizinhança"],
                    ] as Array<[VistaGoogle3D, string]>
                  ).map(([idVista, rotulo]) => (
                    <button
                      key={idVista}
                      type="button"
                      onClick={() => {
                        setVista3DAtiva(idVista);
                        google3DRef.current?.irParaVista(idVista);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap border cursor-pointer ${
                        vista3DAtiva === idVista
                          ? "bg-[#255841] text-white border-[#255841]"
                          : "bg-white text-[#18221F] border-[#DCE4DF]"
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              )}

              {mostrarPainel2D && !mostrarPainel3D && (
                <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar-hide">
                  <button
                    type="button"
                    onClick={() => aplicarEnquadramento("imovel")}
                    className={btnFoco(enquadramento === "imovel")}
                  >
                    Imóvel
                  </button>
                  <button
                    type="button"
                    onClick={() => aplicarEnquadramento("quadra")}
                    className={btnFoco(enquadramento === "quadra")}
                  >
                    Quadra
                  </button>
                  <button
                    type="button"
                    onClick={() => aplicarEnquadramento("entorno")}
                    className={btnFoco(enquadramento === "entorno")}
                  >
                    Entorno {Math.round(raioMapa)}m
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Faixa compacta das 4 Estações ACIMA do palco no Mobile/Tablet (troca a estação vendo a imagem mudar na hora, sem rolar!) */}
          <div className="lg:hidden bg-[#F7FAF8] border-b border-[#DCE4DF] px-2 py-1 shrink-0">
            <div className="grid grid-cols-4 gap-1">
              {(["Verao", "Outono", "Inverno", "Primavera"] as const).map((est) => {
                const ativo = estacao === est;
                const res = resumoEstacoes[est];
                return (
                  <button
                    key={est}
                    type="button"
                    onClick={() => setEstacao(est)}
                    className={`px-1 py-1 rounded-lg text-center transition-all border cursor-pointer ${
                      ativo
                        ? "bg-[#255841] text-white border-[#255841] shadow-xs"
                        : "bg-white text-[#18221F] border-[#DCE4DF]"
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span
                        className="size-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: CORES_ESTACAO[est] }}
                      />
                      <span className="text-[10px] font-bold truncate">
                        {ROTULO_ESTACAO[est]}
                      </span>
                      <span
                        className={`text-[10.5px] font-semibold shrink-0 ${
                          ativo ? "text-white/85" : "text-[#52605B]"
                        }`}
                        title={`${res.sol} h de sol direto`}
                      >
                        {res.sol}h
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`relative w-full overflow-hidden select-none ${
              telaCheia ? "flex-1 min-h-0" : "h-[52svh] min-h-[320px] sm:h-[490px] xl:h-[540px]"
            }`}
          >
            {/* Palco Principal: Google 3D (persistente, 1 sessão) + Mapa Aéreo SunCalc (ou Lado a Lado) */}
            <div
              className={`absolute inset-0 w-full h-full ${
                modoLadoALado
                  ? "grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/20"
                  : "block"
              }`}
            >
              {google3DMontado && temGoogle3D && (
                <div
                  className={
                    mostrarPainel3D
                      ? "relative w-full h-full min-h-0 overflow-hidden"
                      : "hidden"
                  }
                >
                  <PalcoGoogle3D
                    ref={google3DRef}
                    apiKey={googleApiKeyEfetiva}
                    latitude={latNum}
                    longitude={lngNum}
                    uf={uf}
                    azimuteFachada={azReal}
                    cotaBaseMetros={respostaHorizonte?.cotaBaseMetros ?? null}
                    alturaPredioMetros={alturaPredioM}
                    alturaJanelaMetros={alturaJanelaSim}
                    estacao={estacao}
                    horaSlider={horaSlider}
                    solInterpolado={solInterpolado}
                    amostrasEstacao={amostrasEstacao}
                    estadoHorario={estadoHorario}
                    corEstacao={corEstacaoAtiva}
                    mostrarSombras={mostrarSombras}
                    mostrarArcos={mostrarArcos}
                    prediosSimulados={prediosSimulados}
                    modoMaquete={modoMaquete}
                    entornoMaquete={entornoVisivel}
                    observador={observadorMapa}
                    retirados={contornosRetirados}
                    vizinhoSelecionado={vizinhoSelecionado}
                    onSelecionarVizinho={setVizinhoSelecionado}
                    estadoEntornoMaquete={estadoEntornoMaquete}
                    mapaPredios={mapaPredios}
                    onTentarEntorno={() => setTentativaEntorno((n) => n + 1)}
                    poligonoImovel={poligonoImovelLL}
                    onVerNaMaquete={() => {
                      setLadoALado(false);
                      setModoMaquete(true);
                      setCamadaMapa("google3d");
                    }}
                    onFallbackSatelite={() => {
                      const prox = temSateliteRGB ? "satelite" : "tecnico";
                      setLadoALado(false);
                      setCamada2D(prox);
                      setCamadaMapa(prox);
                    }}
                  />
                </div>
              )}

              {mostrarPainel2D && (
                <div className="relative w-full h-full min-h-0 overflow-hidden">
                  <svg
                    ref={svgRef}
                    viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
                    preserveAspectRatio="xMidYMid slice"
                    onPointerDown={onPointerDownMapa}
                    onPointerMove={onPointerMoveMapa}
                    onPointerUp={onPointerUpMapa}
                    onPointerCancel={onPointerUpMapa}
                    onWheel={onWheelMapa}
                    className={`absolute inset-0 w-full h-full block touch-none ${
                      arrastando ? "cursor-grabbing" : "cursor-grab"
                    }`}
                    role="img"
                    aria-label="Simulador solar interativo sobre mapa aéreo com projeção de sombras em tempo real"
                  >
              <defs>
                <radialGradient
                  id="vx-fov-grad"
                  gradientUnits="userSpaceOnUse"
                  cx={obsSvg.x}
                  cy={obsSvg.y}
                  r={raioBussola * 0.9}
                >
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
                  <stop offset="68%" stopColor="#10B981" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                </radialGradient>
                <pattern
                  id="vx-cad-grid"
                  width="10"
                  height="10"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="10" height="10" fill="#F6F8F6" />
                  <path
                    d="M 10 0 L 0 0 0 10"
                    fill="none"
                    stroke="#DCE4DF"
                    strokeWidth="0.35"
                  />
                </pattern>
                <filter id="vx-shadow-soft" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="0.55" />
                </filter>
                <radialGradient id="vx-sun-glow">
                  <stop offset="0%" stopColor="#FEF08A" stopOpacity="1" />
                  <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* 1. Fundo: Ortofoto Real, Mapa de Fluxo Solar ou Planta Técnica CAD */}
              {camadaSvgAtiva === "tecnico" ? (
                <rect
                  x={-raioMapa * 2}
                  y={-raioMapa * 2}
                  width={raioMapa * 4}
                  height={raioMapa * 4}
                  fill="url(#vx-cad-grid)"
                />
              ) : (
                <>
                  <rect
                    x={-raioMapa * 2}
                    y={-raioMapa * 2}
                    width={raioMapa * 4}
                    height={raioMapa * 4}
                    fill="#111827"
                  />
                  {camadaSvgAtiva === "fluxo" && imagemFluxoSolar ? (
                    <image
                      href={imagemFluxoSolar}
                      x={-raioMapa}
                      y={-raioMapa}
                      width={raioMapa * 2}
                      height={raioMapa * 2}
                      preserveAspectRatio="xMidYMid slice"
                    />
                  ) : usarSateliteAtual && urlSateliteAtual ? (
                    <image
                      href={urlSateliteAtual}
                      x={-meioAlcanceSateliteAtualM}
                      y={-meioAlcanceSateliteAtualM}
                      width={meioAlcanceSateliteAtualM * 2}
                      height={meioAlcanceSateliteAtualM * 2}
                      preserveAspectRatio="xMidYMid slice"
                      onError={() => setErroSateliteAtual(true)}
                    />
                  ) : (
                    <image
                      href={imagemMapaAerea || ""}
                      x={-raioMapa}
                      y={-raioMapa}
                      width={raioMapa * 2}
                      height={raioMapa * 2}
                      preserveAspectRatio="xMidYMid slice"
                    />
                  )}
                </>
              )}

              {/* 2. Sombras projetadas em tempo real (imóvel + obstáculos DSM reais) */}
              {mostrarSombras && (
                <g filter="url(#vx-shadow-soft)">
                  {sombrasObstaculos.map((s) => (
                    <polygon
                      key={s.key}
                      points={s.points}
                      fill="#0F172A"
                      fillOpacity={ehMapaClaro ? 0.2 : 0.42}
                    />
                  ))}
                  {sombraImovelPontos && (
                    <polygon
                      points={sombraImovelPontos}
                      fill="#0F172A"
                      fillOpacity={ehMapaClaro ? 0.24 : 0.46}
                    />
                  )}
                </g>
              )}

              {/* 3. Setor de campo de visão da fachada (180°) */}
              <path
                d={coneFachadaPath}
                fill="url(#vx-fov-grad)"
                stroke="#10B981"
                strokeOpacity="0.65"
                strokeWidth={u * 0.22}
                strokeDasharray={`${u * 0.9} ${u * 0.7}`}
              />

              {/* 4. Polígono real do imóvel */}
              {poligonoSvg.length >= 3 && (
                <g>
                  <polygon
                    points={poligonoSvg.map(([x, y]) => `${x},${y}`).join(" ")}
                    fill={ehMapaClaro ? "#FFFFFF" : "#F59E0B"}
                    fillOpacity={ehMapaClaro ? 0.92 : 0.16}
                    stroke="#FFFFFF"
                    strokeWidth={u * 0.58}
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={poligonoSvg.map(([x, y]) => `${x},${y}`).join(" ")}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth={u * 0.3}
                    strokeLinejoin="round"
                  />
                </g>
              )}

              {/* 5. Obstáculos reais do DSM + leque opcional de raios */}
              {mostrarRaios &&
                (Array.isArray(perfilHorizonte) ? perfilHorizonte : [])
                  .filter(
                    (p: PerfilHorizonteItem) =>
                      typeof p?.azimute === "number" &&
                      diffAngular(p.azimute, azReal) <= 90,
                  )
                  .map((p: PerfilHorizonteItem) => {
                    const az = Number(p.azimute);
                    const dist = Number(p.distanciaObstaculoMetros) || 26;
                    const ang = Number(p.anguloObstrucaoGraus) || 0;
                    const bloqueia = !p.referenciaNaoEncontrada && ang >= 4;
                    const d = bloqueia ? Math.min(raioMapa * 0.9, dist) : 22;
                    const x2 = obsSvg.x + Math.sin(rad(az)) * d;
                    const y2 = obsSvg.y - Math.cos(rad(az)) * d;
                    return (
                      <line
                        key={az}
                        x1={obsSvg.x}
                        y1={obsSvg.y}
                        x2={x2}
                        y2={y2}
                        stroke={bloqueia ? "#F43F5E" : "#10B981"}
                        strokeOpacity={bloqueia ? 0.55 : 0.28}
                        strokeWidth={u * (bloqueia ? 0.22 : 0.14)}
                      />
                    );
                  })}

              {obstaculosReais.map((obs, idx) => {
                const ox = obs.x;
                const oy = -obs.y;
                const ehPrincipal = idx === 0;
                const ativoAgora =
                  obstaculoDirecional &&
                  obstaculoDirecional.azimute === obs.azimute &&
                  estadoHorario === "bloqueado";
                const cor = COR_TIPO[obs.tipo];
                return (
                  <g key={`${obs.azimute}-${idx}`}>
                    {(ehPrincipal || ativoAgora || mostrarRaios) && (
                      <line
                        x1={obsSvg.x}
                        y1={obsSvg.y}
                        x2={ox}
                        y2={oy}
                        stroke={cor}
                        strokeOpacity={ativoAgora ? 0.92 : 0.55}
                        strokeWidth={u * (ativoAgora ? 0.36 : 0.2)}
                        strokeDasharray={ativoAgora ? undefined : `${u * 0.6} ${u * 0.5}`}
                      />
                    )}
                    <circle
                      cx={ox}
                      cy={oy}
                      r={u * (ehPrincipal || ativoAgora ? 1.15 : 0.78)}
                      fill={cor}
                      stroke="#FFFFFF"
                      strokeWidth={u * 0.3}
                    />
                  </g>
                );
              })}

              {/* 6. Bússola Solar SunCalc + Arcos Sazonais + Nascer/Pôr do Sol */}
              {mostrarArcos && (
                <g>
                  {/* Anel principal da bússola */}
                  <circle
                    cx={obsSvg.x}
                    cy={obsSvg.y}
                    r={raioBussola}
                    fill="none"
                    stroke={ehMapaClaro ? "#334155" : "#FFFFFF"}
                    strokeOpacity={ehMapaClaro ? 0.35 : 0.55}
                    strokeWidth={u * 0.24}
                  />
                  {/* Anel intermediário */}
                  <circle
                    cx={obsSvg.x}
                    cy={obsSvg.y}
                    r={raioBussola * 0.55}
                    fill="none"
                    stroke={ehMapaClaro ? "#64748B" : "#FFFFFF"}
                    strokeOpacity={ehMapaClaro ? 0.22 : 0.28}
                    strokeWidth={u * 0.15}
                    strokeDasharray={`${u * 0.7} ${u * 0.7}`}
                  />

                  {/* Marcações de grau a cada 30° no anel */}
                  {Array.from({ length: 12 }, (_, i) => i * 30).map((deg) => {
                    const p1 = pontoNoAnel(deg, raioBussola - u * 0.9);
                    const p2 = pontoNoAnel(deg, raioBussola + u * 0.6);
                    return (
                      <line
                        key={deg}
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={ehMapaClaro ? "#475569" : "#FFFFFF"}
                        strokeOpacity="0.65"
                        strokeWidth={u * (deg % 90 === 0 ? 0.32 : 0.16)}
                      />
                    );
                  })}

                  {/* Pontos cardeais limpos no anel */}
                  {[
                    { l: "N", az: 0, cor: "#DC2626" },
                    { l: "L", az: 90, cor: "#255841" },
                    { l: "S", az: 180, cor: "#255841" },
                    { l: "O", az: 270, cor: "#255841" },
                  ].map((c) => {
                    const p = pontoNoAnel(c.az, raioBussola + u * 2.8);
                    return (
                      <g key={c.l} transform={`translate(${p.x}, ${p.y})`}>
                        <circle
                          r={u * 1.9}
                          fill="#FFFFFF"
                          fillOpacity="0.94"
                          stroke="#CBD5E1"
                          strokeWidth={u * 0.16}
                        />
                        <text
                          y={u * 0.65}
                          textAnchor="middle"
                          fontSize={u * 1.85}
                          fontFamily="monospace"
                          fontWeight="800"
                          fill={c.cor}
                        >
                          {c.l}
                        </text>
                      </g>
                    );
                  })}

                  {/* Linhas de Nascer e Pôr do Sol (assinatura SunCalc) */}
                  {nascerSol && (() => {
                    const p = pontoNoAnel(Number(nascerSol.azimute) || 90, raioBussola);
                    return (
                      <line
                        x1={obsSvg.x}
                        y1={obsSvg.y}
                        x2={p.x}
                        y2={p.y}
                        stroke="#FBBF24"
                        strokeOpacity="0.82"
                        strokeWidth={u * 0.28}
                        strokeDasharray={`${u * 0.9} ${u * 0.6}`}
                      />
                    );
                  })()}
                  {porSol && (() => {
                    const p = pontoNoAnel(Number(porSol.azimute) || 270, raioBussola);
                    return (
                      <line
                        x1={obsSvg.x}
                        y1={obsSvg.y}
                        x2={p.x}
                        y2={p.y}
                        stroke="#F97316"
                        strokeOpacity="0.82"
                        strokeWidth={u * 0.28}
                        strokeDasharray={`${u * 0.9} ${u * 0.6}`}
                      />
                    );
                  })()}

                  {/* Arcos comparativos sutis (Verão / Inverno) */}
                  {(["Verao", "Inverno"] as const).map((estRef) => {
                    if (estRef === estacao) return null;
                    const lista = amostrasPorEstacao[estRef];
                    if (lista.length < 2) return null;
                    const d = lista
                      .map((am, i) => {
                        const pt = pontoArcoSunCalc(
                          Number(am.azimute) || 0,
                          Number(am.elevacao) || 0,
                        );
                        return `${i === 0 ? "M" : "L"} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`;
                      })
                      .join(" ");
                    return (
                      <path
                        key={estRef}
                        d={d}
                        fill="none"
                        stroke={CORES_ESTACAO[estRef]}
                        strokeOpacity="0.42"
                        strokeWidth={u * 0.24}
                        strokeDasharray={`${u * 0.8} ${u * 0.6}`}
                      />
                    );
                  })}

                  {/* Curva principal da estação ativa + etiquetas 09h / 12h / 15h */}
                  {arcoEstacaoPath && (
                    <>
                      <path
                        d={arcoEstacaoPath}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.65"
                        strokeWidth={u * 0.72}
                        strokeLinecap="round"
                      />
                      <path
                        d={arcoEstacaoPath}
                        fill="none"
                        stroke={corEstacaoAtiva}
                        strokeOpacity="0.95"
                        strokeWidth={u * 0.4}
                        strokeLinecap="round"
                      />
                    </>
                  )}
                  {amostrasEstacao.map((am) => {
                    const pt = pontoArcoSunCalc(Number(am.azimute) || 0, Number(am.elevacao) || 0);
                    const destaque = am.hora === 9 || am.hora === 12 || am.hora === 15;
                    return (
                      <g key={am.hora}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={u * (destaque ? 0.55 : 0.35)}
                          fill="#FFFFFF"
                          stroke={corEstacaoAtiva}
                          strokeWidth={u * 0.18}
                        />
                        {destaque && (
                          <g transform={`translate(${pt.x}, ${pt.y - u * 2.1})`}>
                            <rect
                              x={-u * 2.3}
                              y={-u * 1.25}
                              width={u * 4.6}
                              height={u * 2.3}
                              rx={u * 1.1}
                              fill="#FFFFFF"
                              fillOpacity="0.92"
                              stroke={corEstacaoAtiva}
                              strokeWidth={u * 0.15}
                            />
                            <text
                              y={u * 0.4}
                              textAnchor="middle"
                              fontSize={u * 1.35}
                              fontFamily="monospace"
                              fontWeight="800"
                              fill="#18221F"
                            >
                              {`${String(am.hora).padStart(2, "0")}h`}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* 7. Raio Solar Ativo + Disco do Sol (em tempo real) */}
              {solPontoMapa && solBordaMapa && (
                <g>
                  {/* Raio contínuo do sol até a janela */}
                  <line
                    x1={solBordaMapa.x}
                    y1={solBordaMapa.y}
                    x2={obsSvg.x}
                    y2={obsSvg.y}
                    stroke="#FFFFFF"
                    strokeOpacity="0.7"
                    strokeWidth={u * 0.72}
                    strokeLinecap="round"
                  />
                  <line
                    x1={solBordaMapa.x}
                    y1={solBordaMapa.y}
                    x2={obsSvg.x}
                    y2={obsSvg.y}
                    stroke={corRaioSol}
                    strokeWidth={u * 0.42}
                    strokeLinecap="round"
                    strokeDasharray={estadoHorario === "sol" ? undefined : `${u * 1.1} ${u * 0.8}`}
                  />

                  {/* Disco solar luminoso sobre a curva da trajetória */}
                  <circle
                    cx={solPontoMapa.x}
                    cy={solPontoMapa.y}
                    r={u * 3.8}
                    fill="url(#vx-sun-glow)"
                  />
                  <circle
                    cx={solPontoMapa.x}
                    cy={solPontoMapa.y}
                    r={u * 1.65}
                    fill="#FDE047"
                    stroke="#FFFFFF"
                    strokeWidth={u * 0.35}
                  />
                </g>
              )}

              {/* 8. Marcador da Fachada / Observador com seta de orientação */}
              <g
                transform={`translate(${obsSvg.x}, ${obsSvg.y}) rotate(${azReal})`}
              >
                <circle
                  r={u * 2.15}
                  fill="#FFFFFF"
                  fillOpacity="0.96"
                  stroke="#255841"
                  strokeWidth={u * 0.25}
                />
                <circle
                  r={u * 1.55}
                  fill={
                    estadoHorario === "sol"
                      ? "#D97706"
                      : estadoHorario === "bloqueado"
                        ? "#E11D48"
                        : "#255841"
                  }
                />
                <polygon
                  points={`0,${-u * 1.05} ${u * 0.72},${u * 0.62} 0,${u * 0.24} ${-u * 0.72},${u * 0.62}`}
                  fill="#FFFFFF"
                />
              </g>

              {/* 9. Rótulos de obstáculos SEMPRE por cima de todas as linhas e pontos */}
              {obstaculosReais.map((obs, idx) => {
                const ehPrincipal = idx === 0;
                const ativoAgora =
                  obstaculoDirecional &&
                  obstaculoDirecional.azimute === obs.azimute &&
                  estadoHorario === "bloqueado";
                if (!ehPrincipal && !ativoAgora) return null;
                const ox = obs.x;
                const oy = -obs.y;
                const cor = COR_TIPO[obs.tipo];
                const deslocaEsquerda = ox > centroSvg.x + viewW * 0.2;
                const tx = deslocaEsquerda ? ox - u * 18.2 : ox + u * 1.8;
                const ty = oy - u * 2.2;
                return (
                  <g key={`lbl-${obs.azimute}-${idx}`} transform={`translate(${tx}, ${ty})`}>
                    <rect
                      x={0}
                      y={-u * 1.8}
                      width={u * 16.8}
                      height={u * 3.6}
                      rx={u * 1.0}
                      fill="#FFFFFF"
                      fillOpacity="0.98"
                      stroke={cor}
                      strokeWidth={u * 0.28}
                    />
                    <text
                      x={u * 8.4}
                      y={u * 0.55}
                      textAnchor="middle"
                      fontSize={u * 1.55}
                      fontFamily="monospace"
                      fontWeight="800"
                      fill="#18221F"
                    >
                      {`${ROTULO_TIPO[obs.tipo].slice(0, 5)}. ${formatarNumero(obs.altura, 0)}m · ${formatarNumero(obs.angulo, 0)}°`}
                    </text>
                  </g>
                );
              })}
            </svg>
                </div>
              )}
            </div>

            {/* Badge Compacto Flutuante (não tampa o prédio nem o entorno!) */}
            <div className="absolute left-2.5 sm:left-3 top-2.5 sm:top-3 right-12 pointer-events-none">
              <div className="w-fit max-w-full bg-white/90 backdrop-blur-md border border-[#DCE4DF] rounded-xl px-2.5 sm:px-3 py-1.5 text-[#18221F] shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`size-2 rounded-full shrink-0 ${
                      estadoHorario === "sol"
                        ? "bg-amber-500"
                        : estadoHorario === "bloqueado"
                          ? "bg-rose-500"
                          : "bg-slate-400"
                    }`}
                  />
                  <strong className="text-[10.5px] sm:text-[11.5px] font-bold truncate text-[#18221F]">
                    {nomeOrient} ({Math.round(azReal)}°) · {ROTULO_ESTACAO[estacao]}{" "}
                    <span className="font-mono text-[#D97706]">{horaFormatada}</span>
                  </strong>
                </div>
                {solInterpolado && (
                  <span className="hidden sm:block text-[10.5px] text-[#52605B] mt-0.5">
Janela a {formatarNumero(alturaJanelaSim, 1)} m · {rotuloAndarAtual}
                  </span>
                )}
              </div>
            </div>

            {/* Vizinho clicado na maquete */}
            {ehGoogle3D && modoMaquete && vizinhoSelecionado && remocaoSelecionada && (
              <div
                role="dialog"
                aria-label="Vizinho selecionado"
                className="absolute inset-x-2 bottom-2 z-20 rounded-xl border border-[#D5DED2] bg-white p-3 text-[#18221F] shadow-lg sm:inset-x-auto sm:left-3 sm:top-16 sm:bottom-auto sm:w-72"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{remocaoSelecionada.nome}</p>
                  <button
                    type="button"
                    onClick={() => setVizinhoSelecionado(null)}
                    aria-label="Fechar"
                    className="-m-1 grid size-8 place-items-center rounded-lg text-[#52605B] hover:bg-[#F4F7F3] cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                {!podeRetirar || typeof onChangeRemocoes !== "function" ? (
                  <p className="mt-1 text-xs leading-snug text-[#52605B]">
                    Não dá para retirar neste endereço: falta a leitura do satélite para saber o que
                    há atrás.
                  </p>
                ) : mapaPredios === "buscando" ? (
                  <p className="mt-1 text-xs leading-snug text-[#52605B]">
                    Espere o mapa dos vizinhos terminar de carregar para retirar.
                  </p>
                ) : (
                  <>
                    <p className="mt-1 text-xs leading-snug text-[#52605B]">
                      {vizinhoSelecionado.tipo === "predio"
                        ? "Este prédio não existe mais? Retire e o sol é recalculado."
                        : "Esta árvore não existe mais? Retire e o sol é recalculado."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeRemocoes([
                          ...(remocoes as RemocaoEntorno[]).filter(
                            (r) => r.id !== remocaoSelecionada.id,
                          ),
                          remocaoSelecionada,
                        ]);
                        setVizinhoSelecionado(null);
                      }}
                      className="mt-2.5 min-h-10 w-full rounded-lg bg-[#255841] px-3 text-sm font-semibold text-white hover:bg-[#1D4633] cursor-pointer"
                    >
                      {vizinhoSelecionado.tipo === "predio" ? "Retirar prédio" : "Retirar árvore"}
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Controles ultradiscretos no Mobile (apenas Centralizar + Tela Cheia — sem tampar o prédio!) */}
            <div className="flex sm:hidden absolute right-2 top-2 z-10 items-center gap-1 rounded-xl bg-white/88 backdrop-blur-md border border-[#DCE4DF] p-0.5 shadow-sm pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  if (mostrarPainel3D) {
                    setVista3DAtiva("fachada");
                    google3DRef.current?.irParaVista("fachada");
                  }
                  if (mostrarPainel2D) {
                    aplicarEnquadramento("quadra");
                  }
                }}
                className="p-1.5 rounded-lg text-[#18221F] active:bg-[#F4F7F3] cursor-pointer"
                title="Centralizar câmera na fachada"
              >
                <RotateCcw className="size-3.5" />
              </button>
              {mostrarPainel3D &&
                ([
                  [-45, "⟲", "Girar para a esquerda"],
                  [45, "⟳", "Girar para a direita"],
                ] as Array<[number, string, string]>).map(([graus, sinal, rotulo]) => (
                  <button
                    key={graus}
                    type="button"
                    onClick={() => google3DRef.current?.girar(graus)}
                    className="size-8 rounded-lg text-base font-bold leading-none text-[#18221F] active:bg-[#F4F7F3] cursor-pointer"
                    aria-label={rotulo}
                  >
                    {sinal}
                  </button>
                ))}
              <button
                type="button"
                onClick={alternarTelaCheia}
                className="p-1.5 rounded-lg text-[#18221F] active:bg-[#F4F7F3] cursor-pointer"
                title={telaCheia ? "Sair da tela cheia" : "Tela cheia"}
              >
                {telaCheia ? (
                  <Minimize2 className="size-3.5" />
                ) : (
                  <Maximize2 className="size-3.5" />
                )}
              </button>
            </div>

            {/* Barra Lateral Vertical Direita (Desktop) */}
            <div className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-10 flex-col items-center gap-1 rounded-xl bg-white/92 backdrop-blur-md border border-[#DCE4DF] p-1 shadow-md pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  if (mostrarPainel3D) google3DRef.current?.zoomar(1.25);
                  if (mostrarPainel2D) zoomar(1.22);
                }}
                className="p-1.5 rounded-lg text-[#18221F] hover:bg-[#F4F7F3] transition-colors cursor-pointer"
                title="Aproximar zoom"
              >
                <ZoomIn className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (mostrarPainel3D) google3DRef.current?.zoomar(0.8);
                  if (mostrarPainel2D) zoomar(0.82);
                }}
                className="p-1.5 rounded-lg text-[#18221F] hover:bg-[#F4F7F3] transition-colors cursor-pointer"
                title="Afastar zoom"
              >
                <ZoomOut className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (mostrarPainel3D) {
                    setVista3DAtiva("fachada");
                    google3DRef.current?.irParaVista("fachada");
                  }
                  if (mostrarPainel2D) {
                    aplicarEnquadramento("quadra");
                  }
                }}
                className="p-1.5 rounded-lg text-[#18221F] hover:bg-[#F4F7F3] transition-colors cursor-pointer"
                title="Centralizar câmera na fachada"
              >
                <RotateCcw className="size-3.5" />
              </button>
              {mostrarPainel3D && (
                <>
                  <button
                    type="button"
                    onClick={() => google3DRef.current?.girar(-45)}
                    className="px-1.5 py-1 rounded-lg font-mono text-[10px] font-bold text-[#18221F] hover:bg-[#F4F7F3] transition-colors cursor-pointer"
                    title="Girar câmera 3D para a esquerda (−45°)"
                  >
                    ⟲
                  </button>
                  <button
                    type="button"
                    onClick={() => google3DRef.current?.girar(45)}
                    className="px-1.5 py-1 rounded-lg font-mono text-[10px] font-bold text-[#18221F] hover:bg-[#F4F7F3] transition-colors cursor-pointer"
                    title="Girar câmera 3D para a direita (+45°)"
                  >
                    ⟳
                  </button>
                </>
              )}
              <span className="w-5 h-px bg-slate-200 my-0.5" />
              <button
                type="button"
                onClick={capturarImagem}
                className="p-1.5 rounded-lg text-[#255841] hover:bg-[#EBF3EE] transition-colors cursor-pointer"
                title="Salvar imagem PNG em alta resolução"
              >
                <Camera className="size-3.5" />
              </button>
              {typeof onEnviarParaLaudo === "function" && (
                <button
                  type="button"
                  onClick={enviarParaLaudo}
                  className="p-1.5 rounded-lg bg-[#255841] text-white hover:bg-[#1D4633] transition-colors cursor-pointer"
                  title="Anexar vista atual ao Relatório A4 / PDF"
                >
                  <FilePlus2 className="size-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={alternarTelaCheia}
                className="p-1.5 rounded-lg text-[#18221F] hover:bg-[#F4F7F3] transition-colors cursor-pointer"
                title={telaCheia ? "Sair da tela cheia (F)" : "Tela cheia (F)"}
              >
                {telaCheia ? (
                  <Minimize2 className="size-3.5" />
                ) : (
                  <Maximize2 className="size-3.5" />
                )}
              </button>
            </div>

            {/* Escala térmica flutuante quando Fluxo Solar está ativo */}
            {mostrarPainel2D && camadaSvgAtiva === "fluxo" && (
              <div className="absolute left-3 top-[58px] z-10 pointer-events-none">
                <div className="rounded-lg border border-[#DCE4DF] bg-white/94 backdrop-blur-md px-2.5 py-1.5 text-[#18221F] shadow-md">
                  <p className="text-[8.5px] font-mono font-bold uppercase tracking-wider text-amber-800">
                    Irradiação anual (kWh/kW·ano)
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[9px] font-mono text-[#52605B]">
                      {formatarNumero(escalaFluxoSolar?.minKwhKw ?? 450, 0)}
                    </span>
                    <div
                      className="h-2 w-28 rounded-full border border-black/15"
                      style={{
                        background:
                          "linear-gradient(90deg, #160B39 0%, #65156E 28%, #C73D4C 56%, #F68E23 80%, #FCEB58 100%)",
                      }}
                    />
                    <span className="text-[9px] font-mono text-amber-700 font-bold">
                      {formatarNumero(escalaFluxoSolar?.maxKwhKw ?? 1750, 0)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Barra Inferior Flutuante (Desktop): Vistas 3D e/ou Enquadramento */}
            <div className="hidden sm:flex absolute inset-x-3 bottom-3 flex-wrap items-end justify-between gap-2 pointer-events-none">
              {mostrarPainel3D && (
                <div className="inline-flex items-center gap-0.5 rounded-xl bg-white/94 backdrop-blur-md border border-[#DCE4DF] p-1 shadow-md pointer-events-auto">
                  {(
                    [
                      ["fachada", "Fachada"],
                      ["perspectiva", "3D Cidade"],
                      ["topo", "Topo"],
                      ["vizinhanca", "Vizinhança"],
                    ] as Array<[VistaGoogle3D, string]>
                  ).map(([idVista, rotulo]) => (
                    <button
                      key={idVista}
                      type="button"
                      onClick={() => {
                        setVista3DAtiva(idVista);
                        google3DRef.current?.irParaVista(idVista);
                      }}
                      className={btnFoco(vista3DAtiva === idVista)}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              )}

              {mostrarPainel2D && (
                <div className="inline-flex items-center gap-0.5 rounded-xl bg-white/94 backdrop-blur-md border border-[#DCE4DF] p-1 shadow-md pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => aplicarEnquadramento("imovel")}
                    className={btnFoco(enquadramento === "imovel")}
                    title="Foco próximo no imóvel (Tecla 1)"
                  >
                    Imóvel
                  </button>
                  <button
                    type="button"
                    onClick={() => aplicarEnquadramento("quadra")}
                    className={btnFoco(enquadramento === "quadra")}
                    title="Vista da quadra e vizinhos (Tecla 2)"
                  >
                    Quadra
                  </button>
                  <button
                    type="button"
                    onClick={() => aplicarEnquadramento("entorno")}
                    className={btnFoco(enquadramento === "entorno")}
                    title="Toda a área lida pelo satélite (Tecla 3)"
                  >
                    Entorno {Math.round(raioMapa)}m
                  </button>
                </div>
              )}

              {!modoLadoALado && (
                <div className="flex items-center gap-2.5 rounded-xl bg-white/94 backdrop-blur-md border border-[#DCE4DF] px-3 py-1.5 text-[9px] font-mono text-[#18221F] shadow-md">
                  {ehGoogle3D ? (
                    <span className="text-[#52605B]">
                      {modoMaquete ? "Clique em um vizinho para retirar · " : ""}Arraste: mover · Botão direito: girar · Roda: zoom
                    </span>
                  ) : (
                    <>
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block h-1 w-7 rounded-full bg-[#255841]" />
                        <strong>{escalaMetros} m</strong>
                      </span>
                      <span className="text-[#CBD5E1]">|</span>
                      <span className="text-[#52605B]">
                        {areaImovelM2 > 0 ? `${formatarNumero(areaImovelM2, 0)} m² · ` : ""}
                        Alt. {formatarNumero(alturaPredioM, 1)} m · Arraste para mover
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── CONSOLE INFERIOR DE LINHA DO TEMPO SOLAR ── */}
          <div className="bg-white px-2.5 sm:px-4 py-1.5 sm:py-3 border-t border-[#DCE4DF] space-y-1.5 sm:space-y-2.5 shrink-0">
            <p className="text-[13px] sm:text-sm leading-snug text-[#18221F]" aria-live="polite">
              {fraseResumo}
            </p>
            {ehGoogle3D && modoMaquete && desnivelM !== null && desnivelM >= DESNIVEL_AVISO_M && (
              <p className="rounded-lg bg-[#FBF3DF] px-2.5 py-1.5 text-xs leading-snug text-[#6B4A0E]">
                O terreno aqui tem cerca de {formatarNumero(desnivelM, 0)} m de desnível. A maquete
                desenha o chão plano, então a sombra na imagem pode variar. As horas de sol usam o
                relevo do satélite.
              </p>
            )}
            {(remocoes.length > 0 || typeof onInserir === "function") && (
              <div className="flex flex-wrap items-center gap-1.5">
                {typeof onInserir === "function" && (
                  <button
                    type="button"
                    onClick={onInserir}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#C9D6CD] bg-white px-2.5 text-xs font-semibold text-[#255841] hover:bg-[#EBF3EE] cursor-pointer"
                  >
                    <Plus className="size-3.5" /> Inserir prédio ou árvore
                  </button>
                )}
                {(remocoes as RemocaoEntorno[]).map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#F6ECE5] pl-2.5 pr-1 text-xs text-[#6E3420]"
                  >
                    Retirado: {r.nome}
                    <button
                      type="button"
                      onClick={() =>
                        onChangeRemocoes?.(
                          (remocoes as RemocaoEntorno[]).filter((x) => x.id !== r.id),
                        )
                      }
                      className="min-h-8 rounded-md px-1.5 font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      Devolver
                    </button>
                  </span>
                ))}
                {avisoRetirada && (
                  <p className="basis-full text-xs leading-snug text-[#52605B]">{avisoRetirada}</p>
                )}
              </div>
            )}

            {/* Versão Mobile Ultracompacta (Play + Hora + Slider na mesma linha — cabe tudo sem rolar!) */}
            <div className="flex sm:hidden items-center gap-2">
              <button
                type="button"
                onClick={() => setReproduzindo((r) => !r)}
                className="size-8 rounded-lg bg-[#255841] active:bg-[#1D4633] text-white flex items-center justify-center shrink-0 shadow-2xs cursor-pointer"
                aria-label={reproduzindo ? "Pausar animação solar" : "Animar trajetória solar"}
              >
                {reproduzindo ? (
                  <Pause className="size-3.5" />
                ) : (
                  <Play className="size-3.5" />
                )}
              </button>
              <span className="text-[11px] font-mono font-black text-[#18221F] tabular-nums shrink-0 w-10">
                {horaFormatada}
              </span>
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
                aria-label="Horário da simulação solar"
                className="flex-1 min-w-0 accent-[#255841] cursor-pointer h-2"
              />
            </div>

            {timelineHoras.length > 0 && (
              <div className="flex sm:hidden items-center gap-0.5">
                {timelineHoras.map((item) => {
                  const selecionado = Math.abs(horaSlider - item.hora) < 0.5;
                  const corBarra =
                    item.estado === "sol"
                      ? "bg-amber-400"
                      : item.estado === "bloqueado"
                        ? "bg-rose-400"
                        : "bg-slate-200";
                  return (
                    <button
                      key={`mob-${item.hora}`}
                      type="button"
                      onClick={() => irParaHorario(item.hora)}
                      className={`flex-1 flex flex-col items-center gap-0.5 py-0.5 rounded cursor-pointer ${
                        selecionado ? "ring-1 ring-[#255841] bg-[#EBF3EE]/70" : ""
                      }`}
                    >
                      <span className={`w-full h-1.5 rounded-full ${corBarra}`} />
                      <span
                        className={`text-[11px] font-mono leading-none ${
                          selecionado ? "font-black text-[#255841]" : "text-[#7A8883]"
                        }`}
                      >
                        {item.hora % 3 === 0 || selecionado ? `${item.hora}h` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex sm:hidden flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#52605B]">
              <span className="flex items-center gap-1">
                <i className="size-2 rounded-full bg-amber-400" /> Sol direto
              </span>
              <span className="flex items-center gap-1">
                <i className="size-2 rounded-full bg-rose-400" /> Sombra do vizinho
              </span>
              <span className="flex items-center gap-1">
                <i className="size-2 rounded-full bg-slate-300" /> Sombra do próprio prédio
              </span>
            </div>

            {/* Versão Desktop Completa */}
            <div className="hidden sm:flex flex-wrap items-center justify-between gap-2">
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

            {timelineHoras.length > 0 && (
              <div className="hidden sm:block space-y-1">
                <div className="flex items-center gap-1">
                  {timelineHoras.map((item) => {
                    const selecionado = Math.abs(horaSlider - item.hora) < 0.5;
                    const corBarra =
                      item.estado === "sol"
                        ? "bg-amber-400 hover:bg-amber-500"
                        : item.estado === "bloqueado"
                          ? "bg-rose-400 hover:bg-rose-500"
                          : "bg-slate-200 hover:bg-slate-300";
                    return (
                      <button
                        key={item.hora}
                        type="button"
                        onClick={() => irParaHorario(item.hora)}
                        title={`${item.hora}h · ${
                          item.estado === "sol"
                            ? "Sol direto na fachada"
                            : item.estado === "bloqueado"
                              ? "Sombra do vizinho"
                              : "Sombra do próprio prédio"
                        }`}
                        className={`flex-1 flex flex-col items-center gap-0.5 py-0.5 rounded transition-all cursor-pointer ${
                          selecionado ? "ring-1 ring-[#255841] bg-[#EBF3EE]/70" : ""
                        }`}
                      >
                        <span className={`w-full h-2 rounded-full ${corBarra}`} />
                        <span
                          className={`text-[11px] font-mono leading-none ${
                            selecionado
                              ? "font-black text-[#255841]"
                              : "text-[#7A8883]"
                          }`}
                        >
                          {item.hora % 2 === 0 || selecionado ? `${item.hora}h` : "·"}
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
                  aria-label="Horário da simulação solar"
                  className="w-full accent-[#255841] cursor-pointer h-1.5"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52605B]">
                  <div className="flex items-center gap-3 font-medium">
                    <span className="flex items-center gap-1">
                      <i className="size-2 rounded-full bg-amber-400" /> Sol direto
                    </span>
                    <span className="flex items-center gap-1">
                      <i className="size-2 rounded-full bg-rose-400" /> Sombra do vizinho
                    </span>
                    <span className="flex items-center gap-1">
                      <i className="size-2 rounded-full bg-slate-300" /> Sombra do próprio prédio
                    </span>
                  </div>
                  <span className="font-mono hidden sm:inline">
                    Espaço: play · ←/→: ±15min · 1–3: zoom · F: tela cheia
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── COLUNA DIREITA (3 cols em XL): CONTROLES E DIAGNÓSTICO EM TEMPO REAL ── */}
        <div
          className={`lg:col-span-4 xl:col-span-3 border-t lg:border-t-0 lg:border-l border-[#DCE4DF] bg-[#F7FAF8] p-2.5 sm:p-4 flex-col gap-2.5 sm:gap-3 ${
            telaCheia ? "hidden lg:flex overflow-y-auto" : "flex"
          }`}
        >
          {/* Toggle Recolhível para Mobile/Tablet (começa fechado para não poluir) */}
          <button
            type="button"
            onClick={() => setPainelTecnicoMobileAberto((v) => !v)}
            className="lg:hidden w-full flex items-center justify-between gap-2 rounded-xl border border-[#DCE4DF] bg-white px-3 py-2 text-left cursor-pointer"
            aria-expanded={painelTecnicoMobileAberto}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="size-3.5 text-[#3A7D5E] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#18221F] truncate">
                  Trocar de andar ({rotuloAndarAtual}) e ver detalhes
                </p>
                <p className="text-[9.5px] text-[#52605B] truncate">
                  {estadoHorario === "sol"
                    ? "Sol direto na fachada"
                    : estadoHorario === "bloqueado"
                      ? "Sombra do vizinho"
                      : "Sombra do próprio prédio"}{" "}
                  · {formatarNumero(alturaJanelaSim, 1)}m
                </p>
              </div>
            </div>
            <ChevronDown
              className={`size-4 text-[#52605B] shrink-0 transition-transform ${
                painelTecnicoMobileAberto ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* Seletor de Estação (Desktop — no mobile fica colado logo abaixo do palco) */}
          <div className="hidden lg:block rounded-xl border border-[#DCE4DF] bg-white p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[9.5px] font-black uppercase tracking-wider text-[#52605B]">
                Estação do Ano
              </p>
              <span className="text-[9.5px] font-mono font-bold text-[#255841]">
                {resumoAtualEstacao.sol}h sol · {resumoAtualEstacao.bloqueado}h bloq.
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(["Verao", "Outono", "Inverno", "Primavera"] as const).map((est) => {
                const ativo = estacao === est;
                const res = resumoEstacoes[est];
                return (
                  <button
                    key={est}
                    type="button"
                    onClick={() => setEstacao(est)}
                    className={`px-2.5 py-2 rounded-lg text-left transition-all border cursor-pointer ${
                      ativo
                        ? "bg-[#255841] text-white border-[#255841] shadow-xs"
                        : "bg-[#F7FAF8] text-[#18221F] border-[#DCE4DF] hover:bg-[#EBF3EE]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold flex items-center gap-1.5">
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: CORES_ESTACAO[est] }}
                        />
                        {ROTULO_ESTACAO[est]}
                      </span>
                      <span
                        className={`text-[9px] font-mono font-bold ${
                          ativo ? "text-emerald-200" : "text-[#52605B]"
                        }`}
                      >
                        {res.sol}h
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`${
              painelTecnicoMobileAberto ? "flex" : "hidden"
            } lg:flex flex-col gap-3`}
          >
          {/* Simulador de Altura da Janela / Pavimento */}
          <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-[9.5px] font-black uppercase tracking-wider text-[#52605B] flex items-center gap-1.5">
                <Building2 className="size-3.5 text-[#3A7D5E]" />
                Em que andar você está?
              </p>
              <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/20 px-2 py-0.5 text-[10px] font-mono font-black text-[#255841]">
                {formatarNumero(alturaJanelaSim, 1)} m · {rotuloAndarAtual}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onAlturaJanelaChange(
                    Math.max(1.5, Number((alturaJanelaSim - 1.5).toFixed(1))),
                  )
                }
                className="p-1.5 rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] hover:bg-[#EBF3EE] text-[#18221F] cursor-pointer"
                title="Descer altura da janela"
              >
                <Minus className="size-3" />
              </button>
              <input
                type="range"
                min={1.5}
                max={alturaMaxJanelaM}
                step={0.5}
                value={alturaJanelaSim}
                onChange={(e) =>
                  onAlturaJanelaChange(Number(e.target.value))
                }
                aria-label="Altura da janela acima do solo em metros"
                className="flex-1 accent-[#255841] cursor-pointer h-1.5"
              />
              <button
                type="button"
                onClick={() =>
                  onAlturaJanelaChange(
                    Math.min(alturaMaxJanelaM, Number((alturaJanelaSim + 1.5).toFixed(1))),
                  )
                }
                className="p-1.5 rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] hover:bg-[#EBF3EE] text-[#18221F] cursor-pointer"
                title="Subir altura da janela"
              >
                <Plus className="size-3" />
              </button>
            </div>
            {Math.abs(alturaJanelaSim - alturaBaseInicial) >= 0.4 && (
              <div className="flex items-center justify-between mt-1.5 text-[9.5px]">
                <span className="text-[#52605B]">
                  Simulando outro andar (original: {formatarNumero(alturaBaseInicial, 1)}m). O relatório
                  continua no andar original.
                </span>
                <button
                  type="button"
                  onClick={() => onAlturaJanelaChange(alturaBaseInicial)}
                  className="font-bold text-[#255841] hover:underline cursor-pointer"
                >
                  Restaurar
                </button>
              </div>
            )}
          </div>

          {/* Diagnóstico do Instante Selecionado */}
          <div
            className={`rounded-xl border p-3 transition-colors ${
              estadoHorario === "sol"
                ? "bg-amber-50/90 border-amber-200"
                : estadoHorario === "bloqueado"
                  ? "bg-rose-50/90 border-rose-200"
                  : "bg-white border-[#DCE4DF]"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${
                  estadoHorario === "sol"
                    ? "bg-amber-500 text-white"
                    : estadoHorario === "bloqueado"
                      ? "bg-rose-600 text-white"
                      : "bg-slate-200 text-slate-600"
                }`}
              >
                {estadoHorario === "sol" ? (
                  <Sun className="size-4" />
                ) : estadoHorario === "bloqueado" ? (
                  <Building2 className="size-4" />
                ) : (
                  <Cloud className="size-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-black text-[#18221F] leading-tight">
                  {estadoHorario === "sol"
                    ? "Sol direto na janela"
                    : estadoHorario === "bloqueado"
                      ? tipoBloqueador
                        ? `Sombra por ${ROTULO_TIPO[tipoBloqueador]}`
                        : "Sombra do vizinho"
                      : "Sombra do próprio prédio"}
                </p>
                <p className="text-[10px] text-[#52605B] mt-0.5 leading-snug">
                  {estadoHorario === "sol"
                    ? `Às ${horaFormatada}, o sol bate direto na fachada ${nomeOrient.toLowerCase()}.`
                    : estadoHorario === "bloqueado"
                      ? `Às ${horaFormatada}, o sol bateria na janela, mas há um obstáculo a ${formatarNumero(obstaculoDirecional?.distancia ?? principalObs?.distancia, 0)} m.`
                      : `Às ${horaFormatada}, o sol está atrás do prédio. A janela recebe só claridade.`}
                </p>
              </div>
            </div>

            {solInterpolado && (
              <details className="mt-2.5 border-t border-black/5 pt-2">
              <summary className="cursor-pointer text-[11px] font-semibold text-[#52605B]">
                Detalhes técnicos
              </summary>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-lg bg-white/80 px-1.5 py-1">
                  <p className="text-[8px] font-bold uppercase text-[#7A8883]">Azimute</p>
                  <p className="text-[11px] font-mono font-black text-[#18221F]">
                    {formatarNumero(solInterpolado.azimute, 0)}°
                  </p>
                </div>
                <div className="rounded-lg bg-white/80 px-1.5 py-1">
                  <p className="text-[8px] font-bold uppercase text-[#7A8883]">Elevação</p>
                  <p className="text-[11px] font-mono font-black text-[#18221F]">
                    {formatarNumero(solInterpolado.elevacao, 1)}°
                  </p>
                </div>
                <div
                  className="rounded-lg bg-white/80 px-1.5 py-1"
                  title={`Percentual de horas diurnas com sol direto na fachada especificamente no(a) ${ROTULO_ESTACAO[estacao]}.`}
                >
                  <p className="text-[8px] font-bold uppercase text-[#7A8883]">
                    Sol ({ROTULO_ESTACAO[estacao]})
                  </p>
                  <p className="text-[11px] font-mono font-black text-[#255841]">
                    {resumoAtualEstacao.total
                      ? `${Math.round((resumoAtualEstacao.sol / resumoAtualEstacao.total) * 100)}%`
                      : "—"}
                  </p>
                </div>
              </div>
              </details>
            )}
          </div>

          {/* Carta de Obstrução do Horizonte 180° */}
          <GraficoHorizonteSemicircular
            perfil={perfilHorizonte}
            azReal={azReal}
            alturaJanelaM={alturaJanelaSim}
            alturaBaseM={alturaBaseInicial}
            pontoSolAtual={solInterpolado}
            amostrasEstacao={amostrasEstacao}
            estacao={estacao}
            estadoHorario={estadoHorario}
            principal={principalObs?.origem ?? null}
            tipoPrincipal={principalObs?.tipo ?? null}
            obstrucaoSolar={obstrucao}
          />
          </div>
        </div>
      </div>
    </div>
  );
}

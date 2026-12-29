import { useId } from "react";
import type { EnvoltoriaKey, OrientacaoKey, TipoComodoKey } from "@/data/wellness";

/* ───────── helpers ───────── */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, t: number) => {
  const A = rgb(a);
  const B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(",")})`;
};

// [hora, topo do céu, horizonte] — céu diurno luminoso, limpo e arquitetônico
const CEU: [number, string, string][] = [
  [5, "#3B5578", "#F4C9A4"],
  [7, "#6AAEE2", "#FAF0E0"],
  [12, "#5DA9E4", "#EBF6FC"],
  [17, "#66A3D6", "#F7E4CE"],
  [19, "#48567E", "#E6B098"],
  [21, "#18263C", "#273B59"],
  [27, "#18263C", "#273B59"],
  [29, "#3B5578", "#F4C9A4"],
];

function corDoCeu(hora: number) {
  const h = hora < 5 ? hora + 24 : hora;
  for (let i = 0; i < CEU.length - 1; i++) {
    const [h0, t0, b0] = CEU[i];
    const [h1, t1, b1] = CEU[i + 1];
    if (h >= h0 && h <= h1) {
      const k = (h - h0) / (h1 - h0);
      return { topo: mix(t0, t1, k), base: mix(b0, b1, k) };
    }
  }
  return { topo: "#0F172A", base: "#1E293B" };
}

const ESPESSURA: Record<EnvoltoriaKey, number> = {
  concreto: 20,
  ceramica: 30,
  termica: 42,
};

const LABEL_ENVOLTORIA: Record<EnvoltoriaKey, string> = {
  concreto: "Concreto 15cm",
  ceramica: "Bloco 19cm",
  termica: "Isolada 24,5cm",
};

const NOME_ORIENTACAO: Record<OrientacaoKey, string> = {
  N: "Norte",
  L: "Leste",
  O: "Oeste",
  S: "Sul",
};

type Props = {
  hora: number; // 0–24
  orientacao: OrientacaoKey;
  tipoComodo: TipoComodoKey;
  corParede: string; // hex da tinta externa
  envoltoria: EnvoltoriaKey;
  percentualVidro: number; // 0–80
  reducaoSolarBrise: number; // 0–95
  intensidadeSolar: number; // 0–1 (ex.: irradiância / 700)
  calor: number; // 0–1 (ex.: (densidade W/m² − 40) / 120)
};

const HX0 = 278;
const HX1 = 622;
const CY = 248;
const FY = 424;

export default function CenaBioclimatica({
  hora,
  orientacao,
  tipoComodo,
  corParede,
  envoltoria,
  percentualVidro,
  reducaoSolarBrise,
  intensidadeSolar,
  calor,
}: Props) {
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `${uid}-${n}`;
  const ceu = corDoCeu(hora);
  const estrelas =
    hora >= 18.5
      ? clamp((hora - 18.5) / 2)
      : hora <= 5.5
        ? clamp((5.5 - hora) / 2)
        : 0;

  /* sol e lua no arco celeste */
  const dia = hora >= 6 && hora <= 18;
  const st = clamp((hora - 6) / 12);
  const sunX = 95 + st * 710;
  const sunY = 392 - Math.sin(st * Math.PI) * 315;
  const nh = hora >= 18 ? hora - 18 : hora + 6;
  const mt = clamp(nh / 12);
  const moonX = 95 + mt * 710;
  const moonY = 392 - Math.sin(mt * Math.PI) * 290;
  const corSol = mix("#F97316", "#FDE047", Math.sin(st * Math.PI));

  /* geometria do corte arquitetônico */
  const t = ESPESSURA[envoltoria];
  const fachadaEsq =
    orientacao === "L" ? true : orientacao === "O" ? false : sunX < 450;
  const wx = fachadaEsq ? HX0 - t : HX1 + t; // face externa da fachada
  const inX = fachadaEsq ? HX0 : HX1;
  const outroX = fachadaEsq ? HX1 : HX0;
  const dir = fachadaEsq ? -1 : 1;
  const wh = clamp(38 + percentualVidro * 1.55, 38, 138);
  const y0 = CY + 16 + (142 - wh) / 2;

  /* incidência e feixe solar */
  const forcaFora = dia ? intensidadeSolar : 0;
  const forcaDentro = forcaFora * (1 - (reducaoSolarBrise / 100) * 0.78);
  const ox = fachadaEsq ? Math.min(sunX, wx - 42) : Math.max(sunX, wx + 42);
  const oy = sunY;
  const raio = (ye: number) => {
    const s = (ye - oy) / (wx - ox);
    const yi = Math.min(FY, ye + s * (inX - wx));
    const xFloor = wx + (FY - ye) / s;
    const xe = fachadaEsq ? Math.min(xFloor, outroX) : Math.max(xFloor, outroX);
    return { xi: inX, yi, xe, ye: Math.min(FY, ye + s * (xe - wx)) };
  };
  const raioOk = forcaDentro > 0.02 && oy < y0 - 4;
  const r1 = raio(y0);
  const r2 = raio(y0 + wh);

  /* indicador térmico visual */
  const verdict =
    calor < 0.25
      ? "Carga baixa"
      : calor < 0.5
        ? "Carga moderada"
        : calor < 0.75
          ? "Carga elevada"
          : "Carga muito elevada";
  const corVerdict =
    calor < 0.25
      ? "#255841"
      : calor < 0.5
        ? "#D97706"
        : calor < 0.75
          ? "#EA580C"
          : "#DC2626";

  const paredeInt = mix("#FCFBF7", "#FDE7CF", calor * 0.8);
  const personX = fachadaEsq ? 548 : 352;
  const acX = fachadaEsq ? HX1 - 88 : HX0 + 14;
  const horaInt = Math.floor(hora);
  const minInt = Math.round((hora - horaInt) * 60);
  const horaTxt = `${String(horaInt).padStart(2, "0")}:${String(minInt).padStart(2, "0")}`;
  const elevacaoGraus = dia ? Math.round(Math.sin(st * Math.PI) * 74) : 0;

  // Arco solar pontilhado no céu (heliodon em corte)
  const arcoPath = Array.from({ length: 25 }, (_, i) => {
    const k = i / 24;
    const ax = 95 + k * 710;
    const ay = 392 - Math.sin(k * Math.PI) * 315;
    return `${i === 0 ? "M" : "L"} ${ax.toFixed(1)} ${ay.toFixed(1)}`;
  }).join(" ");

  return (
    <div className="overflow-hidden rounded-t-2xl bg-[#EAF4FB]">
      <svg
        viewBox="0 0 900 500"
        className="mx-auto block h-auto w-full"
        role="img"
        aria-label={`Corte arquitetônico conceitual da fachada ${NOME_ORIENTACAO[orientacao]} às ${horaTxt}. Indicador visual: ${verdict}.`}
      >
        <style>{`
          .cb-flux{animation:cb-flux 2.4s ease-in-out infinite}
          @keyframes cb-flux{0%,100%{opacity:0.35}50%{opacity:0.9}}
          .cb-air{animation:cb-air 2.2s linear infinite}
          @keyframes cb-air{from{stroke-dashoffset:16}to{stroke-dashoffset:0}}
          @media (prefers-reduced-motion:reduce){.cb-flux,.cb-air{animation:none}}
        `}</style>

        <defs>
          <linearGradient id={id("ceu")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={ceu.topo} />
            <stop offset="100%" stopColor={ceu.base} />
          </linearGradient>

          <radialGradient id={id("glow")}>
            <stop offset="0%" stopColor={corSol} stopOpacity="0.82" />
            <stop offset="45%" stopColor={corSol} stopOpacity="0.22" />
            <stop offset="100%" stopColor={corSol} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={id("calor")} cx={fachadaEsq ? "0.15" : "0.85"} cy="0.35" r="0.9">
            <stop offset="0%" stopColor="#F97316" stopOpacity={calor * 0.42} />
            <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={id("vidro")} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#BAE6FD" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.48" />
          </linearGradient>

          <pattern id={id("grid")} width="36" height="36" patternUnits="userSpaceOnUse">
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.6"
              strokeOpacity={dia ? "0.14" : "0.06"}
            />
          </pattern>

          <pattern id={id("laje")} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="10" fill="#CBD5E1" />
            <line x1="0" y1="0" x2="0" y2="10" stroke="#94A3B8" strokeWidth="1.6" />
          </pattern>

          <pattern id={id("ceramica")} width="10" height="12" patternUnits="userSpaceOnUse">
            <rect width="10" height="12" fill="#D97757" fillOpacity="0.22" />
            <rect x="2" y="2" width="6" height="3" rx="0.8" fill="#0F172A" fillOpacity="0.16" />
            <rect x="2" y="7" width="6" height="3" rx="0.8" fill="#0F172A" fillOpacity="0.16" />
          </pattern>

          <pattern id={id("eps")} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="#FEF3C7" />
            <circle cx="2" cy="2" r="1.2" fill="#D97706" opacity="0.55" />
            <circle cx="6" cy="6" r="1.2" fill="#D97706" opacity="0.55" />
          </pattern>

          <filter id={id("b4")} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <filter id={id("b10")} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <clipPath id={id("sala")}>
            <rect x={HX0} y={CY} width={HX1 - HX0} height={FY - CY} />
          </clipPath>
        </defs>

        {/* 1. Céu atmosférico + malha técnica sutil */}
        <rect width="900" height="500" fill={`url(#${id("ceu")})`} />
        <rect width="900" height="424" fill={`url(#${id("grid")})`} />

        {/* Estrelas discretas à noite */}
        <g opacity={estrelas * 0.85}>
          {[
            [92, 54],
            [210, 96],
            [335, 42],
            [470, 74],
            [610, 48],
            [740, 88],
            [828, 128],
            [154, 160],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.8 : 1.1} fill="#F8FAFC" />
          ))}
        </g>

        {/* Trajetória solar técnica (heliodon) */}
        <path
          d={arcoPath}
          fill="none"
          stroke={dia ? "#334155" : "#94A3B8"}
          strokeOpacity={dia ? "0.28" : "0.18"}
          strokeWidth="1.15"
          strokeDasharray="4 4"
        />
        {[
          { label: "06h", x: 95, y: 408 },
          { label: "09h", x: 272, y: 158 },
          { label: "12h", x: 450, y: 62 },
          { label: "15h", x: 628, y: 158 },
          { label: "18h", x: 805, y: 408 },
        ].map((tick) => (
          <g key={tick.label}>
            <circle
              cx={tick.x}
              cy={tick.y === 408 ? 392 : tick.y + 12}
              r="2"
              fill={dia ? "#334155" : "#94A3B8"}
              opacity="0.45"
            />
            <text
              x={tick.x}
              y={tick.y}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
              fill={dia ? "#1E293B" : "#CBD5E1"}
              opacity={dia ? "0.55" : "0.45"}
            >
              {tick.label}
            </text>
          </g>
        ))}

        {/* Sol ou Lua — marcador astronômico minimalista */}
        {dia ? (
          <g transform={`translate(${sunX},${sunY})`}>
            <circle r={42 + intensidadeSolar * 16} fill={`url(#${id("glow")})`} opacity="0.7" />
            <circle r="21" fill="none" stroke={corSol} strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
            <circle r="13.5" fill={corSol} stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.8" />
            <text
              y="32"
              textAnchor="middle"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="700"
              fill="#1E293B"
              opacity="0.72"
            >
              α {elevacaoGraus}°
            </text>
          </g>
        ) : (
          <g transform={`translate(${moonX},${moonY})`}>
            <circle r="28" fill="#E2E8F0" opacity="0.08" />
            <circle r="12" fill="#CBD5E1" />
            <circle cx="4.5" cy="-3" r="9.5" fill={ceu.topo} opacity="0.65" />
          </g>
        )}

        {/* Silhueta urbana/paisagística minimalista ao fundo */}
        <path
          d="M0 424 L0 398 L54 398 L54 374 L106 374 L106 404 L168 404 L168 386 L220 386 L220 424 Z"
          fill={mix("#94B3A4", "#0F172A", 0.28 + estrelas * 0.55)}
          opacity="0.45"
        />
        <path
          d="M688 424 L688 392 L742 392 L742 368 L798 368 L798 396 L850 396 L850 382 L900 382 L900 424 Z"
          fill={mix("#94B3A4", "#0F172A", 0.28 + estrelas * 0.55)}
          opacity="0.45"
        />

        {/* Feixe solar externo atingindo a fachada */}
        {dia && forcaFora > 0.02 && oy < y0 && (
          <polygon
            points={`${ox},${oy} ${wx},${y0} ${wx},${y0 + wh}`}
            fill="#FDE68A"
            opacity={forcaFora * 0.45}
            filter={`url(#${id("b10")})`}
          />
        )}

        {/* 2. Solo e Fundação Estrutural em Corte */}
        <rect
          x="0"
          y={FY}
          width="900"
          height={500 - FY}
          fill={mix("#DCE6DF", "#0F1E18", estrelas * 0.72)}
        />
        <line
          x1="0"
          y1={FY}
          x2="900"
          y2={FY}
          stroke={mix("#527060", "#334155", estrelas * 0.7)}
          strokeWidth="2"
        />
        {/* Laje de piso / radier em corte */}
        <rect
          x={HX0 - t - 12}
          y={FY}
          width={HX1 - HX0 + t * 2 + 24}
          height="20"
          fill={`url(#${id("laje")})`}
          stroke="#64748B"
          strokeWidth="1.2"
        />

        {/* 3. Interior do Ambiente (Corte Arquitetônico) */}
        <g clipPath={`url(#${id("sala")})`}>
          <rect x={HX0} y={CY} width={HX1 - HX0} height={FY - CY} fill={paredeInt} />
          <rect x={HX0} y={CY} width={HX1 - HX0} height={FY - CY} fill={`url(#${id("calor")})`} />

          {/* Linhas sutis de perspectiva arquitetônica no fundo */}
          <rect
            x={HX0 + 18}
            y={CY + 14}
            width={HX1 - HX0 - 36}
            height={FY - CY - 26}
            fill="none"
            stroke="#94A3B8"
            strokeOpacity="0.2"
            strokeWidth="1"
          />

          {/* Rodapé e piso de madeira clara acolhedora */}
          <rect x={HX0} y={FY - 10} width={HX1 - HX0} height="10" fill="#DFC7A8" />
          <line x1={HX0} y1={FY - 10} x2={HX1} y2={FY - 10} stroke="#BFA282" strokeWidth="1.4" />

          {/* Feixe solar geométrico entrando pela janela + luz quente no piso */}
          {raioOk && (
            <g>
              <polygon
                points={`${r1.xi},${r1.yi} ${r1.xe},${r1.ye} ${r2.xe},${r2.ye} ${r2.xi},${r2.yi}`}
                fill="#FDE047"
                opacity={forcaDentro * 0.34}
              />
              <line
                x1={r1.xi}
                y1={r1.yi}
                x2={r1.xe}
                y2={r1.ye}
                stroke="#D97706"
                strokeWidth="1.2"
                strokeDasharray="4 3"
                opacity={Math.min(0.85, forcaDentro + 0.2)}
              />
              <line
                x1={r2.xi}
                y1={r2.yi}
                x2={r2.xe}
                y2={r2.ye}
                stroke="#D97706"
                strokeWidth="1.2"
                strokeDasharray="4 3"
                opacity={Math.min(0.85, forcaDentro + 0.2)}
              />
              <line
                x1={Math.min(r1.xe, r2.xe)}
                y1={FY - 9}
                x2={Math.max(r1.xe, r2.xe)}
                y2={FY - 9}
                stroke="#D97706"
                strokeWidth="3"
                opacity={forcaDentro * 0.78}
              />
            </g>
          )}

          {/* Unidade HVAC técnica em corte com vetores laminares CAD */}
          <g>
            <rect
              x={acX}
              y={CY + 14}
              width="72"
              height="18"
              rx="3"
              fill="#FFFFFF"
              stroke="#64748B"
              strokeWidth="1"
            />
            <line
              x1={acX + 8}
              y1={CY + 27}
              x2={acX + 64}
              y2={CY + 27}
              stroke="#475569"
              strokeWidth="1.5"
            />
            <circle
              cx={acX + 64}
              cy={CY + 20}
              r="1.8"
              fill={calor > 0.45 ? "#0284C7" : "#94A3B8"}
            />
            {calor > 0.45 &&
              [0, 1, 2].map((i) => (
                <path
                  key={i}
                  className="cb-air"
                  d={`M${acX + 16 + i * 18} ${CY + 34} Q${acX + 12 + i * 18} ${CY + 52} ${acX + (fachadaEsq ? 4 : 28) + i * 16} ${CY + 66}`}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="1.15"
                  strokeDasharray="4 4"
                  opacity="0.72"
                />
              ))}
          </g>

          {/* Mobiliário em linha fina CAD arquitetônica (estilo ArchDaily / Revit) */}
          {tipoComodo === "sala" && (
            <g fill="none" stroke="#475569" strokeWidth="1.05">
              <rect x="364" y={FY - 52} width="128" height="20" rx="2" fill="#FFFFFF" fillOpacity="0.55" />
              <rect x="356" y={FY - 34} width="144" height="20" rx="2" fill="#E2E8F0" fillOpacity="0.6" />
              <line x1="406" y1={FY - 52} x2="406" y2={FY - 34} strokeOpacity="0.45" />
              <line x1="450" y1={FY - 52} x2="450" y2={FY - 34} strokeOpacity="0.45" />
              <line x1="364" y1={FY - 14} x2="364" y2={FY - 10} strokeWidth="1.6" />
              <line x1="492" y1={FY - 14} x2="492" y2={FY - 10} strokeWidth="1.6" />
              <rect x="398" y={FY - 92} width="64" height="28" fill="none" stroke="#64748B" strokeWidth="0.9" />
            </g>
          )}
          {tipoComodo === "quarto" && (
            <g fill="none" stroke="#475569" strokeWidth="1.05">
              <rect x="354" y={FY - 64} width="8" height="54" fill="#CBD5E1" />
              <rect x="362" y={FY - 28} width="154" height="14" fill="#F1F5F9" />
              <rect x="362" y={FY - 40} width="148" height="12" fill="#FFFFFF" />
              <rect x="366" y={FY - 47} width="26" height="7" rx="2" fill="#E2E8F0" />
              <line x1="362" y1={FY - 14} x2="362" y2={FY - 10} strokeWidth="1.5" />
              <line x1="512" y1={FY - 14} x2="512" y2={FY - 10} strokeWidth="1.5" />
            </g>
          )}
          {tipoComodo === "escritorio" && (
            <g fill="none" stroke="#475569" strokeWidth="1.05">
              <rect x="362" y={FY - 54} width="140" height="5" fill="#E2E8F0" />
              <line x1="370" y1={FY - 49} x2="370" y2={FY - 10} strokeWidth="1.5" />
              <line x1="494" y1={FY - 49} x2="494" y2={FY - 10} strokeWidth="1.5" />
              <rect x="404" y={FY - 90} width="56" height="30" rx="1.5" fill="#1E293B" fillOpacity="0.88" />
              <line x1="432" y1={FY - 60} x2="432" y2={FY - 54} strokeWidth="2" />
              <line x1="422" y1={FY - 54} x2="442" y2={FY - 54} strokeWidth="1.6" />
            </g>
          )}
          {tipoComodo === "banheiro" && (
            <g fill="none" stroke="#475569" strokeWidth="1.05">
              <rect x="362" y={FY - 38} width="138" height="28" rx="3" fill="#F8FAFC" />
              <line x1="368" y1={FY - 30} x2="494" y2={FY - 30} stroke="#94A3B8" strokeDasharray="3 2" />
              <path d={`M376 ${FY - 38} v-12 q0 -5 5 -5 h8`} stroke="#475569" strokeWidth="1.6" />
            </g>
          )}

          {/* Figura humana de escala CAD (1,70 m) — silhueta arquitetônica fina */}
          <g fill="none" stroke="#334155" strokeWidth="1.2" opacity="0.68">
            <circle cx={personX} cy={FY - 88} r="6.5" fill="#334155" fillOpacity="0.14" />
            <path
              d={`M${personX - 9} ${FY - 75} Q${personX} ${FY - 79} ${personX + 9} ${FY - 75} L${personX + 7} ${FY - 40} L${personX + 4.5} ${FY - 10} M${personX - 9} ${FY - 75} L${personX - 7} ${FY - 40} L${personX - 4.5} ${FY - 10} M${personX} ${FY - 42} L${personX} ${FY - 10}`}
            />
          </g>

          {/* Cota interna discreta de pé-direito (2,70 m) */}
          <g stroke="#64748B" strokeWidth="0.8" opacity="0.58">
            <line x1={fachadaEsq ? HX1 - 14 : HX0 + 14} y1={CY + 4} x2={fachadaEsq ? HX1 - 14 : HX0 + 14} y2={FY - 12} />
            <line x1={(fachadaEsq ? HX1 - 14 : HX0 + 14) - 4} y1={CY + 8} x2={(fachadaEsq ? HX1 - 14 : HX0 + 14) + 4} y2={CY} />
            <line x1={(fachadaEsq ? HX1 - 14 : HX0 + 14) - 4} y1={FY - 8} x2={(fachadaEsq ? HX1 - 14 : HX0 + 14) + 4} y2={FY - 16} />
          </g>
        </g>

        {/* 4. Paredes em Corte (Espessura e Camadas Reais da Envoltória) */}
        {[
          { x: HX0 - t, esq: true },
          { x: HX1, esq: false },
        ].map(({ x, esq }) => {
          const ehFachada = esq === fachadaEsq;
          return (
            <g key={x}>
              <rect
                x={x}
                y={CY - 12}
                width={t}
                height={FY - (CY - 12)}
                fill={corParede}
                stroke="#1E293B"
                strokeWidth="1.6"
              />
              {envoltoria === "ceramica" && (
                <rect
                  x={x + 3}
                  y={CY - 8}
                  width={t - 6}
                  height={FY - (CY - 4)}
                  fill={`url(#${id("ceramica")})`}
                />
              )}
              {envoltoria === "termica" && (
                <rect
                  x={esq ? x + t * 0.34 : x + t * 0.08}
                  y={CY - 8}
                  width={t * 0.58}
                  height={FY - (CY - 4)}
                  fill={`url(#${id("eps")})`}
                  stroke="#D97706"
                  strokeWidth="0.8"
                  strokeOpacity="0.6"
                />
              )}
              {ehFachada && forcaFora > 0.08 && (
                <rect
                  x={esq ? x : x + t - 5}
                  y={CY - 12}
                  width="5"
                  height={FY - (CY - 12)}
                  fill="#F59E0B"
                  opacity={clamp(forcaFora * 0.75)}
                />
              )}
            </g>
          );
        })}

        {/* Laje de Cobertura + Platibanda Arquitetônica clara */}
        <rect
          x={HX0 - t - 18}
          y={CY - 22}
          width={HX1 - HX0 + t * 2 + 36}
          height="22"
          rx="2"
          fill={`url(#${id("laje")})`}
          stroke="#475569"
          strokeWidth="1.4"
        />
        {/* Capa impermeabilizada / platibanda superior */}
        <rect
          x={HX0 - t - 18}
          y={CY - 28}
          width={HX1 - HX0 + t * 2 + 36}
          height="6"
          rx="1.5"
          fill="#94A3B8"
        />

        {/* 5. Esquadria / Janela em Corte */}
        <g>
          <rect
            x={Math.min(wx, inX)}
            y={y0}
            width={t}
            height={wh}
            fill={`url(#${id("vidro")})`}
            stroke="#1E293B"
            strokeWidth="2.5"
          />
          <line
            x1={Math.min(wx, inX) + t / 2}
            y1={y0}
            x2={Math.min(wx, inX) + t / 2}
            y2={y0 + wh}
            stroke="#0F172A"
            strokeWidth="1.6"
            opacity="0.7"
          />
        </g>

        {/* 6. Beiral / Brise-Soleil Arquitetônico */}
        {reducaoSolarBrise > 0 && (
          <g>
            <rect
              x={dir < 0 ? wx - (12 + reducaoSolarBrise * 0.48) : wx}
              y={y0 - 10}
              width={12 + reducaoSolarBrise * 0.48}
              height="6"
              rx="1.5"
              fill="#1E293B"
            />
            {reducaoSolarBrise >= 45 &&
              [0.2, 0.44, 0.68].map((f) => (
                <line
                  key={f}
                  x1={wx + dir * 4}
                  y1={y0 + wh * f}
                  x2={wx + dir * 24}
                  y2={y0 + wh * f + 7}
                  stroke="#1E293B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              ))}
          </g>
        )}

        {/* Vetores técnicos de fluxo de radiação solar sobre a fachada */}
        {forcaFora > 0.2 && (
          <g className="cb-flux" opacity={clamp(forcaFora * 0.9)}>
            {[0.25, 0.5, 0.75].map((f, i) => {
              const vy = y0 + wh * f;
              const xStart = wx + dir * 34;
              const xEnd = wx + dir * 8;
              return (
                <g key={i} stroke="#D97706" strokeWidth="1.5" fill="none">
                  <line x1={xStart} y1={vy} x2={xEnd} y2={vy} />
                  <polyline
                    points={`${xEnd + dir * 5},${vy - 3.5} ${xEnd},${vy} ${xEnd + dir * 5},${vy + 3.5}`}
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Cota técnica discreta da envoltória abaixo da fundação (clara e leve) */}
        <g transform={`translate(${HX0 - t}, ${FY + 36})`}>
          <line x1="0" y1="0" x2={HX1 - HX0 + t * 2} y2="0" stroke="#64748B" strokeWidth="1" strokeDasharray="3 3" />
          <rect
            x={(HX1 - HX0 + t * 2) / 2 - 128}
            y="-11"
            width="256"
            height="22"
            rx="11"
            fill="#FFFFFF"
            fillOpacity="0.94"
            stroke="#CBD5E1"
            strokeWidth="1"
          />
          <text
            x={(HX1 - HX0 + t * 2) / 2}
            y="3.5"
            textAnchor="middle"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
            fill="#18221F"
          >
            {LABEL_ENVOLTORIA[envoltoria]} · Vidro {Math.round(percentualVidro)}% · Brise {Math.round(reducaoSolarBrise)}%
          </text>
        </g>

        {/* HUD Superior Esquerdo: Horário + Diagnóstico (vidro fosco claro) */}
        <g transform="translate(20, 18)">
          <rect
            width="244"
            height="42"
            rx="12"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="#DCE4DF"
            strokeWidth="1.2"
          />
          <circle cx="20" cy="21" r="4.5" fill={corVerdict} />
          <text
            x="33"
            y="25.5"
            fontSize="13.5"
            fontWeight="700"
            fill="#18221F"
            fontFamily="monospace"
          >
            {horaTxt}
          </text>
          <line x1="86" y1="11" x2="86" y2="31" stroke="#DCE4DF" strokeWidth="1.2" />
          <text
            x="98"
            y="25"
            fontSize="12.5"
            fontWeight="700"
            fill={corVerdict}
            fontFamily="inherit"
          >
            {verdict}
          </text>
        </g>

        {/* HUD Superior Direito: Orientação da Fachada (vidro fosco claro) */}
        <g transform="translate(724, 18)">
          <rect
            width="156"
            height="34"
            rx="10"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="#DCE4DF"
            strokeWidth="1.2"
          />
          <text
            x="78"
            y="21"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fontFamily="monospace"
            fill="#255841"
          >
            FACHADA {NOME_ORIENTACAO[orientacao].toUpperCase()}
          </text>
        </g>
      </svg>
    </div>
  );
}

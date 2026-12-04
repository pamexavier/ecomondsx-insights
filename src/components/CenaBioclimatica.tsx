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

// [hora, topo do céu, horizonte] — paleta atmosférica arquitetônica
const CEU: [number, string, string][] = [
  [5, "#1E293B", "#F2A97E"],
  [7, "#6BA3CE", "#F5E4C8"],
  [12, "#5B9BD0", "#E8F2F8"],
  [17, "#5886B8", "#F4D4B4"],
  [19, "#2E325C", "#E08E79"],
  [21, "#0F172A", "#1E293B"],
  [27, "#0F172A", "#1E293B"],
  [29, "#1E293B", "#F2A97E"],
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
  concreto: "Concreto 12cm",
  ceramica: "Bloco 18cm",
  termica: "Isolada 23cm",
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
      ? "#34D399"
      : calor < 0.5
        ? "#FBBF24"
        : calor < 0.75
          ? "#FB923C"
          : "#F87171";

  const paredeInt = mix("#F4F7F5", "#FBE4CE", calor * 0.85);
  const personX = fachadaEsq ? 548 : 352;
  const acX = fachadaEsq ? HX1 - 88 : HX0 + 14;
  const horaInt = Math.floor(hora);
  const minInt = Math.round((hora - horaInt) * 60);
  const horaTxt = `${String(horaInt).padStart(2, "0")}:${String(minInt).padStart(2, "0")}`;

  // Arco solar pontilhado no céu
  const arcoPath = Array.from({ length: 25 }, (_, i) => {
    const k = i / 24;
    const ax = 95 + k * 710;
    const ay = 392 - Math.sin(k * Math.PI) * 315;
    return `${i === 0 ? "M" : "L"} ${ax.toFixed(1)} ${ay.toFixed(1)}`;
  }).join(" ");

  return (
    <div className="overflow-hidden rounded-t-2xl bg-slate-950">
      <svg
        viewBox="0 0 900 500"
        className="mx-auto block h-auto w-full"
        role="img"
        aria-label={`Corte arquitetônico conceitual da fachada ${NOME_ORIENTACAO[orientacao]} às ${horaTxt}. Indicador visual: ${verdict}.`}
      >
        <style>{`
          .cb-up{animation:cb-up 2.6s ease-in infinite}
          @keyframes cb-up{0%{transform:translateY(8px);opacity:0}30%{opacity:0.95}100%{transform:translateY(-22px);opacity:0}}
          .cb-sd{animation:cb-sd 2.1s ease-in infinite}
          @keyframes cb-sd{0%{transform:translateY(0);opacity:0}25%{opacity:0.85}100%{transform:translateY(18px);opacity:0}}
          .cb-pulse{animation:cb-pulse 3.2s ease-in-out infinite}
          @keyframes cb-pulse{0%,100%{opacity:0.72}50%{opacity:1}}
          @media (prefers-reduced-motion:reduce){.cb-up,.cb-sd,.cb-pulse{animation:none}}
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
            <rect width="10" height="10" fill="#334155" />
            <line x1="0" y1="0" x2="0" y2="10" stroke="#475569" strokeWidth="2" />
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

        {/* Trajetória solar pontilhada de referência */}
        <path
          d={arcoPath}
          fill="none"
          stroke={dia ? "#FFFFFF" : "#94A3B8"}
          strokeOpacity={dia ? "0.38" : "0.18"}
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        {[
          { label: "06h", x: 95, y: 408 },
          { label: "12h", x: 450, y: 62 },
          { label: "18h", x: 805, y: 408 },
        ].map((tick) => (
          <text
            key={tick.label}
            x={tick.x}
            y={tick.y}
            textAnchor="middle"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
            fill={dia ? "#0F172A" : "#CBD5E1"}
            opacity={dia ? "0.55" : "0.45"}
          >
            {tick.label}
          </text>
        ))}

        {/* Sol ou Lua */}
        {dia ? (
          <g transform={`translate(${sunX},${sunY})`}>
            <circle className="cb-pulse" r={72 + intensidadeSolar * 28} fill={`url(#${id("glow")})`} />
            <circle r="24" fill={corSol} stroke="#FFFFFF" strokeWidth="2.5" strokeOpacity="0.65" />
            <circle r="15" fill="#FEF9C3" opacity="0.65" />
          </g>
        ) : (
          <g transform={`translate(${moonX},${moonY})`}>
            <circle r="46" fill="#E2E8F0" opacity="0.1" />
            <circle r="18" fill="#E2E8F0" />
            <circle cx="6" cy="-4" r="14" fill={ceu.topo} opacity="0.55" />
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
          stroke="#1E293B"
          strokeWidth="1.5"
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

          {/* Rodapé e piso de madeira clara */}
          <rect x={HX0} y={FY - 10} width={HX1 - HX0} height="10" fill="#D4C2AB" />
          <line x1={HX0} y1={FY - 10} x2={HX1} y2={FY - 10} stroke="#A8927A" strokeWidth="1.5" />

          {/* Feixe solar entrando pela janela */}
          {raioOk && (
            <g>
              <polygon
                points={`${r1.xi},${r1.yi} ${r1.xe},${r1.ye} ${r2.xe},${r2.ye} ${r2.xi},${r2.yi}`}
                fill="#FDE68A"
                opacity={forcaDentro * 0.52}
                filter={`url(#${id("b4")})`}
              />
              <ellipse
                cx={(r1.xe + r2.xe) / 2}
                cy={FY - 5}
                rx={Math.abs(r2.xe - r1.xe) / 2 + 26}
                ry="6"
                fill="#F59E0B"
                opacity={forcaDentro * 0.5}
                filter={`url(#${id("b4")})`}
              />
            </g>
          )}

          {/* Unidade Split HVAC minimalista */}
          <g>
            <rect
              x={acX}
              y={CY + 14}
              width="74"
              height="20"
              rx="5"
              fill="#FFFFFF"
              stroke="#94A3B8"
              strokeWidth="1.2"
            />
            <line
              x1={acX + 10}
              y1={CY + 28}
              x2={acX + 64}
              y2={CY + 28}
              stroke="#64748B"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle
              cx={acX + 64}
              cy={CY + 20}
              r="2"
              fill={calor > 0.45 ? "#0EA5E9" : "#94A3B8"}
            />
            {calor > 0.45 &&
              [0, 1, 2].map((i) => (
                <path
                  key={i}
                  className="cb-sd"
                  style={{ animationDelay: `${i * 0.55}s` }}
                  d={`M${acX + 18 + i * 18} ${CY + 38} q4 6 0 12 t0 12`}
                  fill="none"
                  stroke="#0EA5E9"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ))}
          </g>

          {/* Mobiliário arquitetônico clean por tipo de cômodo */}
          {tipoComodo === "sala" && (
            <g stroke="#475569" strokeWidth="1.2">
              <rect x="364" y={FY - 56} width="128" height="24" rx="4" fill="#CBD5E1" />
              <rect x="356" y={FY - 36} width="144" height="22" rx="4" fill="#94A3B8" />
              <line x1="364" y1={FY - 14} x2="364" y2={FY - 10} strokeWidth="2.5" />
              <line x1="492" y1={FY - 14} x2="492" y2={FY - 10} strokeWidth="2.5" />
              <rect x="404" y={FY - 88} width="52" height="24" rx="2" fill="#FFFFFF" fillOpacity="0.7" stroke="#94A3B8" />
            </g>
          )}
          {tipoComodo === "quarto" && (
            <g stroke="#475569" strokeWidth="1.2">
              <rect x="354" y={FY - 66} width="10" height="56" rx="2" fill="#64748B" />
              <rect x="364" y={FY - 30} width="154" height="16" rx="2" fill="#E2E8F0" />
              <rect x="364" y={FY - 42} width="148" height="14" rx="3" fill="#FFFFFF" />
              <rect x="368" y={FY - 49} width="28" height="9" rx="4" fill="#CBD5E1" />
              <rect x="436" y={FY - 41} width="78" height="15" rx="2" fill="#4C9A74" fillOpacity="0.45" />
            </g>
          )}
          {tipoComodo === "escritorio" && (
            <g stroke="#475569" strokeWidth="1.2">
              <rect x="362" y={FY - 56} width="140" height="7" rx="1.5" fill="#94A3B8" />
              <line x1="370" y1={FY - 49} x2="370" y2={FY - 10} strokeWidth="2.5" />
              <line x1="494" y1={FY - 49} x2="494" y2={FY - 10} strokeWidth="2.5" />
              <rect x="404" y={FY - 94} width="56" height="32" rx="3" fill="#1E293B" />
              <rect x="429" y={FY - 62} width="6" height="6" fill="#475569" />
            </g>
          )}
          {tipoComodo === "banheiro" && (
            <g stroke="#475569" strokeWidth="1.2">
              <rect x="360" y={FY - 40} width="142" height="30" rx="8" fill="#F8FAFC" />
              <rect x="370" y={FY - 34} width="122" height="18" rx="5" fill="#BAE6FD" fillOpacity="0.7" stroke="none" />
              <path d={`M376 ${FY - 40} v-14 q0 -6 6 -6 h8`} fill="none" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          )}

          {/* Silhueta humana arquitetônica (escala 1,70 m) */}
          <g fill="#334155" opacity="0.78">
            <circle cx={personX} cy={FY - 88} r="8.5" />
            <path
              d={`M${personX - 11} ${FY - 74} Q${personX} ${FY - 78} ${personX + 11} ${FY - 74} L${personX + 9} ${FY - 36} L${personX + 6} ${FY - 10} L${personX + 1.5} ${FY - 10} L${personX} ${FY - 36} L${personX - 1.5} ${FY - 10} L${personX - 6} ${FY - 10} L${personX - 9} ${FY - 36} Z`}
            />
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

        {/* Laje de Cobertura + Platibanda Arquitetônica */}
        <rect
          x={HX0 - t - 18}
          y={CY - 22}
          width={HX1 - HX0 + t * 2 + 36}
          height="22"
          rx="2"
          fill={`url(#${id("laje")})`}
          stroke="#0F172A"
          strokeWidth="1.8"
        />
        {/* Capa impermeabilizada / platibanda superior */}
        <rect
          x={HX0 - t - 18}
          y={CY - 28}
          width={HX1 - HX0 + t * 2 + 36}
          height="6"
          rx="1.5"
          fill="#64748B"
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

        {/* Ondas de radiação térmica sobre a fachada externa */}
        {forcaFora > 0.25 &&
          [0, 1, 2].map((i) => (
            <path
              key={i}
              className="cb-up"
              style={{ animationDelay: `${i * 0.75}s` }}
              transform={`translate(${wx + dir * (16 + i * 13)},${y0 + wh * 0.75})`}
              d="M0 18 C5 11 -5 4 0 -3 S5 -17 0 -24"
              fill="none"
              stroke="#F97316"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity={clamp(forcaFora)}
            />
          ))}

        {/* Cota técnica discreta da envoltória abaixo da fundação */}
        <g transform={`translate(${HX0 - t}, ${FY + 36})`}>
          <line x1="0" y1="0" x2={HX1 - HX0 + t * 2} y2="0" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />
          <rect
            x={(HX1 - HX0 + t * 2) / 2 - 125}
            y="-10"
            width="250"
            height="20"
            rx="10"
            fill="#0F172A"
            fillOpacity="0.82"
          />
          <text
            x={(HX1 - HX0 + t * 2) / 2}
            y="3.5"
            textAnchor="middle"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
            fill="#E2E8F0"
          >
            {LABEL_ENVOLTORIA[envoltoria]} · Vidro {Math.round(percentualVidro)}% · Brise {Math.round(reducaoSolarBrise)}%
          </text>
        </g>

        {/* HUD Superior Esquerdo: Horário + Diagnóstico de Carga */}
        <g transform="translate(20, 18)">
          <rect
            width="244"
            height="42"
            rx="12"
            fill="#0F172A"
            fillOpacity="0.82"
            stroke="#FFFFFF"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <circle cx="20" cy="21" r="4.5" fill={corVerdict} />
          <text
            x="33"
            y="25.5"
            fontSize="13.5"
            fontWeight="700"
            fill="#F8FAFC"
            fontFamily="monospace"
          >
            {horaTxt}
          </text>
          <line x1="86" y1="11" x2="86" y2="31" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1" />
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

        {/* HUD Superior Direito: Orientação da Fachada */}
        <g transform="translate(724, 18)">
          <rect
            width="156"
            height="34"
            rx="10"
            fill="#0F172A"
            fillOpacity="0.76"
            stroke="#FFFFFF"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <text
            x="78"
            y="21"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fontFamily="monospace"
            fill="#A7F3D0"
          >
            FACHADA {NOME_ORIENTACAO[orientacao].toUpperCase()}
          </text>
        </g>
      </svg>
    </div>
  );
}

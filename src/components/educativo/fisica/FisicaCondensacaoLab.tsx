import { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, Droplets, Info, Sparkles, Thermometer } from "lucide-react";

type TipoParedeMofo = "concreto" | "ceramica" | "isolada";

const PAREDES_MOFO: Record<
  TipoParedeMofo,
  { nome: string; espessura: string; u: number; detalhe: string }
> = {
  concreto: {
    nome: "Concreto maciço",
    espessura: "12 cm · U 3,70",
    u: 3.7,
    detalhe: "Ponte térmica severa (pilares/vigas sem isolamento)",
  },
  ceramica: {
    nome: "Bloco cerâmico",
    espessura: "18 cm · U 2,10",
    u: 2.1,
    detalhe: "Alvenaria convencional — alivia, mas ainda condensa em dias frios e úmidos",
  },
  isolada: {
    nome: "Parede + Isolante",
    espessura: "23 cm · U 0,78",
    u: 0.78,
    detalhe: "5 cm de lã mineral/PET ou EPS interno quebram a ponte térmica",
  },
};

/** Fórmula de Magnus-Tetens (ISO 13788) para ponto de orvalho em °C */
function calcularPontoOrvalhoC(tempArC: number, urPct: number): number {
  const rh = Math.max(0.05, Math.min(1, urPct / 100));
  const a = 17.625;
  const b = 243.04;
  const gamma = Math.log(rh) + (a * tempArC) / (b + tempArC);
  return (b * gamma) / (a - gamma);
}

/** Temperatura superficial interna no canto frio (Rsi = 0,25 m²·K/W conforme ISO 13788) */
function calcularTempCantoInternoC(
  tempInternaC: number,
  tempExternaC: number,
  uParede: number,
): number {
  const rTotalCanto = 1 / uParede - 0.13 + 0.25;
  return tempInternaC - (0.25 / rTotalCanto) * (tempInternaC - tempExternaC);
}

export default function FisicaCondensacaoLab() {
  const uid = useId().replace(/:/g, "");
  const [tempExternaC, setTempExternaC] = useState(7);
  const [tempInternaC, setTempInternaC] = useState(19);
  const [umidadePct, setUmidadePct] = useState(80);
  const [parede, setParede] = useState<TipoParedeMofo>("concreto");

  const infoParede = PAREDES_MOFO[parede];
  const orvalhoC = calcularPontoOrvalhoC(tempInternaC, umidadePct);
  const tempCantoC = calcularTempCantoInternoC(tempInternaC, tempExternaC, infoParede.u);
  const margemC = tempCantoC - orvalhoC;

  const estado: "condensa" | "alerta" | "seco" =
    margemC <= 0 ? "condensa" : margemC <= 2.0 ? "alerta" : "seco";

  const statusVisual =
    estado === "condensa"
      ? {
          corBadge: "bg-rose-600 text-white",
          corBox: "border-rose-200 bg-rose-50/75 text-rose-900",
          titulo: "Condensação ativa — a parede está 'suando' e formando mofo",
          detalhe: `O canto frio (${tempCantoC.toFixed(1).replace(".", ",")} °C) está abaixo do ponto de orvalho (${orvalhoC.toFixed(1).replace(".", ",")} °C). O vapor d'água do ar vira água líquida direto na superfície.`,
        }
      : estado === "alerta"
        ? {
            corBadge: "bg-amber-600 text-white",
            corBox: "border-amber-200 bg-amber-50/75 text-amber-950",
            titulo: "Margem curta — risco de mofo atrás de armários e cortinas",
            detalhe: `Ainda sem água escorrendo, mas a margem de +${margemC.toFixed(1).replace(".", ",")} °C é estreita: basta um banho quente ou madrugada mais fria para atingir UR > 80% na superfície.`,
          }
        : {
            corBadge: "bg-[#255841] text-white",
            corBox: "border-[#3A7D5E]/30 bg-[#EEF5EF]/80 text-[#18221F]",
            titulo: "Parede seca e protegida — condensação fisicamente evitada",
            detalhe: `A face interna (${tempCantoC.toFixed(1).replace(".", ",")} °C) está +${margemC.toFixed(1).replace(".", ",")} °C acima do ponto de orvalho (${orvalhoC.toFixed(1).replace(".", ",")} °C).`,
          };

  // Cor da face interna da parede conforme temperatura
  const corFaceInterna =
    tempCantoC <= orvalhoC ? "#3b82f6" : tempCantoC <= orvalhoC + 2 ? "#f59e0b" : "#10b981";

  return (
    <div className="mx-auto w-full max-w-[920px] space-y-4">
      {/* Atalhos rápidos de cenários reais */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#6B7570]">
          Testar cenário pronto:
        </span>
        {[
          {
            label: "Inverno úmido (mofo)",
            apply: () => {
              setTempExternaC(7);
              setTempInternaC(19);
              setUmidadePct(80);
              setParede("concreto");
            },
          },
          {
            label: "Desumidificador (52% UR)",
            apply: () => {
              setTempExternaC(7);
              setTempInternaC(19);
              setUmidadePct(52);
              setParede("concreto");
            },
          },
          {
            label: "Parede isolada (5 cm)",
            apply: () => {
              setTempExternaC(7);
              setTempInternaC(20);
              setUmidadePct(75);
              setParede("isolada");
            },
          },
        ].map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={preset.apply}
            className="rounded-full border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-1 text-[11px] font-semibold text-[#255841] transition-colors hover:border-[#3A7D5E] hover:bg-[#EBF3EE] cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Controles interativos em tempo real */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#18221F]">
            <span>Frio lá fora</span>
            <span className="font-mono font-extrabold text-sky-700">{tempExternaC} °C</span>
          </div>
          <input
            type="range"
            min={2}
            max={20}
            step={1}
            value={tempExternaC}
            onChange={(e) => setTempExternaC(Number(e.currentTarget.value))}
            className="mt-2 w-full accent-[#255841] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#6B7570]">
            <span>2 °C (Serra)</span>
            <span>20 °C (Ameno)</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#18221F]">
            <span>Umidade no quarto</span>
            <span className="font-mono font-extrabold text-[#255841]">{umidadePct}% UR</span>
          </div>
          <input
            type="range"
            min={40}
            max={90}
            step={2}
            value={umidadePct}
            onChange={(e) => setUmidadePct(Number(e.currentTarget.value))}
            className="mt-2 w-full accent-[#255841] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#6B7570]">
            <span>40% (Seco)</span>
            <span>90% (Pós-banho)</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#18221F]">
            <span>Ar interno do quarto</span>
            <span className="font-mono font-extrabold text-[#18221F]">{tempInternaC} °C</span>
          </div>
          <input
            type="range"
            min={16}
            max={24}
            step={1}
            value={tempInternaC}
            onChange={(e) => setTempInternaC(Number(e.currentTarget.value))}
            className="mt-2 w-full accent-[#255841] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#6B7570]">
            <span>16 °C</span>
            <span>24 °C (Aquecido)</span>
          </div>
        </div>
      </div>

      {/* Seletor de Parede */}
      <div
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        role="radiogroup"
        aria-label="Tipo de parede"
      >
        {(Object.keys(PAREDES_MOFO) as TipoParedeMofo[]).map((key) => {
          const item = PAREDES_MOFO[key];
          const ativo = parede === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => setParede(key)}
              className={`rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                ativo
                  ? "border-[#255841] bg-[#255841] text-white shadow-xs"
                  : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{item.nome}</span>
                <span
                  className={`font-mono text-[10px] font-bold ${
                    ativo ? "text-emerald-100" : "text-[#255841]"
                  }`}
                >
                  {item.espessura}
                </span>
              </div>
              <p
                className={`mt-1 text-[10.5px] leading-snug ${
                  ativo ? "text-emerald-50/90" : "text-[#6B7570]"
                }`}
              >
                {item.detalhe}
              </p>
            </button>
          );
        })}
      </div>

      {/* Corte Animado da Parede (SVG ao vivo) */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-gradient-to-b from-[#F8FAFC] to-white p-3 sm:p-4">
        <svg
          viewBox="0 0 720 275"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Corte animado de parede demonstrando temperatura superficial e condensação por ponto de orvalho"
        >
          <defs>
            <filter id={`${uid}-soft`} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
            <filter id={`${uid}-card-shadow`} x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.08" />
            </filter>
            <marker
              id={`${uid}-arr-cold`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#3b82f6" />
            </marker>
            <marker
              id={`${uid}-arr-vapor`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path
                d="M 1 1.5 L 8.5 5 L 1 8.5 z"
                fill={estado === "condensa" ? "#2563eb" : "#0ea5e9"}
              />
            </marker>
            <linearGradient id={`${uid}-ext`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#dbeafe" />
              <stop offset="100%" stopColor="#eff6ff" />
            </linearGradient>
            <linearGradient id={`${uid}-wall`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor={corFaceInterna} />
            </linearGradient>
          </defs>

          {/* Lado externo (frio) */}
          <rect
            x="12"
            y="20"
            width="195"
            height="225"
            rx="14"
            fill={`url(#${uid}-ext)`}
            stroke="#bfdbfe"
          />
          <text
            x="110"
            y="46"
            textAnchor="middle"
            fill="#1d4ed8"
            fontSize="11"
            fontWeight="700"
            fontFamily="monospace"
          >
            RUA (EXTERNO)
          </text>
          <text
            x="110"
            y="76"
            textAnchor="middle"
            fill="#1e3a8a"
            fontSize="26"
            fontWeight="800"
            fontFamily="monospace"
          >
            {tempExternaC} °C
          </text>
          <text x="110" y="98" textAnchor="middle" fill="#3b82f6" fontSize="10.5" fontWeight="600">
            Ar frio puxando calor
          </text>
          {/* Setas de perda de calor saindo pela parede */}
          {[135, 175, 210].map((y, idx) => (
            <path
              key={y}
              d={`M 218 ${y} L 138 ${y}`}
              stroke="#3b82f6"
              strokeWidth={parede === "isolada" ? 1.8 : 3}
              strokeLinecap="round"
              strokeDasharray="8 8"
              markerEnd={`url(#${uid}-arr-cold)`}
              opacity={parede === "isolada" ? 0.35 : 0.88}
            >
              <animate
                attributeName="stroke-dashoffset"
                from="0"
                to="16"
                dur={parede === "isolada" ? "3.2s" : `${1.1 + idx * 0.15}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}

          {/* Corpo da parede em corte */}
          <g transform="translate(225, 20)">
            {/* Camada estrutural */}
            <rect
              x="0"
              y="0"
              width={parede === "concreto" ? 72 : 96}
              height="225"
              rx="6"
              fill={parede === "concreto" ? "#94a3b8" : "#d97706"}
              fillOpacity={parede === "concreto" ? 0.85 : 0.25}
              stroke="#475569"
              strokeWidth="1.5"
            />
            {parede !== "concreto" &&
              [22, 64, 106, 148, 190].map((cy) => (
                <g key={cy}>
                  <rect
                    x="14"
                    y={cy}
                    width="26"
                    height="22"
                    rx="4"
                    fill="#ffffff"
                    stroke="#d97706"
                    strokeWidth="1"
                  />
                  <rect
                    x="54"
                    y={cy}
                    width="26"
                    height="22"
                    rx="4"
                    fill="#ffffff"
                    stroke="#d97706"
                    strokeWidth="1"
                  />
                </g>
              ))}
            {parede === "isolada" && (
              <g>
                <rect
                  x="96"
                  y="0"
                  width="44"
                  height="225"
                  rx="4"
                  fill="#fef08a"
                  stroke="#ca8a04"
                  strokeWidth="1.5"
                />
                <text
                  x="118"
                  y="118"
                  textAnchor="middle"
                  fill="#854d0e"
                  fontSize="10"
                  fontWeight="800"
                  fontFamily="monospace"
                  transform="rotate(-90 118 118)"
                >
                  ISOLANTE 5 cm
                </text>
              </g>
            )}
            {/* Barra de gradiente térmico no topo da parede */}
            <rect
              x="0"
              y="233"
              width={parede === "concreto" ? 72 : parede === "ceramica" ? 96 : 140}
              height="10"
              rx="5"
              fill={`url(#${uid}-wall)`}
            />
          </g>

          {/* Posição X da face interna da parede */}
          {(() => {
            const xFace = parede === "concreto" ? 297 : parede === "ceramica" ? 321 : 365;
            return (
              <g>
                {/* Face interna da parede + gotículas/mofo se condensando */}
                <line
                  x1={xFace}
                  y1="22"
                  x2={xFace}
                  y2="243"
                  stroke={corFaceInterna}
                  strokeWidth="5"
                  strokeLinecap="round"
                />

                {estado === "condensa" && (
                  <g>
                    {/* Manchas de mofo suaves + gotículas escorrendo */}
                    <g filter={`url(#${uid}-soft)`}>
                      <ellipse cx={xFace + 8} cy="55" rx="16" ry="28" fill="#334155" opacity="0.34" />
                      <ellipse
                        cx={xFace + 7}
                        cy="205"
                        rx="14"
                        ry="24"
                        fill="#334155"
                        opacity="0.3"
                      />
                    </g>
                    {[55, 105, 155, 195].map((gy, idx) => (
                      <circle key={gy} cx={xFace + 8} cy={gy} r="4.2" fill="#2563eb" opacity="0.9">
                        <animate
                          attributeName="cy"
                          values={`${gy};${gy + 26};${gy}`}
                          dur={`${1.6 + idx * 0.25}s`}
                          repeatCount="indefinite"
                        />
                      </circle>
                    ))}
                  </g>
                )}

                {/* Ambiente interno (Quarto) */}
                <rect
                  x={xFace + 18}
                  y="20"
                  width={708 - (xFace + 18)}
                  height="225"
                  rx="14"
                  fill={
                    estado === "condensa" ? "#fef2f2" : estado === "alerta" ? "#fffbeb" : "#f0fdf4"
                  }
                  stroke={
                    estado === "condensa" ? "#fecaca" : estado === "alerta" ? "#fde68a" : "#bbf7d0"
                  }
                />

                <text
                  x={xFace + 36}
                  y="46"
                  fill="#18221F"
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  QUARTO (INTERNO) · {tempInternaC} °C · {umidadePct}% UR
                </text>

                {/* Moléculas de vapor d'água indo até a parede */}
                {[82, 128, 174, 212].map((vy, idx) => (
                  <g key={vy}>
                    <path
                      d={`M ${xFace + 185} ${vy} Q ${xFace + 115} ${vy - 12} ${xFace + 30} ${vy}`}
                      fill="none"
                      stroke={estado === "condensa" ? "#2563eb" : "#0ea5e9"}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeDasharray="6 7"
                      markerEnd={`url(#${uid}-arr-vapor)`}
                      opacity={umidadePct / 100}
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="0"
                        to="13"
                        dur={`${1.3 + idx * 0.2}s`}
                        repeatCount="indefinite"
                      />
                    </path>
                  </g>
                ))}

                {/* Cartão numérico flutuante dentro do corte */}
                <g transform={`translate(${xFace + 38}, 74)`} filter={`url(#${uid}-card-shadow)`}>
                  <rect width="265" height="145" rx="12" fill="#ffffff" stroke="#DCE4DF" />
                  <text
                    x="16"
                    y="26"
                    fill="#6B7570"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    FACE INTERNA DO CANTO (ISO 13788)
                  </text>
                  <text
                    x="16"
                    y="54"
                    fill={
                      estado === "condensa"
                        ? "#b91c1c"
                        : estado === "alerta"
                          ? "#b45309"
                          : "#255841"
                    }
                    fontSize="24"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    {tempCantoC.toFixed(1).replace(".", ",")} °C
                  </text>
                  <line x1="16" y1="68" x2="249" y2="68" stroke="#E2EAE3" />
                  <text
                    x="16"
                    y="88"
                    fill="#6B7570"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    PONTO DE ORVALHO (MAGNUS)
                  </text>
                  <text
                    x="16"
                    y="112"
                    fill="#18221F"
                    fontSize="18"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    {orvalhoC.toFixed(1).replace(".", ",")} °C
                  </text>
                  <text
                    x="16"
                    y="133"
                    fill={
                      estado === "condensa"
                        ? "#b91c1c"
                        : estado === "alerta"
                          ? "#b45309"
                          : "#255841"
                    }
                    fontSize="11"
                    fontWeight="700"
                  >
                    {margemC <= 0
                      ? `Déficit de ${Math.abs(margemC).toFixed(1).replace(".", ",")} °C → Condensa!`
                      : `Margem de +${margemC.toFixed(1).replace(".", ",")} °C acima do orvalho`}
                  </text>
                </g>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Diagnóstico dinâmico + 3 KPIs */}
      <div className={`rounded-2xl border p-4 ${statusVisual.corBox}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${statusVisual.corBadge}`}
          >
            {estado === "seco" ? (
              <CheckCircle2 className="size-3" />
            ) : (
              <AlertTriangle className="size-3" />
            )}
            {estado === "condensa" ? "Risco crítico" : estado === "alerta" ? "Atenção" : "Seguro"}
          </span>
          <span className="text-xs font-extrabold">{statusVisual.titulo}</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed opacity-90">{statusVisual.detalhe}</p>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase text-[#6B7570]">
            <Thermometer className="size-3.5 text-sky-600" /> Face interna do canto
          </span>
          <p className="mt-1 font-mono text-base font-extrabold text-[#18221F] tabular-nums">
            {tempCantoC.toFixed(1).replace(".", ",")} °C
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase text-[#6B7570]">
            <Droplets className="size-3.5 text-blue-600" /> Ponto de orvalho (Magnus)
          </span>
          <p className="mt-1 font-mono text-base font-extrabold text-[#18221F] tabular-nums">
            {orvalhoC.toFixed(1).replace(".", ",")} °C
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase text-[#6B7570]">
            <Info className="size-3.5 text-[#255841]" /> Margem térmica
          </span>
          <p
            className={`mt-1 font-mono text-base font-extrabold tabular-nums ${
              estado === "condensa"
                ? "text-rose-700"
                : estado === "alerta"
                  ? "text-amber-700"
                  : "text-[#255841]"
            }`}
          >
            {margemC >= 0
              ? `+${margemC.toFixed(1).replace(".", ",")}`
              : margemC.toFixed(1).replace(".", ",")}{" "}
            °C
          </p>
        </div>
      </div>

      <p className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#6B7570]">
        <span>
          *Modelo didático estacionário (fórmula de Magnus-Tetens e resistência superficial de canto
          Rsi = 0,25 m²·K/W conforme ISO 13788).
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
          <Sparkles className="size-3" /> ISO 13788 · ABNT NBR 15220
        </span>
      </p>
    </div>
  );
}

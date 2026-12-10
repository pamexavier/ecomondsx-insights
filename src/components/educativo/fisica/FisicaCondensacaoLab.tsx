import { useId, useState } from "react";

type TipoParedeMofo = "concreto" | "ceramica" | "isolada";

const PAREDES_MOFO: Record<
  TipoParedeMofo,
  { nome: string; curto: string; espessura: string; u: number; detalhe: string }
> = {
  concreto: {
    nome: "Concreto maciço",
    curto: "Concreto",
    espessura: "12 cm · U 3,70",
    u: 3.7,
    detalhe: "Ponte térmica severa em pilares e vigas sem isolamento.",
  },
  ceramica: {
    nome: "Bloco cerâmico",
    curto: "Bloco 18 cm",
    espessura: "18 cm · U 2,10",
    u: 2.1,
    detalhe: "Alvenaria convencional — ameniza, mas ainda condensa no frio úmido.",
  },
  isolada: {
    nome: "Parede com isolante",
    curto: "Isolada 23 cm",
    espessura: "23 cm · U 0,78",
    u: 0.78,
    detalhe: "5 cm de lã mineral/PET ou EPS interno quebram a ponte térmica.",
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

function fmt(n: number) {
  return n.toFixed(1).replace(".", ",");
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
          corPonto: "bg-[#A84432]",
          corTexto: "text-[#8C3122]",
          corFundo: "border-[#E6C5BC] bg-[#FBF2EF]",
          selo: "Condensação ativa",
          titulo: "A parede está abaixo do ponto de orvalho e tende a mofar.",
          detalhe: `O canto frio (${fmt(tempCantoC)} °C) está ${fmt(Math.abs(margemC))} °C abaixo do orvalho (${fmt(orvalhoC)} °C). O vapor do ar vira água líquida direto na tinta.`,
        }
      : estado === "alerta"
        ? {
            corPonto: "bg-[#C58B2B]",
            corTexto: "text-[#7A5412]",
            corFundo: "border-[#E6D6B5] bg-[#FBF7EC]",
            selo: "Margem estreita",
            titulo: "Sem água visível agora, mas com risco atrás de armários.",
            detalhe: `A folga de +${fmt(margemC)} °C é curta: um banho quente ou madrugada mais fria já leva a superfície acima de 80% UR.`,
          }
        : {
            corPonto: "bg-[#255841]",
            corTexto: "text-[#255841]",
            corFundo: "border-[#C9DDD1] bg-[#EDF5F0]",
            selo: "Superfície seca",
            titulo: "Condensação fisicamente evitada neste cenário.",
            detalhe: `A face interna (${fmt(tempCantoC)} °C) permanece +${fmt(margemC)} °C acima do ponto de orvalho (${fmt(orvalhoC)} °C).`,
          };

  // Cor técnica da superfície interna conforme risco
  const corFaceInterna =
    estado === "condensa" ? "#A84432" : estado === "alerta" ? "#C58B2B" : "#255841";

  // Geometria do corte arquitetônico (viewBox 640 × 248)
  const xParedeIni = 196;
  const wEstrutural = parede === "concreto" ? 76 : 104;
  const wIsolante = parede === "isolada" ? 42 : 0;
  const xFaceInterna = xParedeIni + wEstrutural + wIsolante;

  // Curva de perfil térmico (mapeia temperatura 0..26 °C para Y 206..66)
  const yTemp = (t: number) => {
    const clamped = Math.max(0, Math.min(26, t));
    return 204 - (clamped / 26) * 134;
  };
  const yExt = yTemp(tempExternaC);
  const yFace = yTemp(tempCantoC);
  const yInt = yTemp(tempInternaC);
  const yOrv = yTemp(orvalhoC);
  // Temperatura na interface estrutura/isolante (quando isolada, quase toda a queda fica no isolante)
  const tInterfaceIsolante =
    tempExternaC + (tempCantoC - tempExternaC) * (parede === "isolada" ? 0.24 : 1);
  const yInterface = yTemp(tInterfaceIsolante);

  const pontosCurvaTermica =
    parede === "isolada"
      ? `42,${yExt} ${xParedeIni},${yExt} ${xParedeIni + wEstrutural},${yInterface} ${xFaceInterna},${yFace} ${xFaceInterna + 32},${yInt} 608,${yInt}`
      : `42,${yExt} ${xParedeIni},${yExt} ${xFaceInterna},${yFace} ${xFaceInterna + 32},${yInt} 608,${yInt}`;

  const cenariosProntos = [
    {
      id: "mofo",
      label: "Inverno úmido",
      ativo: tempExternaC === 7 && tempInternaC === 19 && umidadePct === 80 && parede === "concreto",
      apply: () => {
        setTempExternaC(7);
        setTempInternaC(19);
        setUmidadePct(80);
        setParede("concreto");
      },
    },
    {
      id: "desum",
      label: "Com desumidificador",
      ativo: tempExternaC === 7 && tempInternaC === 19 && umidadePct === 52 && parede === "concreto",
      apply: () => {
        setTempExternaC(7);
        setTempInternaC(19);
        setUmidadePct(52);
        setParede("concreto");
      },
    },
    {
      id: "isolada",
      label: "Parede isolada (5 cm)",
      ativo: tempExternaC === 7 && tempInternaC === 20 && umidadePct === 75 && parede === "isolada",
      apply: () => {
        setTempExternaC(7);
        setTempInternaC(20);
        setUmidadePct(75);
        setParede("isolada");
      },
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Atalhos de cenários prontos — compactos e fáceis no toque */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#55635D]">Cenários prontos:</span>
        {cenariosProntos.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={preset.apply}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:!min-h-0 ${
              preset.ativo
                ? "border-[#255841] bg-[#255841] text-white font-semibold"
                : "border-[#DCE2DD] bg-[#F5F6F2] text-[#18221F] hover:border-[#255841] hover:text-[#255841]"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Bancada responsiva: no celular a prancha + leitura aparecem primeiro; no desktop controles à esquerda e prancha à direita */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* PRANCHA INTERATIVA + LEITURA ÚNICA (topo no mobile, direita no desktop) */}
        <div className="order-1 space-y-4 lg:order-2 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-[#DCE2DD] bg-[#FAFBF8]">
            {/* Cabeçalho discreto da prancha */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDE8] px-4 py-2.5 text-xs">
              <span className="font-medium text-[#18221F]">
                Corte da parede — {infoParede.nome}
              </span>
              <span className="font-mono text-[#55635D]">{infoParede.espessura} W/m²K</span>
            </div>

            {/* Corte arquitetônico limpo */}
            <div className="p-2.5 sm:p-4">
              <svg
                viewBox="0 0 640 248"
                className="h-auto w-full select-none"
                role="img"
                aria-label="Corte técnico da parede mostrando o perfil de temperatura, o ponto de orvalho e o risco de condensação na face interna"
              >
                <defs>
                  <pattern
                    id={`${uid}-hatch-iso`}
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <line x1="0" y1="0" x2="0" y2="8" stroke="#C4B69B" strokeWidth="1.5" />
                  </pattern>
                  <pattern
                    id={`${uid}-hatch-conc`}
                    width="12"
                    height="12"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(-35)"
                  >
                    <line x1="0" y1="0" x2="0" y2="12" stroke="#9AA49F" strokeWidth="0.9" />
                  </pattern>
                </defs>

                {/* Zona externa (frio) */}
                <rect
                  x="14"
                  y="36"
                  width={xParedeIni - 22}
                  height="182"
                  rx="8"
                  fill="#EDF3F6"
                  stroke="#C9DAE3"
                  strokeWidth="1"
                />
                <text
                  x="26"
                  y="24"
                  fill="#2E5A72"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  Rua ({tempExternaC} °C)
                </text>

                {/* Zona interna (quarto) */}
                <rect
                  x={xFaceInterna + 10}
                  y="36"
                  width={626 - (xFaceInterna + 10)}
                  height="182"
                  rx="8"
                  fill="#FFFFFF"
                  stroke="#DCE2DD"
                  strokeWidth="1"
                />
                <text
                  x="616"
                  y="24"
                  textAnchor="end"
                  fill="#18221F"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  Quarto ({tempInternaC} °C · {umidadePct}% UR)
                </text>

                {/* Camada estrutural da parede */}
                <g transform={`translate(${xParedeIni}, 36)`}>
                  <rect
                    x="0"
                    y="0"
                    width={wEstrutural}
                    height="182"
                    rx="3"
                    fill={parede === "concreto" ? "#C2C9C5" : "#E6CCB8"}
                    stroke="#6B7570"
                    strokeWidth="1.2"
                  />
                  {parede === "concreto" && (
                    <rect
                      x="0"
                      y="0"
                      width={wEstrutural}
                      height="182"
                      rx="3"
                      fill={`url(#${uid}-hatch-conc)`}
                      opacity="0.55"
                    />
                  )}
                  {parede !== "concreto" &&
                    [16, 52, 88, 124, 154].map((cy, i) => (
                      <g key={cy}>
                        <rect
                          x="14"
                          y={cy}
                          width="30"
                          height={i === 4 ? 16 : 22}
                          rx="2"
                          fill="#FAFBF8"
                          stroke="#B58D70"
                          strokeWidth="1"
                        />
                        <rect
                          x="58"
                          y={cy}
                          width="30"
                          height={i === 4 ? 16 : 22}
                          rx="2"
                          fill="#FAFBF8"
                          stroke="#B58D70"
                          strokeWidth="1"
                        />
                      </g>
                    ))}

                  {/* Camada de isolamento interno (5 cm) */}
                  {parede === "isolada" && (
                    <g>
                      <rect
                        x={wEstrutural}
                        y="0"
                        width={wIsolante}
                        height="182"
                        rx="2"
                        fill="#EFECE4"
                        stroke="#B8A98E"
                        strokeWidth="1.2"
                      />
                      <rect
                        x={wEstrutural}
                        y="0"
                        width={wIsolante}
                        height="182"
                        rx="2"
                        fill={`url(#${uid}-hatch-iso)`}
                        opacity="0.7"
                      />
                      <text
                        x={wEstrutural + wIsolante / 2}
                        y="94"
                        textAnchor="middle"
                        fill="#4A5853"
                        fontSize="10"
                        fontWeight="600"
                        fontFamily="monospace"
                        transform={`rotate(-90 ${wEstrutural + wIsolante / 2} 94)`}
                      >
                        Isolante 5 cm
                      </text>
                    </g>
                  )}
                </g>

                {/* Linha da face interna destacada pela condição térmica */}
                <line
                  x1={xFaceInterna}
                  y1="38"
                  x2={xFaceInterna}
                  y2="216"
                  stroke={corFaceInterna}
                  strokeWidth="4"
                  strokeLinecap="round"
                />

                {/* Indicação visual discreta de condensação na face interna */}
                {estado === "condensa" && (
                  <g>
                    <rect
                      x={xFaceInterna + 2}
                      y="38"
                      width="10"
                      height="178"
                      fill="#A84432"
                      opacity="0.14"
                    />
                    {[62, 102, 142, 180].map((gy) => (
                      <circle
                        key={gy}
                        cx={xFaceInterna + 7}
                        cy={gy}
                        r="3.2"
                        fill="#3E6F8C"
                        opacity="0.88"
                      />
                    ))}
                  </g>
                )}

                {/* Linha horizontal de referência do Ponto de Orvalho */}
                <line
                  x1={xFaceInterna + 14}
                  y1={yOrv}
                  x2="614"
                  y2={yOrv}
                  stroke="#3E6F8C"
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                />
                <text
                  x="612"
                  y={Math.max(52, yOrv - 6)}
                  textAnchor="end"
                  fill="#2E5A72"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  Orvalho {fmt(orvalhoC)} °C
                </text>

                {/* Curva real do perfil de temperatura atravessando a parede */}
                <polyline
                  fill="none"
                  stroke="#18221F"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={pontosCurvaTermica}
                />

                {/* Ponto da temperatura externa */}
                <circle cx="42" cy={yExt} r="4" fill="#2E5A72" stroke="#FFFFFF" strokeWidth="1.5" />
                <text
                  x="42"
                  y={Math.min(208, yExt + 16)}
                  fill="#2E5A72"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  {tempExternaC} °C
                </text>

                {/* Ponto principal: face interna do canto */}
                <circle
                  cx={xFaceInterna}
                  cy={yFace}
                  r="5.5"
                  fill={corFaceInterna}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <g
                  transform={`translate(${Math.min(xFaceInterna + 14, 498)}, ${Math.max(46, Math.min(188, yFace - 14))})`}
                >
                  <rect
                    width="112"
                    height="24"
                    rx="6"
                    fill="#FFFFFF"
                    stroke={corFaceInterna}
                    strokeWidth="1.2"
                  />
                  <text
                    x="56"
                    y="15.5"
                    textAnchor="middle"
                    fill={corFaceInterna}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    Face {fmt(tempCantoC)} °C
                  </text>
                </g>

                {/* Legenda inferior do eixo */}
                <text
                  x={xParedeIni + (wEstrutural + wIsolante) / 2}
                  y="236"
                  textAnchor="middle"
                  fill="#55635D"
                  fontSize="10.5"
                  fontFamily="sans-serif"
                >
                  Perfil térmico na parede
                </text>
              </svg>
            </div>

            {/* Faixa única de leitura técnica (zero repetição!) */}
            <dl className="grid grid-cols-3 divide-x divide-[#EAEDE8] border-t border-[#EAEDE8] bg-white">
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Face interna</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#18221F] sm:text-lg">
                  {fmt(tempCantoC)} °C
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Ponto de orvalho</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#2E5A72] sm:text-lg">
                  {fmt(orvalhoC)} °C
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Margem térmica</dt>
                <dd
                  className={`mt-0.5 font-mono text-base font-semibold tabular-nums sm:text-lg ${statusVisual.corTexto}`}
                >
                  {margemC >= 0 ? `+${fmt(margemC)}` : fmt(margemC)} °C
                </dd>
              </div>
            </dl>
          </div>

          {/* Diagnóstico editorial claro */}
          <div className={`rounded-xl border px-4 py-3.5 ${statusVisual.corFundo}`}>
            <div className="flex items-center gap-2">
              <span className={`size-2 shrink-0 rounded-full ${statusVisual.corPonto}`} />
              <span className={`text-xs font-semibold ${statusVisual.corTexto}`}>
                {statusVisual.selo}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-[#18221F]">{statusVisual.titulo}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#4A5853]">{statusVisual.detalhe}</p>
          </div>
        </div>

        {/* PAINEL DE CONTROLES (abaixo da prancha no mobile, à esquerda no desktop) */}
        <div className="order-2 rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] p-4 sm:p-5 lg:order-1 lg:col-span-5">
          {/* Tipo de parede */}
          <div>
            <p className="text-xs font-semibold text-[#18221F]">Tipo de parede</p>
            <div
              className="mt-2.5 space-y-2"
              role="radiogroup"
              aria-label="Selecionar tipo de parede"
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
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      ativo
                        ? "border-[#255841] bg-[#255841] text-white"
                        : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]/55"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold">{item.nome}</span>
                      <span
                        className={`shrink-0 font-mono text-[11px] ${
                          ativo ? "text-[#DCECE2]" : "text-[#55635D]"
                        }`}
                      >
                        {item.espessura}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 text-xs leading-snug ${
                        ativo ? "text-[#EBF3EE]" : "text-[#55635D]"
                      }`}
                    >
                      {item.detalhe}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders separados por divisórias sutis */}
          <div className="mt-5 divide-y divide-[#DCE2DD] border-t border-[#DCE2DD]">
            <label className="block py-4">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[#18221F]">Temperatura na rua</span>
                <span className="font-mono text-sm font-semibold text-[#2E5A72] tabular-nums">
                  {tempExternaC} °C
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                step={1}
                value={tempExternaC}
                onChange={(e) => setTempExternaC(Number(e.currentTarget.value))}
                className="mt-2.5 h-2 w-full accent-[#255841] cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#55635D]">
                <span>2 °C (serra)</span>
                <span>20 °C (ameno)</span>
              </div>
            </label>

            <label className="block py-4">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[#18221F]">Umidade no quarto</span>
                <span className="font-mono text-sm font-semibold text-[#255841] tabular-nums">
                  {umidadePct}% UR
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={90}
                step={2}
                value={umidadePct}
                onChange={(e) => setUmidadePct(Number(e.currentTarget.value))}
                className="mt-2.5 h-2 w-full accent-[#255841] cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#55635D]">
                <span>40% (seco)</span>
                <span>90% (pós-banho)</span>
              </div>
            </label>

            <label className="block pt-4 pb-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[#18221F]">Ar interno do quarto</span>
                <span className="font-mono text-sm font-semibold text-[#18221F] tabular-nums">
                  {tempInternaC} °C
                </span>
              </div>
              <input
                type="range"
                min={16}
                max={24}
                step={1}
                value={tempInternaC}
                onChange={(e) => setTempInternaC(Number(e.currentTarget.value))}
                className="mt-2.5 h-2 w-full accent-[#255841] cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#55635D]">
                <span>16 °C</span>
                <span>24 °C (aquecido)</span>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Nota normativa enxuta */}
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEDE8] pt-3 text-xs text-[#55635D]">
        <span>
          Modelo didático estacionário com fórmula de Magnus-Tetens e resistência superficial de
          canto Rsi = 0,25 m²·K/W.
        </span>
        <span className="font-mono text-[#255841]">ISO 13788 · ABNT NBR 15220</span>
      </p>
    </div>
  );
}

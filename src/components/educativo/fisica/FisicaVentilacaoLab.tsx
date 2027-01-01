import { useId, useState } from "react";
import { AMBIENTE_VENTILACAO, trocasDeArPorHora } from "@/lib/ventilacaoNatural";

type EstrategiaVentId = "unilateral" | "cruzada" | "chamine";

const ESTRATEGIAS_VENT: Record<
  EstrategiaVentId,
  {
    titulo: string;
    subtitulo: string;
    fatorVelocidade: number;
    alcanceLabel: string;
    estado: "critico" | "bom" | "ideal";
    resumo: string;
    dicaArquitetura: string;
  }
> = {
  unilateral: {
    titulo: "Janela em 1 parede só",
    subtitulo: "Ar entra e não tem por onde sair",
    fatorVelocidade: 0.08,
    alcanceLabel: "Até ~2,5× o pé-direito",
    estado: "critico",
    resumo:
      "Sem abertura de saída, o ar cria um bolsão de pressão dentro do ambiente e trava. A brisa morre perto da janela e o fundo segue abafado.",
    dicaArquitetura:
      "Quando só existe uma fachada externa, prefira janela de duas folhas amplas ou bandeira superior + entrada baixa.",
  },
  cruzada: {
    titulo: "Ventilação cruzada",
    subtitulo: "Pressão (+) de um lado e sucção (−) no outro",
    fatorVelocidade: 0.42,
    alcanceLabel: "Todo o ambiente (até 5× o pé-direito)",
    estado: "ideal",
    resumo:
      "Com aberturas em paredes opostas ou adjacentes, o barlavento (+) empurra o ar e o sotavento (−) suga para fora, renovando todo o volume.",
    dicaArquitetura:
      "Deixar a saída levemente maior que a entrada acelera o fluxo interno (efeito Venturi) e melhora a sensação térmica em até 3 °C.",
  },
  chamine: {
    titulo: "Efeito chaminé (térmico)",
    subtitulo: "Funciona mesmo com vento quase zero",
    fatorVelocidade: 0.24,
    alcanceLabel: "Vertical — extrai ar quente do forro",
    estado: "bom",
    resumo:
      "O ar quente interno é menos denso e sobe naturalmente. Com saída alta (lanternim, claraboia ou bandeira), ele escapa pelo topo e puxa ar fresco por baixo.",
    dicaArquitetura:
      "Ideal para pés-direitos duplos, escadas, coberturas e lotes urbanos onde vizinhos bloqueiam o vento horizontal.",
  },
};

function fmt(n: number) {
  return n.toFixed(1).replace(".", ",");
}

export default function FisicaVentilacaoLab() {
  const uid = useId().replace(/:/g, "");
  const [estrategia, setEstrategia] = useState<EstrategiaVentId>("unilateral");
  const [ventoExternoMs, setVentoExternoMs] = useState(2.0);
  const [deltaTInternoExterno, setDeltaTInternoExterno] = useState(4);

  const cfg = ESTRATEGIAS_VENT[estrategia];

  // Estimativa física didática de velocidade interna e renovações/hora (ACH)
  const velChamineMs = 0.14 * Math.sqrt(Math.max(0.5, deltaTInternoExterno) * 3.0);
  const velInternaMs =
    estrategia === "chamine"
      ? Math.max(velChamineMs, ventoExternoMs * 0.18 + velChamineMs * 0.7)
      : ventoExternoMs * cfg.fatorVelocidade;

  const achEstimado = trocasDeArPorHora(estrategia, ventoExternoMs, deltaTInternoExterno);

  // Alívio fisiológico de sensação térmica pelo movimento do ar (ASHRAE 55 / Givoni)
  const alivioSensacaoC =
    velInternaMs < 0.2 ? 0 : Math.min(3.2, Number((3.6 * (velInternaMs - 0.15)).toFixed(1)));

  const estiloEstado =
    cfg.estado === "critico"
      ? { dot: "bg-[#A84432]", text: "text-[#8C3122]", box: "border-[#E6C5BC] bg-[#FBF2EF]" }
      : cfg.estado === "bom"
        ? { dot: "bg-[#2E5A72]", text: "text-[#2E5A72]", box: "border-[#C9DAE3] bg-[#EDF3F6]" }
        : { dot: "bg-[#255841]", text: "text-[#255841]", box: "border-[#C9DDD1] bg-[#EDF5F0]" };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* PRANCHA AERODINÂMICA + LEITURA ÚNICA (topo no mobile, direita no desktop) */}
        <div className="order-1 space-y-4 lg:order-2 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-[#DCE2DD] bg-[#FAFBF8]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDE8] px-4 py-2.5 text-xs">
              <span className="font-medium text-[#18221F]">
                Corte de ventilação — {cfg.titulo}
              </span>
              <span className="font-mono text-[#55635D]">{cfg.alcanceLabel}</span>
            </div>

            <div className="p-2.5 sm:p-4">
              <svg
                viewBox="0 0 640 248"
                className="h-auto w-full select-none"
                role="img"
                aria-label="Corte arquitetônico demonstrando pressão do vento, sucção e escoamento de ar na ventilação natural"
              >
                <defs>
                  <marker
                    id={`${uid}-arr-cool`}
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#2E5A72" />
                  </marker>
                  <marker
                    id={`${uid}-arr-warm`}
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#C86D51" />
                  </marker>
                </defs>

                {/* Linha de solo */}
                <line x1="24" y1="216" x2="616" y2="216" stroke="#9AA49F" strokeWidth="1.5" />

                {/* Corpo do ambiente em corte */}
                <rect
                  x="136"
                  y="74"
                  width="368"
                  height="142"
                  fill="#FFFFFF"
                  stroke="#18221F"
                  strokeWidth="2.4"
                />

                {/* Cobertura ou Lanternim (Chaminé) */}
                {estrategia === "chamine" ? (
                  <g>
                    <path
                      d="M 124 74 H 396 V 40 H 470 V 74 H 516"
                      fill="none"
                      stroke="#18221F"
                      strokeWidth="2.4"
                    />
                    <rect x="398" y="42" width="70" height="34" fill="#FFFFFF" />
                    <line
                      x1="404"
                      y1="40"
                      x2="464"
                      y2="40"
                      stroke="#C86D51"
                      strokeWidth="3.5"
                      strokeDasharray="6 4"
                    />
                    <text
                      x="434"
                      y="28"
                      textAnchor="middle"
                      fill="#8C3122"
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      Saída alta (ar quente)
                    </text>
                  </g>
                ) : (
                  <rect x="124" y="64" width="392" height="10" rx="2" fill="#D5DDD8" stroke="#18221F" strokeWidth="1.4" />
                )}

                {/* Janela de entrada (esquerda) */}
                <line
                  x1="136"
                  y1={estrategia === "chamine" ? 148 : 118}
                  x2="136"
                  y2={estrategia === "chamine" ? 196 : 178}
                  stroke="#FAFBF8"
                  strokeWidth="5"
                />
                <line
                  x1="136"
                  y1={estrategia === "chamine" ? 148 : 118}
                  x2="136"
                  y2={estrategia === "chamine" ? 196 : 178}
                  stroke="#2E5A72"
                  strokeWidth="2.5"
                  strokeDasharray="4 3"
                />

                {/* Janela de saída (direita — somente na ventilação cruzada) */}
                {estrategia === "cruzada" && (
                  <>
                    <line x1="504" y1="108" x2="504" y2="180" stroke="#FAFBF8" strokeWidth="5" />
                    <line
                      x1="504"
                      y1="108"
                      x2="504"
                      y2="180"
                      stroke="#255841"
                      strokeWidth="2.5"
                      strokeDasharray="4 3"
                    />
                  </>
                )}

                {/* Pressão externa (+) à esquerda */}
                <text
                  x="76"
                  y="112"
                  textAnchor="middle"
                  fill="#2E5A72"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  Brisa {fmt(ventoExternoMs)} m/s
                </text>
                <text
                  x="76"
                  y="128"
                  textAnchor="middle"
                  fill="#55635D"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  Pressão (+)
                </text>

                {/* Setas de entrada do vento */}
                {[0, 1].map((idx) => {
                  const yBase = estrategia === "chamine" ? 164 + idx * 18 : 138 + idx * 22;
                  return (
                    <line
                      key={idx}
                      x1="34"
                      y1={yBase}
                      x2="124"
                      y2={yBase}
                      stroke="#2E5A72"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      markerEnd={`url(#${uid}-arr-cool)`}
                    />
                  );
                })}

                {/* ESCOAMENTO INTERNO POR ESTRATÉGIA */}
                {estrategia === "unilateral" && (
                  <g>
                    {/* Bolsão estagnado quente ao fundo */}
                    <rect
                      x="266"
                      y="86"
                      width="224"
                      height="118"
                      rx="8"
                      fill="#C86D51"
                      opacity="0.12"
                    />
                    <text
                      x="378"
                      y="142"
                      textAnchor="middle"
                      fill="#8C3122"
                      fontSize="11.5"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      Zona estagnada
                    </text>
                    <text
                      x="378"
                      y="159"
                      textAnchor="middle"
                      fill="#8C3122"
                      fontSize="10"
                      fontFamily="sans-serif"
                    >
                      Ar quente e CO₂ retidos sem saída
                    </text>

                    {/* Ar entra curto e retorna pela mesma janela */}
                    <path
                      d="M 146 138 C 218 134, 224 168, 152 172"
                      fill="none"
                      stroke="#2E5A72"
                      strokeWidth="2.4"
                      strokeDasharray="6 4"
                      markerEnd={`url(#${uid}-arr-cool)`}
                    />
                  </g>
                )}

                {estrategia === "cruzada" && (
                  <g>
                    {/* Fluxo contínuo atravessando todo o ambiente */}
                    {[126, 148, 170].map((y, idx) => (
                      <path
                        key={y}
                        d={`M 146 ${y} C 260 ${y - 12 + idx * 6}, 380 ${y + 10 - idx * 5}, 494 ${y - 4}`}
                        fill="none"
                        stroke="#2E5A72"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        markerEnd={`url(#${uid}-arr-cool)`}
                      />
                    ))}
                    {/* Sucção externa à direita */}
                    {[128, 160].map((y) => (
                      <line
                        key={y}
                        x1="516"
                        y1={y}
                        x2="594"
                        y2={y}
                        stroke="#255841"
                        strokeWidth="2.2"
                        strokeDasharray="6 4"
                        markerEnd={`url(#${uid}-arr-cool)`}
                      />
                    ))}
                    <text
                      x="560"
                      y="108"
                      textAnchor="middle"
                      fill="#255841"
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      Sucção (−)
                    </text>
                  </g>
                )}

                {estrategia === "chamine" && (
                  <g>
                    {/* Camada de ar quente acumulando no topo */}
                    <rect
                      x="148"
                      y="82"
                      width="344"
                      height="36"
                      rx="6"
                      fill="#C86D51"
                      opacity="0.14"
                    />
                    <text
                      x="266"
                      y="104"
                      textAnchor="middle"
                      fill="#8C3122"
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      Ar quente sobe (+{deltaTInternoExterno} °C)
                    </text>

                    {/* Ar fresco entra baixo e sobe aquecendo até sair no lanternim */}
                    <path
                      d="M 146 176 C 235 178, 320 174, 418 112 L 424 52"
                      fill="none"
                      stroke="#2E5A72"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      markerEnd={`url(#${uid}-arr-warm)`}
                    />
                    <path
                      d="M 146 162 C 250 156, 360 150, 444 96 L 448 52"
                      fill="none"
                      stroke="#C86D51"
                      strokeWidth="2.4"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                      markerEnd={`url(#${uid}-arr-warm)`}
                    />
                  </g>
                )}

                {/* Legenda inferior */}
                <text
                  x="320"
                  y="236"
                  textAnchor="middle"
                  fill="#55635D"
                  fontSize="10.5"
                  fontFamily="sans-serif"
                >
                  Corte transversal do ambiente (quarto referência ~45 m³)
                </text>
              </svg>
            </div>

            {/* Faixa única de leitura */}
            <dl className="grid grid-cols-3 divide-x divide-[#EAEDE8] border-t border-[#EAEDE8] bg-white">
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Velocidade interna</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#2E5A72] sm:text-lg">
                  {fmt(velInternaMs)} m/s
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Trocas de ar</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#18221F] sm:text-lg">
                  {achEstimado >= 10 ? Math.round(achEstimado) : fmt(achEstimado)} por hora
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Alívio na pele</dt>
                <dd
                  className={`mt-0.5 font-mono text-base font-semibold tabular-nums sm:text-lg ${
                    alivioSensacaoC >= 1.2 ? "text-[#255841]" : "text-[#55635D]"
                  }`}
                >
                  {alivioSensacaoC > 0 ? `−${fmt(alivioSensacaoC)} °C` : "0,0 °C"}
                </dd>
              </div>
            </dl>
          </div>

          {/* Diagnóstico editorial + dica de arquitetura */}
          <div className={`rounded-xl border px-4 py-3.5 ${estiloEstado.box}`}>
            <div className="flex items-center gap-2">
              <span className={`size-2 shrink-0 rounded-full ${estiloEstado.dot}`} />
              <span className={`text-xs font-semibold ${estiloEstado.text}`}>{cfg.titulo}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#18221F]">{cfg.resumo}</p>
            <p className="mt-2 border-t border-black/8 pt-2 text-xs leading-relaxed text-[#4A5853]">
              <strong className="text-[#18221F]">Em projeto:</strong> {cfg.dicaArquitetura}
            </p>
          </div>
        </div>

        {/* CONTROLES (abaixo no mobile, esquerda no desktop) */}
        <div className="order-2 rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] p-4 sm:p-5 lg:order-1 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold text-[#18221F]">Estratégia de aberturas</p>
            <div
              className="mt-2.5 space-y-2"
              role="radiogroup"
              aria-label="Selecionar tipo de ventilação natural"
            >
              {(Object.keys(ESTRATEGIAS_VENT) as EstrategiaVentId[]).map((id) => {
                const item = ESTRATEGIAS_VENT[id];
                const ativo = estrategia === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => setEstrategia(id)}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      ativo
                        ? "border-[#255841] bg-[#255841] text-white"
                        : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]/55"
                    }`}
                  >
                    <span className="block text-xs font-semibold">{item.titulo}</span>
                    <span
                      className={`mt-0.5 block text-xs leading-snug ${
                        ativo ? "text-[#EBF3EE]" : "text-[#55635D]"
                      }`}
                    >
                      {item.subtitulo}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 divide-y divide-[#DCE2DD] border-t border-[#DCE2DD]">
            <label className="block py-4">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[#18221F]">Brisa externa (vento)</span>
                <span className="font-mono text-sm font-semibold text-[#2E5A72] tabular-nums">
                  {fmt(ventoExternoMs)} m/s
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={4.0}
                step={0.1}
                value={ventoExternoMs}
                onChange={(e) => setVentoExternoMs(Number(e.currentTarget.value))}
                className="mt-2.5 h-2 w-full accent-[#255841] cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#55635D]">
                <span>0,3 m/s (calmo)</span>
                <span>4,0 m/s (brisa forte)</span>
              </div>
            </label>

            <label className="block pt-4 pb-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[#18221F]">Diferença de calor (int. − ext.)</span>
                <span className="font-mono text-sm font-semibold text-[#C86D51] tabular-nums">
                  +{deltaTInternoExterno} °C
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={deltaTInternoExterno}
                onChange={(e) => setDeltaTInternoExterno(Number(e.currentTarget.value))}
                className="mt-2.5 h-2 w-full accent-[#255841] cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#55635D]">
                <span>+1 °C (quase igual)</span>
                <span>+8 °C (forro quente)</span>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Nota normativa */}
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEDE8] pt-3 text-xs text-[#55635D]">
        <span>
          Estimativa para janelas abertas: quarto de {AMBIENTE_VENTILACAO.volumeM3} m³, {fmt(AMBIENTE_VENTILACAO.areaAberturaM2)} m²
          livres em cada abertura e casa com vizinhos. Na chaminé, conta só a diferença de calor. Alívio na pele: Givoni.
        </span>
        <span className="font-mono text-[#255841]">BS 5925 · CIBSE AM10 · ASHRAE 55</span>
      </p>
    </div>
  );
}

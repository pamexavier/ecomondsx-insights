import { useId, useState } from "react";
import { ArrowUpRight, Sparkles, Thermometer, Wind } from "lucide-react";

type EstrategiaVentId = "unilateral" | "cruzada" | "chamine";

const ESTRATEGIAS_VENT: Record<
  EstrategiaVentId,
  {
    ordem: string;
    titulo: string;
    subtitulo: string;
    fatorVelocidade: number;
    alcanceLabel: string;
    resumo: string;
    dicaArquitetura: string;
    corBadge: string;
  }
> = {
  unilateral: {
    ordem: "01",
    titulo: "Janela em 1 parede só",
    subtitulo: "Ar bate e não tem por onde sair",
    fatorVelocidade: 0.08,
    alcanceLabel: "~1,5× a altura da janela",
    resumo:
      "Sem abertura de saída, o ar entra, cria um 'bolsão de pressão' dentro do quarto e trava. O vento morre logo perto da janela e o fundo do ambiente segue abafado e com CO₂ alto.",
    dicaArquitetura:
      "Quando só existe uma fachada externa, prefira janela de 2 folhas amplas ou bandeira superior + entrada baixa para estimular circulação por diferença de altura.",
    corBadge: "bg-rose-600 text-white",
  },
  cruzada: {
    ordem: "02",
    titulo: "Ventilação cruzada",
    subtitulo: "Pressão (+) de um lado · Sucção (−) no outro",
    fatorVelocidade: 0.42,
    alcanceLabel: "Todo o ambiente (até 5× altura)",
    resumo:
      "Com aberturas em paredes opostas ou adjacentes, o vento empurra o ar pelo barlavento (+) e a zona de baixa pressão no sotavento (−) puxa o ar para fora — renovando todo o volume rapidamente.",
    dicaArquitetura:
      "Abrir a saída levemente maior que a entrada acelera o fluxo interno (efeito Venturi) e pode melhorar a sensação térmica em ~2 a 3 °C na pele.",
    corBadge: "bg-[#255841] text-white",
  },
  chamine: {
    ordem: "03",
    titulo: "Efeito chaminé (térmico)",
    subtitulo: "Funciona até sem vento na rua",
    fatorVelocidade: 0.24,
    alcanceLabel: "Vertical · extrai ar quente do forro",
    resumo:
      "Mesmo com vento quase zero lá fora, o ar quente interno é menos denso e sobe naturalmente. Se houver saída alta (claraboia, lanternim ou janela alta), o ar quente escapa pelo topo e suga ar fresco por baixo.",
    dicaArquitetura:
      "Excelente para pés-direitos duplos, escadas, coberturas e casas em áreas urbanas densas onde prédios vizinhos bloqueiam o vento horizontal.",
    corBadge: "bg-sky-700 text-white",
  },
};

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

  // ACH ilustrativo (quarto ~45 m³, abertura útil ~0,6 m²)
  const achEstimado =
    estrategia === "unilateral"
      ? Math.max(0.4, Number((0.4 + ventoExternoMs * 0.35).toFixed(1)))
      : estrategia === "cruzada"
        ? Number((1.2 + ventoExternoMs * 2.8).toFixed(1))
        : Number((1.4 + velChamineMs * 5.2 + ventoExternoMs * 0.6).toFixed(1));

  // Alívio fisiológico de sensação térmica pelo movimento do ar (ASHRAE 55 / Givoni)
  const alivioSensacaoC =
    velInternaMs < 0.2 ? 0 : Math.min(3.2, Number((3.6 * (velInternaMs - 0.15)).toFixed(1)));

  const durFluxo = `${Math.max(0.7, 2.2 - velInternaMs * 1.1).toFixed(2)}s`;

  return (
    <div className="mx-auto w-full max-w-[920px] space-y-4">
      {/* Seletor das 3 estratégias */}
      <div
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        role="radiogroup"
        aria-label="Tipo de ventilação natural"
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
              className={`rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                ativo
                  ? "border-[#255841] bg-[#255841] text-white shadow-xs"
                  : "border-[#DCE4DF] bg-[#F7FAF8] text-[#18221F] hover:border-[#3A7D5E]/50"
              }`}
            >
              <span
                className={`block font-mono text-[9.5px] font-bold ${
                  ativo ? "text-emerald-200" : "text-[#255841]"
                }`}
              >
                {item.ordem} · {item.titulo}
              </span>
              <span
                className={`mt-0.5 block text-[11px] leading-snug ${
                  ativo ? "text-emerald-50/90" : "text-[#6B7570]"
                }`}
              >
                {item.subtitulo}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sliders: Vento externo + Diferença térmica */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#18221F]">
            <span>Brisa lá fora (vento externo)</span>
            <span className="font-mono font-extrabold text-sky-700">
              {ventoExternoMs.toFixed(1).replace(".", ",")} m/s
            </span>
          </div>
          <input
            type="range"
            min={0.3}
            max={4.0}
            step={0.1}
            value={ventoExternoMs}
            onChange={(e) => setVentoExternoMs(Number(e.currentTarget.value))}
            className="mt-2 w-full accent-[#255841] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#6B7570]">
            <span>0,3 m/s (Quase parado)</span>
            <span>4,0 m/s (Brisa forte)</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#18221F]">
            <span>Diferença de calor (Interno − Externo)</span>
            <span className="font-mono font-extrabold text-amber-700">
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
            className="mt-2 w-full accent-[#255841] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#6B7570]">
            <span>+1 °C (Quase igual)</span>
            <span>+8 °C (Forro quente / noite fresca)</span>
          </div>
        </div>
      </div>

      {/* Corte Aerodinâmico Animado (SVG) */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-gradient-to-b from-[#F0F9FF] via-white to-[#F7FAF8] p-3 sm:p-4">
        <svg
          viewBox="0 0 740 280"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Corte arquitetônico animado mostrando pressão do vento e fluxo de ventilação natural"
        >
          <defs>
            <filter id={`${uid}-warm-blur`} x="-15%" y="-20%" width="130%" height="140%">
              <feGaussianBlur stdDeviation="10" />
            </filter>
            <marker
              id={`${uid}-arr-air`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.2"
              markerHeight="5.2"
              orient="auto"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#0ea5e9" />
            </marker>
            <marker
              id={`${uid}-arr-warm`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.2"
              markerHeight="5.2"
              orient="auto"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#f97316" />
            </marker>
          </defs>
          {/* Solo */}
          <line x1="24" y1="242" x2="716" y2="242" stroke="#94a3b8" strokeWidth="2" />

          {/* Corpo da sala em corte */}
          <rect
            x="165"
            y="78"
            width="410"
            height="164"
            fill="#ffffff"
            stroke="#1e293b"
            strokeWidth="3"
          />
          {/* Laje/cobertura */}
          {estrategia === "chamine" ? (
            <g>
              {/* Lanternim / saída alta no teto */}
              <polygon
                points="150,78 445,78 445,42 535,42 535,78 590,78 590,66 150,66"
                fill="#255841"
                opacity="0.15"
              />
              <path
                d="M 155 78 H 450 V 44 H 530 V 78 H 585"
                fill="none"
                stroke="#1e293b"
                strokeWidth="3"
              />
              <line
                x1="458"
                y1="44"
                x2="522"
                y2="44"
                stroke="#ef4444"
                strokeWidth="4"
                strokeDasharray="6 4"
              />
              <text
                x="490"
                y="34"
                textAnchor="middle"
                fill="#dc2626"
                fontSize="10"
                fontWeight="800"
                fontFamily="monospace"
              >
                SAÍDA ALTA (AR QUENTE SOBE)
              </text>
            </g>
          ) : (
            <rect x="150" y="68" width="440" height="12" rx="3" fill="#334155" />
          )}

          {/* Janela de entrada (Esquerda) */}
          <rect x="161" y="138" width="8" height="62" fill="#38bdf8" />
          <g transform="translate(80, 128)">
            <circle cx="28" cy="40" r="16" fill="#0284c7" opacity="0.16" />
            <text
              x="28"
              y="45"
              textAnchor="middle"
              fill="#0369a1"
              fontSize="16"
              fontWeight="900"
              fontFamily="monospace"
            >
              +
            </text>
            <text
              x="28"
              y="68"
              textAnchor="middle"
              fill="#0369a1"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              PRESSÃO
            </text>
          </g>

          {/* Janela de saída (Direita — apenas na Cruzada) */}
          {estrategia === "cruzada" ? (
            <g>
              <rect x="571" y="128" width="8" height="72" fill="#10b981" />
              <g transform="translate(604, 128)">
                <circle cx="28" cy="40" r="16" fill="#059669" opacity="0.16" />
                <text
                  x="28"
                  y="45"
                  textAnchor="middle"
                  fill="#047857"
                  fontSize="18"
                  fontWeight="900"
                  fontFamily="monospace"
                >
                  −
                </text>
                <text
                  x="28"
                  y="68"
                  textAnchor="middle"
                  fill="#047857"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  SUCÇÃO
                </text>
              </g>
            </g>
          ) : (
            <text
              x="590"
              y="168"
              fill="#94a3b8"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              PAREDE FECHADA
            </text>
          )}

          {/* Linhas de fluxo de ar animadas */}
          {estrategia === "unilateral" && (
            <g>
              {/* Bolsão estagnado no fundo da sala */}
              <rect x="360" y="90" width="205" height="142" rx="12" fill="#fee2e2" opacity="0.55" />
              <text
                x="462"
                y="156"
                textAnchor="middle"
                fill="#b91c1c"
                fontSize="11"
                fontWeight="800"
                fontFamily="monospace"
              >
                ZONA ESTAGNADA
              </text>
              <text
                x="462"
                y="174"
                textAnchor="middle"
                fill="#dc2626"
                fontSize="10"
                fontWeight="600"
              >
                Ar sem saída · CO₂ e calor presos
              </text>
              {/* Ar bate e volta perto da janela */}
              <path
                d="M 40 168 L 265 168 C 315 168, 315 126, 255 126 L 185 134"
                fill="none"
                stroke="#0284c7"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="10 10"
                markerEnd={`url(#${uid}-arr-air)`}
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="20"
                  to="0"
                  dur="1.7s"
                  repeatCount="indefinite"
                />
              </path>
            </g>
          )}

          {estrategia === "cruzada" && (
            <g>
              {[148, 170, 192].map((y, idx) => (
                <path
                  key={y}
                  d={`M 36 ${y} C 180 ${y - 8}, 340 ${y + 10}, 520 ${y - 6} L 690 ${y - 8}`}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeDasharray="12 10"
                  markerEnd={`url(#${uid}-arr-air)`}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="22"
                    to="0"
                    dur={durFluxo}
                    begin={`${idx * 0.12}s`}
                    repeatCount="indefinite"
                  />
                </path>
              ))}
              <g transform="translate(262, 102)">
                <rect width="218" height="30" rx="15" fill="#14532d" fillOpacity="0.9" />
                <text
                  x="109"
                  y="19"
                  textAnchor="middle"
                  fill="#ecfdf5"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  FLUXO CONTÍNUO · {achEstimado} ACH
                </text>
              </g>
            </g>
          )}

          {estrategia === "chamine" && (
            <g>
              {/* Camada de ar quente no topo */}
              <rect
                x="172"
                y="84"
                width="396"
                height="44"
                fill="#fb923c"
                opacity="0.32"
                filter={`url(#${uid}-warm-blur)`}
              />
              {/* Ar fresco entrando por baixo, aquecendo e subindo pelo lanternim */}
              {[155, 185].map((y, idx) => (
                <path
                  key={y}
                  d={`M 45 ${y} C 190 ${y}, 340 ${y + 10}, 435 135 C 475 112, 488 85, 490 22`}
                  fill="none"
                  stroke={idx === 0 ? "#0284c7" : "#f97316"}
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeDasharray="12 10"
                  markerEnd={`url(#${uid}-${idx === 0 ? "arr-air" : "arr-warm"})`}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="22"
                    to="0"
                    dur={durFluxo}
                    begin={`${idx * 0.2}s`}
                    repeatCount="indefinite"
                  />
                </path>
              ))}
              <text
                x="275"
                y="109"
                fill="#c2410c"
                fontSize="10"
                fontWeight="800"
                fontFamily="monospace"
              >
                AR QUENTE MENOS DENSO SOBE
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* 3 KPIs físicos */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase text-[#6B7570]">
            <Wind className="size-3.5 text-sky-600" /> Velocidade do ar dentro
          </span>
          <p className="mt-1 font-mono text-base font-extrabold text-[#18221F] tabular-nums">
            {velInternaMs.toFixed(2).replace(".", ",")} m/s
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#52605B]">Alcance: {cfg.alcanceLabel}</p>
        </div>

        <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase text-[#6B7570]">
            <ArrowUpRight className="size-3.5 text-[#255841]" /> Renovação estimada
          </span>
          <p className="mt-1 font-mono text-base font-extrabold text-[#255841] tabular-nums">
            ~{achEstimado} trocas/h
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#52605B]">
            {achEstimado < 1.2 ? "Insuficiente p/ diluir CO₂" : "Excelente diluição de CO₂ e calor"}
          </p>
        </div>

        <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase text-[#6B7570]">
            <Thermometer className="size-3.5 text-amber-600" /> Alívio na sensação térmica
          </span>
          <p className="mt-1 font-mono text-base font-extrabold text-[#18221F] tabular-nums">
            {alivioSensacaoC > 0
              ? `−${alivioSensacaoC.toFixed(1).replace(".", ",")} °C`
              : "0 °C (parado)"}
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#52605B]">Resfriamento fisiológico na pele</p>
        </div>
      </div>

      {/* Explicação prática */}
      <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${cfg.corBadge}`}
          >
            {cfg.titulo}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[#2E3532]">{cfg.resumo}</p>
        <p className="text-xs leading-relaxed text-[#52605B]">
          <strong className="text-[#255841]">Dica de projeto:</strong> {cfg.dicaArquitetura}
        </p>
      </div>

      <p className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#6B7570]">
        <span>
          *Modelo didático simplificado (escoamento por diferencial de pressão e empuxo térmico ΔP ∝
          Δh·ΔT). Em obras reais, o entorno urbano altera a direção e velocidade do vento.
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
          <Sparkles className="size-3" /> ABNT NBR 15220 · ASHRAE 55
        </span>
      </p>
    </div>
  );
}

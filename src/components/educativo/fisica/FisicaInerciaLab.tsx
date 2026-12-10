import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

type CorFachada = "branca" | "terracota" | "grafite";

const CORES_FACHADA: Record<
  CorFachada,
  { nome: string; alpha: number; hex: string; texto: string }
> = {
  branca: { nome: "Branca", alpha: 0.2, hex: "#EFECE4", texto: "α 0,20 · reflete 80% do sol" },
  terracota: { nome: "Terracota", alpha: 0.55, hex: "#C86D51", texto: "α 0,55 · absorção média" },
  grafite: { nome: "Grafite", alpha: 0.85, hex: "#39423E", texto: "α 0,85 · absorve 85% do sol" },
};

/** Ciclo diurno de temperatura externa (verão: mín 21 °C às 5h, máx 33 °C às 15h) */
function tempExternaHora(hora: number): number {
  return 27 + 6 * Math.sin(((hora - 9) * Math.PI) / 12);
}

/** Irradiância vertical em fachada Oeste (W/m², pico ~680 W/m² às 16h) */
function irradianciaOesteHora(hora: number): number {
  if (hora < 12 || hora > 18.5) return 0;
  return 680 * Math.sin(((hora - 12) / 6.5) * Math.PI);
}

/** Temperatura sol-ar na face externa da parede (h_ext = 25 W/m²·K) */
function tempSolAr(hora: number, alpha: number): number {
  return tempExternaHora(hora) + (alpha * irradianciaOesteHora(hora)) / 25;
}

/** Estimativa didática da face interna com atraso térmico φ e amortecimento μ (NBR 15220-2) */
function tempFaceInterna(
  hora: number,
  alpha: number,
  atrasoH: number,
  amortecimento: number,
): number {
  const hRef = (((hora - atrasoH) % 24) + 24) % 24;
  let soma = 0;
  for (let h = 0; h < 24; h++) soma += tempSolAr(h, alpha);
  const mediaSolAr = soma / 24;
  const oscilacao = tempSolAr(hRef, alpha) - mediaSolAr;
  return 23.2 + (mediaSolAr - 23.2) * (amortecimento * 0.72) + oscilacao * amortecimento;
}

const SISTEMAS_PAREDE = [
  {
    id: "concreto",
    nome: "Concreto 12 cm",
    u: "U 3,70",
    atrasoH: 3.3,
    amortecimento: 0.52,
    cor: "#A84432",
    resumo: "Aquece rápido e devolve o pico de calor justamente entre 19h e 22h.",
  },
  {
    id: "ceramica",
    nome: "Bloco 18 cm",
    u: "U 2,10",
    atrasoH: 4.8,
    amortecimento: 0.31,
    cor: "#C58B2B",
    resumo: "Câmaras de ar no tijolo amortecem e atrasam parte da onda de calor.",
  },
  {
    id: "isolada",
    nome: "Isolada 23 cm",
    u: "U 0,78",
    atrasoH: 7.5,
    amortecimento: 0.1,
    cor: "#255841",
    resumo: "Amortecimento acima de 85%: face interna permanece fresca dia e noite.",
  },
] as const;

function fmt(n: number) {
  return n.toFixed(1).replace(".", ",");
}

export default function FisicaInerciaLab() {
  const [hora, setHora] = useState(22);
  const [cor, setCor] = useState<CorFachada>("grafite");
  const [animando, setAnimando] = useState(false);

  useEffect(() => {
    if (!animando) return;
    const id = window.setInterval(() => {
      setHora((prev) => (prev >= 23 ? 6 : prev + 1));
    }, 650);
    return () => window.clearInterval(id);
  }, [animando]);

  const corAtual = CORES_FACHADA[cor];
  const tExt = tempExternaHora(hora);
  const tExtSup = tempSolAr(hora, corAtual.alpha);
  const ehNoite = hora >= 19 || hora < 6;

  const tConcreto = tempFaceInterna(hora, corAtual.alpha, 3.3, 0.52);
  const tCeramica = tempFaceInterna(hora, corAtual.alpha, 4.8, 0.31);
  const tIsolada = tempFaceInterna(hora, corAtual.alpha, 7.5, 0.1);
  const difConcretoIsolada = tConcreto - tIsolada;

  // Coordenadas do gráfico (viewBox 640 × 210)
  const horasEixo = Array.from({ length: 18 }, (_, i) => i + 6);
  const xForHora = (h: number) => 46 + ((h - 6) / 17) * 568;
  const yForTemp = (t: number) => 172 - ((Math.max(20, Math.min(58, t)) - 20) / 38) * 144;

  const polylineFor = (fn: (h: number) => number) =>
    horasEixo.map((h) => `${xForHora(h).toFixed(1)},${yForTemp(fn(h)).toFixed(1)}`).join(" ");

  const horariosAtalho = [
    { h: 9, label: "09h Manhã" },
    { h: 16, label: "16h Pico Oeste" },
    { h: 19, label: "19h Entardecer" },
    { h: 22, label: "22h Dormir" },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Atalhos rápidos de horário */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#55635D]">Momento do dia:</span>
        {horariosAtalho.map((opt) => (
          <button
            key={opt.h}
            type="button"
            onClick={() => {
              setAnimando(false);
              setHora(opt.h);
            }}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:!min-h-0 ${
              hora === opt.h
                ? "border-[#255841] bg-[#255841] text-white font-semibold"
                : "border-[#DCE2DD] bg-[#F5F6F2] text-[#18221F] hover:border-[#255841] hover:text-[#255841]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Bancada responsiva */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* PRANCHA DE CURVA TÉRMICA + LEITURA ÚNICA (topo no mobile, direita no desktop) */}
        <div className="order-1 space-y-4 lg:order-2 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-[#DCE2DD] bg-[#FAFBF8]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDE8] px-4 py-2.5 text-xs">
              <span className="font-medium text-[#18221F]">
                Onda de calor na fachada Oeste (06h às 23h)
              </span>
              <span className="font-mono text-[#55635D]">
                {String(hora).padStart(2, "0")}:00 · {ehNoite ? "Noite" : "Dia"}
              </span>
            </div>

            <div className="p-2.5 sm:p-4">
              {/* Legenda compacta */}
              <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-[#55635D]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-3.5 border-t border-dashed border-[#7A8883]" />
                  Sol-ar externo
                </span>
                {SISTEMAS_PAREDE.map((p) => (
                  <span key={p.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block size-2 rounded-full"
                      style={{ backgroundColor: p.cor }}
                    />
                    {p.nome}
                  </span>
                ))}
              </div>

              <svg
                viewBox="0 0 640 210"
                className="h-auto w-full select-none"
                role="img"
                aria-label="Curvas de temperatura da fachada externa e da face interna de três tipos de parede ao longo do dia"
              >
                {/* Faixa noturna sóbria (19h–23h) */}
                <rect
                  x={xForHora(19)}
                  y="24"
                  width={xForHora(23) - xForHora(19)}
                  height="148"
                  fill="#EFECE4"
                  opacity="0.7"
                />
                <text
                  x={xForHora(21)}
                  y="39"
                  textAnchor="middle"
                  fill="#55635D"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  Período noturno
                </text>

                {/* Grades horizontais */}
                {[25, 35, 45, 55].map((t) => (
                  <g key={t}>
                    <line
                      x1="44"
                      y1={yForTemp(t)}
                      x2="616"
                      y2={yForTemp(t)}
                      stroke="#E2E8E3"
                      strokeDasharray="3 3"
                    />
                    <text
                      x="38"
                      y={yForTemp(t) + 3.5}
                      textAnchor="end"
                      fill="#55635D"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {t}°
                    </text>
                  </g>
                ))}

                {/* Curva externa sol-ar */}
                <polyline
                  fill="none"
                  stroke="#8A9690"
                  strokeWidth="1.8"
                  strokeDasharray="5 4"
                  points={polylineFor((h) => tempSolAr(h, corAtual.alpha))}
                />

                {/* Curvas das 3 paredes internas */}
                {SISTEMAS_PAREDE.map((p) => (
                  <polyline
                    key={p.id}
                    fill="none"
                    stroke={p.cor}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    points={polylineFor((h) =>
                      tempFaceInterna(h, corAtual.alpha, p.atrasoH, p.amortecimento),
                    )}
                  />
                ))}

                {/* Marcador do horário selecionado */}
                <line
                  x1={xForHora(hora)}
                  y1="24"
                  x2={xForHora(hora)}
                  y2="174"
                  stroke="#18221F"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                />

                {SISTEMAS_PAREDE.map((p) => {
                  const val = tempFaceInterna(hora, corAtual.alpha, p.atrasoH, p.amortecimento);
                  return (
                    <circle
                      key={p.id}
                      cx={xForHora(hora)}
                      cy={yForTemp(val)}
                      r="4.8"
                      fill={p.cor}
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                    />
                  );
                })}

                {/* Eixo de horas */}
                {[6, 9, 12, 16, 19, 22].map((h) => (
                  <text
                    key={h}
                    x={xForHora(h)}
                    y="194"
                    textAnchor="middle"
                    fill={h === hora ? "#18221F" : "#55635D"}
                    fontSize="10.5"
                    fontWeight={h === hora ? "700" : "500"}
                    fontFamily="monospace"
                  >
                    {h}h
                  </text>
                ))}
              </svg>
            </div>

            {/* Faixa única de leitura comparativa no horário ativo */}
            <dl className="grid grid-cols-3 divide-x divide-[#EAEDE8] border-t border-[#EAEDE8] bg-white">
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Concreto 12 cm</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#A84432] sm:text-lg">
                  {fmt(tConcreto)} °C
                </dd>
                <span className="font-mono text-[10.5px] text-[#55635D]">φ 3,3h</span>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Bloco 18 cm</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#9A6A1B] sm:text-lg">
                  {fmt(tCeramica)} °C
                </dd>
                <span className="font-mono text-[10.5px] text-[#55635D]">φ 4,8h</span>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Isolada 23 cm</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#255841] sm:text-lg">
                  {fmt(tIsolada)} °C
                </dd>
                <span className="font-mono text-[10.5px] text-[#55635D]">φ 7,5h</span>
              </div>
            </dl>
          </div>

          {/* Leitura editorial do momento */}
          <div className="rounded-xl border border-[#DCE2DD] bg-[#EFECE4] px-4 py-3.5">
            <p className="text-sm font-medium text-[#18221F]">
              Às {String(hora).padStart(2, "0")}h, a parede de concreto está{" "}
              <span className="font-mono font-semibold text-[#A84432]">
                +{fmt(Math.max(0, difConcretoIsolada))} °C
              </span>{" "}
              mais quente que a isolada.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#4A5853]">
              Ar na rua: <strong className="text-[#18221F]">{fmt(tExt)} °C</strong>. Superfície
              externa (sol-ar) com fachada {corAtual.nome.toLowerCase()}:{" "}
              <strong className="text-[#18221F]">{fmt(tExtSup)} °C</strong>.{" "}
              {ehNoite
                ? "Mesmo sem sol agora, o calor estocado à tarde atravessa o concreto e irradia para o quarto."
                : "A cor clara já corta grande parte do calor antes mesmo dele entrar na parede."}
            </p>
          </div>
        </div>

        {/* CONTROLES (abaixo no mobile, esquerda no desktop) */}
        <div className="order-2 rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] p-4 sm:p-5 lg:order-1 lg:col-span-5">
          {/* Relógio 24h */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#18221F]">Horário da simulação</span>
              <button
                type="button"
                onClick={() => setAnimando((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2DD] bg-white px-3 py-1 text-xs font-semibold text-[#255841] transition-colors hover:border-[#255841] cursor-pointer sm:!min-h-0"
              >
                {animando ? <Pause className="size-3" /> : <Play className="size-3" />}
                <span>{animando ? "Pausar" : "Simular dia"}</span>
              </button>
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#18221F]">
                {String(hora).padStart(2, "0")}:00
              </span>
              <span className="text-xs text-[#55635D]">
                {hora >= 14 && hora <= 17
                  ? "Pico de sol a Oeste"
                  : ehNoite
                    ? "Noite — liberação de calor"
                    : "Aquecimento gradual"}
              </span>
            </div>

            <input
              type="range"
              min={6}
              max={23}
              step={1}
              value={hora}
              onChange={(e) => {
                setAnimando(false);
                setHora(Number(e.currentTarget.value));
              }}
              aria-label="Selecionar horário do dia"
              className="mt-2.5 h-2 w-full accent-[#255841] cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] text-[#55635D]">
              <span>06h</span>
              <span>16h (pico)</span>
              <span>23h</span>
            </div>
          </div>

          {/* Cor externa da fachada */}
          <div className="mt-5 border-t border-[#DCE2DD] pt-5">
            <p className="text-xs font-semibold text-[#18221F]">Cor externa da fachada</p>
            <div
              className="mt-2.5 space-y-2"
              role="radiogroup"
              aria-label="Selecionar cor externa da fachada"
            >
              {(Object.keys(CORES_FACHADA) as CorFachada[]).map((k) => {
                const item = CORES_FACHADA[k];
                const ativo = cor === k;
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => setCor(k)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      ativo
                        ? "border-[#255841] bg-[#255841] text-white"
                        : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]/55"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="size-4 shrink-0 rounded-full border border-black/20"
                        style={{ backgroundColor: item.hex }}
                      />
                      <span className="text-xs font-semibold">{item.nome}</span>
                    </div>
                    <span
                      className={`font-mono text-[11px] ${
                        ativo ? "text-[#DCECE2]" : "text-[#55635D]"
                      }`}
                    >
                      {item.texto}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Referência rápida dos 3 sistemas */}
          <div className="mt-5 border-t border-[#DCE2DD] pt-4 space-y-2 text-xs text-[#55635D]">
            {SISTEMAS_PAREDE.map((p) => (
              <div key={p.id} className="flex items-start gap-2">
                <span
                  className="mt-1.5 size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: p.cor }}
                />
                <p className="leading-snug">
                  <strong className="text-[#18221F]">{p.nome}</strong> ({p.u}): {p.resumo}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Nota normativa */}
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEDE8] pt-3 text-xs text-[#55635D]">
        <span>
          Modelo didático senoidal de onda térmica (temperatura sol-ar, atraso φ e amortecimento μ).
        </span>
        <span className="font-mono text-[#255841]">ABNT NBR 15220-2</span>
      </p>
    </div>
  );
}

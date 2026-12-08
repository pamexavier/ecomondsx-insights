import { useEffect, useState } from "react";
import { Clock, Pause, Play, Sparkles, Sun, Moon } from "lucide-react";

type CorFachada = "branca" | "terracota" | "grafite";

const CORES_FACHADA: Record<
  CorFachada,
  { nome: string; alpha: number; hex: string; texto: string }
> = {
  branca: { nome: "Branca (α 0,20)", alpha: 0.2, hex: "#f1f5f9", texto: "Reflete 80% do sol" },
  terracota: { nome: "Terracota (α 0,55)", alpha: 0.55, hex: "#c26d4a", texto: "Absorção média" },
  grafite: { nome: "Grafite (α 0,85)", alpha: 0.85, hex: "#334155", texto: "Absorve 85% do sol" },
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
  // Média diária da temp sol-ar
  let soma = 0;
  for (let h = 0; h < 24; h++) soma += tempSolAr(h, alpha);
  const mediaSolAr = soma / 24;
  const oscilacao = tempSolAr(hRef, alpha) - mediaSolAr;
  // Equilíbrio com ar interno (~24 °C base) + contribuição amortecida da envoltória
  return 23.2 + (mediaSolAr - 23.2) * (amortecimento * 0.72) + oscilacao * amortecimento;
}

const SISTEMAS_PAREDE = [
  {
    id: "concreto",
    nome: "1. Concreto maciço — 12 cm",
    u: "U = 3,70",
    atrasoH: 3.3,
    amortecimento: 0.52,
    cor: "#dc2626",
    resumo: "Aquece rápido e devolve o pico de calor justamente entre 19h e 22h.",
  },
  {
    id: "ceramica",
    nome: "2. Bloco cerâmico — 18 cm",
    u: "U = 2,10",
    atrasoH: 4.8,
    amortecimento: 0.31,
    cor: "#d97706",
    resumo: "Câmaras de ar no tijolo amortecem e atrasam a onda de calor.",
  },
  {
    id: "isolada",
    nome: "3. Alvenaria + Isolante 5 cm — 23 cm",
    u: "U = 0,78",
    atrasoH: 7.5,
    amortecimento: 0.1,
    cor: "#059669",
    resumo: "Amortecimento > 85%: face interna permanece fresca dia e noite.",
  },
] as const;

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

  // Pontos da curva 24h (06h → 23h) no gráfico SVG (viewBox 640x155)
  const horasEixo = Array.from({ length: 18 }, (_, i) => i + 6);
  const xForHora = (h: number) => 46 + ((h - 6) / 17) * 572;
  const yForTemp = (t: number) => 130 - ((Math.max(20, Math.min(58, t)) - 20) / 38) * 108;

  const polylineFor = (fn: (h: number) => number) =>
    horasEixo.map((h) => `${xForHora(h).toFixed(1)},${yForTemp(fn(h)).toFixed(1)}`).join(" ");

  return (
    <div className="mx-auto w-full max-w-[920px] space-y-4">
      {/* Relógio 24h + Seletor de Cor */}
      <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
        <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
              <Clock className="size-3.5" />
              Relógio do Dia (Fachada Oeste)
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-extrabold ${
                  ehNoite ? "bg-indigo-950 text-indigo-100" : "bg-amber-100 text-amber-900"
                }`}
              >
                {ehNoite ? <Moon className="size-3" /> : <Sun className="size-3" />}
                {String(hora).padStart(2, "0")}:00
              </span>
              <button
                type="button"
                onClick={() => setAnimando((p) => !p)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DF] bg-white px-2.5 py-1 text-[11px] font-bold text-[#255841] hover:bg-[#EBF3EE] cursor-pointer"
              >
                {animando ? <Pause className="size-3" /> : <Play className="size-3" />}
                <span>{animando ? "Pausar" : "Simular dia"}</span>
              </button>
            </div>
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
            className="w-full accent-[#255841] cursor-pointer"
          />

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            {[
              { h: 9, l: "09h Manhã" },
              { h: 16, l: "16h Pico Sol Oeste" },
              { h: 19, l: "19h Entardecer" },
              { h: 22, l: "22h Hora de dormir" },
            ].map((opt) => (
              <button
                key={opt.h}
                type="button"
                onClick={() => {
                  setAnimando(false);
                  setHora(opt.h);
                }}
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                  hora === opt.h
                    ? "border-[#255841] bg-[#255841] text-white"
                    : "border-[#DCE4DF] bg-white text-[#52605B] hover:border-[#3A7D5E]"
                }`}
              >
                {opt.l}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
              Cor externa da fachada
            </span>
            <span className="font-mono text-[10.5px] font-bold text-[#18221F]">
              Face externa agora: {tExtSup.toFixed(0)} °C
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(CORES_FACHADA) as CorFachada[]).map((k) => {
              const item = CORES_FACHADA[k];
              const ativo = cor === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCor(k)}
                  aria-pressed={ativo}
                  className={`rounded-xl border p-2 text-left transition-all cursor-pointer ${
                    ativo
                      ? "border-[#255841] bg-[#255841] text-white shadow-2xs"
                      : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="size-3.5 shrink-0 rounded-full border border-black/20"
                      style={{ backgroundColor: item.hex }}
                    />
                    <span className="truncate text-[10.5px] font-bold">
                      {item.nome.split(" ")[0]}
                    </span>
                  </div>
                  <span
                    className={`mt-1 block text-[9.5px] leading-tight ${
                      ativo ? "text-emerald-100" : "text-[#6B7570]"
                    }`}
                  >
                    {item.texto}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#52605B]">
            Ar externo às {hora}h: <strong>{tExt.toFixed(1).replace(".", ",")} °C</strong> · Sol-ar
            na fachada: <strong>{tExtSup.toFixed(1).replace(".", ",")} °C</strong>
          </p>
        </div>
      </div>

      {/* Comparativo ao vivo das 3 paredes no horário selecionado */}
      <div className="grid gap-3 md:grid-cols-3">
        {SISTEMAS_PAREDE.map((p) => {
          const tInt = tempFaceInterna(hora, corAtual.alpha, p.atrasoH, p.amortecimento);
          const pctBarra = Math.max(8, Math.min(100, ((tInt - 22) / 14) * 100));
          return (
            <div
              key={p.id}
              className="rounded-2xl border border-[#DCE4DF] bg-white p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-extrabold text-[#18221F]">{p.nome}</span>
                <span className="shrink-0 rounded-md bg-[#F7FAF8] border border-[#DCE4DF] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#52605B]">
                  {p.u}
                </span>
              </div>

              <div className="flex items-baseline justify-between">
                <div>
                  <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">
                    Face interna às {hora}h
                  </span>
                  <span
                    className="font-mono text-2xl font-black tabular-nums"
                    style={{ color: p.cor }}
                  >
                    {tInt.toFixed(1).replace(".", ",")} °C
                  </span>
                </div>
                <span className="rounded-full bg-[#F7FAF8] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#52605B]">
                  Atraso φ ≈ {p.atrasoH.toFixed(1).replace(".", ",")}h
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF5EF]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pctBarra}%`, backgroundColor: p.cor }}
                />
              </div>

              <p className="text-[11px] leading-snug text-[#52605B]">{p.resumo}</p>
            </div>
          );
        })}
      </div>

      {/* Gráfico de Onda Térmica 06h → 23h (Visualizando o Atraso Térmico) */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white p-3.5 sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
            Onda de calor ao longo do dia (06h → 23h)
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[10.5px] font-semibold">
            <span className="inline-flex items-center gap-1 text-[#64748b]">
              <span className="h-0.5 w-3 bg-[#94a3b8] inline-block" /> Fachada externa (sol-ar)
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700">
              <span className="h-2 w-2 rounded-full bg-rose-600 inline-block" /> Concreto 12 cm
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700">
              <span className="h-2 w-2 rounded-full bg-amber-500 inline-block" /> Bloco 18 cm
            </span>
            <span className="inline-flex items-center gap-1 text-[#255841]">
              <span className="h-2 w-2 rounded-full bg-emerald-600 inline-block" /> Isolada 23 cm
            </span>
          </div>
        </div>

        <svg
          viewBox="0 0 640 165"
          className="h-auto w-full select-none"
          aria-label="Curvas de atraso térmico das paredes ao longo do dia"
        >
          {/* Faixa noturna (19h–23h) */}
          <rect
            x={xForHora(19)}
            y="16"
            width={xForHora(23) - xForHora(19)}
            height="116"
            fill="#eef2ff"
            opacity="0.7"
          />
          <text
            x={xForHora(21)}
            y="29"
            textAnchor="middle"
            fill="#4338ca"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="monospace"
          >
            NOITE (SONO)
          </text>

          {/* Grades horizontais */}
          {[25, 35, 45, 55].map((t) => (
            <g key={t}>
              <line
                x1="42"
                y1={yForTemp(t)}
                x2="622"
                y2={yForTemp(t)}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
              />
              <text
                x="36"
                y={yForTemp(t) + 3}
                textAnchor="end"
                fill="#64748b"
                fontSize="9.5"
                fontFamily="monospace"
              >
                {t}°
              </text>
            </g>
          ))}

          {/* Curva externa sol-ar */}
          <polyline
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeDasharray="5 4"
            points={polylineFor((h) => tempSolAr(h, corAtual.alpha))}
          />

          {/* Curvas das 3 paredes internas */}
          {SISTEMAS_PAREDE.map((p) => (
            <polyline
              key={p.id}
              fill="none"
              stroke={p.cor}
              strokeWidth="2.6"
              strokeLinejoin="round"
              points={polylineFor((h) =>
                tempFaceInterna(h, corAtual.alpha, p.atrasoH, p.amortecimento),
              )}
            />
          ))}

          {/* Linha vertical do horário selecionado com realce suave */}
          <line
            x1={xForHora(hora)}
            y1="16"
            x2={xForHora(hora)}
            y2="134"
            stroke="#255841"
            strokeWidth="8"
            opacity="0.1"
          />
          <line
            x1={xForHora(hora)}
            y1="16"
            x2={xForHora(hora)}
            y2="134"
            stroke="#18221F"
            strokeWidth="1.8"
          />
          {SISTEMAS_PAREDE.map((p) => {
            const val = tempFaceInterna(hora, corAtual.alpha, p.atrasoH, p.amortecimento);
            return (
              <circle
                key={p.id}
                cx={xForHora(hora)}
                cy={yForTemp(val)}
                r="4.5"
                fill={p.cor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            );
          })}

          {/* Eixo de horas */}
          {[6, 9, 12, 16, 19, 22].map((h) => (
            <text
              key={h}
              x={xForHora(h)}
              y="152"
              textAnchor="middle"
              fill={h === hora ? "#18221F" : "#64748b"}
              fontSize="10"
              fontWeight={h === hora ? "800" : "600"}
              fontFamily="monospace"
            >
              {h}h
            </text>
          ))}
        </svg>
      </div>

      <p className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#6B7570]">
        <span>
          *Modelo didático senoidal de onda térmica (temperatura sol-ar + atraso φ e amortecimento μ
          de referência). Valores reais dependem do clima local e ventilação do ambiente.
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
          <Sparkles className="size-3" /> ABNT NBR 15220-2
        </span>
      </p>
    </div>
  );
}

import { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, Sparkles, Volume2, VolumeX } from "lucide-react";

type VidroAcusticoId = "comum4" | "laminado8" | "duplo41";
type FrestaId = "vedada" | "fresta2mm" | "entreaberta";

const VIDROS_ACUSTICOS: Record<
  VidroAcusticoId,
  { nome: string; sub: string; rwDb: number; detalhe: string }
> = {
  comum4: {
    nome: "Vidro comum 4 mm",
    sub: "Rw ≈ 26 dB",
    rwDb: 26,
    detalhe: "Lâmina fina vibra fácil com ruído de trânsito e buzinas",
  },
  laminado8: {
    nome: "Laminado acústico 8 mm",
    sub: "Rw ≈ 34 dB",
    rwDb: 34,
    detalhe: "Película PVB acústica amortece a vibração sonora do vidro",
  },
  duplo41: {
    nome: "Duplo assimétrico (insulado)",
    sub: "Rw ≈ 41 dB",
    rwDb: 41,
    detalhe: "Espessuras diferentes + câmara de ar quebram graves e agudos",
  },
};

const FRESTAS: Record<
  FrestaId,
  { nome: string; sub: string; fracaoAreaAberta: number; alerta: boolean }
> = {
  vedada: {
    nome: "Vedação EPDM hermética (0 mm)",
    sub: "Esquadria oscilo-batente / borracha dupla",
    fracaoAreaAberta: 0,
    alerta: false,
  },
  fresta2mm: {
    nome: "Fresta de 2 mm na esquadria",
    sub: "Folga típica de janela de correr mal vedada",
    fracaoAreaAberta: 0.0047, // 7m perímetro × 2mm = 0,014 m² em janela de 3 m²
    alerta: true,
  },
  entreaberta: {
    nome: "Fresta de 10 mm (entreaberta)",
    sub: "Som passa quase direto pelo ar",
    fracaoAreaAberta: 0.023,
    alerta: true,
  },
};

/** Perda de transmissão composta pela lei da área: tau_comp = (1-f)*10^(-Rw/10) + f*1 */
function calcularRwComposto(rwVidroDb: number, fracaoFresta: number): number {
  const tauVidro = Math.pow(10, -rwVidroDb / 10);
  const tauComp = (1 - fracaoFresta) * tauVidro + fracaoFresta * 1.0;
  return -10 * Math.log10(Math.max(1e-6, tauComp));
}

export default function FisicaAcusticaLab() {
  const uid = useId().replace(/:/g, "");
  const [ruidoExternoDb, setRuidoExternoDb] = useState(75);
  const [vidro, setVidro] = useState<VidroAcusticoId>("duplo41");
  const [fresta, setFresta] = useState<FrestaId>("vedada");

  const infoVidro = VIDROS_ACUSTICOS[vidro];
  const infoFresta = FRESTAS[fresta];

  const rwEfetivo = calcularRwComposto(infoVidro.rwDb, infoFresta.fracaoAreaAberta);
  const perdaPorFrestaDb = Math.max(0, infoVidro.rwDb - rwEfetivo);
  const ruidoInternoDb = Math.max(22, Math.round(ruidoExternoDb - rwEfetivo));

  // Percepção humana logarítmica: cada −10 dB reduz a sensação subjetiva de volume pela metade
  const fatorPercepcaoRestantePct = Math.max(
    4,
    Math.min(100, Math.round(Math.pow(2, -rwEfetivo / 10) * 100)),
  );
  const reducaoPercebidaPct = 100 - fatorPercepcaoRestantePct;

  const statusSono: "ideal" | "alerta" | "critico" =
    ruidoInternoDb <= 35 ? "ideal" : ruidoInternoDb <= 45 ? "alerta" : "critico";

  return (
    <div className="mx-auto w-full max-w-[920px] space-y-4">
      {/* Controle de ruído externo + atalhos */}
      <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
            <Volume2 className="size-3.5" />
            Ruído externo na fachada
          </span>
          <span className="font-mono text-sm font-extrabold text-[#18221F] tabular-nums">
            {ruidoExternoDb} dB(A)
          </span>
        </div>
        <input
          type="range"
          min={55}
          max={88}
          step={1}
          value={ruidoExternoDb}
          onChange={(e) => setRuidoExternoDb(Number(e.currentTarget.value))}
          className="w-full accent-[#255841] cursor-pointer"
        />
        <div className="flex flex-wrap gap-1.5">
          {[
            { db: 58, label: "Rua residencial (58 dB)" },
            { db: 75, label: "Avenida movimentada (75 dB)" },
            { db: 85, label: "Obra / ônibus / moto (85 dB)" },
          ].map((opt) => (
            <button
              key={opt.db}
              type="button"
              onClick={() => setRuidoExternoDb(opt.db)}
              className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                Math.abs(ruidoExternoDb - opt.db) <= 2
                  ? "border-[#255841] bg-[#255841] text-white"
                  : "border-[#DCE4DF] bg-white text-[#52605B]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vidro × Vedação (Fresta) */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-1.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
            1. Tipo de vidro
          </span>
          <div className="space-y-1.5">
            {(Object.keys(VIDROS_ACUSTICOS) as VidroAcusticoId[]).map((id) => {
              const item = VIDROS_ACUSTICOS[id];
              const ativo = vidro === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVidro(id)}
                  aria-pressed={ativo}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                    ativo
                      ? "border-[#255841] bg-[#255841] text-white shadow-xs"
                      : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{item.nome}</span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        ativo ? "text-emerald-200" : "text-[#255841]"
                      }`}
                    >
                      {item.sub}
                    </span>
                  </div>
                  <p
                    className={`mt-0.5 text-[10.5px] ${ativo ? "text-emerald-50/90" : "text-[#6B7570]"}`}
                  >
                    {item.detalhe}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
            2. Vedação da esquadria (teste a fresta!)
          </span>
          <div className="space-y-1.5">
            {(Object.keys(FRESTAS) as FrestaId[]).map((id) => {
              const item = FRESTAS[id];
              const ativo = fresta === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFresta(id)}
                  aria-pressed={ativo}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                    ativo
                      ? item.alerta
                        ? "border-rose-500 bg-rose-50 text-rose-950 shadow-xs"
                        : "border-[#255841] bg-[#255841] text-white shadow-xs"
                      : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50"
                  }`}
                >
                  <span className="block text-xs font-bold">{item.nome}</span>
                  <span
                    className={`mt-0.5 block text-[10.5px] ${
                      ativo && !item.alerta ? "text-emerald-100" : "text-[#6B7570]"
                    }`}
                  >
                    {item.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Corte Sonoro Animado (SVG) */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-gradient-to-b from-[#F8FAFC] to-white p-3 sm:p-4">
        <svg
          viewBox="0 0 740 245"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Propagação de ondas sonoras através do vidro e de frestas na esquadria"
        >
          <defs>
            <filter id={`${uid}-card-shadow`} x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.08" />
            </filter>
            <marker
              id={`${uid}-arr-leak`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.2"
              markerHeight="5.2"
              orient="auto"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#ef4444" />
            </marker>
          </defs>
          {/* Lado externo (Rua barulhenta) */}
          <text
            x="118"
            y="26"
            textAnchor="middle"
            fill="#b91c1c"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            RUA · {ruidoExternoDb} dB(A)
          </text>
          {[42, 74, 106, 138].map((r, idx) => (
            <path
              key={r}
              d={`M ${65 + r} 70 A ${r} ${r} 0 0 1 ${65 + r} 195`}
              fill="none"
              stroke="#ef4444"
              strokeWidth="3.2"
              opacity={0.85 - idx * 0.14}
            >
              <animate
                attributeName="opacity"
                values={`${0.85 - idx * 0.14};0.2;${0.85 - idx * 0.14}`}
                dur="1.4s"
                begin={`${idx * 0.2}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}

          {/* Esquadria & Vidro no centro */}
          <rect x="336" y="34" width="44" height="18" rx="3" fill="#475569" />
          {/* Fresta visível quando mal vedada */}
          {fresta === "vedada" ? (
            <rect x="342" y="52" width="32" height="7" fill="#10b981" />
          ) : (
            <g>
              <rect
                x="342"
                y="52"
                width="32"
                height={fresta === "fresta2mm" ? 8 : 16}
                fill="#fef2f2"
                stroke="#ef4444"
                strokeDasharray="3 2"
              />
              {/* Onda sonora vazando pela fresta! */}
              <path
                d="M 275 56 L 555 56"
                fill="none"
                stroke="#ef4444"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="8 8"
                markerEnd={`url(#${uid}-arr-leak)`}
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="16"
                  to="0"
                  dur="0.8s"
                  repeatCount="indefinite"
                />
              </path>
              <text
                x="488"
                y="45"
                fill="#dc2626"
                fontSize="10"
                fontWeight="800"
                fontFamily="monospace"
              >
                SOM VAZA PELA FRESTA! (−{perdaPorFrestaDb.toFixed(0)} dB perdidos)
              </text>
            </g>
          )}

          {/* Lâmina(s) de vidro */}
          {vidro === "duplo41" ? (
            <g>
              <rect
                x="344"
                y="64"
                width="9"
                height="148"
                fill="#bae6fd"
                stroke="#0284c7"
                strokeWidth="1.5"
              />
              <rect
                x="363"
                y="64"
                width="12"
                height="148"
                fill="#bae6fd"
                stroke="#0284c7"
                strokeWidth="1.5"
              />
            </g>
          ) : vidro === "laminado8" ? (
            <g>
              <rect
                x="349"
                y="64"
                width="7"
                height="148"
                fill="#bae6fd"
                stroke="#0284c7"
                strokeWidth="1.5"
              />
              <rect x="356" y="64" width="4" height="148" fill="#8b5cf6" />
              <rect
                x="360"
                y="64"
                width="7"
                height="148"
                fill="#bae6fd"
                stroke="#0284c7"
                strokeWidth="1.5"
              />
            </g>
          ) : (
            <rect
              x="354"
              y="64"
              width="8"
              height="148"
              fill="#e0f2fe"
              stroke="#0284c7"
              strokeWidth="1.5"
            />
          )}
          <rect x="336" y="212" width="44" height="18" rx="3" fill="#475569" />

          {/* Ondas atenuadas dentro do quarto */}
          <text
            x="580"
            y="26"
            textAnchor="middle"
            fill={statusSono === "ideal" ? "#255841" : "#b91c1c"}
            fontSize="10.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            QUARTO · {ruidoInternoDb} dB(A)
          </text>
          {[35, 72, 110].map((r, idx) => (
            <path
              key={r}
              d={`M ${405 + r} 95 A ${r} ${r} 0 0 1 ${405 + r} 185`}
              fill="none"
              stroke={
                statusSono === "ideal" ? "#10b981" : statusSono === "alerta" ? "#f59e0b" : "#ef4444"
              }
              strokeWidth={statusSono === "ideal" ? 1.8 : 3.2}
              opacity={statusSono === "ideal" ? 0.35 : 0.78 - idx * 0.15}
            >
              <animate
                attributeName="opacity"
                values={
                  statusSono === "ideal"
                    ? "0.35;0.14;0.35"
                    : `${0.78 - idx * 0.15};0.2;${0.78 - idx * 0.15}`
                }
                dur={statusSono === "ideal" ? "2.4s" : "1.35s"}
                begin={`${idx * 0.2}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}

          {/* Card de resultado no quarto */}
          <g transform="translate(505, 86)" filter={`url(#${uid}-card-shadow)`}>
            <rect width="212" height="110" rx="12" fill="#ffffff" stroke="#DCE4DF" />
            <text
              x="14"
              y="24"
              fill="#6B7570"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              ATENUAÇÃO EFETIVA (Rw)
            </text>
            <text
              x="14"
              y="50"
              fill="#18221F"
              fontSize="22"
              fontWeight="900"
              fontFamily="monospace"
            >
              −{rwEfetivo.toFixed(1).replace(".", ",")} dB
            </text>
            <text x="14" y="72" fill="#255841" fontSize="11" fontWeight="700">
              Sensação de ruído: −{reducaoPercebidaPct}%
            </text>
            <text
              x="14"
              y="94"
              fill={
                statusSono === "ideal" ? "#255841" : statusSono === "alerta" ? "#b45309" : "#b91c1c"
              }
              fontSize="10.5"
              fontWeight="700"
            >
              {statusSono === "ideal"
                ? "✓ Conforto NBR 10152 (≤ 35 dB)"
                : statusSono === "alerta"
                  ? "⚠ Atenção para sono profundo"
                  : "✕ Ruído alto dentro do quarto"}
            </text>
          </g>
        </svg>
      </div>

      {/* Alerta didático sobre frestas (o grande aprendizado!) */}
      <div
        className={`rounded-2xl border p-4 ${
          fresta !== "vedada"
            ? "border-rose-200 bg-rose-50/70 text-rose-950"
            : statusSono === "ideal"
              ? "border-[#3A7D5E]/30 bg-[#EEF5EF]/75 text-[#18221F]"
              : "border-amber-200 bg-amber-50/70 text-amber-950"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {fresta !== "vedada" ? (
            <AlertTriangle className="size-4 text-rose-600" />
          ) : statusSono === "ideal" ? (
            <CheckCircle2 className="size-4 text-[#255841]" />
          ) : (
            <VolumeX className="size-4 text-amber-700" />
          )}
          <span className="text-xs font-extrabold">
            {fresta !== "vedada"
              ? `Uma fresta de ${fresta === "fresta2mm" ? "2 mm" : "10 mm"} desperdiçou ${perdaPorFrestaDb.toFixed(1).replace(".", ",")} dB do seu vidro!`
              : "A vedação perimetral é tão importante quanto o vidro (e cada −10 dB soa como metade do barulho)"}
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed opacity-90">
          {fresta !== "vedada"
            ? `Mesmo investindo em um vidro de ${infoVidro.rwDb} dB, uma pequena folga na esquadria permite que a onda sonora passe livre pelo ar e derruba o conjunto inteiro para apenas ${rwEfetivo.toFixed(1).replace(".", ",")} dB efetivos.`
            : `Na escala logarítmica de decibéis, reduzir ${rwEfetivo.toFixed(0)} dB faz o cérebro perceber aproximadamente ${reducaoPercebidaPct}% menos barulho — entregando ${ruidoInternoDb} dB dentro do ambiente.`}
        </p>
      </div>

      <p className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#6B7570]">
        <span>
          *Modelo didático pela lei de transmissão composta por área (janela ref. 2,0 × 1,5 m;
          fresta perimetral com R = 0 dB). Em obra, caixas de persiana e paredes também influenciam
          o DnT,w.
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
          <Sparkles className="size-3" /> ABNT NBR 10152 · NBR 15575-4
        </span>
      </p>
    </div>
  );
}

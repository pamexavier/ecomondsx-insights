import { useId, useState } from "react";

type VidroAcusticoId = "comum4" | "laminado8" | "duplo41";
type FrestaId = "vedada" | "fresta2mm" | "entreaberta";

/**
 * Tabela Pilkington Optiphon (EN 12758). `Rw` é o índice de laboratório; `transitoDb` é Rw + Ctr, o valor
 * corrigido para ruído de trânsito, usado na conta.
 */
const VIDROS_ACUSTICOS: Record<
  VidroAcusticoId,
  { nome: string; sub: string; transitoDb: number; detalhe: string }
> = {
  comum4: {
    nome: "Vidro comum 4 mm",
    sub: "Rw 29 · contra trânsito, 26 dB",
    transitoDb: 26,
    detalhe: "Lâmina fina vibra fácil com ruído de trânsito e buzinas.",
  },
  laminado8: {
    nome: "Laminado acústico 8,8 mm",
    sub: "Rw 37 · contra trânsito, 35 dB",
    transitoDb: 35,
    detalhe: "Película PVB acústica amortece a vibração sonora do vidro.",
  },
  duplo41: {
    nome: "Duplo acústico 10 + 20 + 8,8 mm",
    sub: "Rw 46 · contra trânsito, 40 dB",
    transitoDb: 40,
    detalhe: "Chapas grossas e diferentes + câmara larga seguram melhor os graves.",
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
    fracaoAreaAberta: 0.0047,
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

function fmt(n: number) {
  return n.toFixed(1).replace(".", ",");
}

export default function FisicaAcusticaLab() {
  const uid = useId().replace(/:/g, "");
  const [ruidoExternoDb, setRuidoExternoDb] = useState(75);
  const [vidro, setVidro] = useState<VidroAcusticoId>("duplo41");
  const [fresta, setFresta] = useState<FrestaId>("vedada");

  const infoVidro = VIDROS_ACUSTICOS[vidro];
  const infoFresta = FRESTAS[fresta];

  const rwEfetivo = calcularRwComposto(infoVidro.transitoDb, infoFresta.fracaoAreaAberta);
  const perdaPorFrestaDb = Math.max(0, infoVidro.transitoDb - rwEfetivo);
  const ruidoInternoDb = Math.max(22, Math.round(ruidoExternoDb - rwEfetivo));

  // Percepção humana logarítmica: cada −10 dB reduz a sensação subjetiva de volume pela metade
  const fatorPercepcaoRestantePct = Math.max(
    4,
    Math.min(100, Math.round(Math.pow(2, -rwEfetivo / 10) * 100)),
  );
  const reducaoPercebidaPct = 100 - fatorPercepcaoRestantePct;

  const statusSono: "ideal" | "alerta" | "critico" =
    ruidoInternoDb <= 35 ? "ideal" : ruidoInternoDb <= 45 ? "alerta" : "critico";

  const estiloSono =
    statusSono === "ideal"
      ? {
          dot: "bg-[#255841]",
          text: "text-[#255841]",
          box: "border-[#C9DDD1] bg-[#EDF5F0]",
          selo: "Silêncio para dormir (≤ 35 dB)",
          titulo: "Ambiente protegido conforme a NBR 10152 para dormitórios.",
        }
      : statusSono === "alerta"
        ? {
            dot: "bg-[#C58B2B]",
            text: "text-[#7A5412]",
            box: "border-[#E6D6B5] bg-[#FBF7EC]",
            selo: "Atenção (36 a 45 dB)",
            titulo:
              ruidoInternoDb <= 40
                ? "Dentro da NBR 10152 para salas de estar (até 40 dB), mas acima do indicado para dormir."
                : "Acima do que a NBR 10152 indica para salas (40 dB) e para quartos (35 dB).",
          }
        : {
            dot: "bg-[#A84432]",
            text: "text-[#8C3122]",
            box: "border-[#E6C5BC] bg-[#FBF2EF]",
            selo: "Ruído elevado (> 45 dB)",
            titulo: "O barulho da rua invade o ambiente e prejudica foco e descanso.",
          };

  const atalhosRuido = [
    { db: 58, label: "Rua tranquila (58 dB)" },
    { db: 75, label: "Avenida (75 dB)" },
    { db: 85, label: "Obra / ônibus (85 dB)" },
  ];

  const corOndaInterna =
    statusSono === "ideal" ? "#255841" : statusSono === "alerta" ? "#C58B2B" : "#A84432";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Atalhos de cenário urbano */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#55635D]">Cenário na rua:</span>
        {atalhosRuido.map((opt) => (
          <button
            key={opt.db}
            type="button"
            onClick={() => setRuidoExternoDb(opt.db)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:!min-h-0 ${
              Math.abs(ruidoExternoDb - opt.db) <= 2
                ? "border-[#255841] bg-[#255841] text-white font-semibold"
                : "border-[#DCE2DD] bg-[#F5F6F2] text-[#18221F] hover:border-[#255841] hover:text-[#255841]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* PRANCHA ACÚSTICA + LEITURA ÚNICA (topo no mobile, direita no desktop) */}
        <div className="order-1 space-y-4 lg:order-2 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-[#DCE2DD] bg-[#FAFBF8]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDE8] px-4 py-2.5 text-xs">
              <span className="font-medium text-[#18221F]">
                Propagação sonora — {infoVidro.nome}
              </span>
              <span className="font-mono text-[#55635D]">
                {fresta === "vedada" ? "Vedação hermética" : "Com fresta na esquadria"}
              </span>
            </div>

            <div className="p-2.5 sm:p-4">
              <svg
                viewBox="0 0 640 236"
                className="h-auto w-full select-none"
                role="img"
                aria-label="Propagação de ondas sonoras através do vidro e de frestas na esquadria"
              >
                <defs>
                  <marker
                    id={`${uid}-arr-leak`}
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#A84432" />
                  </marker>
                </defs>

                {/* Rótulos limpos das zonas */}
                <text
                  x="110"
                  y="24"
                  textAnchor="middle"
                  fill="#8C3122"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  Rua ({ruidoExternoDb} dB)
                </text>
                <text
                  x="312"
                  y="24"
                  textAnchor="middle"
                  fill="#2E5A72"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  Esquadria + vidro
                </text>
                <text
                  x="512"
                  y="24"
                  textAnchor="middle"
                  fill={corOndaInterna}
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  Quarto ({ruidoInternoDb} dB)
                </text>

                {/* Fundo suave do interior */}
                <rect
                  x="354"
                  y="38"
                  width="272"
                  height="174"
                  rx="8"
                  fill="#FFFFFF"
                  stroke="#DCE2DD"
                  strokeWidth="1"
                />

                {/* Ondas sonoras externas (rua) */}
                {[36, 66, 96, 126].map((r, idx) => (
                  <path
                    key={r}
                    d={`M ${68 + r} 62 A ${r} ${r} 0 0 1 ${68 + r} 186`}
                    fill="none"
                    stroke="#A84432"
                    strokeWidth={3.2 - idx * 0.4}
                    strokeLinecap="round"
                    opacity={0.85 - idx * 0.14}
                  />
                ))}

                {/* Alvenaria superior e inferior da fachada */}
                <rect x="296" y="38" width="32" height="22" rx="2" fill="#B4BCB8" stroke="#6B7570" strokeWidth="1.2" />
                <rect x="296" y="190" width="32" height="22" rx="2" fill="#B4BCB8" stroke="#6B7570" strokeWidth="1.2" />

                {/* Vidro conforme especificação */}
                {vidro === "duplo41" ? (
                  <g>
                    <rect x="300" y="64" width="8" height={fresta === "vedada" ? 122 : 112} rx="1.5" fill="#DCE9F0" stroke="#3E6F8C" strokeWidth="1.2" />
                    <rect x="308" y="64" width="8" height={fresta === "vedada" ? 122 : 112} fill="#EDF3F6" />
                    <rect x="316" y="64" width="10" height={fresta === "vedada" ? 122 : 112} rx="1.5" fill="#DCE9F0" stroke="#3E6F8C" strokeWidth="1.2" />
                  </g>
                ) : vidro === "laminado8" ? (
                  <g>
                    <rect x="304" y="64" width="16" height={fresta === "vedada" ? 122 : 112} rx="1.5" fill="#DCE9F0" stroke="#3E6F8C" strokeWidth="1.2" />
                    <line x1="312" y1="66" x2="312" y2={fresta === "vedada" ? 184 : 174} stroke="#255841" strokeWidth="2" />
                  </g>
                ) : (
                  <rect x="308" y="64" width="8" height={fresta === "vedada" ? 122 : 112} rx="1.5" fill="#DCE9F0" stroke="#3E6F8C" strokeWidth="1.2" />
                )}

                {/* Borracha EPDM (vedada) OU Vazamento sonoro pela fresta */}
                {fresta === "vedada" ? (
                  <g>
                    <rect x="298" y="60" width="28" height="4" rx="1" fill="#255841" />
                    <rect x="298" y="186" width="28" height="4" rx="1" fill="#255841" />
                    <text
                      x="312"
                      y="226"
                      textAnchor="middle"
                      fill="#255841"
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      Vedação EPDM contínua
                    </text>
                  </g>
                ) : (
                  <g>
                    {/* Fresta destacada */}
                    <rect
                      x="296"
                      y="176"
                      width="32"
                      height="14"
                      fill="#FBF2EF"
                      stroke="#A84432"
                      strokeWidth="1"
                      strokeDasharray="3 2"
                    />
                    <line
                      x1="242"
                      y1="183"
                      x2="432"
                      y2="183"
                      stroke="#A84432"
                      strokeWidth={fresta === "entreaberta" ? 3.5 : 2.5}
                      strokeDasharray="6 4"
                      markerEnd={`url(#${uid}-arr-leak)`}
                    />
                    <text
                      x="340"
                      y="226"
                      textAnchor="middle"
                      fill="#8C3122"
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      Som escapa pela fresta (−{fmt(perdaPorFrestaDb)} dB perdidos)
                    </text>
                  </g>
                )}

                {/* Ondas atenuadas dentro do quarto */}
                {[34, 64, 94].map((r, idx) => (
                  <path
                    key={r}
                    d={`M ${376 + r} 74 A ${r} ${r} 0 0 1 ${376 + r} 174`}
                    fill="none"
                    stroke={corOndaInterna}
                    strokeWidth={statusSono === "ideal" ? 1.5 : statusSono === "alerta" ? 2.2 : 3}
                    strokeDasharray={statusSono === "ideal" ? "4 5" : undefined}
                    strokeLinecap="round"
                    opacity={Math.max(0.22, (statusSono === "ideal" ? 0.5 : 0.8) - idx * 0.16)}
                  />
                ))}

                {/* Badge limpo do dB resultante dentro do quarto */}
                <g transform="translate(502, 102)">
                  <rect
                    width="108"
                    height="46"
                    rx="8"
                    fill="#FAFBF8"
                    stroke={corOndaInterna}
                    strokeWidth="1.2"
                  />
                  <text
                    x="54"
                    y="23"
                    textAnchor="middle"
                    fill={corOndaInterna}
                    fontSize="16"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {ruidoInternoDb} dB
                  </text>
                  <text
                    x="54"
                    y="38"
                    textAnchor="middle"
                    fill="#55635D"
                    fontSize="9.5"
                    fontFamily="sans-serif"
                  >
                    no quarto
                  </text>
                </g>
              </svg>
            </div>

            {/* Faixa única de leitura acústica */}
            <dl className="grid grid-cols-3 divide-x divide-[#EAEDE8] border-t border-[#EAEDE8] bg-white">
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Ruído interno</dt>
                <dd
                  className={`mt-0.5 font-mono text-base font-semibold tabular-nums sm:text-lg ${estiloSono.text}`}
                >
                  {ruidoInternoDb} dB(A)
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Isolamento real</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#18221F] sm:text-lg">
                  {fmt(rwEfetivo)} dB
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Volume reduzido</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#255841] sm:text-lg">
                  −{reducaoPercebidaPct}%
                </dd>
              </div>
            </dl>
          </div>

          {/* Diagnóstico editorial */}
          <div className={`rounded-xl border px-4 py-3.5 ${estiloSono.box}`}>
            <div className="flex items-center gap-2">
              <span className={`size-2 shrink-0 rounded-full ${estiloSono.dot}`} />
              <span className={`text-xs font-semibold ${estiloSono.text}`}>{estiloSono.selo}</span>
            </div>
            <p className="mt-1 text-sm font-medium text-[#18221F]">{estiloSono.titulo}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#4A5853]">
              {perdaPorFrestaDb >= 2
                ? `Mesmo com ${infoVidro.nome.toLowerCase()} (${infoVidro.sub}), a fresta derruba o desempenho real em ${fmt(perdaPorFrestaDb)} dB — provando que a vedação da esquadria pesa tanto quanto o vidro.`
                : `Sem frestas, o conjunto entrega ${fmt(rwEfetivo)} dB reais de isolamento, reduzindo a sensação subjetiva de volume em cerca de ${reducaoPercebidaPct}%.`}
            </p>
          </div>
        </div>

        {/* CONTROLES (abaixo no mobile, esquerda no desktop) */}
        <div className="order-2 rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] p-4 sm:p-5 lg:order-1 lg:col-span-5">
          {/* Slider de ruído externo */}
          <label className="block pb-4">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-[#18221F]">Ruído externo na fachada</span>
              <span className="font-mono text-sm font-semibold text-[#A84432] tabular-nums">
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
              className="mt-2.5 h-2 w-full accent-[#255841] cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] text-[#55635D]">
              <span>55 dB (calmo)</span>
              <span>88 dB (intenso)</span>
            </div>
          </label>

          {/* 1. Tipo de vidro */}
          <div className="border-t border-[#DCE2DD] pt-4">
            <p className="text-xs font-semibold text-[#18221F]">1. Tipo de vidro</p>
            <div
              className="mt-2 space-y-1.5"
              role="radiogroup"
              aria-label="Selecionar tipo de vidro acústico"
            >
              {(Object.keys(VIDROS_ACUSTICOS) as VidroAcusticoId[]).map((id) => {
                const item = VIDROS_ACUSTICOS[id];
                const ativo = vidro === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => setVidro(id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                      ativo
                        ? "border-[#255841] bg-[#255841] text-white"
                        : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]/55"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <span className="block text-xs font-semibold">{item.nome}</span>
                      <span
                        className={`block font-mono text-[11px] ${
                          ativo ? "text-[#DCECE2]" : "text-[#55635D]"
                        }`}
                      >
                        {item.sub}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Vedação da esquadria */}
          <div className="mt-4 border-t border-[#DCE2DD] pt-4">
            <p className="text-xs font-semibold text-[#18221F]">
              2. Vedação da esquadria (teste a fresta)
            </p>
            <div
              className="mt-2 space-y-1.5"
              role="radiogroup"
              aria-label="Selecionar vedação da esquadria"
            >
              {(Object.keys(FRESTAS) as FrestaId[]).map((id) => {
                const item = FRESTAS[id];
                const ativo = fresta === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => setFresta(id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                      ativo
                        ? item.alerta
                          ? "border-[#A84432] bg-[#FBF2EF] text-[#8C3122]"
                          : "border-[#255841] bg-[#255841] text-white"
                        : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]/55"
                    }`}
                  >
                    <span className="block text-xs font-semibold">{item.nome}</span>
                    <span
                      className={`mt-0.5 block text-[11px] leading-snug ${
                        ativo
                          ? item.alerta
                            ? "text-[#8C3122]/85"
                            : "text-[#EBF3EE]"
                          : "text-[#55635D]"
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
      </div>

      {/* Nota normativa */}
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEDE8] pt-3 text-xs text-[#55635D]">
        <span>
          Isolamento contra ruído de trânsito (Rw + Ctr, EN 12758), só do vidro: na obra, o caixilho costuma tirar mais
          alguns dB. Cada −10 dB reduz pela metade o volume percebido. Limites da NBR 10152
          consultados em publicações sobre a norma.
        </span>
        <span className="font-mono text-[#255841]">ABNT NBR 10152 · NBR 15575</span>
      </p>
    </div>
  );
}

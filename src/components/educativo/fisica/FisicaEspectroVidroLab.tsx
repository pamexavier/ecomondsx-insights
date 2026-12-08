import { useId, useState } from "react";
import { Sparkles } from "lucide-react";

type ProtecaoVidroId = "comum" | "cortina" | "seletivo" | "brise";

const CONFIG_ESPECTRO: Record<
  ProtecaoVidroId,
  {
    ordem: string;
    label: string;
    sub: string;
    uvPassaPct: number;
    luzPassaPct: number;
    irPassaPct: number;
    fsEfetivo: string;
    resumo: string;
    corBadge: string;
  }
> = {
  comum: {
    ordem: "01",
    label: "Vidro incolor comum",
    sub: "FS 0,85 · TL 88%",
    uvPassaPct: 70,
    luzPassaPct: 88,
    irPassaPct: 82,
    fsEfetivo: "0,85",
    resumo:
      "Deixa entrar praticamente todo o espectro: claridade alta, mas o infravermelho (calor) e o UV (desbotamento) entram livres e transformam a sala em estufa.",
    corBadge: "bg-rose-600 text-white",
  },
  cortina: {
    ordem: "02",
    label: "Só cortina interna",
    sub: "FS efetivo ~0,62",
    uvPassaPct: 25,
    luzPassaPct: 15,
    irPassaPct: 62,
    fsEfetivo: "~0,62",
    resumo:
      "Você perde 85% da vista e da claridade natural, mas como o sol já atravessou o vidro, a cortina absorve o infravermelho, esquenta e irradia o calor para dentro.",
    corBadge: "bg-amber-600 text-white",
  },
  seletivo: {
    ordem: "03",
    label: "Vidro espectro-seletivo",
    sub: "FS 0,36 · TL 64%",
    uvPassaPct: 1,
    luzPassaPct: 64,
    irPassaPct: 18,
    fsEfetivo: "0,36",
    resumo:
      "Camadas metálicas microscópicas (Low-E) separam os raios: barram >99% do UV e quase todo o infravermelho térmico, deixando entrar 64% da luz natural sem escurecer o ambiente.",
    corBadge: "bg-sky-700 text-white",
  },
  brise: {
    ordem: "04",
    label: "Seletivo + Brise externo",
    sub: "FS efetivo ~0,13",
    uvPassaPct: 1,
    luzPassaPct: 52,
    irPassaPct: 8,
    fsEfetivo: "~0,13 (−85%)",
    resumo:
      "O brise intercepta o sol direto ANTES de tocar a fachada e o vidro seletivo filtra o calor difuso restante — máximo conforto térmico com luz natural suave.",
    corBadge: "bg-[#255841] text-white",
  },
};

export default function FisicaEspectroVidroLab() {
  const uid = useId().replace(/:/g, "");
  const [modo, setModo] = useState<ProtecaoVidroId>("comum");
  const cfg = CONFIG_ESPECTRO[modo];

  return (
    <div className="mx-auto w-full max-w-[920px] space-y-4">
      {/* Seletor das 4 configurações */}
      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        role="radiogroup"
        aria-label="Tipo de proteção no vidro"
      >
        {(Object.keys(CONFIG_ESPECTRO) as ProtecaoVidroId[]).map((id) => {
          const item = CONFIG_ESPECTRO[id];
          const ativo = modo === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => setModo(id)}
              className={`rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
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
                {item.ordem} · {item.sub}
              </span>
              <span className="mt-0.5 block text-xs font-bold leading-snug">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Diagrama Espectral Animado: UV + Luz Visível + Infravermelho */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-gradient-to-b from-[#FFFDF7] to-white p-3 sm:p-4">
        <svg
          viewBox="0 0 740 285"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Separação espectral dos raios solares (UV, luz visível e infravermelho) ao atravessar o vidro"
        >
          {/* Rótulos Externo / Fachada / Interno */}
          <text
            x="115"
            y="24"
            textAnchor="middle"
            fill="#b45309"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            SOL (EXTERNO)
          </text>
          <text
            x="355"
            y="24"
            textAnchor="middle"
            fill="#0369a1"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            {modo === "brise"
              ? "BRISE + VIDRO SELETIVO"
              : modo === "cortina"
                ? "VIDRO + CORTINA INTERNA"
                : "VIDRO"}
          </text>
          <text
            x="580"
            y="24"
            textAnchor="middle"
            fill="#255841"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            INTERIOR DA SALA
          </text>

          {/* Sol estilizado à esquerda */}
          <defs>
            <radialGradient id={`${uid}-sun-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
            {[
              { id: "uv", color: "#9333ea" },
              { id: "vis", color: "#eab308" },
              { id: "ir", color: "#ef4444" },
            ].map((m) => (
              <marker
                key={m.id}
                id={`${uid}-arr-${m.id}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto"
              >
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={m.color} />
              </marker>
            ))}
          </defs>
          <circle cx="52" cy="145" r="44" fill={`url(#${uid}-sun-glow)`} />
          <circle cx="52" cy="145" r="18" fill="#f59e0b" />

          {/* Brise externo (quando ativo) */}
          {modo === "brise" && (
            <g>
              {[58, 92, 126, 160, 194, 228].map((y) => (
                <rect
                  key={y}
                  x="296"
                  y={y}
                  width="26"
                  height="8"
                  rx="3"
                  fill="#92400e"
                  opacity="0.85"
                />
              ))}
            </g>
          )}

          {/* Vidro (duplo se seletivo/brise, simples se comum/cortina) */}
          {modo === "seletivo" || modo === "brise" ? (
            <g>
              <rect
                x="342"
                y="42"
                width="10"
                height="218"
                rx="2"
                fill="#bae6fd"
                stroke="#0284c7"
                strokeWidth="1.5"
              />
              <rect x="352" y="42" width="12" height="218" fill="#e0f2fe" opacity="0.5" />
              <rect
                x="364"
                y="42"
                width="10"
                height="218"
                rx="2"
                fill="#bae6fd"
                stroke="#0284c7"
                strokeWidth="1.5"
              />
              {/* Película Low-E */}
              <line
                x1="352"
                y1="44"
                x2="352"
                y2="258"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeDasharray="4 3"
              />
            </g>
          ) : (
            <rect
              x="348"
              y="42"
              width="14"
              height="218"
              rx="2"
              fill="#e0f2fe"
              stroke="#0284c7"
              strokeWidth="1.5"
            />
          )}

          {/* Cortina interna + bolsão de ar quente (quando modo === "cortina") */}
          {modo === "cortina" && (
            <g>
              <rect x="364" y="46" width="38" height="210" fill="#fb923c" opacity="0.26" />
              <path
                d="M 404 44 Q 412 72 404 100 T 404 156 T 404 212 T 404 258"
                fill="none"
                stroke="#d97706"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <text
                x="383"
                y="274"
                textAnchor="middle"
                fill="#c2410c"
                fontSize="9.5"
                fontWeight="800"
                fontFamily="monospace"
              >
                BOLSÃO QUENTE (52 °C)
              </text>
            </g>
          )}

          {/* 3 RAIOS SOLARES SEPARADOS */}
          {[
            {
              key: "uv",
              nome: "UV (Desbotamento)",
              y: 82,
              cor: "#9333ea",
              passa: cfg.uvPassaPct,
            },
            {
              key: "vis",
              nome: "Luz Visível (Claridade)",
              y: 148,
              cor: "#eab308",
              passa: cfg.luzPassaPct,
            },
            {
              key: "ir",
              nome: "Infravermelho (Calor)",
              y: 214,
              cor: "#ef4444",
              passa: cfg.irPassaPct,
            },
          ].map((raio, idx) => {
            const xBarreira = modo === "brise" ? 296 : 344;
            const xSaida = modo === "cortina" ? 412 : 378;
            const refletido = raio.passa < 50;
            return (
              <g key={raio.nome}>
                {/* Raio chegando do Sol */}
                <path
                  d={`M 90 ${raio.y} L ${xBarreira - 4} ${raio.y}`}
                  stroke={raio.cor}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeDasharray="10 8"
                  markerEnd={`url(#${uid}-arr-${raio.key})`}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="18"
                    to="0"
                    dur={`${1.1 + idx * 0.15}s`}
                    repeatCount="indefinite"
                  />
                </path>
                <text
                  x="195"
                  y={raio.y - 10}
                  textAnchor="middle"
                  fill={raio.cor}
                  fontSize="10"
                  fontWeight="800"
                >
                  {raio.nome}
                </text>

                {/* Raio refletido para fora quando barrado */}
                {refletido && (
                  <path
                    d={`M ${xBarreira} ${raio.y} L ${xBarreira - 62} ${raio.y - 24}`}
                    stroke={raio.cor}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="6 6"
                    markerEnd={`url(#${uid}-arr-${raio.key})`}
                    opacity="0.78"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from="12"
                      to="0"
                      dur={`${1.2 + idx * 0.15}s`}
                      repeatCount="indefinite"
                    />
                  </path>
                )}

                {/* Raio que consegue passar para dentro da sala */}
                <path
                  d={`M ${xSaida} ${raio.y} L 606 ${raio.y}`}
                  stroke={raio.cor}
                  strokeWidth={Math.max(1.8, (raio.passa / 100) * 5.2)}
                  strokeLinecap="round"
                  strokeDasharray="10 8"
                  markerEnd={`url(#${uid}-arr-${raio.key})`}
                  opacity={Math.max(0.2, raio.passa / 100)}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="18"
                    to="0"
                    dur={`${1.3 + idx * 0.15}s`}
                    repeatCount="indefinite"
                  />
                </path>

                {/* Badge % que entra na sala */}
                <g transform={`translate(622, ${raio.y - 14})`}>
                  <rect
                    width="102"
                    height="28"
                    rx="14"
                    fill="#ffffff"
                    stroke={raio.cor}
                    strokeWidth="1.5"
                  />
                  <text
                    x="51"
                    y="18"
                    textAnchor="middle"
                    fill={raio.cor}
                    fontSize="11.5"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    {raio.passa}% entra
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Resumo explicativo + KPIs */}
      <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${cfg.corBadge}`}
          >
            Fator Solar efetivo: {cfg.fsEfetivo}
          </span>
          <span className="text-xs font-extrabold text-[#18221F]">{cfg.label}</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#52605B]">{cfg.resumo}</p>
      </div>

      <p className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#6B7570]">
        <span>
          *Modelo didático espectral (norma EN 410 / NFRC). O índice de seletividade LSG = TL ÷ FS
          indica quanta luz natural entra por unidade de calor (acima de 1,6 é excelente).
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
          <Sparkles className="size-3" /> EN 410 · ASHRAE Fundamentals
        </span>
      </p>
    </div>
  );
}

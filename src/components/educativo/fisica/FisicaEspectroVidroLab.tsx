import { useId, useState } from "react";

type ProtecaoVidroId = "comum" | "cortina" | "seletivo" | "brise";

const CONFIG_ESPECTRO: Record<
  ProtecaoVidroId,
  {
    label: string;
    sub: string;
    uvPassaPct: number;
    luzPassaPct: number;
    irPassaPct: number;
    fsEfetivo: string;
    estado: "critico" | "alerta" | "bom" | "ideal";
    resumo: string;
  }
> = {
  comum: {
    label: "Vidro incolor comum",
    sub: "FS 0,85 · TL 88%",
    uvPassaPct: 70,
    luzPassaPct: 88,
    irPassaPct: 82,
    fsEfetivo: "0,85",
    estado: "critico",
    resumo:
      "Claridade alta, mas o infravermelho (calor) e o UV entram livres e transformam a sala em estufa.",
  },
  cortina: {
    label: "Vidro + cortina interna",
    sub: "FS efetivo ~0,62",
    uvPassaPct: 25,
    luzPassaPct: 15,
    irPassaPct: 62,
    fsEfetivo: "~0,62",
    estado: "alerta",
    resumo:
      "Perde 85% da vista e da luz natural, mas como o sol já passou pelo vidro, a cortina esquenta e irradia calor para dentro.",
  },
  seletivo: {
    label: "Vidro espectro-seletivo",
    sub: "FS 0,36 · TL 64%",
    uvPassaPct: 1,
    luzPassaPct: 64,
    irPassaPct: 18,
    fsEfetivo: "0,36",
    estado: "bom",
    resumo:
      "As camadas metálicas Low-E barram a maior parte do infravermelho e deixam passar 64% da luz natural. Com uma das chapas laminada (PVB), o conjunto barra mais de 99% do UV.",
  },
  brise: {
    label: "Seletivo + brise externo",
    sub: "FS efetivo ~0,13",
    uvPassaPct: 1,
    luzPassaPct: 52,
    irPassaPct: 8,
    fsEfetivo: "~0,13 (−85%)",
    estado: "ideal",
    resumo:
      "O brise intercepta o sol direto antes de tocar a fachada e o vidro seletivo filtra o calor difuso restante.",
  },
};

export default function FisicaEspectroVidroLab() {
  const uid = useId().replace(/:/g, "");
  const [modo, setModo] = useState<ProtecaoVidroId>("comum");
  const cfg = CONFIG_ESPECTRO[modo];

  const estiloEstado =
    cfg.estado === "critico"
      ? { dot: "bg-[#A84432]", text: "text-[#8C3122]", box: "border-[#E6C5BC] bg-[#FBF2EF]" }
      : cfg.estado === "alerta"
        ? { dot: "bg-[#C58B2B]", text: "text-[#7A5412]", box: "border-[#E6D6B5] bg-[#FBF7EC]" }
        : { dot: "bg-[#255841]", text: "text-[#255841]", box: "border-[#C9DDD1] bg-[#EDF5F0]" };

  const raios = [
    {
      key: "uv",
      nome: "UV (desbotamento)",
      y: 78,
      cor: "#5E5B73",
      passa: cfg.uvPassaPct,
    },
    {
      key: "vis",
      nome: "Luz visível (claridade)",
      y: 136,
      cor: "#C58B2B",
      passa: cfg.luzPassaPct,
    },
    {
      key: "ir",
      nome: "Infravermelho (calor)",
      y: 194,
      cor: "#A84432",
      passa: cfg.irPassaPct,
    },
  ];

  const xBarreira = modo === "brise" ? 260 : 308;
  const xSaida = modo === "cortina" ? 378 : 344;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* PRANCHA ESPECTRAL + LEITURA ÚNICA (topo no mobile, direita no desktop) */}
        <div className="order-1 space-y-4 lg:order-2 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-[#DCE2DD] bg-[#FAFBF8]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDE8] px-4 py-2.5 text-xs">
              <span className="font-medium text-[#18221F]">
                Separação espectral — {cfg.label}
              </span>
              <span className="font-mono text-[#55635D]">FS efetivo {cfg.fsEfetivo}</span>
            </div>

            <div className="p-2.5 sm:p-4">
              <svg
                viewBox="0 0 640 248"
                className="h-auto w-full select-none"
                role="img"
                aria-label="Diagrama técnico mostrando a porcentagem de UV, luz visível e infravermelho que atravessa a fachada"
              >
                <defs>
                  {raios.map((r) => (
                    <marker
                      key={r.key}
                      id={`${uid}-arr-${r.key}`}
                      viewBox="0 0 10 10"
                      refX="7"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto"
                    >
                      <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={r.cor} />
                    </marker>
                  ))}
                </defs>

                {/* Cabeçalhos discretos das 3 zonas */}
                <text x="110" y="24" textAnchor="middle" fill="#55635D" fontSize="11" fontWeight="600" fontFamily="sans-serif">
                  Sol externo
                </text>
                <text x="322" y="24" textAnchor="middle" fill="#2E5A72" fontSize="11" fontWeight="600" fontFamily="sans-serif">
                  {modo === "brise" ? "Brise + seletivo" : modo === "cortina" ? "Vidro + cortina" : "Vidro"}
                </text>
                <text x="515" y="24" textAnchor="middle" fill="#18221F" fontSize="11" fontWeight="600" fontFamily="sans-serif">
                  Interior da sala
                </text>

                {/* Fundo suave do interior */}
                <rect
                  x="388"
                  y="38"
                  width="238"
                  height="186"
                  rx="8"
                  fill="#FFFFFF"
                  stroke="#DCE2DD"
                  strokeWidth="1"
                />

                {/* Sol sóbrio em ocre */}
                <circle cx="44" cy="136" r="24" fill="#EFECE4" />
                <circle cx="44" cy="136" r="13" fill="#C58B2B" />

                {/* Brise externo */}
                {modo === "brise" && (
                  <g>
                    {[52, 82, 112, 142, 172, 202].map((y) => (
                      <rect
                        key={y}
                        x="262"
                        y={y}
                        width="24"
                        height="7"
                        rx="2"
                        fill="#7A5A3A"
                      />
                    ))}
                  </g>
                )}

                {/* Lâmina de vidro */}
                {modo === "seletivo" || modo === "brise" ? (
                  <g>
                    <rect
                      x="306"
                      y="38"
                      width="10"
                      height="186"
                      rx="2"
                      fill="#DCE9F0"
                      stroke="#3E6F8C"
                      strokeWidth="1.2"
                    />
                    <rect x="316" y="38" width="12" height="186" fill="#EDF3F6" />
                    <rect
                      x="328"
                      y="38"
                      width="10"
                      height="186"
                      rx="2"
                      fill="#DCE9F0"
                      stroke="#3E6F8C"
                      strokeWidth="1.2"
                    />
                    {/* Camada Low-E */}
                    <line
                      x1="316"
                      y1="40"
                      x2="316"
                      y2="222"
                      stroke="#255841"
                      strokeWidth="2.2"
                      strokeDasharray="4 3"
                    />
                  </g>
                ) : (
                  <rect
                    x="314"
                    y="38"
                    width="14"
                    height="186"
                    rx="2"
                    fill="#DCE9F0"
                    stroke="#3E6F8C"
                    strokeWidth="1.2"
                  />
                )}

                {/* Cortina interna + bolsão quente */}
                {modo === "cortina" && (
                  <g>
                    <rect x="330" y="42" width="36" height="178" fill="#C86D51" opacity="0.18" />
                    <path
                      d="M 368 40 Q 374 66 368 92 T 368 144 T 368 196 L 368 222"
                      fill="none"
                      stroke="#9E6E4E"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                    />
                    <text
                      x="348"
                      y="238"
                      textAnchor="middle"
                      fill="#8C3122"
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="monospace"
                    >
                      Bolsão ~52 °C
                    </text>
                  </g>
                )}

                {/* 3 raios solares separados */}
                {raios.map((raio) => {
                  const refletido = raio.passa < 50;
                  return (
                    <g key={raio.key}>
                      {/* Chegando */}
                      <line
                        x1="74"
                        y1={raio.y}
                        x2={xBarreira - 4}
                        y2={raio.y}
                        stroke={raio.cor}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        markerEnd={`url(#${uid}-arr-${raio.key})`}
                      />
                      <text
                        x="166"
                        y={raio.y - 9}
                        textAnchor="middle"
                        fill={raio.cor}
                        fontSize="10.5"
                        fontWeight="600"
                        fontFamily="sans-serif"
                      >
                        {raio.nome}
                      </text>

                      {/* Refletido */}
                      {refletido && (
                        <line
                          x1={xBarreira}
                          y1={raio.y}
                          x2={xBarreira - 48}
                          y2={raio.y - 20}
                          stroke={raio.cor}
                          strokeWidth="2.2"
                          strokeDasharray="4 4"
                          markerEnd={`url(#${uid}-arr-${raio.key})`}
                          opacity="0.7"
                        />
                      )}

                      {/* Transmitido para dentro */}
                      <line
                        x1={xSaida}
                        y1={raio.y}
                        x2="514"
                        y2={raio.y}
                        stroke={raio.cor}
                        strokeWidth={Math.max(1.5, (raio.passa / 100) * 4.5)}
                        strokeLinecap="round"
                        markerEnd={`url(#${uid}-arr-${raio.key})`}
                        opacity={Math.max(0.22, raio.passa / 100)}
                      />

                      {/* Leitura percentual limpa */}
                      <g transform={`translate(526, ${raio.y - 13})`}>
                        <rect
                          width="88"
                          height="26"
                          rx="6"
                          fill="#FAFBF8"
                          stroke={raio.cor}
                          strokeWidth="1.1"
                        />
                        <text
                          x="44"
                          y="16.5"
                          textAnchor="middle"
                          fill={raio.cor}
                          fontSize="11"
                          fontWeight="700"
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

            {/* Faixa única de leitura espectral */}
            <dl className="grid grid-cols-3 divide-x divide-[#EAEDE8] border-t border-[#EAEDE8] bg-white">
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">UV (desbotamento)</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#5E5B73] sm:text-lg">
                  {cfg.uvPassaPct}%
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Luz visível (TL)</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#9A6A1B] sm:text-lg">
                  {cfg.luzPassaPct}%
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-4">
                <dt className="text-[11px] text-[#55635D]">Infravermelho (calor)</dt>
                <dd
                  className={`mt-0.5 font-mono text-base font-semibold tabular-nums sm:text-lg ${
                    cfg.irPassaPct <= 20 ? "text-[#255841]" : "text-[#A84432]"
                  }`}
                >
                  {cfg.irPassaPct}%
                </dd>
              </div>
            </dl>
          </div>

          {/* Diagnóstico editorial */}
          <div className={`rounded-xl border px-4 py-3.5 ${estiloEstado.box}`}>
            <div className="flex items-center gap-2">
              <span className={`size-2 shrink-0 rounded-full ${estiloEstado.dot}`} />
              <span className={`text-xs font-semibold ${estiloEstado.text}`}>
                Fator Solar efetivo: {cfg.fsEfetivo}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-[#18221F]">{cfg.label}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#4A5853]">{cfg.resumo}</p>
          </div>
        </div>

        {/* CONTROLES (abaixo no mobile, esquerda no desktop) */}
        <div className="order-2 rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] p-4 sm:p-5 lg:order-1 lg:col-span-5">
          <p className="text-xs font-semibold text-[#18221F]">Solução na fachada envidraçada</p>
          <p className="mt-1 text-xs leading-relaxed text-[#55635D]">
            Compare como cada camada filtra separadamente o calor invisível e a luz natural.
          </p>

          <div
            className="mt-3.5 space-y-2"
            role="radiogroup"
            aria-label="Selecionar tipo de proteção no vidro"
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
                  className={`w-full rounded-lg border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                    ativo
                      ? "border-[#255841] bg-[#255841] text-white"
                      : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]/55"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold">{item.label}</span>
                    <span
                      className={`shrink-0 font-mono text-[11px] ${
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

          <div className="mt-5 border-t border-[#DCE2DD] pt-4 text-xs leading-relaxed text-[#55635D]">
            <p>
              <strong className="text-[#18221F]">Regra prática (índice LSG):</strong> divida a luz
              visível (TL) pelo Fator Solar (FS). Vidros acima de{" "}
              <span className="font-mono font-semibold text-[#255841]">1,6</span> entregam sala
              clara com baixo ganho de calor.
            </p>
          </div>
        </div>
      </div>

      {/* Nota normativa */}
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEDE8] pt-3 text-xs text-[#55635D]">
        <span>Modelo didático espectral para comparação de fachadas envidraçadas.</span>
        <span className="font-mono text-[#255841]">EN 410 · NFRC</span>
      </p>
    </div>
  );
}

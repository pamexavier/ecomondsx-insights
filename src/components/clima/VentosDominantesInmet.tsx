import { useState } from "react";
import { Wind } from "lucide-react";
import {
  formatarDistanciaComAlvo,
  formatarNumeroBr,
  type EstacaoInmetResumo,
} from "@/lib/climaBrasil";

const DIRECOES = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "L",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSO",
  "SO",
  "OSO",
  "O",
  "ONO",
  "NO",
  "NNO",
] as const;

const PERIODOS = [
  { id: "anual", nome: "Ano todo", indice: 0 },
  { id: "verao", nome: "Verão", indice: 1 },
  { id: "outono", nome: "Outono", indice: 2 },
  { id: "inverno", nome: "Inverno", indice: 3 },
  { id: "primavera", nome: "Primavera", indice: 4 },
] as const;

interface VentosDominantesInmetProps {
  estacao: EstacaoInmetResumo;
  distanciaKm: number;
  alvoDistancia?: "cidade" | "imovel";
  /** Vento médio anual da base da norma, quando a página também mostra esse número. */
  ventoEstimadoMs?: number | null;
}

export default function VentosDominantesInmet({
  estacao,
  distanciaKm,
  alvoDistancia = "cidade",
  ventoEstimadoMs = null,
}: VentosDominantesInmetProps) {
  const [periodoAtivo, setPeriodoAtivo] = useState<(typeof PERIODOS)[number]["id"]>("anual");
  const periodo = PERIODOS.find((item) => item.id === periodoAtivo) ?? PERIODOS[0];
  const resumo = estacao.ventosPorPeriodo[periodo.indice];
  const setorDominante = resumo?.setor ?? 0;
  const frequencia = resumo?.frequenciaPct;
  const setorValido =
    setorDominante >= 0 &&
    setorDominante < DIRECOES.length &&
    Number.isInteger(setorDominante) &&
    frequencia != null &&
    (resumo?.observacoes ?? 0) > 0;

  const angle = ((setorDominante * 22.5 - 90) * Math.PI) / 180;
  const pointX = 110 + 65 * Math.cos(angle);
  const pointY = 110 + 65 * Math.sin(angle);

  return (
    <section
      aria-labelledby="ventos-dominantes-titulo"
      className="rounded-2xl border border-[#DCE2DD] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#255841]">
            <Wind className="size-4" aria-hidden="true" />
            <h2 id="ventos-dominantes-titulo" className="text-sm font-semibold">
              Ventos predominantes
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#55635D]">
            Direção de onde o vento sopra · estação INMET {estacao.codigoWmo}
          </p>
        </div>
        <div
          className="flex flex-wrap gap-1 rounded-xl bg-[#F3F6F3] p-1"
          role="group"
          aria-label="Período dos ventos predominantes"
        >
          {PERIODOS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriodoAtivo(item.id)}
              aria-pressed={periodoAtivo === item.id}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#255841] ${
                periodoAtivo === item.id
                  ? "bg-[#255841] text-white"
                  : "text-[#42514A] hover:bg-white"
              }`}
            >
              {item.nome}
            </button>
          ))}
        </div>
      </div>

      {setorValido ? (
        <div className="mt-5 grid items-center gap-5 sm:grid-cols-[minmax(190px,240px)_1fr]">
          <svg
            viewBox="0 0 220 220"
            className="mx-auto w-full max-w-[220px]"
            role="img"
            aria-label={`Bússola de vento ${periodo.nome.toLowerCase()}: predominância de ${DIRECOES[setorDominante]}`}
          >
            {[35, 70].map((radius) => (
              <circle
                key={radius}
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="#E4EBE5"
                strokeWidth="1"
              />
            ))}
            {[
              ["N", 110, 14],
              ["NE", 181, 42],
              ["L", 207, 113],
              ["SE", 181, 183],
              ["S", 110, 207],
              ["SO", 39, 183],
              ["O", 13, 113],
              ["NO", 39, 42],
            ].map(([label, x, y]) => (
              <text
                key={label}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#42514A"
                fontSize="10"
                fontWeight="600"
              >
                {label}
              </text>
            ))}
            <line
              x1="110"
              y1="110"
              x2={pointX}
              y2={pointY}
              stroke="#255841"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx={pointX} cy={pointY} r="6" fill="#255841" stroke="white" strokeWidth="2" />
            <circle cx="110" cy="110" r="4" fill="#2E5A72" />
          </svg>

          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
              <div>
                <span className="block text-xs text-[#55635D]">Direção mais frequente</span>
                <strong className="mt-0.5 block text-3xl font-semibold text-[#255841]">
                  {DIRECOES[setorDominante]}
                  <span className="ml-2 text-base font-medium text-[#42514A]">
                    {formatarNumeroBr(frequencia, 1)}% das horas válidas
                  </span>
                </strong>
              </div>
              {resumo?.velocidadeMediaMs != null && (
                <div>
                  <span className="block text-xs text-[#55635D]">Velocidade média</span>
                  <strong className="mt-0.5 block text-lg font-semibold text-[#18221F]">
                    {formatarNumeroBr(resumo.velocidadeMediaMs, 1)} m/s
                  </strong>
                </div>
              )}
            </div>
            <p className="text-xs leading-relaxed text-[#55635D]">
              {`Dados da estação automática ${estacao.nome} (${estacao.codigoWmo}), ${formatarDistanciaComAlvo(distanciaKm, alvoDistancia)}.`}{" "}
              Série INMET 2021–2025. Horas com velocidade até 0,5 m/s não entram no cálculo.
              {ventoEstimadoMs != null &&
                ` A média anual pode ser diferente dos ${formatarNumeroBr(ventoEstimadoMs, 1)} m/s do resumo da cidade: aquele número é uma estimativa da base do LabEEE/UFSC; este foi medido na estação.`}
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-5 rounded-xl border border-dashed border-[#DCE2DD] bg-[#F8F9F6] px-4 py-5 text-sm text-[#55635D]">
          Ainda não há observações válidas de direção do vento para esta estação e período.
        </p>
      )}
    </section>
  );
}

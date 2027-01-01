import { useEffect, useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { AlertTriangle, Lightbulb } from "lucide-react";
import {
  ajusteAltitudeDaEstacao,
  formatarDistanciaComAlvo,
  formatarNumeroBr,
  formatarTempC,
  LIMITE_ESTACAO_DISTANTE_KM,
  MESES_CURTOS,
  MESES_NOMES,
  type EstacaoInmetResumo,
} from "@/lib/climaBrasil";
import {
  calcularDiaTipico,
  descreverDiaTipico,
  dicaDoDiaTipico,
  textoHora,
  type DadosDiaTipico,
  type Sensacao,
} from "@/lib/diaTipico";

const SENSACOES: Record<Sensacao, { nome: string; cor: string }> = {
  frio: { nome: "Frio", cor: "#2A5F9E" },
  fresco: { nome: "Fresco", cor: "#5AA9D6" },
  conforto: { nome: "Confortável", cor: "#3F9B6C" },
  calor: { nome: "Calor", cor: "#D4692E" },
};
const ORDEM: Sensacao[] = ["frio", "fresco", "conforto", "calor"];

interface DiaTipicoProps {
  /** Estação automática da cidade, sem a troca pela normal 1991-2020. */
  estacao: EstacaoInmetResumo;
  distanciaKm: number;
  cidadeNome: string;
  altitudeCidadeM: number | null;
  /** O gráfico mensal da página usa a normal 1991-2020 nas temperaturas. */
  mensalUsaNormal: boolean;
}

export default function DiaTipico({
  estacao,
  distanciaKm,
  cidadeNome,
  altitudeCidadeM,
  mensalUsaNormal,
}: DiaTipicoProps) {
  const codigo = estacao.codigoWmo;
  const [dados, setDados] = useState<DadosDiaTipico | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [mes, setMes] = useState(0);
  const [hora, setHora] = useState<number | null>(null);
  const [estreito, setEstreito] = useState(false);
  const tituloId = useId();

  useEffect(() => {
    const controle = new AbortController();
    setDados(null);
    setFalhou(false);
    setHora(null);
    fetch(`/dados/dia-tipico/${codigo}.json`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: DadosDiaTipico) => {
        const atual = new Date().getMonth();
        setMes(d.t[atual] ? atual : Math.max(0, d.t.findIndex(Boolean)));
        setDados(d);
      })
      .catch(() => {
        if (!controle.signal.aborted) setFalhou(true);
      });
    return () => controle.abort();
  }, [codigo]);

  // No celular o desenho é mais estreito, para as letras não encolherem
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const atualizar = () => setEstreito(mq.matches);
    atualizar();
    mq.addEventListener("change", atualizar);
    return () => mq.removeEventListener("change", atualizar);
  }, []);

  const ajusteC = ajusteAltitudeDaEstacao(estacao.altitude, altitudeCidadeM);
  const dias = dados?.t.map((curva) => (curva ? calcularDiaTipico(curva, ajusteC) : null));
  const dia = dias?.[mes];
  if (dados && !dias?.some(Boolean)) return null;

  const avisos: string[] = [];
  if (distanciaKm >= LIMITE_ESTACAO_DISTANTE_KM) {
    avisos.push(
      `A estação fica a ${formatarNumeroBr(distanciaKm, 0)} km: use como referência da região, não como medição de ${cidadeNome}.`,
    );
  }
  if (ajusteC !== 0) {
    avisos.push(
      `A cidade e a estação ficam em altitudes diferentes. Por isso, ${ajusteC > 0 ? "somamos" : "subtraímos"} ${formatarNumeroBr(Math.abs(ajusteC), 1)} °C ${ajusteC > 0 ? "a" : "de"} todas as horas (0,6 °C a cada 100 m). É uma estimativa.`,
    );
  }
  if (dia && dados?.anos[mes] === 1) {
    avisos.push(`${MESES_NOMES[mes]} tem só um ano de leituras: pode não representar bem o mês.`);
  }

  return (
    <section
      aria-labelledby={tituloId}
      className="space-y-5 rounded-2xl border border-[#DCE2DD] bg-white p-4 sm:p-7"
    >
      <div>
        <p className="font-mono text-[11px] font-medium text-[#255841]">
          Dia típico · INMET 2021–2025
        </p>
        <h2
          id={tituloId}
          className="mt-1 text-display text-2xl font-medium text-[#18221F] sm:text-3xl"
        >
          Como a temperatura muda ao longo do dia em {cidadeNome}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5853]">
          Escolha o mês. O número em cada botão mostra quantas das 24 horas têm temperatura
          confortável do lado de fora.
        </p>
      </div>

      {falhou ? (
        <p role="status" className="text-sm text-[#4A5853]">
          Não foi possível carregar o dia típico agora. Recarregue a página para tentar de novo.
        </p>
      ) : (
        <>
          <div
            role="group"
            aria-label="Mês"
            className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12"
          >
            {MESES_CURTOS.map((nome, i) => {
              const d = dias?.[i];
              const ativo = dia != null && i === mes;
              return (
                <button
                  key={nome}
                  type="button"
                  disabled={!d}
                  aria-pressed={ativo}
                  aria-label={
                    d
                      ? `${MESES_NOMES[i]}: ${d.horas.conforto} horas confortáveis`
                      : `${MESES_NOMES[i]}: ${dias ? "sem leituras suficientes" : "carregando"}`
                  }
                  onClick={() => setMes(i)}
                  className={`min-h-11 rounded-xl border px-1 py-1.5 text-center transition-colors disabled:cursor-not-allowed ${
                    ativo
                      ? "border-[#255841] bg-[#255841] text-white"
                      : d
                        ? "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]"
                        : "border-[#ECEFE9] bg-[#F8F9F6] text-[#55635D]"
                  }`}
                >
                  <span className="block text-xs">{nome}</span>
                  <span className="block text-sm font-semibold">
                    {d ? `${d.horas.conforto} h` : "—"}
                  </span>
                </button>
              );
            })}
          </div>

          {dia ? (
            <>
              <div aria-live="polite" className="max-w-3xl space-y-2">
                <p className="text-base leading-relaxed text-[#18221F]">
                  {descreverDiaTipico(dia, MESES_NOMES[mes])} A hora mais quente é a{" "}
                  {textoHora(dia.maxima.hora, "da")}, com {formatarTempC(dia.maxima.valor)}, e a
                  mais fria é a {textoHora(dia.minima.hora, "da")}, com{" "}
                  {formatarTempC(dia.minima.valor)}.
                </p>
                <p className="flex items-start gap-2 text-sm leading-relaxed text-[#4A5853]">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-[#255841]" aria-hidden />
                  <span>{dicaDoDiaTipico(dia)}</span>
                </p>
              </div>
              <GraficoDoDia
                dia={dia}
                dias={dias?.filter((d) => d != null) ?? []}
                mesNome={MESES_NOMES[mes]}
                estreito={estreito}
                hora={hora}
                setHora={setHora}
              />
            </>
          ) : (
            <div className="min-h-96" aria-busy="true" />
          )}
        </>
      )}

      {avisos.length > 0 && !falhou && (
        <div
          role="note"
          className="flex max-w-3xl items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
          <span>{avisos.join(" ")}</span>
        </div>
      )}

      <div className="max-w-3xl space-y-2 text-xs leading-relaxed text-[#55635D]">
        <p>
          É a média de cada hora em todos os dias do mês, na estação automática {codigo}{" "}
          {estacao.nome}, {formatarDistanciaComAlvo(distanciaKm)}
          {dia && dados ? ` (${dados.anos[mes]} de 5 anos com leituras suficientes)` : ""}. Há dias
          mais quentes e mais frios do que esse.
          {mensalUsaNormal
            ? " O gráfico mês a mês, acima, usa as médias de 1991 a 2020, e por isso os valores podem ser diferentes."
            : ""}
        </p>
        <p>
          A faixa de conforto vem da norma internacional ASHRAE 55, para casas ventiladas por
          janelas: é a temperatura aceita por cerca de 80% das pessoas, e acompanha o clima de cada
          mês. Abaixo dela chamamos de fresco e, com menos de 18 °C, de frio (mínimo recomendado
          pela Organização Mundial da Saúde dentro de casa). A comparação é com o ar de fora, na
          sombra. Sol direto, umidade, vento e a própria construção mudam a sensação dentro de casa.
        </p>
      </div>
    </section>
  );
}

function GraficoDoDia({
  dia,
  dias,
  mesNome,
  estreito,
  hora,
  setHora,
}: {
  dia: ReturnType<typeof calcularDiaTipico>;
  dias: ReturnType<typeof calcularDiaTipico>[];
  mesNome: string;
  estreito: boolean;
  hora: number | null;
  setHora: (h: number | null) => void;
}) {
  const W = estreito ? 330 : 760;
  const H = estreito ? 250 : 290;
  const esq = 34;
  const dir = 12;
  const topo = 14;
  const alturaFaixa = 14;
  const base = H - 24 - alturaFaixa - 8;

  // Mesma escala nos 12 meses, para a comparação entre eles ser justa
  const minC =
    Math.floor((Math.min(...dias.map((d) => Math.min(d.minima.valor, d.faixa.min))) - 1) / 5) * 5;
  const maxC =
    Math.ceil((Math.max(...dias.map((d) => Math.max(d.maxima.valor, d.faixa.max))) + 1) / 5) * 5;
  const marcas: number[] = [];
  for (let t = minC; t <= maxC; t += 5) marcas.push(t);

  const x = (h: number) => esq + (h / 24) * (W - esq - dir);
  const y = (t: number) => base - ((t - minC) / (maxC - minC)) * (base - topo);
  // A curva fecha às 24h com o valor da meia-noite
  const pontos = [...dia.temperaturas, dia.temperaturas[0]];
  const linha = pontos
    .map((t, h) => `${h ? "L" : "M"}${x(h).toFixed(1)} ${y(t).toFixed(1)}`)
    .join("");

  const h = hora ?? dia.maxima.hora;
  const sensacaoDaHora = dia.sensacoes[h];

  const apontar = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHora(Math.min(23, Math.max(0, Math.round(((px - esq) / (W - esq - dir)) * 24))));
  };
  const teclar = (e: KeyboardEvent<SVGSVGElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    setHora((h + passo + 24) % 24);
  };

  // Trechos da tira, sem dar a volta na meia-noite
  const trechos: { s: Sensacao; de: number; ate: number }[] = [];
  dia.sensacoes.forEach((s, i) => {
    const u = trechos[trechos.length - 1];
    if (u?.s === s) u.ate = i + 1;
    else trechos.push({ s, de: i, ate: i + 1 });
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-sm text-[#4A5853]">
          <strong className="text-lg font-semibold text-[#18221F]">
            {formatarTempC(dia.temperaturas[h])}
          </strong>{" "}
          {textoHora(h, "à")} · {SENSACOES[sensacaoDaHora].nome.toLowerCase()}
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4A5853]">
          {ORDEM.filter((s) => dia.horas[s] > 0).map((s) => (
            <li key={s} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: SENSACOES[s].cor }} />
              {SENSACOES[s].nome}: {dia.horas[s]} h
            </li>
          ))}
        </ul>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-pan-y select-none rounded-lg focus-visible:outline-2 focus-visible:outline-[#255841]"
        role="slider"
        tabIndex={0}
        aria-label={`Temperatura hora a hora em ${mesNome.toLowerCase()}`}
        aria-valuemin={0}
        aria-valuemax={23}
        aria-valuenow={h}
        aria-valuetext={`${h} horas: ${formatarTempC(dia.temperaturas[h])}`}
        onPointerMove={apontar}
        onPointerDown={apontar}
        onPointerLeave={() => setHora(null)}
        onKeyDown={teclar}
      >
        {marcas.map((t) => (
          <g key={t}>
            <line x1={esq} x2={W - dir} y1={y(t)} y2={y(t)} stroke="#E6EAE6" />
            <text x={esq - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#55635D">
              {t}°
            </text>
          </g>
        ))}
        <rect
          x={esq}
          y={y(dia.faixa.max)}
          width={W - esq - dir}
          height={y(dia.faixa.min) - y(dia.faixa.max)}
          fill={SENSACOES.conforto.cor}
          opacity="0.14"
        />
        <text x={esq + 6} y={y(dia.faixa.max) + 14} fontSize="11" fill="#33463D">
          Conforto: {formatarNumeroBr(dia.faixa.min, 1)} a {formatarTempC(dia.faixa.max)}
        </text>
        <line x1={x(h)} x2={x(h)} y1={topo} y2={base} stroke="#8A9690" />
        <path
          d={linha}
          fill="none"
          stroke="#18221F"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx={x(h)}
          cy={y(dia.temperaturas[h])}
          r="5"
          fill="#18221F"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        {trechos.map((p) => (
          <rect
            key={p.de}
            x={x(p.de) + 1}
            y={base + 8}
            width={x(p.ate) - x(p.de) - 2}
            height={alturaFaixa}
            rx="3"
            fill={SENSACOES[p.s].cor}
          />
        ))}
        {(estreito ? [0, 6, 12, 18, 24] : [0, 3, 6, 9, 12, 15, 18, 21, 24]).map((v) => (
          <text
            key={v}
            x={x(v)}
            y={H - 5}
            textAnchor={v === 24 ? "end" : "middle"}
            fontSize="11"
            fill="#55635D"
          >
            {v}h
          </text>
        ))}
      </svg>

      <details className="text-sm text-[#4A5853]">
        <summary className="cursor-pointer font-medium text-[#255841]">
          Ver as 24 horas em números
        </summary>
        <ul className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 tabular-nums sm:grid-cols-6">
          {dia.temperaturas.map((t, i) => (
            <li key={i} className="flex justify-between border-b border-[#ECEFE9] py-1">
              <span>{i}h</span>
              <span className="font-medium text-[#18221F]">{formatarNumeroBr(t, 1)}°</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

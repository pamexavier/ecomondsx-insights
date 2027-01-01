import { useEffect, useState } from "react";
import { AlertTriangle, CloudRain, Droplets, Thermometer } from "lucide-react";
import {
  avaliarRepresentatividadeEstacao,
  distanciaDasTemperaturasKm,
  calcularDistanciaCoordenadasKm,
  formatarChuvaAnual,
  formatarChuvaMm,
  formatarDistanciaComAlvo,
  formatarNumeroBr,
  formatarUmidade,
  descreverFonteDados,
  notasDadosEstimados,
  periodoDadosEstacao,
  type EstacaoInmetResumo,
  type ReferenciaDistanciaClima,
} from "@/lib/climaBrasil";

interface ClimogramaInmetProps {
  estacao: EstacaoInmetResumo;
  distanciaKm: number;
  cidadeNome: string;
  /** Altitude do município (m), para avisar quando difere muito da estação. */
  altitudeLocalM?: number | null;
  /** Coordenadas do centro da cidade ou do imóvel para calcular e rotular a distância real de cada estação. */
  referenciaDistancia?: ReferenciaDistanciaClima | null;
  /** Aviso extra, mostrado junto do aviso de distância e altitude. */
  avisoExtra?: string | null;
  compactoPdf?: boolean;
  /** Mostra também os 12 meses em tabela (páginas de cidade). */
  mostrarTabela?: boolean;
}

export default function ClimogramaInmet({
  estacao,
  distanciaKm,
  cidadeNome,
  altitudeLocalM,
  referenciaDistancia = null,
  avisoExtra = null,
  compactoPdf = false,
  mostrarTabela = false,
}: ClimogramaInmetProps) {
  const [mesAtivoIdx, setMesAtivoIdx] = useState<number>(0);
  const meses = estacao.meses;
  const ativo = meses[mesAtivoIdx] ?? meses[0];
  const representatividade = avaliarRepresentatividadeEstacao(
    distanciaDasTemperaturasKm(estacao, distanciaKm),
    altitudeLocalM,
    estacao.altitude,
  );
  const aviso = [representatividade.aviso, avisoExtra].filter(Boolean).join(" ");
  const alvo = referenciaDistancia?.alvo ?? "cidade";
  // O nome em destaque é o da estação que mediu as temperaturas desenhadas; a fonte de cada
  // grandeza (a normal pode cobrir só a chuva) vem na descrição abaixo do gráfico.
  const nfPrincipal = estacao.normal9120?.temperatura ? estacao.normal9120 : null;
  const distanciaPrincipalKm =
    nfPrincipal &&
    referenciaDistancia &&
    typeof nfPrincipal.latitude === "number" &&
    typeof nfPrincipal.longitude === "number"
      ? calcularDistanciaCoordenadasKm(
          referenciaDistancia.lat,
          referenciaDistancia.lng,
          nfPrincipal.latitude,
          nfPrincipal.longitude,
        )
      : referenciaDistancia
        ? calcularDistanciaCoordenadasKm(
            referenciaDistancia.lat,
            referenciaDistancia.lng,
            estacao.latitude,
            estacao.longitude,
          )
        : distanciaKm;
  const rotuloEstacaoCabecalho = nfPrincipal
    ? `${nfPrincipal.nome} (${nfPrincipal.codigo}, Normal 1991–2020)`
    : `${estacao.nome} (${estacao.codigoWmo})`;
  const textoDistancia = formatarDistanciaComAlvo(distanciaPrincipalKm, alvo);
  const distanciaAutoKm = referenciaDistancia
    ? calcularDistanciaCoordenadasKm(
        referenciaDistancia.lat,
        referenciaDistancia.lng,
        estacao.latitude,
        estacao.longitude,
      )
    : distanciaKm;
  const complementoAutomatica = nfPrincipal
    ? ` · Vento/orvalho: ${estacao.nome} (${estacao.codigoWmo}, 2021–2025, ${formatarDistanciaComAlvo(distanciaAutoKm, alvo)})`
    : "";
  const textoAltitude =
    estacao.altitude != null ? ` · Alt. ${formatarNumeroBr(estacao.altitude, 0)} m` : "";
  const notasEstimativas = notasDadosEstimados(estacao);
  const periodo = periodoDadosEstacao(estacao);
  const fonteDados = descreverFonteDados(estacao, referenciaDistancia);

  const mesMaisQuente = meses.reduce((best, m) => (m.tempMax > best.tempMax ? m : best), meses[0]);
  const mesMaisFrio = meses.reduce((best, m) => (m.tempMin < best.tempMin ? m : best), meses[0]);
  const mesMaisChuvoso = meses.reduce(
    (best, m) => ((m.chuvaMm ?? -1) > (best.chuvaMm ?? -1) ? m : best),
    meses[0],
  );

  const maxChuva = Math.max(120, ...meses.map((m) => m.chuvaMm ?? 0)) * 1.12;
  const minTemp = Math.floor(Math.min(8, ...meses.map((m) => m.tempMin)) - 2);
  const maxTemp = Math.ceil(Math.max(34, ...meses.map((m) => m.tempMax)) + 2);

  // No celular o desenho é mais estreito, para as letras não encolherem
  const [telaEstreita, setTelaEstreita] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const atualizar = () => setTelaEstreita(mq.matches);
    atualizar();
    mq.addEventListener("change", atualizar);
    return () => mq.removeEventListener("change", atualizar);
  }, []);
  const estreito = telaEstreita && !compactoPdf;
  const W = estreito ? 330 : 720;
  const H = compactoPdf ? 205 : 260;
  const padL = estreito ? 26 : 44;
  const padR = estreito ? 38 : 46;
  const padT = compactoPdf ? 16 : 22;
  const padB = compactoPdf ? 26 : 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepX = plotW / 12;

  const xCenter = (idx: number) => padL + stepX * idx + stepX / 2;
  const yTemp = (t: number) =>
    padT + plotH - ((t - minTemp) / Math.max(1, maxTemp - minTemp)) * plotH;
  const yChuva = (mm: number) => padT + plotH - (mm / maxChuva) * plotH;

  const linePath = (getter: (m: (typeof meses)[number]) => number) =>
    meses
      .map(
        (m, idx) =>
          `${idx === 0 ? "M" : "L"} ${xCenter(idx).toFixed(1)} ${yTemp(getter(m)).toFixed(1)}`,
      )
      .join(" ");

  const tempTicks = [minTemp, Math.round((minTemp + maxTemp) / 2), maxTemp];
  const chuvaTicks = [0, Math.round(maxChuva / 2), Math.round(maxChuva)];

  if (compactoPdf) {
    return (
      <div
        style={{ backgroundColor: "#FFFFFF", borderColor: "#DCE4DF" }}
        className="rounded-xl border p-3 space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[8px] font-black uppercase tracking-[0.14em] text-[#255841]">
              Climograma Real · 12 Meses ({periodo})
            </p>
            <p className="text-[11px] font-bold text-[#18221F] mt-0.5">
              Estação {rotuloEstacaoCabecalho} · {textoDistancia}
              {textoAltitude}
              {complementoAutomatica}
            </p>
            {aviso && (
              <p className="mt-0.5 text-[8.5px] font-semibold leading-snug text-amber-800">
                Atenção: {aviso}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2.5 text-[7.5px] font-bold shrink-0">
            <span className="inline-flex items-center gap-1 text-rose-700">
              <span style={{ backgroundColor: "#F43F5E" }} className="h-0.5 w-2.5 inline-block" />{" "}
              Tmáx
            </span>
            <span className="inline-flex items-center gap-1 text-[#255841]">
              <span style={{ backgroundColor: "#255841" }} className="h-0.5 w-2.5 inline-block" />{" "}
              Tmédia
            </span>
            <span className="inline-flex items-center gap-1 text-sky-700">
              <span style={{ backgroundColor: "#0284C7" }} className="h-0.5 w-2.5 inline-block" />{" "}
              Tmín
            </span>
            <span className="inline-flex items-center gap-1 text-cyan-800">
              <span
                style={{ backgroundColor: "#7DD3FC", borderColor: "#0284C7" }}
                className="h-2 w-2 rounded-xs border inline-block"
              />{" "}
              Chuva (mm)
            </span>
          </div>
        </div>

        {/* 4 KPIs sazonais fixos para leitura rápida no PDF */}
        <div className="grid grid-cols-4 gap-2">
          <div
            style={{ backgroundColor: "#FFF1F2", borderColor: "#FECDD3" }}
            className="rounded-lg border px-2 py-1.5"
          >
            <span className="block font-mono text-[7px] font-bold uppercase text-rose-800">
              Pico de calor
            </span>
            <strong className="block font-mono text-[10px] font-black text-[#18221F] mt-0.5">
              {mesMaisQuente.mesCurto} · {mesMaisQuente.tempMax.toFixed(1).replace(".", ",")} °C
            </strong>
          </div>
          <div
            style={{ backgroundColor: "#F0F9FF", borderColor: "#BAE6FD" }}
            className="rounded-lg border px-2 py-1.5"
          >
            <span className="block font-mono text-[7px] font-bold uppercase text-sky-900">
              Mês mais frio
            </span>
            <strong className="block font-mono text-[10px] font-black text-[#18221F] mt-0.5">
              {mesMaisFrio.mesCurto} · {mesMaisFrio.tempMin.toFixed(1).replace(".", ",")} °C
            </strong>
          </div>
          <div
            style={{ backgroundColor: "#F7FAF8", borderColor: "#DCE4DF" }}
            className="rounded-lg border px-2 py-1.5"
          >
            <span className="block font-mono text-[7px] font-bold uppercase text-[#255841]">
              Chuva acumulada
            </span>
            <strong className="block font-mono text-[10px] font-black text-[#18221F] mt-0.5">
              {formatarChuvaAnual(estacao)} mm/ano
            </strong>
          </div>
          <div
            style={{ backgroundColor: "#ECFEFF", borderColor: "#A5F3FC" }}
            className="rounded-lg border px-2 py-1.5"
          >
            <span className="block font-mono text-[7px] font-bold uppercase text-cyan-900">
              Mês mais chuvoso
            </span>
            <strong className="block font-mono text-[10px] font-black text-[#18221F] mt-0.5">
              {mesMaisChuvoso.mesCurto} · {formatarChuvaMm(mesMaisChuvoso.chuvaMm)}
            </strong>
          </div>
        </div>

        {/* SVG estático de alta nitidez para impressão */}
        <div
          style={{ backgroundColor: "#FCFDFC", borderColor: "#EEF3F0" }}
          className="rounded-lg border px-1.5 py-1"
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Climograma mensal de temperatura e chuva em ${cidadeNome}`}
          >
            {tempTicks.map((t, i) => (
              <g key={t}>
                <line
                  x1={padL}
                  y1={yTemp(t)}
                  x2={W - padR}
                  y2={yTemp(t)}
                  stroke="#E2EAE3"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={yTemp(t) + 3.5}
                  textAnchor="end"
                  fill="#52605B"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {t}°
                </text>
                <text
                  x={W - padR + 8}
                  y={yTemp(t) + 3.5}
                  textAnchor="start"
                  fill="#0284c7"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  {chuvaTicks[i]}mm
                </text>
              </g>
            ))}

            {meses.map((m, idx) => {
              if (m.chuvaMm == null) return null;
              const barW = stepX * 0.46;
              const x = xCenter(idx) - barW / 2;
              const y = yChuva(m.chuvaMm);
              const h = Math.max(2, padT + plotH - y);
              return (
                <rect
                  key={m.mes}
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx="3"
                  fill="#7dd3fc"
                  opacity="0.72"
                />
              );
            })}

            <path d={linePath((m) => m.tempMax)} fill="none" stroke="#f43f5e" strokeWidth="2.3" />
            <path d={linePath((m) => m.tempMedia)} fill="none" stroke="#255841" strokeWidth="2.6" />
            <path d={linePath((m) => m.tempMin)} fill="none" stroke="#0284c7" strokeWidth="2.1" />

            {meses.map((m, idx) => {
              const cx = xCenter(idx);
              return (
                <g key={m.mes}>
                  <circle
                    cx={cx}
                    cy={yTemp(m.tempMax)}
                    r={3.1}
                    fill="#f43f5e"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={cx}
                    cy={yTemp(m.tempMedia)}
                    r={3.4}
                    fill="#255841"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={cx}
                    cy={yTemp(m.tempMin)}
                    r={3.1}
                    fill="#0284c7"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <text
                    x={cx}
                    y={H - 7}
                    textAnchor="middle"
                    fill="#35473F"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {m.mesCurto}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Tabela mensal compacta (12 meses) para consulta técnica no relatório impresso */}
        <div className="overflow-hidden rounded-lg border border-[#DCE4DF]">
          <table className="w-full text-center border-collapse font-mono text-[7.3px]">
            <thead>
              <tr style={{ backgroundColor: "#255841", color: "#FFFFFF" }}>
                <th className="py-1 px-1.5 text-left font-sans text-[7px] font-black uppercase">
                  Variável
                </th>
                {meses.map((m) => (
                  <th key={m.mes} className="py-1 px-0.5 font-bold">
                    {m.mesCurto}
                    {m.temperaturaEstimada ? "*" : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EDE8]">
              <tr style={{ backgroundColor: "#FFFFFF" }}>
                <td className="py-0.5 px-1.5 text-left font-sans font-bold text-rose-700">
                  Tmáx (°C)
                </td>
                {meses.map((m) => (
                  <td key={m.mes} className="py-0.5 px-0.5 text-[#18221F]">
                    {m.tempMax.toFixed(1).replace(".", ",")}
                  </td>
                ))}
              </tr>
              <tr style={{ backgroundColor: "#F7FAF8" }}>
                <td className="py-0.5 px-1.5 text-left font-sans font-bold text-sky-700">
                  Tmín (°C)
                </td>
                {meses.map((m) => (
                  <td key={m.mes} className="py-0.5 px-0.5 text-[#18221F]">
                    {m.tempMin.toFixed(1).replace(".", ",")}
                  </td>
                ))}
              </tr>
              <tr style={{ backgroundColor: "#FFFFFF" }}>
                <td className="py-0.5 px-1.5 text-left font-sans font-bold text-[#255841]">
                  UR (%)
                </td>
                {meses.map((m) => (
                  <td key={m.mes} className="py-0.5 px-0.5 text-[#52605B]">
                    {formatarUmidade(m.umidadePct, "%")}
                  </td>
                ))}
              </tr>
              <tr style={{ backgroundColor: "#F7FAF8" }}>
                <td className="py-0.5 px-1.5 text-left font-sans font-bold text-cyan-800">
                  Chuva (mm)
                </td>
                {meses.map((m) => (
                  <td key={m.mes} className="py-0.5 px-0.5 font-bold text-cyan-900">
                    {formatarNumeroBr(m.chuvaMm, 1)}
                    {m.chuvaEstimada ? "†" : ""}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[7.5px] leading-snug text-[#52605B]">{fonteDados}</p>
        {notasEstimativas.map((nota) => (
          <p key={nota} className="text-[7.5px] leading-snug text-amber-800">
            {nota}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-[#DCE4DF] bg-white p-3.5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
            Climograma Real · {periodo}
          </span>
          <h2 className="mt-1 text-display text-xl font-semibold text-[#18221F] sm:text-2xl">
            Climograma de {cidadeNome}: temperatura, umidade e chuva mês a mês
          </h2>
          <p className="mt-1 text-xs text-[#52605B]">
            Estação de referência:{" "}
            <strong className="text-[#18221F]">{rotuloEstacaoCabecalho}</strong> · {textoDistancia}
            {textoAltitude}
            {complementoAutomatica}
          </p>
          {aviso && (
            <p
              role="note"
              className="mt-2 flex max-w-2xl items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11.5px] leading-snug text-amber-900"
            >
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
              <span>{aviso}</span>
            </p>
          )}
        </div>

        {/* Legenda */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-rose-700">
            <span className="h-0.5 w-3.5 rounded-full bg-rose-500 inline-block" /> Tmáx diária
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#255841]">
            <span className="h-0.5 w-3.5 rounded-full bg-[#255841] inline-block" /> Tmédia
          </span>
          <span className="inline-flex items-center gap-1.5 text-sky-700">
            <span className="h-0.5 w-3.5 rounded-full bg-sky-500 inline-block" /> Tmín diária
          </span>
          <span className="inline-flex items-center gap-1.5 text-cyan-800">
            <span className="h-2.5 w-2.5 rounded-xs bg-sky-300/70 border border-sky-400 inline-block" />{" "}
            Chuva (mm)
          </span>
        </div>
      </div>

      {/* Painel do mês selecionado (interativo por toque/hover) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 rounded-2xl border border-[#E2EAE3] bg-[#F7FAF8] p-3">
        <div>
          <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">
            Mês selecionado
          </span>
          <strong className="mt-0.5 block text-sm font-extrabold text-[#255841]">
            {ativo.mesNome}
          </strong>
        </div>
        <div>
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase text-[#6B7570]">
            <Thermometer className="size-3 text-rose-500" /> Máx / Mín diária
          </span>
          <strong className="mt-0.5 block font-mono text-sm font-extrabold text-[#18221F] tabular-nums">
            {ativo.tempMax.toFixed(1).replace(".", ",")}° /{" "}
            {ativo.tempMin.toFixed(1).replace(".", ",")}°C
            {ativo.temperaturaEstimada && (
              <span className="ml-1 text-[10px] font-semibold text-amber-700">*estimado</span>
            )}
          </strong>
        </div>
        <div>
          <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">Temp. média</span>
          <strong className="mt-0.5 block font-mono text-sm font-extrabold text-[#18221F] tabular-nums">
            {ativo.tempMedia.toFixed(1).replace(".", ",")} °C
          </strong>
        </div>
        <div>
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase text-[#6B7570]">
            <Droplets className="size-3 text-sky-600" /> Umidade média
          </span>
          <strong className="mt-0.5 block font-mono text-sm font-extrabold text-[#18221F] tabular-nums">
            {ativo.umidadePct != null ? formatarUmidade(ativo.umidadePct) : "— (sem medição)"}
          </strong>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase text-[#6B7570]">
            <CloudRain className="size-3 text-cyan-700" /> Chuva média
          </span>
          <strong className="mt-0.5 block font-mono text-sm font-extrabold text-cyan-800 tabular-nums">
            {formatarChuvaMm(ativo.chuvaMm)}
            {ativo.chuvaEstimada && (
              <span className="ml-1 text-[10px] font-semibold text-amber-700">†estimada</span>
            )}
          </strong>
        </div>
      </div>

      {/* Gráfico SVG responsivo */}
      <div className="overflow-hidden rounded-2xl border border-[#EEF3F0] bg-[#FCFDFC] p-0.5 sm:p-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={`Climograma mensal de temperatura e chuva em ${cidadeNome}`}
        >
          {/* Linhas de grade horizontais */}
          {tempTicks.map((t, i) => (
            <g key={t}>
              <line
                x1={padL}
                y1={yTemp(t)}
                x2={W - padR}
                y2={yTemp(t)}
                stroke="#E2EAE3"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={yTemp(t) + 3.5}
                textAnchor="end"
                fill="#6B7570"
                fontSize="10"
                fontFamily="monospace"
              >
                {t}°
              </text>
              <text
                x={W - padR + 8}
                y={yTemp(t) + 3.5}
                textAnchor="start"
                fill="#0284c7"
                fontSize="9.5"
                fontFamily="monospace"
              >
                {chuvaTicks[i]}mm
              </text>
            </g>
          ))}

          {/* Faixa de destaque do mês ativo */}
          <rect
            x={padL + stepX * mesAtivoIdx + 2}
            y={padT}
            width={stepX - 4}
            height={plotH}
            rx="8"
            fill="#EBF3EE"
            opacity="0.7"
          />

          {/* Barras de precipitação mensal */}
          {meses.map((m, idx) => {
            if (m.chuvaMm == null) return null;
            const barW = stepX * 0.48;
            const x = xCenter(idx) - barW / 2;
            const y = yChuva(m.chuvaMm);
            const h = Math.max(2, padT + plotH - y);
            const isAtivo = idx === mesAtivoIdx;
            return (
              <rect
                key={m.mes}
                x={x}
                y={y}
                width={barW}
                height={h}
                rx="4"
                fill={isAtivo ? "#0284c7" : "#7dd3fc"}
                opacity={isAtivo ? 0.82 : 0.55}
              />
            );
          })}

          {/* Curvas de temperatura (Tmáx, Tmédia, Tmín) */}
          <path d={linePath((m) => m.tempMax)} fill="none" stroke="#f43f5e" strokeWidth="2.4" />
          <path d={linePath((m) => m.tempMedia)} fill="none" stroke="#255841" strokeWidth="2.8" />
          <path d={linePath((m) => m.tempMin)} fill="none" stroke="#0284c7" strokeWidth="2.2" />

          {/* Pontos interativos + áreas clicáveis por mês */}
          {meses.map((m, idx) => {
            const cx = xCenter(idx);
            const isAtivo = idx === mesAtivoIdx;
            return (
              <g
                key={m.mes}
                className="cursor-pointer"
                onMouseEnter={() => setMesAtivoIdx(idx)}
                onClick={() => setMesAtivoIdx(idx)}
              >
                <rect
                  x={padL + stepX * idx}
                  y={padT}
                  width={stepX}
                  height={plotH + padB}
                  fill="transparent"
                />
                <circle
                  cx={cx}
                  cy={yTemp(m.tempMax)}
                  r={isAtivo ? 4.5 : 2.8}
                  fill="#f43f5e"
                  stroke="#ffffff"
                  strokeWidth="1.3"
                />
                <circle
                  cx={cx}
                  cy={yTemp(m.tempMedia)}
                  r={isAtivo ? 5 : 3.2}
                  fill="#255841"
                  stroke="#ffffff"
                  strokeWidth="1.4"
                />
                <circle
                  cx={cx}
                  cy={yTemp(m.tempMin)}
                  r={isAtivo ? 4.5 : 2.8}
                  fill="#0284c7"
                  stroke="#ffffff"
                  strokeWidth="1.3"
                />
                <text
                  x={cx}
                  y={H - 10}
                  textAnchor="middle"
                  fill={isAtivo ? "#18221F" : "#6B7570"}
                  fontSize="10.5"
                  fontWeight={isAtivo ? "800" : "600"}
                  fontFamily="monospace"
                >
                  {m.mesCurto}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="text-[11px] text-[#6B7570]">
        Toque ou passe o mouse sobre qualquer mês para inspecionar as médias mensais.
      </p>
      {mostrarTabela && (
        <details className="group rounded-2xl border border-[#E2EAE3] bg-[#F7FAF8]">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[#255841]">
            Ver os 12 meses em tabela
          </summary>
          <div className="overflow-x-auto px-2 pb-3 sm:px-4">
            <table className="w-full border-collapse text-right text-xs tabular-nums text-[#18221F] sm:text-sm">
              <caption className="pb-2 text-left text-xs text-[#52605B]">
                Médias mensais de referência para {cidadeNome} (fonte logo abaixo)
              </caption>
              <thead>
                <tr className="border-b border-[#DCE4DF] text-[#52605B]">
                  <th scope="col" className="px-1.5 py-2 text-left font-semibold">
                    Mês
                  </th>
                  <th scope="col" className="px-1.5 py-2 font-semibold">
                    Mín. (°C)
                  </th>
                  <th scope="col" className="px-1.5 py-2 font-semibold">
                    Média (°C)
                  </th>
                  <th scope="col" className="px-1.5 py-2 font-semibold">
                    Máx. (°C)
                  </th>
                  <th scope="col" className="px-1.5 py-2 font-semibold">
                    Umidade
                  </th>
                  <th scope="col" className="px-1.5 py-2 font-semibold">
                    Chuva (mm)
                  </th>
                </tr>
              </thead>
              <tbody>
                {meses.map((m) => (
                  <tr key={m.mes} className="border-b border-[#E6EDE8] last:border-0">
                    <th scope="row" className="px-1.5 py-1.5 text-left font-medium">
                      {m.mesNome}
                      {m.temperaturaEstimada ? "*" : ""}
                    </th>
                    <td className="px-1.5 py-1.5">{formatarNumeroBr(m.tempMin, 1)}</td>
                    <td className="px-1.5 py-1.5">{formatarNumeroBr(m.tempMedia, 1)}</td>
                    <td className="px-1.5 py-1.5">{formatarNumeroBr(m.tempMax, 1)}</td>
                    <td className="px-1.5 py-1.5">
                      {m.umidadePct != null ? formatarUmidade(m.umidadePct, "%") : "—"}
                    </td>
                    <td className="px-1.5 py-1.5">
                      {m.chuvaMm != null ? formatarNumeroBr(m.chuvaMm, 0) : "—"}
                      {m.chuvaEstimada ? "†" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      <p className="text-[11px] leading-snug text-[#52605B]">{fonteDados}</p>
      {notasEstimativas.map((nota) => (
        <p key={nota} className="text-[11px] leading-snug text-amber-800">
          {nota}
        </p>
      ))}
    </div>
  );
}

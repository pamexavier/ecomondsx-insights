import { useState } from "react";
import { CloudRain, Droplets, Thermometer } from "lucide-react";
import type { EstacaoInmetResumo } from "@/lib/climaBrasil";

interface ClimogramaInmetProps {
  estacao: EstacaoInmetResumo;
  distanciaKm: number;
  cidadeNome: string;
}

export default function ClimogramaInmet({
  estacao,
  distanciaKm,
  cidadeNome,
}: ClimogramaInmetProps) {
  const [mesAtivoIdx, setMesAtivoIdx] = useState<number>(0);
  const meses = estacao.meses;
  const ativo = meses[mesAtivoIdx] ?? meses[0];

  const maxChuva = Math.max(120, ...meses.map((m) => m.chuvaMm)) * 1.12;
  const minTemp = Math.floor(Math.min(8, ...meses.map((m) => m.tempMin)) - 2);
  const maxTemp = Math.ceil(Math.max(34, ...meses.map((m) => m.tempMax)) + 2);

  const W = 720;
  const H = 260;
  const padL = 44;
  const padR = 46;
  const padT = 22;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepX = plotW / 12;

  const xCenter = (idx: number) => padL + stepX * idx + stepX / 2;
  const yTemp = (t: number) => padT + plotH - ((t - minTemp) / Math.max(1, maxTemp - minTemp)) * plotH;
  const yChuva = (mm: number) => padT + plotH - (mm / maxChuva) * plotH;

  const linePath = (getter: (m: (typeof meses)[number]) => number) =>
    meses
      .map((m, idx) => `${idx === 0 ? "M" : "L"} ${xCenter(idx).toFixed(1)} ${yTemp(getter(m)).toFixed(1)}`)
      .join(" ");

  const tempTicks = [minTemp, Math.round((minTemp + maxTemp) / 2), maxTemp];
  const chuvaTicks = [0, Math.round(maxChuva / 2), Math.round(maxChuva)];

  return (
    <div className="rounded-3xl border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
            Climograma Real · INMET (2021–2025)
          </span>
          <h2 className="mt-1 text-display text-xl font-semibold text-[#18221F] sm:text-2xl">
            Temperatura, umidade e chuva mês a mês em {cidadeNome}
          </h2>
          <p className="mt-1 text-xs text-[#52605B]">
            Estação de referência:{" "}
            <strong className="text-[#18221F]">
              {estacao.nome} ({estacao.codigoWmo})
            </strong>{" "}
            · {distanciaKm < 1 ? "no município" : `a ${distanciaKm.toFixed(1).replace(".", ",")} km`}
            {estacao.altitude != null ? ` · Alt. ${Math.round(estacao.altitude)} m` : ""}
          </p>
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
          <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">Mês selecionado</span>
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
            {Math.round(ativo.umidadePct)}% UR
          </strong>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase text-[#6B7570]">
            <CloudRain className="size-3 text-cyan-700" /> Chuva média
          </span>
          <strong className="mt-0.5 block font-mono text-sm font-extrabold text-cyan-800 tabular-nums">
            {Math.round(ativo.chuvaMm)} mm
          </strong>
        </div>
      </div>

      {/* Gráfico SVG responsivo */}
      <div className="overflow-hidden rounded-2xl border border-[#EEF3F0] bg-[#FCFDFC] p-2 sm:p-3">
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
        Toque ou passe o mouse sobre qualquer mês para inspecionar as médias reais (2021–2025).
      </p>
    </div>
  );
}

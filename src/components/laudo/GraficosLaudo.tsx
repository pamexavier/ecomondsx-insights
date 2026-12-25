import type { ReactNode } from "react";
import { formatarNumero } from "@/utils/calculosBioclimaticos";
import { M_LAT, metrosPorGrauLon, type EntornoMaquete, type LonLat } from "@/utils/entornoMaquete";
import type { PredioSimulado } from "@/utils/prediosSimulados";
import type { PenetracaoSolarHorario, SolMesDia15 } from "@/utils/solComodo";
import type { QuarteiraoFicticioSpec } from "@/data/exemploImovelFicticio";

const RAD = Math.PI / 180;
export const COR_ESTACAO: Record<string, string> = {
  Verao: "#D0762A",
  Outono: "#14856A",
  Primavera: "#14856A",
  Inverno: "#2F6DB5",
};
export const COR_BLOQUEIO = "#4A5866";

export type EstadoHora = "sol" | "bloqueado" | "rasante" | "sem" | "noite";
export type HoraSolar = { hora: number; estado: EstadoHora; azimute: number; elevacao: number };
export type EstacaoSolar = {
  chave: string;
  nome: string;
  horas: HoraSolar[];
  /** Duração estimada de sol direto (integração em passo de 10 min, critério 85°). */
  duracaoHoras?: number | null;
};

type MesClima = { mesCurto: string; tempMax: number; tempMedia: number; tempMin: number };

export function GraficoTemperatura({ meses }: { meses: MesClima[] }) {
  const valores = meses.flatMap((m) => [m.tempMax, m.tempMin]);
  const piso = Math.floor(Math.min(...valores) / 5) * 5;
  const topo = Math.ceil(Math.max(...valores) / 5) * 5;
  const x = (i: number) => 62 + i * 49;
  const y = (t: number) => 178 - ((t - piso) / Math.max(5, topo - piso)) * 148;
  const passo = topo - piso > 20 ? 10 : 5;
  const marcas: number[] = [];
  for (let t = Math.ceil(piso / passo) * passo; t <= topo; t += passo) marcas.push(t);
  const iMax = meses.reduce((a, m, i) => (m.tempMax > meses[a].tempMax ? i : a), 0);
  const iMin = meses.reduce((a, m, i) => (m.tempMin < meses[a].tempMin ? i : a), 0);
  const series: [keyof MesClima, string, string][] = [
    ["tempMax", "#C8502E", "Máxima"],
    ["tempMedia", "#52605B", "Média"],
    ["tempMin", "#2F6DB5", "Mínima"],
  ];
  const ultimo = meses.length - 1;
  // Rótulos no fim das linhas, afastados quando as temperaturas são parecidas
  const alturas = series.map(([k]) => y(meses[ultimo][k] as number) + 4);
  for (let i = 1; i < alturas.length; i++) alturas[i] = Math.max(alturas[i], alturas[i - 1] + 14);

  return (
    <svg viewBox="0 0 660 212" role="img" aria-label="Temperatura máxima, média e mínima por mês">
      {marcas.map((t) => (
        <g key={t}>
          <line x1="40" x2="612" y1={y(t)} y2={y(t)} stroke="#E3E8E5" />
          <text x="32" y={y(t) + 4} textAnchor="end">
            {`${t}°`}
          </text>
        </g>
      ))}
      {series.map(([k, cor, nome], s) => (
        <g key={k}>
          <path
            d={`M${meses.map((m, i) => `${x(i)} ${y(m[k] as number)}`).join("L")}`}
            fill="none"
            stroke={cor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {meses.map((m, i) => (
            <circle key={i} cx={x(i)} cy={y(m[k] as number)} r="3.2" fill={cor} />
          ))}
          <text x="613" y={alturas[s]} className="b">
            {nome}
          </text>
        </g>
      ))}
      <text x={x(iMax)} y={y(meses[iMax].tempMax) - 9} textAnchor="middle" className="b">
        {`${formatarNumero(meses[iMax].tempMax, 1)}°`}
      </text>
      <text x={x(iMin)} y={y(meses[iMin].tempMin) + 17} textAnchor="middle" className="b halo">
        {`${formatarNumero(meses[iMin].tempMin, 1)}°`}
      </text>
      {meses.map((m, i) => (
        <text key={i} x={x(i)} y="208" textAnchor="middle">
          {m.mesCurto}
        </text>
      ))}
    </svg>
  );
}

export function GraficoBarras({
  valores,
  rotulos,
  cor,
  destaques,
  descricao,
}: {
  valores: (number | null)[];
  rotulos: string[];
  cor: string;
  destaques: number[];
  descricao: string;
}) {
  const x = (i: number) => 62 + i * 49;
  const k = 78 / Math.max(1, ...valores.map((v) => v ?? 0));
  return (
    <svg viewBox="0 0 660 125" role="img" aria-label={descricao}>
      <line x1="40" x2="625" y1="102" y2="102" stroke="#C9D3CD" />
      {valores.map((v, i) => {
        const h = Math.max(v ? 4 : 0, (v ?? 0) * k);
        const forte = destaques.includes(i);
        return (
          <g key={i}>
            {h > 0 && (
              <path
                d={`M${x(i) - 15} 102V${106 - h}q0-4 4-4h22q4 0 4 4V102Z`}
                fill={cor}
                opacity={forte ? 1 : 0.55}
              />
            )}
            <text x={x(i)} y={96 - h} textAnchor="middle" className={forte ? "b" : undefined}>
              {v == null ? "–" : formatarNumero(v, 0)}
            </text>
            <text x={x(i)} y="119" textAnchor="middle">
              {rotulos[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Régua com a temperatura do canto da parede frente aos limites de bolor e condensação. */
export function ReguaUmidade({
  canto,
  orvalho,
  bolor,
}: {
  canto: number;
  orvalho: number;
  bolor: number;
}) {
  const de = Math.floor((Math.min(canto, orvalho) - 1) / 2) * 2;
  const ate = Math.ceil((Math.max(canto, bolor) + 1) / 2) * 2;
  const x = (t: number) => 40 + ((t - de) / (ate - de)) * 580;
  const marcas: number[] = [];
  for (let t = de; t <= ate; t += ate - de > 14 ? 4 : 2) marcas.push(t);
  const xc = x(canto);
  return (
    <svg viewBox="0 0 660 122" role="img" aria-label="Canto da parede comparado aos limites">
      <line x1="40" x2="620" y1="66" y2="66" stroke="#AEBBB4" strokeWidth="2" />
      {marcas.map((t) => (
        <text key={t} x={x(t)} y="118" textAnchor="middle">
          {`${t} °C`}
        </text>
      ))}
      <line x1={x(orvalho)} x2={x(orvalho)} y1="12" y2="76" stroke="#2F6DB5" strokeWidth="3" />
      <text x={x(orvalho) + 8} y="22" className="b">
        {`Condensação: ${formatarNumero(orvalho, 1)}`}
      </text>
      <line x1={x(bolor)} x2={x(bolor)} y1="28" y2="76" stroke="#52605B" strokeWidth="3" />
      <text x={x(bolor) + 8} y="42" className="b">
        {`Bolor: ${formatarNumero(bolor, 1)}`}
      </text>
      <circle cx={xc} cy="66" r="8" fill={canto < bolor ? "#A83246" : "#255841"} />
      <text x={Math.max(95, Math.min(565, xc))} y="94" textAnchor="middle" className="b">
        {`Canto da parede: ${formatarNumero(canto, 1)}`}
      </text>
    </svg>
  );
}

type Par = [number, number];

/** Curva suave que passa por todos os pontos (Catmull-Rom). */
function curva(p: Par[]): string {
  if (p.length < 2) return "";
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[i];
    const c = p[i + 1];
    const e = p[Math.min(p.length - 1, i + 2)];
    const v = [
      b[0] + (c[0] - a[0]) / 6,
      b[1] + (c[1] - a[1]) / 6,
      c[0] - (e[0] - b[0]) / 6,
      c[1] - (e[1] - b[1]) / 6,
      c[0],
      c[1],
    ];
    d += `C${v.map((n) => n.toFixed(1)).join(" ")}`;
  }
  return d;
}

/** Outono e primavera têm o sol no mesmo caminho quando as posições calculadas coincidem. */
export function equinociosCoincidem(estacoes: EstacaoSolar[]): boolean {
  const o = estacoes.find((e) => e.chave === "Outono")?.horas ?? [];
  const p = estacoes.find((e) => e.chave === "Primavera")?.horas ?? [];
  return (
    o.length === p.length &&
    o.every(
      (h, i) =>
        h.estado === p[i].estado &&
        Math.abs(h.elevacao - p[i].elevacao) < 1.5 &&
        (h.elevacao <= 0 || Math.abs(((h.azimute - p[i].azimute + 540) % 360) - 180) < 2.5),
    )
  );
}

export function CartaSolar({
  estacoes,
  azimuteFachada,
  perfil,
}: {
  estacoes: EstacaoSolar[];
  azimuteFachada: number;
  perfil: any[];
}) {
  const R = 190;
  const c = 230;
  const raioDe = (el: number) => R * Math.tan(((90 - Math.max(0, el)) / 2) * RAD);
  const P = (az: number, el: number): Par => {
    const r = raioDe(el);
    return [c + r * Math.sin(az * RAD), c - r * Math.cos(az * RAD)];
  };
  const a = P(azimuteFachada - 90, 0);
  const b = P(azimuteFachada + 90, 0);

  // Céu tapado por vizinhos, só no lado que a janela enxerga
  const tapado = (perfil || [])
    .filter((p) => !p?.referenciaNaoEncontrada && typeof p?.azimute === "number")
    .map((p) => ({
      desvio: ((p.azimute - azimuteFachada + 540) % 360) - 180,
      az: p.azimute as number,
      ang: Math.max(0, Number(p.anguloObstrucaoGraus) || 0),
    }))
    .filter((p) => Math.abs(p.desvio) <= 91)
    .sort((p, q) => p.desvio - q.desvio);
  const dentro: Par[] = [];
  const fora: Par[] = [];
  if (tapado.length > 1 && tapado.some((p) => p.ang > 0)) {
    for (let i = 0; i < tapado.length - 1; i++) {
      const p = tapado[i];
      const q = tapado[i + 1];
      const vao = q.desvio - p.desvio;
      const passos = Math.max(1, Math.ceil(vao / 3));
      for (let k = 0; k <= passos; k++) {
        const t = k / passos;
        dentro.push(P(p.az + vao * t, p.ang + (q.ang - p.ang) * t));
        fora.push(P(p.az + vao * t, 0));
      }
    }
  }
  const linha = (l: Par[]) => l.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L");
  const juntos = equinociosCoincidem(estacoes);

  return (
    <svg viewBox="0 0 460 460" role="img" aria-label="Carta solar da fachada">
      <circle cx={c} cy={c} r={R} fill="#fff" stroke="#AEBBB4" />
      <path d={`M${a.join(" ")}A${R} ${R} 0 0 1 ${b.join(" ")}Z`} fill="#EAF3ED" />
      {dentro.length > 0 && (
        <path
          d={`M${linha(dentro)}L${linha([...fora].reverse())}Z`}
          fill="#7C8A99"
          opacity=".38"
        />
      )}
      {[30, 60].map((e) => (
        <g key={e}>
          <circle cx={c} cy={c} r={raioDe(e)} fill="none" stroke="#C9D3CD" strokeDasharray="3 4" />
          <text x={c - 5} y={c + raioDe(e) - 4} textAnchor="end">
            {`${e}°`}
          </text>
        </g>
      ))}
      <path d={`M${c} ${c - R}V${c + R}M${c - R} ${c}H${c + R}`} stroke="#DCE4DF" />
      <path d={`M${a.join(" ")}L${b.join(" ")}`} stroke="#255841" strokeWidth="2.5" />
      {estacoes.map((est) => {
        if (est.chave === "Primavera" && juntos) return null;
        const cor = COR_ESTACAO[est.chave];
        const visiveis = est.horas.filter((h) => h.elevacao > 0);
        if (!visiveis.length) return null;
        const caminho = visiveis.map((h) => P(h.azimute, h.elevacao));
        // Prolonga até o horizonte quando o horário vizinho já está abaixo dele
        const horizonte = (dia: HoraSolar, noite?: HoraSolar): Par | null => {
          if (!noite || noite.elevacao > 0) return null;
          const t = dia.elevacao / (dia.elevacao - noite.elevacao);
          const giro = ((noite.azimute - dia.azimute + 540) % 360) - 180;
          return Number.isFinite(t) && Number.isFinite(giro) ? P(dia.azimute + giro * t, 0) : null;
        };
        const nasce = horizonte(visiveis[0], est.horas[est.horas.indexOf(visiveis[0]) - 1]);
        const fim = visiveis[visiveis.length - 1];
        const poe = horizonte(fim, est.horas[est.horas.indexOf(fim) + 1]);
        if (nasce) caminho.unshift(nasce);
        if (poe) caminho.push(poe);
        return (
          <g key={est.chave}>
            <path
              d={curva(caminho)}
              fill="none"
              stroke={cor}
              strokeWidth="2.4"
              strokeDasharray={est.chave === "Primavera" ? "6 4" : undefined}
            />
            {visiveis.map((h) => {
              const [px, py] = P(h.azimute, h.elevacao);
              if (h.estado === "sol") {
                return (
                  <circle key={h.hora} cx={px} cy={py} r="5.2" fill={cor} stroke="#fff" strokeWidth="1.6" />
                );
              }
              if (h.estado === "bloqueado") {
                return (
                  <rect
                    key={h.hora}
                    x={px - 4.5}
                    y={py - 4.5}
                    width="9"
                    height="9"
                    fill={COR_BLOQUEIO}
                    stroke="#fff"
                    strokeWidth="1.4"
                  />
                );
              }
              if (h.estado === "rasante") {
                return (
                  <circle
                    key={h.hora}
                    cx={px}
                    cy={py}
                    r="4.2"
                    fill="#FBE4B4"
                    stroke={cor}
                    strokeWidth="1.6"
                    strokeDasharray="2 1.5"
                  />
                );
              }
              return (
                <circle key={h.hora} cx={px} cy={py} r="3.4" fill="#fff" stroke={cor} strokeWidth="1.5" />
              );
            })}
            {est.chave === "Inverno" &&
              visiveis
                .filter((h) => Number.isInteger(h.hora) && h.hora % 2 === 0)
                .map((h) => {
                  const [px, py] = P(h.azimute, h.elevacao);
                  const d = Math.hypot(px - c, py - c) || 1;
                  return (
                    <text
                      key={`t${h.hora}`}
                      x={px + ((px - c) / d) * 16}
                      y={py + ((py - c) / d) * 14 + 4}
                      textAnchor="middle"
                      className="halo"
                    >
                      {`${h.hora}h`}
                    </text>
                  );
                })}
          </g>
        );
      })}
      <PontosCardeais cx={c} cy={c} r={R} />
    </svg>
  );
}

function PontosCardeais({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const itens: [string, number, number][] = [
    ["N", cx, cy - r - 6],
    ["S", cx, cy + r + 19],
    ["L", cx + r + 13, cy + 5],
    ["O", cx - r - 13, cy + 5],
  ];
  return (
    <>
      {itens.map(([t, x, y]) => (
        <text key={t} x={x} y={y} textAnchor="middle" className="g">
          {t}
        </text>
      ))}
    </>
  );
}

export function HorasDeSol({ estacoes }: { estacoes: EstacaoSolar[] }) {
  const horas = Array.from({ length: 13 }, (_, i) => i + 6);
  const estado = (e: EstacaoSolar, h: number) =>
    e.horas.find((x) => x.hora === h)?.estado ?? "noite";
  const legenda: [EstadoHora, string][] = [
    ["sol", "Sol direto (≤ 85°)"],
    ["rasante", "Sol rasante (> 85°)"],
    ["bloqueado", "Bloqueado por obstáculo"],
    ["sem", "Atrás da fachada"],
  ];
  if (estacoes.some((e) => horas.some((h) => estado(e, h) === "noite"))) {
    legenda.push(["noite", "Sol abaixo do horizonte"]);
  }
  const formatarTotal = (e: EstacaoSolar) => {
    if (typeof e.duracaoHoras === "number" && Number.isFinite(e.duracaoHoras)) {
      return `${formatarNumero(e.duracaoHoras, 1)} h`;
    }
    return `${e.horas.filter((x) => x.estado === "sol").length} hor.`;
  };
  return (
    <>
      <table className="calor">
        <thead>
          <tr>
            <th className="l" />
            {horas.map((h) => (
              <th key={h}>{`${h}h`}</th>
            ))}
            <th className="r">Dur.</th>
          </tr>
        </thead>
        <tbody>
          {estacoes.map((e) => (
            <tr key={e.chave}>
              <th className="l">{e.nome}</th>
              {horas.map((h) => (
                <td key={h} className={estado(e, h)} />
              ))}
              <th className="r">{formatarTotal(e)}</th>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="leg">
        {legenda.map(([c, t]) => (
          <span key={c}>
            <i className={c} />
            {t}
          </span>
        ))}
      </p>
    </>
  );
}

/** Planta do entorno desenhada com o mapa aberto, usada quando não há foto aérea. */
export function PlantaEntorno({
  entorno,
  lat,
  lng,
  raioM,
  poligonoXY,
  observador,
  alvos,
  predios,
  azimuteFachada,
}: {
  entorno: EntornoMaquete | null;
  lat: number;
  lng: number;
  raioM: number;
  poligonoXY?: number[][] | null;
  observador?: { x: number; y: number } | null;
  alvos: { azimute: number; distancia: number; cor: string; x?: number; y?: number }[];
  predios: PredioSimulado[];
  azimuteFachada?: number | null;
}) {
  const S = 183 / raioM;
  const mLon = metrosPorGrauLon(lat);
  const XY = (x: number, y: number): Par => [200 + x * S, 200 - y * S];
  const local = ([lo, la]: LonLat): Par => [(lo - lng) * mLon, (la - lat) * M_LAT];
  const anel = (l: LonLat[]) =>
    l.map((q) => XY(...local(q)).map((v) => v.toFixed(1)).join(",")).join(" ");
  const obs = observador ?? { x: 0, y: 0 };
  const [ox, oy] = XY(obs.x, obs.y);
  const rotulos: ReactNode[] = [];
  return (
    <svg viewBox="0 0 400 412" role="img" aria-label="Planta do entorno com os obstáculos">
      <defs>
        <clipPath id="vxr-planta">
          <circle cx="200" cy="200" r="183" />
        </clipPath>
      </defs>
      <circle cx="200" cy="200" r="183" fill="#E6E7D8" />
      <g clipPath="url(#vxr-planta)">
        {(entorno?.vias ?? [])
          .filter((v) => !/foot|path|steps/.test(v.tipo))
          .map((v, i) => (
            <polyline
              key={i}
              points={anel(v.anel)}
              fill="none"
              stroke="#BFC3BE"
              strokeWidth={(/second|tert|prim/.test(v.tipo) ? 10 : 6.5) * S}
            />
          ))}
        {(entorno?.predios ?? [])
          .filter((p) => p.anel.some((q) => Math.hypot(...local(q)) < raioM * 1.3))
          .map((p) => (
            <polygon key={p.id} points={anel(p.anel)} fill="#F7F1E4" stroke="#B9B09D" />
          ))}
        {poligonoXY && poligonoXY.length > 2 && (
          <polygon
            points={poligonoXY.map(([x, y]) => XY(x, y).join(",")).join(" ")}
            fill="#D4663F"
            stroke="#8E3D20"
          />
        )}
        {predios
          .filter((p) => p.ativo)
          .map((p) => {
            const d = p.distanciaMetros + p.profundidadeMetros / 2;
            const [x, y] = XY(
              obs.x + Math.sin(p.azimuteGraus * RAD) * d,
              obs.y + Math.cos(p.azimuteGraus * RAD) * d,
            );
            return (
              <rect
                key={p.id}
                x={(-p.larguraMetros / 2) * S}
                y={(-p.profundidadeMetros / 2) * S}
                width={p.larguraMetros * S}
                height={p.profundidadeMetros * S}
                transform={`translate(${x} ${y}) rotate(${p.azimuteGraus})`}
                fill="#A86A78"
                stroke="#6E3C48"
                strokeDasharray="4 3"
              />
            );
          })}
      </g>
      <circle cx="200" cy="200" r="183" fill="none" stroke="#AEBBB4" />
      {typeof azimuteFachada === "number" && Number.isFinite(azimuteFachada) && (() => {
        const fx = ox + Math.sin(azimuteFachada * RAD) * 58;
        const fy = oy - Math.cos(azimuteFachada * RAD) * 58;
        return (
          <g>
            <line
              x1={ox}
              y1={oy}
              x2={fx}
              y2={fy}
              stroke="#255841"
              strokeWidth="3"
              strokeDasharray="5 3"
            />
            <circle cx={fx} cy={fy} r="4.5" fill="#255841" stroke="#fff" strokeWidth="1.5" />
          </g>
        );
      })()}
      {alvos.map((t) => {
        const [x, y] =
          t.x != null && t.y != null
            ? XY(t.x, t.y)
            : XY(
                obs.x + Math.sin(t.azimute * RAD) * t.distancia,
                obs.y + Math.cos(t.azimute * RAD) * t.distancia,
              );
        rotulos.push(
          <text key={t.azimute} x={x + 10} y={y + 4} className="b halo">
            {`${formatarNumero(t.distancia, 0)} m`}
          </text>,
        );
        return (
          <g key={t.azimute}>
            <line x1={ox} y1={oy} x2={x} y2={y} stroke={t.cor} strokeWidth="2" />
            <circle cx={x} cy={y} r="6" fill={t.cor} stroke="#fff" strokeWidth="2" />
          </g>
        );
      })}
      {rotulos}
      <PontosCardeais cx={200} cy={200} r={183} />
    </svg>
  );
}

/** Gráfico de barras com horas de sol direto no dia 15 de cada mês (12 meses). */
export function GraficoSolMensal({ meses }: { meses: SolMesDia15[] }) {
  const max = Math.max(1, ...meses.map((m) => m.horasSolComVizinhos));
  const w = 52;
  const x = (i: number) => 24 + i * w + w / 2;
  return (
    <svg viewBox="0 0 660 128" role="img" aria-label="Duração de sol direto no dia 15 de cada mês">
      <line x1="16" x2="650" y1="102" y2="102" stroke="#C9D3CD" strokeWidth="1" />
      {meses.map((m, i) => {
        const v = m.horasSolComVizinhos;
        const h = v > 0 ? Math.max(3, (v / max) * 74) : 0;
        const pico = v > 0 && v === max;
        return (
          <g key={m.mes}>
            {h > 0 && (
              <rect
                x={x(i) - 16}
                y={102 - h}
                width="32"
                height={h}
                rx="3"
                fill="#D0762A"
                fillOpacity={pico ? 1 : 0.72}
              />
            )}
            <text x={x(i)} y={h > 0 ? 95 - h : 95} textAnchor="middle" className={pico ? "b" : undefined}>
              {v < 0.05 ? "0" : formatarNumero(v, 1)}
            </text>
            <text x={x(i)} y="121" textAnchor="middle">
              {m.mesCurto}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Planta baixa + elevação da parede lateral do cômodo em até 3 horários. */
export function PlantaSolComodo({
  larguraM,
  comprimentoM,
  peDireitoM = 2.7,
  horarios,
}: {
  larguraM: number;
  comprimentoM: number;
  peDireitoM?: number;
  horarios: PenetracaoSolarHorario[];
}) {
  if (horarios.length === 0) return null;
  const temParede = horarios.some((h) => h.poligonoParede.length >= 3);
  const cardW = 205;
  const gap = 22;
  const totalW = horarios.length * cardW + (horarios.length - 1) * gap;
  const boxW = 144;
  const boxH = 122;
  const escala = Math.min(boxW / Math.max(1.5, larguraM), boxH / Math.max(1.5, comprimentoM));
  const rw = larguraM * escala;
  const rh = comprimentoM * escala;

  const wallW = 144;
  const wallH = 68;
  const escalaWall = Math.min(
    wallW / Math.max(1.5, comprimentoM),
    wallH / Math.max(2.2, peDireitoM),
  );
  const ww = comprimentoM * escalaWall;
  const wh = peDireitoM * escalaWall;
  const viewH = temParede ? 316 : 210;

  return (
    <svg
      viewBox={`0 0 ${Math.max(440, totalW)} ${viewH}`}
      role="img"
      aria-label="Planta baixa e parede lateral do cômodo com alcance do sol em 3 horários"
    >
      {horarios.map((h, idx) => {
        const cx = idx * (cardW + gap) + cardW / 2;
        const ox = cx - rw / 2;
        const oy = 30;
        const jx1 = ox + h.janelaXInicioM * escala;
        const jx2 = ox + h.janelaXFimM * escala;
        const ptsPiso = h.poligonoPiso
          .map((p) => `${(ox + p.x * escala).toFixed(1)},${(oy + p.y * escala).toFixed(1)}`)
          .join(" ");

        const wx = cx - ww / 2;
        const wy = oy + rh + 54;
        const ptsParede = h.poligonoParede
          .map((p) => `${(wx + p.x * escalaWall).toFixed(1)},${(wy + wh - p.y * escalaWall).toFixed(1)}`)
          .join(" ");

        return (
          <g key={h.hora}>
            <text x={cx} y={13} textAnchor="middle" className="b">
              {`${h.horaLabel} · sol a ${formatarNumero(Math.abs(h.hsaGraus), 0)}° de lado`}
            </text>
            <rect
              x={ox}
              y={oy}
              width={rw}
              height={rh}
              fill="#F7FAF8"
              stroke="#18221F"
              strokeWidth="1.8"
            />
            {h.poligonoPiso.length >= 3 && (
              <polygon
                points={ptsPiso}
                fill="#E2A83A"
                fillOpacity="0.62"
                stroke="#B4690E"
                strokeWidth="1.2"
              />
            )}
            {h.poligonoParede.length >= 3 && h.ladoParedeLateral && (
              <line
                x1={h.ladoParedeLateral === "direita" ? ox + rw : ox}
                y1={oy + Math.min(...h.poligonoParede.map((p) => p.x)) * escala}
                x2={h.ladoParedeLateral === "direita" ? ox + rw : ox}
                y2={oy + Math.max(...h.poligonoParede.map((p) => p.x)) * escala}
                stroke="#C9581A"
                strokeWidth="4.5"
              />
            )}
            <line x1={jx1} y1={oy} x2={jx2} y2={oy} stroke="#2F6DB5" strokeWidth="4.5" />
            <text x={(jx1 + jx2) / 2} y={oy - 5} textAnchor="middle">
              janela
            </text>
            <text x={cx} y={oy + rh + 13} textAnchor="middle">
              {`Larg. ${formatarNumero(larguraM, 1)} m`}
            </text>
            <text
              x={ox - 8}
              y={oy + rh / 2}
              textAnchor="middle"
              transform={`rotate(-90 ${ox - 8} ${oy + rh / 2})`}
            >
              {`Prof. ${formatarNumero(comprimentoM, 1)} m`}
            </text>
            <text x={cx} y={oy + rh + 28} textAnchor="middle" className="b">
              {`Piso: ${h.percentualNoPiso}% (até ${formatarNumero(h.alcanceRealPisoM, 1)} m)`}
            </text>

            {temParede && (
              <g>
                <text x={cx} y={wy - 6} textAnchor="middle">
                  {h.poligonoParede.length >= 3
                    ? `Parede ${h.ladoParedeLateral}: ${h.percentualNaParedeLateral}% do sol`
                    : "Sem sol na parede lateral"}
                </text>
                <rect
                  x={wx}
                  y={wy}
                  width={ww}
                  height={wh}
                  fill="#FAFBF9"
                  stroke="#52605B"
                  strokeWidth="1.3"
                />
                {h.poligonoParede.length >= 3 && (
                  <polygon
                    points={ptsParede}
                    fill="#E28B3A"
                    fillOpacity="0.62"
                    stroke="#B4530E"
                    strokeWidth="1.2"
                  />
                )}
                <line x1={wx} y1={wy} x2={wx} y2={wy + wh} stroke="#2F6DB5" strokeWidth="3" />
                <text x={wx} y={wy + wh + 12} textAnchor="start">
                  janela
                </text>
                <text x={wx + ww} y={wy + wh + 12} textAnchor="end">
                  {`${formatarNumero(comprimentoM, 1)} m`}
                </text>
                <text
                  x={wx - 6}
                  y={wy + wh / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 ${wx - 6} ${wy + wh / 2})`}
                >
                  {`${formatarNumero(peDireitoM, 1)} m`}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Vista de topo ilustrativa gerada diretamente a partir dos volumes 3D do quarteirão fictício
 * e dos obstáculos calculados por raycasting (para o exemplo público do relatório).
 */
export function ImagemQuarteiraoFicticio({
  spec,
  alvos,
}: {
  spec: QuarteiraoFicticioSpec;
  alvos: {
    direcao: string;
    azimute: number;
    distancia: number;
    angulo: number;
    x: number;
    y: number;
    principal?: boolean;
    afeta?: boolean;
  }[];
}) {
  const W = 680;
  const H = 276;
  const S = 3.55; // px por metro (cobre ~190 m × 78 m, centrado com ótima leitura dos 40 m em torno)
  const cx0 = W * 0.46;
  const cy0 = H * 0.62;
  const XY = (x: number, y: number): Par => [cx0 + x * S, cy0 - y * S];

  const [ox, oy] = XY(0, 0);
  const coneR = 34 * S;
  const a1 = (spec.azimuteFachada - 45) * RAD;
  const a2 = (spec.azimuteFachada + 45) * RAD;
  const conePath = `M ${ox} ${oy} L ${ox + Math.sin(a1) * coneR} ${oy - Math.cos(a1) * coneR} A ${coneR} ${coneR} 0 0 1 ${ox + Math.sin(a2) * coneR} ${oy - Math.cos(a2) * coneR} Z`;
  const fx = ox + Math.sin(spec.azimuteFachada * RAD) * 16 * S;
  const fy = oy - Math.cos(spec.azimuteFachada * RAD) * 16 * S;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Vista de topo ilustrativa do quarteirão fictício com obstáculos"
      style={{ width: "100%", height: "auto", display: "block", background: "#E6ECE8" }}
    >
      <defs>
        <clipPath id="vxr-fict-clip">
          <rect x="0" y="0" width={W} height={H} />
        </clipPath>
        <radialGradient id="vxr-fict-cone" gradientUnits="userSpaceOnUse" cx={ox} cy={oy} r={coneR}>
          <stop offset="0%" stopColor="#16A34A" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#16A34A" stopOpacity="0.03" />
        </radialGradient>
      </defs>

      <g clipPath="url(#vxr-fict-clip)">
        {/* Base urbana ilustrativa (sem nomes de rua nem coordenadas) */}
        <rect x="0" y="0" width={W} height={H} fill="#DDE5DF" />
        {/* Vias esquemáticas do quarteirão fictício */}
        <rect x="0" y={cy0 - 16.5 * S} width={W} height={7.5 * S} fill="#C6CEC9" />
        <rect x={cx0 + 13.5 * S} y="0" width={7.2 * S} height={H} fill="#C6CEC9" />
        {/* Área verde esquemática */}
        <rect
          x={cx0 + 22 * S}
          y={cy0 - 10 * S}
          width={26 * S}
          height={24 * S}
          rx="10"
          fill="#C5DBC8"
          stroke="#A6C4AB"
          strokeWidth="1"
        />

        {/* Cone de visão da fachada analisada */}
        <path
          d={conePath}
          fill="url(#vxr-fict-cone)"
          stroke="#15803D"
          strokeOpacity="0.75"
          strokeWidth="1.5"
          strokeDasharray="6 4"
        />

        {/* Anéis de distância 20 m e 40 m */}
        {[20, 40].map((d) => (
          <g key={d}>
            <circle
              cx={ox}
              cy={oy}
              r={d * S}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.85"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <g transform={`translate(${ox - d * S * 0.75}, ${oy + d * S * 0.66})`}>
              <rect x="-18" y="-9" width="36" height="17" rx="8" fill="#18221F" fillOpacity="0.82" />
              <text x="0" y="3" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
                {`${d} m`}
              </text>
            </g>
          </g>
        ))}

        {/* Prédios vizinhos (mesmos volumes do raycasting) */}
        {spec.prediosVizinhos.map((pr) => {
          const [px, py] = XY(pr.cx - pr.larguraM / 2, pr.cy + pr.profundidadeM / 2);
          const pw = pr.larguraM * S;
          const ph = pr.profundidadeM * S;
          const sombra = Math.min(10, pr.alturaM * 0.3);
          return (
            <g key={pr.id}>
              <rect
                x={px + sombra}
                y={py + sombra}
                width={pw}
                height={ph}
                rx="2"
                fill="#18221F"
                fillOpacity="0.14"
              />
              <rect
                x={px}
                y={py}
                width={pw}
                height={ph}
                rx="2"
                fill="#F5F0E6"
                stroke="#8D8678"
                strokeWidth="1.4"
              />
              <rect
                x={px + 4}
                y={py + 4}
                width={Math.max(4, pw - 8)}
                height={Math.max(4, ph - 8)}
                fill="none"
                stroke="#D4CCB9"
                strokeWidth="0.9"
              />
              <text
                x={px + pw / 2}
                y={py + ph / 2 + 3.5}
                textAnchor="middle"
                fill="#47544F"
                fontSize="9.5"
                fontWeight="700"
              >
                {`${formatarNumero(pr.alturaM, 0)} m`}
              </text>
            </g>
          );
        })}

        {/* Árvores (mesmos volumes do raycasting) */}
        {spec.arvores.map((arv) => {
          const [ax, ay] = XY(arv.cx, arv.cy);
          const r = arv.raioCopaM * S;
          return (
            <g key={arv.id}>
              <circle cx={ax + 3} cy={ay + 4} r={r} fill="#18221F" fillOpacity="0.14" />
              <circle cx={ax} cy={ay} r={r} fill="#6CA36D" stroke="#3F6E42" strokeWidth="1.3" />
              <circle cx={ax - r * 0.2} cy={ay - r * 0.2} r={r * 0.55} fill="#88BD88" fillOpacity="0.6" />
            </g>
          );
        })}

        {/* Imóvel analisado (em destaque laranja) */}
        <polygon
          points={spec.poligonoImovelXY.map(([x, y]) => XY(x, y).join(",")).join(" ")}
          fill="#D96B27"
          fillOpacity="0.88"
          stroke="#FFFFFF"
          strokeWidth="2.4"
        />
        <polygon
          points={spec.poligonoImovelXY.map(([x, y]) => XY(x, y).join(",")).join(" ")}
          fill="none"
          stroke="#8C3B0C"
          strokeWidth="1.2"
        />

        {/* Seta da fachada analisada */}
        <line x1={ox} y1={oy} x2={fx} y2={fy} stroke="#15803D" strokeWidth="2.6" />
        <circle cx={ox} cy={oy} r="4.5" fill="#15803D" stroke="#FFFFFF" strokeWidth="1.8" />

        {/* Linhas e etiquetas de distância até os obstáculos calculados */}
        {alvos.map((t) => {
          const [tx, ty] = XY(t.x, t.y);
          const cor = t.principal ? "#BE123C" : t.afeta ? "#B45309" : "#47544F";
          const label = t.principal
            ? `${formatarNumero(t.distancia, 0)} m · ${formatarNumero(t.angulo, 0)}°`
            : `${formatarNumero(t.distancia, 0)} m`;
          const lw = t.principal ? 66 : 38;
          const offX = tx >= ox ? 8 : -(lw + 8);
          const offY = ty <= oy ? -12 : 4;
          return (
            <g key={`${t.direcao}-${t.azimute}`}>
              <line
                x1={ox}
                y1={oy}
                x2={tx}
                y2={ty}
                stroke={cor}
                strokeWidth={t.principal ? 2.4 : 1.5}
              />
              <circle cx={tx} cy={ty} r={t.principal ? 5.2 : 3.8} fill={cor} stroke="#FFFFFF" strokeWidth="1.6" />
              <g transform={`translate(${tx + offX}, ${ty + offY})`}>
                <rect
                  x="0"
                  y="-9"
                  width={lw}
                  height="17"
                  rx="4"
                  fill={t.principal ? "#881337" : "#18221F"}
                  fillOpacity="0.88"
                />
                <text
                  x={lw / 2}
                  y="3"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10"
                  fontWeight="700"
                >
                  {label}
                </text>
              </g>
            </g>
          );
        })}

        {/* Bússola Norte */}
        <g transform="translate(26, 28)">
          <circle cx="0" cy="0" r="15" fill="#18221F" fillOpacity="0.82" />
          <polygon points="0,-10 4,2 0,-1 -4,2" fill="#FFFFFF" />
          <text x="0" y="11" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700">
            N
          </text>
        </g>

        {/* Selo obrigatório: Imagem ilustrativa */}
        <g transform={`translate(${W - 154}, 12)`}>
          <rect x="0" y="0" width="142" height="22" rx="5" fill="#18221F" fillOpacity="0.84" />
          <text x="71" y="14.5" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
            Imagem ilustrativa
          </text>
        </g>
      </g>
    </svg>
  );
}

import { useMemo, useState } from "react";
import {
  Building2,
  Compass,
  Ruler,
  CheckCircle2,
  Sparkles,
  Layers,
  Info,
} from "lucide-react";
import { formatarNumero } from "@/utils/calculosBioclimaticos";

type PerfilItem = {
  referenciaNaoEncontrada?: boolean;
  azimute?: number;
  distanciaObstaculoMetros?: number;
  alturaObstaculoAcimaDoSoloMetros?: number;
  anguloObstrucaoGraus?: number;
};

type Props = {
  calculoSolar: any;
  perfilHorizonte: PerfilItem[];
  azimuteFachada: number;
  alturaBaseJanela?: number;
  fachadaAtual?: string;
  zona?: string | number;
};

const norm360 = (g: number) => ((g % 360) + 360) % 360;
const diffAngular = (a: number, b: number) =>
  Math.abs(((a - b + 540) % 360) - 180);
const rad = (g: number) => (g * Math.PI) / 180;

function estadoBackend(status?: string, obstruidoReal?: boolean): "sol" | "bloqueado" | "sem" {
  if (status === "Pleno Sol" || status === "Meia Sombra") return "sol";
  const s = (status || "").toLowerCase();
  if (obstruidoReal === true || s.includes("obstru") || s.includes("vegeta")) {
    return "bloqueado";
  }
  return "sem";
}

function extrairAmostrasEstacao(calculoSolar: any, estacao: string) {
  const bruto = calculoSolar?.[estacao] || {};
  return Object.entries(bruto)
    .map(([k, v]: [string, any]) => ({
      hora: parseInt(k.replace("h", ""), 10),
      azimute: Number(v?.azimute),
      elevacao: Number(v?.elevacao),
      status: typeof v?.status === "string" ? v.status : undefined,
      obstruidoReal: Boolean(v?.obstruidoReal),
    }))
    .filter(
      (a) =>
        Number.isFinite(a.hora) &&
        Number.isFinite(a.azimute) &&
        Number.isFinite(a.elevacao) &&
        a.elevacao > 0,
    )
    .sort((a, b) => a.hora - b.hora);
}

function avaliarInsolacaoParaConfig(
  calculoSolar: any,
  perfil: PerfilItem[],
  azFachada: number,
  azAnalisado: number,
  alturaJanelaM: number,
  alturaBaseRef: number,
) {
  const estacoes = ["Verao", "Outono", "Inverno", "Primavera"] as const;
  const resultado: Record<
    (typeof estacoes)[number],
    { sol: number; bloqueado: number }
  > = {
    Verao: { sol: 0, bloqueado: 0 },
    Outono: { sol: 0, bloqueado: 0 },
    Inverno: { sol: 0, bloqueado: 0 },
    Primavera: { sol: 0, bloqueado: 0 },
  };

  const mesmaFachadaBase =
    diffAngular(azFachada, azAnalisado) < 5 &&
    Math.abs(alturaJanelaM - alturaBaseRef) < 0.25;

  const amostrasDsmFrente = perfil.filter(
    (p) =>
      !p?.referenciaNaoEncontrada &&
      typeof p?.azimute === "number" &&
      typeof p?.anguloObstrucaoGraus === "number" &&
      diffAngular(p.azimute, azFachada) <= 90,
  ).length;
  const temDsmMedido = amostrasDsmFrente >= 3;

  for (const est of estacoes) {
    const amostras = extrairAmostrasEstacao(calculoSolar, est);
    for (const am of amostras) {
      // Quando estamos na fachada e altura exatas analisadas pelo backend, respeita exatamente o status calculado
      if (mesmaFachadaBase && am.status) {
        const st = estadoBackend(am.status, am.obstruidoReal);
        if (st === "sol") resultado[est].sol++;
        else if (st === "bloqueado") resultado[est].bloqueado++;
        continue;
      }

      const dAz = diffAngular(am.azimute, azFachada);
      if (dAz >= 90) continue;
      const cosTheta = Math.cos(rad(am.elevacao)) * Math.cos(rad(dAz));
      const theta3D =
        (Math.acos(Math.max(-1, Math.min(1, cosTheta))) * 180) / Math.PI;
      if (theta3D > 85) continue;

      let bloqueado = false;
      if (temDsmMedido) {
        let melhorP: PerfilItem | null = null;
        let melhorDiff = 8.5;
        for (const p of perfil) {
          if (p?.referenciaNaoEncontrada || typeof p?.azimute !== "number") continue;
          const d = diffAngular(p.azimute, am.azimute);
          if (d < melhorDiff) {
            melhorDiff = d;
            melhorP = p;
          }
        }

        if (melhorP) {
          const dist = Number(melhorP.distanciaObstaculoMetros) || 0;
          const altSolo = Number(melhorP.alturaObstaculoAcimaDoSoloMetros);
          let angObs = Math.max(0, Number(melhorP.anguloObstrucaoGraus) || 0);
          if (dist > 0 && Number.isFinite(altSolo)) {
            const dif = altSolo - alturaJanelaM;
            angObs = dif > 0 ? (Math.atan(dif / dist) * 180) / Math.PI : 0;
          } else if (dist > 0 && angObs > 0) {
            const altEst = alturaBaseRef + Math.tan(rad(angObs)) * dist;
            const dif = altEst - alturaJanelaM;
            angObs = dif > 0 ? (Math.atan(dif / dist) * 180) / Math.PI : 0;
          }
          bloqueado = am.elevacao <= angObs;
        }
      }

      if (bloqueado) resultado[est].bloqueado++;
      else resultado[est].sol++;
    }
  }

  const totalSol =
    resultado.Verao.sol +
    resultado.Outono.sol +
    resultado.Inverno.sol +
    resultado.Primavera.sol;
  const totalBloq =
    resultado.Verao.bloqueado +
    resultado.Outono.bloqueado +
    resultado.Inverno.bloqueado +
    resultado.Primavera.bloqueado;

  return {
    porEstacao: resultado,
    totalSol,
    totalBloq,
    mediaDia: totalSol / 4,
    temDsmMedido,
  };
}

export default function AnaliseAvancadaSolar({
  calculoSolar,
  perfilHorizonte,
  azimuteFachada,
  alturaBaseJanela = 1.5,
  fachadaAtual = "Norte",
  zona,
}: Props) {
  const [alturaVaoM, setAlturaVaoM] = useState<number>(1.4);

  const perfilLimpo = useMemo(
    () => (Array.isArray(perfilHorizonte) ? perfilHorizonte : []),
    [perfilHorizonte],
  );
  const azRef = Number.isFinite(azimuteFachada) ? norm360(azimuteFachada) : 0;
  const alturaBase = Math.max(1.5, Number(alturaBaseJanela) || 1.5);

  // 1. COMPARADOR POR ANDARES (0 = térreo; 1 = primeiro andar acima do térreo)
  const { comparativoAndares, andarLivre } = useMemo(() => {
    const todosAndares = Array.from({ length: 12 }, (_, idx) => {
      const pav = idx;
      const alturaM = Number((1.5 + idx * 3).toFixed(1));
      const res = avaliarInsolacaoParaConfig(
        calculoSolar,
        perfilLimpo,
        azRef,
        azRef,
        alturaM,
        alturaBase,
      );
      return {
        pav,
        id: `p${pav}`,
        label: pav === 0 ? "Térreo" : `${pav}º andar`,
        alturaM,
        veraoSol: res.porEstacao.Verao.sol,
        invernoSol: res.porEstacao.Inverno.sol,
        totalSol: res.totalSol,
        totalBloq: res.totalBloq,
        mediaDia: res.mediaDia,
      };
    });

    const terreo = todosAndares[0];
    const primeiroLivre =
      terreo && terreo.totalBloq > 0
        ? todosAndares.find((a) => a.totalBloq === 0) ??
          todosAndares.reduce((melhor, cur) =>
            cur.totalBloq < melhor.totalBloq ? cur : melhor,
          )
        : null;

    // Mantém as mesmas cotas de referência: térreo, 1º, 2º, 3º, 5º e 9º andar.
    const pavsSelecionados = new Set<number>([0, 1, 2, 3, 5, 9]);
    if (primeiroLivre) pavsSelecionados.add(primeiroLivre.pav);

    const tabela = todosAndares.filter((a) => pavsSelecionados.has(a.pav));
    return { comparativoAndares: tabela, andarLivre: primeiroLivre };
  }, [calculoSolar, perfilLimpo, azRef, alturaBase]);

  // 2. RANKING DAS 4 FACHADAS DO MESMO IMÓVEL (com transparência DSM vs céu teórico)
  const comparativoFachadas = useMemo(() => {
    const faces = [
      {
        nome: "Norte",
        az: 0,
        perfilUso: "Living, Sala de Estar e Quartos (melhor sol no inverno)",
      },
      {
        nome: "Leste",
        az: 90,
        perfilUso: "Dormitórios, Suíte Master e Copa (sol ameno da manhã)",
      },
      {
        nome: "Sul",
        az: 180,
        perfilUso: "Home Office, Cozinha e Estúdio (luz difusa sem ofuscamento)",
      },
      {
        nome: "Oeste",
        az: 270,
        perfilUso: "Área de Serviço, Banheiros ou Sala com brise vertical",
      },
    ];

    const zonaNum = Number.parseInt(String(zona ?? "").replace(/\D+/g, ""), 10);
    const ehClimaQuenteAnual = Number.isFinite(zonaNum) && zonaNum >= 5;

    const avaliadas = faces.map((f) => {
      const res = avaliarInsolacaoParaConfig(
        calculoSolar,
        perfilLimpo,
        f.az,
        azRef,
        alturaBase,
        alturaBase,
      );
      const ehAtual = diffAngular(f.az, azRef) <= 45;
      const scoreConforto = ehClimaQuenteAnual
        ? f.nome === "Sul"
          ? 88 - res.porEstacao.Verao.sol * 3 - res.totalBloq * 1.5
          : f.nome === "Leste"
            ? 84 - res.porEstacao.Verao.sol * 2 + Math.min(res.porEstacao.Inverno.sol, 4) * 2
            : f.nome === "Norte"
              ? 74 - res.porEstacao.Verao.sol * 3
              : 54 - res.porEstacao.Verao.sol * 4
        : f.nome === "Norte"
          ? res.porEstacao.Inverno.sol * 14 + res.porEstacao.Verao.sol * 4
          : f.nome === "Leste"
            ? res.porEstacao.Inverno.sol * 10 + res.porEstacao.Verao.sol * 8
            : f.nome === "Sul"
              ? 48 + res.porEstacao.Verao.sol * 4 - res.totalBloq * 2
              : res.porEstacao.Inverno.sol * 8 + res.porEstacao.Verao.sol * 2;
      return {
        ...f,
        veraoSol: res.porEstacao.Verao.sol,
        invernoSol: res.porEstacao.Inverno.sol,
        totalBloq: res.totalBloq,
        mediaDia: res.mediaDia,
        temDsmMedido: res.temDsmMedido,
        ehAtual,
        scoreConforto: Math.max(20, Math.min(98, Math.round(scoreConforto))),
      };
    });

    return avaliadas.sort((a, b) => b.scoreConforto - a.scoreConforto);
  }, [calculoSolar, perfilLimpo, azRef, alturaBase, zona]);

  // 3. DIMENSIONAMENTO AUTOMÁTICO DE BRISE / BEIRAL COM VSA REAL (ÂNGULO DE SOMBRA VERTICAL)
  const dimensionamentoBrise = useMemo(() => {
    const calcularVsa = (elevDeg: number, azSolDeg: number) => {
      const dAz = diffAngular(azSolDeg, azRef);
      if (dAz >= 85 || elevDeg <= 0) return null;
      const cosDelta = Math.max(0.08, Math.cos(rad(dAz)));
      return (Math.atan(Math.tan(rad(elevDeg)) / cosDelta) * 180) / Math.PI;
    };

    const vsasVerao = extrairAmostrasEstacao(calculoSolar, "Verao")
      .map((a) => calcularVsa(a.elevacao, a.azimute))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    const vsasInverno = extrairAmostrasEstacao(calculoSolar, "Inverno")
      .map((a) => calcularVsa(a.elevacao, a.azimute))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    // Para barrar ~80% da carga solar crítica de verão, usamos o percentil baixo-médio do VSA de verão (horários quentes)
    vsasVerao.sort((a, b) => a - b);
    const vsaVeraoCorte =
      vsasVerao.length > 0
        ? vsasVerao[Math.floor((vsasVerao.length - 1) * 0.45)]
        : 62;
    const vsaInvernoMedio =
      vsasInverno.length > 0
        ? vsasInverno.reduce((s, v) => s + v, 0) / vsasInverno.length
        : 36;

    const ehNorte = diffAngular(azRef, 0) <= 55;
    const ehSul = diffAngular(azRef, 180) <= 55;
    const ehLeste = diffAngular(azRef, 90) < 55 && !ehNorte && !ehSul;
    const ehOeste = !ehNorte && !ehSul && !ehLeste;

    const angCorteVerao = Math.max(38, Math.min(82, vsaVeraoCorte));
    const profBeiralBruta = alturaVaoM / Math.tan(rad(angCorteVerao));
    const profBeiralM = Number(
      Math.max(0.35, Math.min(1.65, profBeiralBruta)).toFixed(2),
    );

    // Percentual do vão que recebe sol desejável no inverno usando VSA de inverno
    const sombraInvernoM = profBeiralM * Math.tan(rad(vsaInvernoMedio));
    const solInvernoPct = Math.round(
      Math.max(
        0,
        Math.min(100, ((alturaVaoM - sombraInvernoM) / alturaVaoM) * 100),
      ),
    );

    if (ehNorte) {
      return {
        tipo: "Brise Horizontal Fixo / Beiral Dimensionado",
        badge: "Controle Solar Passivo Ideal",
        profundidadeM: profBeiralM,
        anguloCorteVerao: Math.round(angCorteVerao),
        angInverno: Math.round(vsaInvernoMedio),
        solInvernoPct,
        recomendacao: `Calculado pelo Ângulo de Sombra Vertical (VSA ${Math.round(angCorteVerao)}° no verão): um beiral/brise horizontal de ${formatarNumero(profBeiralM, 2)} m para vão de ${formatarNumero(alturaVaoM, 1)} m bloqueia o pico de calor estival e preserva ~${solInvernoPct}% do vão livre para o sol de inverno (VSA ${Math.round(vsaInvernoMedio)}°).`,
      };
    }

    if (ehOeste || ehLeste) {
      const profAletaCm = Math.round(Math.max(15, Math.min(35, alturaVaoM * 16)));
      return {
        tipo: ehOeste
          ? "Brise Vertical Móvel / Veneziana Externa (Alta Prioridade)"
          : "Brise Vertical Regulável / Veneziana Integrada",
        badge: ehOeste
          ? "Bloqueio de Carga Térmica da Tarde"
          : "Controle de Ofuscamento Matinal",
        profundidadeM: Number(Math.min(0.95, profBeiralM).toFixed(2)),
        anguloCorteVerao: Math.round(angCorteVerao),
        angInverno: Math.round(vsaInvernoMedio),
        solInvernoPct,
        recomendacao: `Como o sol ${ehOeste ? "poente (tarde)" : "nascente (manhã)"} incide com ângulo baixo, beiral isolado não resolve todo o turno. Combine marquise de ${formatarNumero(Math.min(0.95, profBeiralM), 2)} m (VSA ${Math.round(angCorteVerao)}°) com aletas verticais de ${profAletaCm} cm (relação 1:1, rotação 35°–45°).`,
      };
    }

    return {
      tipo: "Sem necessidade de brise pesado · Foco em Isolamento Térmico",
      badge: "Fachada de Luz Difusa",
      profundidadeM: 0.4,
      anguloCorteVerao: Math.round(angCorteVerao),
      angInverno: Math.round(vsaInvernoMedio),
      solInvernoPct: 100,
      recomendacao: `A fachada ${fachadaAtual} recebe pouca radiação direta. Evite beirais profundos que escureçam o ambiente — priorize esquadria com vedação dupla, vidro laminado/insulado e peitoril claro reflexivo (zona ${zona || "local"}).`,
    };
  }, [calculoSolar, azRef, alturaVaoM, fachadaAtual, zona]);

  const maxMediaAndar = Math.max(
    ...comparativoAndares.map((a) => a.mediaDia),
    1,
  );

  return (
    <div className="space-y-6">
      {/* 1. COMPARADOR POR ANDARES */}
      <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#255841] flex items-center gap-1.5">
              <Building2 className="size-3.5" /> 1. Simulação Comparativa por Andar
            </p>
            <h4 className="text-base font-black text-[#18221F] mt-0.5">
              Como a altura do pavimento muda o ganho solar nesta fachada ({Math.round(azRef)}°)
            </h4>
            <p className="text-[11px] text-[#52605B] mt-0.5">
              Avaliação contínua do 1º ao 12º pavimento com os obstáculos reais do{" "}
              <abbr
                title="Modelo Digital de Superfície: mapa 3D por satélite com a altura real de prédios e árvores do entorno."
                className="underline decoration-dotted cursor-help font-semibold text-[#255841]"
              >
                DSM
              </abbr>
              .
            </p>
          </div>
          {andarLivre ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 text-[11px] font-bold text-emerald-950">
              <CheckCircle2 className="size-3.5 text-emerald-700 shrink-0" />
              1º andar sem sombra vizinha: <strong>{andarLivre.label}</strong>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#DCE4DF] px-3 py-1 text-[11px] font-semibold text-[#255841]">
              <Sparkles className="size-3.5 shrink-0" /> Fachada sem sombra vizinha desde o térreo
            </span>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#DCE4DF] bg-white">
          <table className="tabela-cartoes w-full text-left border-collapse sm:min-w-[640px]">
            <thead>
              <tr className="bg-[#255841] text-[10px] font-black uppercase tracking-wider text-white">
                <th className="py-2.5 px-3.5 whitespace-nowrap">Pavimento / Cota</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Sol no Verão</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Sol no Inverno</th>
                <th
                  className="py-2.5 px-3.5 whitespace-nowrap"
                  title="Soma dos registros horários bloqueados por obstáculos vizinhos nos 4 dias de referência (Verão, Outono, Inverno e Primavera)."
                >
                  Bloqueios (soma 4 estações)
                </th>
                <th className="py-2.5 px-3.5 w-[200px] whitespace-nowrap">
                  Média de sol/dia
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF] text-xs">
              {comparativoAndares.map((a) => {
                const pct = Math.round((a.mediaDia / maxMediaAndar) * 100);
                const destaque = andarLivre?.id === a.id;
                return (
                  <tr
                    key={a.id}
                    className={
                      destaque ? "bg-emerald-50/70 font-semibold" : "bg-white"
                    }
                  >
                    <td className="py-2.5 px-3.5 font-bold text-[#18221F] whitespace-nowrap">
                      <span>{a.label}</span>{" "}
                      <span className="font-mono text-[10.5px] font-normal text-[#52605B] whitespace-nowrap">
                        ({formatarNumero(a.alturaM, 1)} m)
                      </span>
                      {destaque && (
                        <span className="ml-2 rounded bg-[#255841] px-1.5 py-0.5 text-[9px] font-black uppercase text-white whitespace-nowrap">
                          1º sem sombra vizinha
                        </span>
                      )}
                    </td>
                    <td data-rotulo="Sol no verão" className="py-2.5 px-3.5 font-mono font-bold text-amber-700 whitespace-nowrap">
                      {a.veraoSol} reg./dia
                    </td>
                    <td data-rotulo="Sol no inverno" className="py-2.5 px-3.5 font-mono font-bold text-sky-700 whitespace-nowrap">
                      {a.invernoSol} reg./dia
                    </td>
                    <td data-rotulo="Bloqueios" className="py-2.5 px-3.5 whitespace-nowrap">
                      {a.totalBloq > 0 ? (
                        <span
                          title="Soma dos horários bloqueados nas 4 estações (Verão + Outono + Inverno + Primavera)."
                          className="rounded bg-rose-100 border border-rose-200 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-800"
                        >
                          {a.totalBloq} horários nas 4 est.
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-100 border border-emerald-200 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                          0 · Sem bloqueio vizinho
                        </span>
                      )}
                    </td>
                    <td data-rotulo="Média de sol/dia" className="py-2.5 px-3.5">
                      <div className="flex flex-1 items-center gap-2">
                        <div className="h-2.5 flex-1 rounded-full bg-[#EEF2EF] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#255841] to-amber-500"
                            style={{ width: `${Math.max(8, pct)}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10.5px] font-bold text-[#18221F] w-11 text-right whitespace-nowrap">
                          {formatarNumero(a.mediaDia, 1)} h
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[10.5px] text-[#52605B] flex items-center gap-1.5">
          <Info className="size-3.5 text-[#255841] shrink-0" />
          Cada registro representa uma janela horária (ex.: 08h, 09h, 10h). A coluna “Bloqueios” soma os registros barrados por prédios/árvores nos 4 solstícios e equinócios.
        </p>
      </div>

      {/* 2. RANKING DAS 4 FACHADAS + 3. DIMENSIONAMENTO DE BRISE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Ranking das 4 Fachadas */}
        <div className="xl:col-span-6 rounded-2xl border border-[#DCE4DF] bg-white p-5 space-y-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#255841] flex items-center gap-1.5">
              <Compass className="size-3.5" /> 2. Ranking das 4 Fachadas do Terreno
            </p>
            <h4 className="text-base font-black text-[#18221F] mt-0.5">
              Comparação Norte · Leste · Sul · Oeste
            </h4>
          </div>

          <div className="space-y-2.5">
            {comparativoFachadas.map((f, idx) => (
              <div
                key={f.nome}
                className={`rounded-xl border p-3.5 transition-all ${
                  f.ehAtual
                    ? "border-[#255841] bg-[#F2F8F4] ring-1 ring-[#255841]/25"
                    : "border-[#DCE4DF] bg-[#F7FAF8]/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="size-6 rounded-lg bg-[#255841] text-white font-mono text-[11px] font-black flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <strong className="text-sm font-black text-[#18221F]">
                      Fachada {f.nome} ({f.az}°)
                    </strong>
                    {f.ehAtual && (
                      <span className="rounded-full bg-[#255841] px-2 py-0.5 text-[9px] font-bold uppercase text-white">
                        Analisada
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-amber-700 font-bold">
                      Ver {f.veraoSol}h
                    </span>
                    <span className="text-[#CBD5E1]">·</span>
                    <span className="text-sky-700 font-bold">
                      Inv {f.invernoSol}h
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#52605B] mt-1.5">{f.perfilUso}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[#52605B]">
                  {f.temDsmMedido ? (
                    <span>
                      Bloqueios DSM (4 est.):{" "}
                      <strong
                        className={
                          f.totalBloq > 0 ? "text-rose-700" : "text-emerald-700"
                        }
                      >
                        {f.totalBloq} horários
                      </strong>
                    </span>
                  ) : (
                    <span
                      title="O levantamento de obstáculos DSM foi focado no semicírculo da fachada analisada; para a face oposta, os horários refletem a trajetória solar astronômica."
                      className="text-slate-500 underline decoration-dotted cursor-help"
                    >
                      Céu astronômico (DSM não medido atrás)
                    </span>
                  )}
                  <span>
                    Índice conforto:{" "}
                    <strong className="text-[#255841]">
                      {f.scoreConforto}/100
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dimensionamento Automático de Brise / Beiral */}
        <div className="xl:col-span-6 rounded-2xl border border-[#DCE4DF] bg-white p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-700 flex items-center gap-1.5">
                  <Ruler className="size-3.5 shrink-0" />
                  <span>
                  3. Dimensionamento de Brise & Beiral (
                  <abbr
                    title="Ângulo de Sombra Vertical (Vertical Shadow Angle): ângulo geométrico real perpendicular à fachada usado para dimensionar beirais e brises horizontais."
                    className="underline decoration-dotted cursor-help"
                  >
                    VSA
                  </abbr>
                  )
                  </span>
                </p>
                <h4 className="text-base font-black text-[#18221F] mt-0.5">
                  {dimensionamentoBrise.tipo}
                </h4>
              </div>
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] font-bold text-amber-950">
                {dimensionamentoBrise.badge}
              </span>
            </div>

            {/* Controle de altura da janela */}
            <div className="rounded-xl bg-[#F7FAF8] border border-[#DCE4DF] p-3 flex items-center justify-between gap-4">
              <div className="shrink-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#52605B]">
                  Altura da Janela (H)
                </p>
                <p className="text-sm font-mono font-black text-[#255841]">
                  {formatarNumero(alturaVaoM, 2)} m
                </p>
              </div>
              <input
                type="range"
                min={0.8}
                max={2.6}
                step={0.1}
                value={alturaVaoM}
                onChange={(e) => setAlturaVaoM(Number(e.target.value))}
                className="flex-1 accent-[#255841] cursor-pointer"
              />
            </div>

            {/* Esquema técnico em corte (SVG limpo) */}
            <div className="rounded-xl border border-[#DCE4DF] bg-gradient-to-b from-[#F7FAF8] to-white p-3">
              <svg
                viewBox="62 2 284 140"
                className="w-full h-auto max-h-56 block"
                role="img"
                aria-label="Esquema em corte do dimensionamento de brise pelo ângulo de sombra vertical (VSA)"
              >
                <rect x="245" y="18" width="22" height="120" fill="#CBD5E1" rx="2" />
                <rect x="245" y="54" width="22" height="58" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.5" />
                <line x1="278" y1="54" x2="278" y2="112" stroke="#255841" strokeWidth="1.2" />
                <text x="285" y="86" fontSize="11.5" fontWeight="700" fill="#255841" fontFamily="monospace">
                  H={formatarNumero(alturaVaoM, 1)}m
                </text>

                <rect
                  x={245 - Math.min(115, Math.max(36, dimensionamentoBrise.profundidadeM * 78))}
                  y="46"
                  width={Math.min(115, Math.max(36, dimensionamentoBrise.profundidadeM * 78))}
                  height="8"
                  fill="#255841"
                  rx="2"
                />
                <text
                  x={245 - Math.min(115, Math.max(36, dimensionamentoBrise.profundidadeM * 78)) / 2}
                  y="38"
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="800"
                  fill="#255841"
                  fontFamily="monospace"
                >
                  L={formatarNumero(dimensionamentoBrise.profundidadeM, 2)}m
                </text>

                <line
                  x1="108"
                  y1="14"
                  x2={245 - Math.min(115, Math.max(36, dimensionamentoBrise.profundidadeM * 78)) + 8}
                  y2="46"
                  stroke="#EA580C"
                  strokeWidth="2.2"
                  strokeDasharray="4 3"
                />
                <circle cx="105" cy="14" r="6" fill="#F59E0B" />

                <line
                  x1="78"
                  y1="52"
                  x2="245"
                  y2="92"
                  stroke="#0284C7"
                  strokeWidth="2.2"
                />
                <circle cx="74" cy="51" r="5" fill="#38BDF8" />

                <line x1="20" y1="138" x2="340" y2="138" stroke="#94A3B8" strokeWidth="1.5" />
                <text x="275" y="132" fontSize="10.5" fill="#64748B" fontWeight="700">
                  INTERIOR
                </text>
              </svg>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold">
                <span className="text-[#C2410C]">
                  Sol de verão ({dimensionamentoBrise.anguloCorteVerao}°): barrado
                </span>
                <span className="text-[#0369A1]">
                  Sol de inverno ({dimensionamentoBrise.angInverno}°): entra{" "}
                  {dimensionamentoBrise.solInvernoPct}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#F7FAF8] border border-[#DCE4DF] p-2.5">
                <span className="text-[9.5px] font-bold uppercase text-[#52605B] block">
                  Projeção ideal
                </span>
                <strong className="text-base font-mono font-black text-[#255841]">
                  {formatarNumero(dimensionamentoBrise.profundidadeM, 2)} m
                </strong>
              </div>
              <div className="rounded-xl bg-[#F7FAF8] border border-[#DCE4DF] p-2.5">
                <span className="text-[9.5px] font-bold uppercase text-[#52605B] block">
                  VSA Verão
                </span>
                <strong className="text-base font-mono font-black text-amber-700">
                  {dimensionamentoBrise.anguloCorteVerao}°
                </strong>
              </div>
              <div className="rounded-xl bg-[#F7FAF8] border border-[#DCE4DF] p-2.5">
                <span className="text-[9.5px] font-bold uppercase text-[#52605B] block">
                  Sol Inverno
                </span>
                <strong className="text-base font-mono font-black text-sky-700">
                  {dimensionamentoBrise.solInvernoPct}%
                </strong>
              </div>
            </div>
          </div>

          <p className="rounded-xl bg-[#F7FAF8] border border-[#DCE4DF] p-3 text-xs text-[#18221F] leading-relaxed">
            <Layers className="size-3.5 inline mr-1.5 text-[#255841]" />
            {dimensionamentoBrise.recomendacao}
          </p>
        </div>
      </div>
    </div>
  );
}

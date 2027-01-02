import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Building2, ExternalLink, FileDown, Mail } from "lucide-react";
import {
  buscarMunicipioPorSlug,
  calcularCaptacaoChuva,
  calcularRiscoCondensacao,
  fonteDaGrandeza,
  formatarNumeroBr,
  obterEstacaoDoMunicipio,
  obterZonaDoMunicipio,
} from "@/lib/climaBrasil";
import { CONSTANTES_AR, CONSTANTES_LUZ, VIDROS, type TipoVidroKey } from "@/data/wellness";
import {
  co2EquilibrioPpm,
  co2NoTempo,
  fatorLuzDiaMedio,
  iluminanciaMedia,
  serieCo2NoTempo,
} from "@/lib/wellness";
import { calcularEconomiaAgua } from "@/utils/calculosBioclimaticos";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_URL,
  CONTACT_WHATSAPP_URL,
  WhatsAppIcon,
} from "@/components/FloatingContact";
import { LIBERAR_ANALISES } from "@/lib/flags";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

export const Route = createFileRoute("/cases")({
  head: () => ({
    meta: [
      {
        title:
          "Estudo de Caso #01 · Residência de Alto Padrão na Serra Gaúcha (RS) — Vector-X by EcomindsX",
      },
      {
        name: "description",
        content:
          "Estudo simulado de uma casa na Serra Gaúcha: diagnóstico bioclimático (NBR 15220-3:2024), ISO 13788, vidros EN 410/673, CO₂/ERV (NBR 17037 & WELL v2) e iluminação circadiana.",
      },
      {
        property: "og:title",
        content: "Estudo de Caso #01 · Residência Contemporânea de Alto Padrão na Serra Gaúcha",
      },
      {
        property: "og:url",
        content: `${SITE_ORIGIN}/cases`,
      },
      {
        property: "og:description",
        content:
          "Estudo simulado de uma casa na Serra Gaúcha: clima, vidros, renovação do ar e iluminação, com as contas abertas.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/cases` }],
  }),
  component: CasesPortfolioPage,
});

const AREA_VIDRO_TOTAL_M2 = 28;
const TEMP_INT_INVERNO_C = 21;
const TEMP_EXT_PROJETO_INVERNO_C = 6;
const DELTA_T_INVERNO = TEMP_INT_INVERNO_C - TEMP_EXT_PROJETO_INVERNO_C;
const RSI_VIDRO_PLANO = 0.13;

const SUITE_VOLUME_M3 = 5.0 * 4.2 * 2.9; // 60,9 m³
const OFFICE_VOLUME_M3 = 4.0 * 3.6 * 2.9; // 41,76 m³

const COMISSIONAMENTO_ITEMS = [
  {
    numero: "01",
    titulo: "Termografia infravermelha",
    subtitulo: "Inverno · ΔT ≥ 10 °C",
    descricao:
      "Varredura em vigas, pilares, cantos da face Sul e perímetro das esquadrias para comprovar ausência de pontes térmicas críticas e validar o fator de temperatura superficial (fRsi ≥ 0,75).",
    meta: "Zero pontos frios abaixo de 18,3 °C",
  },
  {
    numero: "02",
    titulo: "Monitoramento contínuo de QAI",
    subtitulo: "Datalogger calibrado · 7 dias",
    descricao:
      "Registro contínuo de CO₂, PM2,5, TVOC, temperatura e umidade relativa na Suíte Master (madrugada) e no Home Office (horário comercial), validando diluição real sob ocupação.",
    meta: "CO₂ ≤ 800 ppm · PM2,5 ≤ 25 µg/m³",
  },
  {
    numero: "03",
    titulo: "Auditoria lumínica e espectral",
    subtitulo: "Luxímetro + espectrômetro portátil",
    descricao:
      "Verificação da iluminância horizontal na mesa de trabalho (500 lux), índice de reprodução de cor (Ra ≥ 90), temperatura de cor e estímulo melanópico vertical (melanopic EDI) na altura dos olhos.",
    meta: "≥ 250 m-EDI diurno · ≤ 10 m-EDI noturno",
  },
  {
    numero: "04",
    titulo: "Balanceamento e acústica do ERV",
    subtitulo: "Balômetro / anemômetro + decibelímetro",
    descricao:
      "Medição da vazão real de insuflamento e retorno em cada difusor (67 m³/h na suíte; 100 m³/h no escritório) associada à verificação de ruído de fundo noturno para preservar o sono.",
    meta: "Vazão nominal ±10% · Ruído < 25 dBA",
  },
] as const;

const REFERENCIAS_AUDITAVEIS = [
  {
    codigo: "ABNT NBR 15220-3:2024",
    detalhe:
      "Zoneamento bioclimático brasileiro — enquadramento oficial de Canela/Gramado na Subzona 1R.",
  },
  {
    codigo: "ISO 13788:2012",
    detalhe:
      "Desempenho higrotérmico de componentes construtivos — critério de bolor a 80% UR superficial (φ_si,cr = 0,80) e Rsi = 0,25 m²·K/W em cantos frios.",
  },
  {
    codigo: "EN 410 / EN 673",
    detalhe:
      "Propriedades ópticas e térmicas de envidraçamentos (fichas técnicas Cebrace Cool Lite KNT 155 e Saint-Gobain Cool-Lite SKN 165).",
  },
  {
    codigo: "ABNT NBR 17037:2023 & NBR 16401-3",
    detalhe:
      "Qualidade do ar interior vigente no Brasil (ΔCO₂ ≤ 700 ppm acima do ar externo, PM2,5 ≤ 25 µg/m³; substitui a revogada ANVISA RE nº 09/2003). Limites consultados em resumos publicados, não no texto da norma.",
  },
  {
    codigo: "WELL Building Standard v2 (IWBI)",
    detalhe:
      "Feature A06 (CO₂ ≤ 900 ppm, 1 ponto; ≤ 750 ppm, 2 pontos; a linha de 800 ppm é a meta do WELL v1) e L03 (Circadian Lighting Design ≥ 250 melanopic EDI / ~275 EML).",
  },
  {
    codigo: "ABNT NBR 15575-1 (Anexo E) & NBR ISO/CIE 8995-1",
    detalhe:
      "Desempenho lumínico natural residencial (60/90/120 lux) e iluminância de trabalho/Home Office (300/500 lux, UGR ≤ 19, Ra ≥ 80).",
  },
  {
    codigo: "ABNT NBR 15527 · INMET (A879) & BR-DWGD",
    detalhe:
      "Aproveitamento de água de chuva em coberturas associado à média pluviométrica 1991–2020 (grade BR-DWGD · Xavier et al., 2022) e às medições 2021–2025 da estação INMET A879 em Canela (RS).",
  },
  {
    codigo: "Persily & de Jonge (2017) · Indoor Air",
    detalhe: "Taxas metabólicas de geração de CO₂ para ocupantes em repouso/atividade sedentária.",
    url: "https://doi.org/10.1111/ina.12383",
    doi: "DOI: 10.1111/ina.12383",
  },
  {
    codigo: "Allen et al. (2016) · Environmental Health Perspectives",
    detalhe:
      "Estudo controlado de Harvard (CogFX) sobre impacto de CO₂, ventilação e VOCs na cognição.",
    url: "https://doi.org/10.1289/ehp.1510037",
    doi: "DOI: 10.1289/ehp.1510037",
  },
  {
    codigo: "Lynes (1979) · BS 8206-2 (BRE)",
    detalhe:
      "Fórmula de Fator de Luz do Dia médio (FLD) para dimensionamento preliminar de aberturas.",
  },
] as const;

const INDICE_DOSSIE = [
  { href: "#higrotermia", label: "Higrotermia" },
  { href: "#vidros", label: "Envidraçamento" },
  { href: "#qualidade-ar", label: "Qualidade do ar" },
  { href: "#iluminacao", label: "Iluminação" },
  { href: "#pluvial-campo", label: "Água e campo" },
  { href: "#referencias-tecnicas", label: "Referências" },
] as const;

function CasesPortfolioPage() {
  const [ambienteCo2, setAmbienteCo2] = useState<"suite" | "office">("suite");

  const dadosCaso = useMemo(() => {
    const municipio = buscarMunicipioPorSlug("canela-rs");
    const estacao = municipio ? obterEstacaoDoMunicipio(municipio) : null;
    const zona = municipio ? obterZonaDoMunicipio(municipio) : null;
    const condensacaoBase = estacao ? calcularRiscoCondensacao(estacao) : null;

    // Série mensal comparando parede sem isolante (U=3,70) vs isolada (U=0,60) com Rsi=0,25 (ISO 13788)
    const rTotBase = 1 / 3.7 - 0.13 + 0.25;
    const rTotIsolada = 1 / 0.6 - 0.13 + 0.25;
    const serieHigrotermica = (estacao?.meses ?? []).map((m) => {
      const tCantoSemIsol = 20 - (0.25 / rTotBase) * (20 - m.tempMin);
      const tCantoIsolada = 20 - (0.25 / rTotIsolada) * (20 - m.tempMin);
      return {
        mes: m.mesCurto,
        tempMinExt: Number(m.tempMin.toFixed(1)),
        semIsolamento: Number(tCantoSemIsol.toFixed(1)),
        comIsolamento: Number(tCantoIsolada.toFixed(1)),
        urExt: m.umidadePct != null ? Math.round(m.umidadePct) : null,
      };
    });

    // Comparativo real dos 4 vidros do sistema (EN 410 / EN 673)
    const ordemVidros: TipoVidroKey[] = ["comum", "controle", "insulado", "lowE"];
    const rotulosCurtos: Record<TipoVidroKey, string> = {
      comum: "Monolítico incolor",
      controle: "Laminado controle solar",
      insulado: "Duplo insulado incolor",
      lowE: "Duplo insulado Low-E",
    };
    const coresVidros: Record<TipoVidroKey, string> = {
      comum: "#A84432",
      controle: "#C86D51",
      insulado: "#C58B2B",
      lowE: "#255841",
    };
    const comparativoVidros = ordemVidros.map((key) => {
      const v = VIDROS[key];
      const perdaInvernoW = Math.round(v.u * AREA_VIDRO_TOTAL_M2 * DELTA_T_INVERNO);
      const tempSupInternaC = Number(
        (TEMP_INT_INVERNO_C - RSI_VIDRO_PLANO * v.u * DELTA_T_INVERNO).toFixed(1),
      );
      return {
        key,
        nome: v.nome,
        rotuloCurto: rotulosCurtos[key],
        u: v.u,
        fs: v.fs,
        tv: v.tv,
        perdaInvernoW,
        tempSupInternaC,
        cor: coresVidros[key],
        acimaOrvalho: tempSupInternaC > (condensacaoBase?.pontoOrvalhoC ?? 14.8),
      };
    });

    // Curvas de CO₂ (8 horas) — Suíte Master (sono: 12 L/h/adulto) e Home Office (trabalho: 18 L/h/adulto)
    const suiteFechada = serieCo2NoTempo(
      8,
      { volumeM3: SUITE_VOLUME_M3, ach: 0.25, ocupantes: 2, geracaoPorPessoaLh: 12 },
      16,
    );
    const suiteErv = serieCo2NoTempo(
      8,
      { volumeM3: SUITE_VOLUME_M3, ach: 1.1, ocupantes: 2, geracaoPorPessoaLh: 12 },
      16,
    );
    const serieSuiteCo2 = suiteFechada.map((p, idx) => ({
      hora: `${p.tempoH.toFixed(1).replace(".0", "")}h`,
      semErv: Math.round(p.ppm),
      comErv: Math.round(suiteErv[idx]?.ppm ?? 420),
    }));

    const officeFechado = serieCo2NoTempo(
      8,
      { volumeM3: OFFICE_VOLUME_M3, ach: 0.4, ocupantes: 2, geracaoPorPessoaLh: 18 },
      16,
    );
    const officeErv = serieCo2NoTempo(
      8,
      { volumeM3: OFFICE_VOLUME_M3, ach: 2.4, ocupantes: 2, geracaoPorPessoaLh: 18 },
      16,
    );
    const serieOfficeCo2 = officeFechado.map((p, idx) => ({
      hora: `${p.tempoH.toFixed(1).replace(".0", "")}h`,
      semErv: Math.round(p.ppm),
      comErv: Math.round(officeErv[idx]?.ppm ?? 420),
    }));

    const resumoCo2 = {
      suiteSemErv8h: Math.round(
        co2NoTempo(8, {
          volumeM3: SUITE_VOLUME_M3,
          ach: 0.25,
          ocupantes: 2,
          geracaoPorPessoaLh: 12,
        }),
      ),
      suiteSemErvEq: Math.round(
        co2EquilibrioPpm({
          volumeM3: SUITE_VOLUME_M3,
          ach: 0.25,
          ocupantes: 2,
          geracaoPorPessoaLh: 12,
        }),
      ),
      suiteComErv8h: Math.round(
        co2NoTempo(8, {
          volumeM3: SUITE_VOLUME_M3,
          ach: 1.1,
          ocupantes: 2,
          geracaoPorPessoaLh: 12,
        }),
      ),
      officeSemErv4h: Math.round(
        co2NoTempo(4, {
          volumeM3: OFFICE_VOLUME_M3,
          ach: 0.4,
          ocupantes: 2,
          geracaoPorPessoaLh: 18,
        }),
      ),
      officeSemErv8h: Math.round(
        co2NoTempo(8, {
          volumeM3: OFFICE_VOLUME_M3,
          ach: 0.4,
          ocupantes: 2,
          geracaoPorPessoaLh: 18,
        }),
      ),
      officeComErv8h: Math.round(
        co2NoTempo(8, {
          volumeM3: OFFICE_VOLUME_M3,
          ach: 2.4,
          ocupantes: 2,
          geracaoPorPessoaLh: 18,
        }),
      ),
    };

    // Iluminação Natural (Home Office 4,0 x 3,6 x 2,9 m) — BRE / Lynes (1979)
    const fldBase = fatorLuzDiaMedio({
      comprimentoM: 4.0,
      larguraM: 3.6,
      peDireitoM: 2.9,
      areaVidroM2: 4.5,
      tvVidro: VIDROS.controle.tv,
      anguloCeuGraus: 70,
      refletanciaMedia: 0.35,
    });
    const luxBase = Math.round(iluminanciaMedia(fldBase));

    const fldOtimizado = fatorLuzDiaMedio({
      comprimentoM: 4.0,
      larguraM: 3.6,
      peDireitoM: 2.9,
      areaVidroM2: 5.4,
      tvVidro: VIDROS.lowE.tv,
      anguloCeuGraus: 75,
      refletanciaMedia: 0.58,
    });
    const luxOtimizado = Math.round(iluminanciaMedia(fldOtimizado));
    const ganhoLuzPct = Math.round(((luxOtimizado - luxBase) / luxBase) * 100);

    // Aproveitamento Pluvial (NBR 15527 — cobertura 220 m², 4 moradores)
    const chuvaAnualMm = estacao?.chuvaAnualMm ?? 1750;
    const pluvial = calcularEconomiaAgua(chuvaAnualMm, 220, { moradores: 4 });
    const captacaoSazonal = estacao ? calcularCaptacaoChuva(estacao, 220) : null;

    // Série mensal INMET de umidade e mínima de inverno em Canela (estação A879)
    const mesesUrValidos = (estacao?.meses ?? []).filter(
      (m): m is typeof m & { umidadePct: number } =>
        m.umidadePct != null && Number.isFinite(m.umidadePct),
    );
    const urMediaMensalInmet =
      mesesUrValidos.length > 0
        ? mesesUrValidos.reduce((acc, m) => acc + m.umidadePct, 0) / mesesUrValidos.length
        : 82.6;
    const mesesUrAcima80 = mesesUrValidos.filter((m) => m.umidadePct > 80).length;
    const mesMaisFrio =
      estacao?.meses.reduce((a, b) => (b.tempMin < a.tempMin ? b : a), estacao.meses[0]) ?? null;

    // Cálculo exato sem arredondamento intermediário da folga higrotérmica em julho (ISO 13788)
    const aMag = 17.625;
    const bMag = 243.04;
    const gammaMofo = Math.log(0.72 / 0.8) + (aMag * 20) / (bMag + 20);
    const limiarMofoExatoC = (bMag * gammaMofo) / (aMag - gammaMofo);
    const tempMinJulhoC = mesMaisFrio?.tempMin ?? 8.2;
    const tempCantoIsoladoFrioExatoC = 20 - (0.25 / rTotIsolada) * (20 - tempMinJulhoC);
    const folgaMofoIsoladoC = tempCantoIsoladoFrioExatoC - limiarMofoExatoC;

    return {
      municipio,
      estacao,
      zona,
      condensacaoBase,
      serieHigrotermica,
      comparativoVidros,
      serieSuiteCo2,
      serieOfficeCo2,
      resumoCo2,
      luz: { fldBase, luxBase, fldOtimizado, luxOtimizado, ganhoLuzPct },
      pluvial,
      chuvaAnualMm,
      captacaoSazonal,
      urMediaMensalInmet,
      mesesUrAcima80,
      totalMesesUr: mesesUrValidos.length || 12,
      mesMaisFrio,
      limiarMofoExatoC,
      tempCantoIsoladoFrioExatoC,
      folgaMofoIsoladoC,
    };
  }, []);

  const pontoOrvalho = dadosCaso.condensacaoBase?.pontoOrvalhoC ?? 14.8;
  const limiarMofo = dadosCaso.condensacaoBase?.tempCriticaMofoC ?? 18.3;
  const serieCo2Ativa =
    ambienteCo2 === "suite" ? dadosCaso.serieSuiteCo2 : dadosCaso.serieOfficeCo2;
  const perdaComumW = dadosCaso.comparativoVidros[0]?.perdaInvernoW ?? 2394;
  const perdaLowEW = dadosCaso.comparativoVidros[3]?.perdaInvernoW ?? 420;
  const reducaoVidroPct = Math.round(((perdaComumW - perdaLowEW) / perdaComumW) * 100);

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] selection:bg-[#255841] selection:text-white print:bg-white">
      <main className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-8 print:py-6">
        {/* Aviso visível na tela e no PDF exportado sobre natureza ilustrativa/simulada */}
        <div
          role="note"
          className="mb-6 rounded-xl border border-[#DFC99B] bg-[#FBF6EC] px-4 py-3 text-xs leading-relaxed text-[#5C4114] print:border-[#B89352] print:bg-[#FBF6EC]"
        >
          <strong className="font-semibold text-[#18221F]">Aviso de estudo simulado:</strong> Estudo
          ilustrativo, simulado com dados climáticos de Canela (RS). Não representa medição em uma
          obra real.
        </div>

        {/* ── 1. Cabeçalho Editorial de Dossiê (alinhado a Notícias, Educativo e Certificações) ── */}
        <header className="border-b-2 border-[#18221F] pb-6">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold text-[#A14A30]">
                Estudo de caso 01 — Subzona {dadosCaso.municipio?.zonaCodigo ?? "1R"} (NBR
                15220-3:2024) · Estação INMET {dadosCaso.estacao?.codigoWmo ?? "A879"}
              </p>
              <h1 className="mt-2 text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
                Residência Contemporânea de Alto Padrão na Serra Gaúcha
              </h1>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5 print:hidden">
              <Link
                to="/clima/$slug"
                params={{ slug: "canela-rs" }}
                className="inline-flex items-center rounded-xl border border-[#DCE2DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                Ver clima de Canela-RS
              </Link>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#255841] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4633] cursor-pointer"
              >
                <FileDown className="size-3.5" aria-hidden="true" />
                <span>Exportar PDF executivo</span>
              </button>
            </div>
          </div>

          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#4A5853] sm:text-base">
            Diagnóstico bioclimático, eficiência energética da envoltória e engenharia de wellness
            interno: como eliminar mofo silencioso, suor nos vidros, ar viciado durante o sono e
            ambientes escuros antes de a obra sair do papel — preservando a assinatura
            arquitetônica.
          </p>
        </header>

        {/* Índice de leitura rápida (oculto na impressão) */}
        <nav
          aria-label="Seções do estudo de caso"
          className="flex items-center gap-5 overflow-x-auto border-b border-[#DCE2DD] py-3 text-xs font-semibold text-[#55635D] no-scrollbar sm:gap-6 print:hidden"
        >
          {INDICE_DOSSIE.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap transition-colors hover:text-[#255841]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Ficha técnica do imóvel */}
        <dl className="grid grid-cols-2 gap-5 border-b border-[#DCE2DD] py-6 text-xs lg:grid-cols-4">
          <div>
            <dt className="text-[#55635D]">Tipologia</dt>
            <dd className="mt-1 font-medium text-[#18221F]">Residência unifamiliar · 380 m²</dd>
          </div>
          <div className="lg:border-l lg:border-[#DCE2DD] lg:pl-5">
            <dt className="text-[#55635D]">Envoltória crítica</dt>
            <dd className="mt-1 font-medium text-[#18221F]">
              28 m² envidraçados + concreto aparente
            </dd>
          </div>
          <div className="lg:border-l lg:border-[#DCE2DD] lg:pl-5">
            <dt className="text-[#55635D]">Clima de referência (Canela-RS)</dt>
            <dd className="mt-1 font-medium text-[#18221F]">
              Mín. {formatarNumeroBr(dadosCaso.mesMaisFrio?.tempMin ?? 8.2, 1)} °C em jul (
              {dadosCaso.estacao
                ? fonteDaGrandeza(dadosCaso.estacao, "temperatura")
                : "INMET · 2021–2025"}
              ) · {formatarNumeroBr(dadosCaso.urMediaMensalInmet, 1)}% UR (
              {dadosCaso.estacao
                ? fonteDaGrandeza(dadosCaso.estacao, "umidade")
                : "INMET · 2021–2025"}
              ) · {formatarNumeroBr(dadosCaso.chuvaAnualMm, 0)} mm/ano (
              {dadosCaso.estacao
                ? fonteDaGrandeza(dadosCaso.estacao, "chuva")
                : "BR-DWGD 1991–2020"}
              )
            </dd>
          </div>
          <div className="lg:border-l lg:border-[#DCE2DD] lg:pl-5">
            <dt className="text-[#55635D]">Ambientes simulados</dt>
            <dd className="mt-1 font-medium text-[#18221F]">
              Suíte Master (60,9 m³) e Home Office (41,8 m³)
            </dd>
          </div>
        </dl>

        {/* ── 2. Resumo Executivo de Impacto (Faixa Areia Editorial #EFECE4) ── */}
        <section className="mt-8 rounded-2xl border border-[#DCE2DD] bg-[#EFECE4] p-5 sm:p-7 print:break-inside-avoid">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-[#D7D2C6]">
            <div className="lg:pr-6">
              <p className="text-xs font-semibold text-[#A14A30]">Envoltória envidraçada</p>
              <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#18221F]">
                −{reducaoVidroPct}%
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5853]">
                Perda térmica nos vidros no inverno ({perdaComumW.toLocaleString("pt-BR")} W para{" "}
                {perdaLowEW} W) com Low-E seletivo.
              </p>
            </div>

            <div className="lg:px-6">
              <p className="text-xs font-semibold text-[#A14A30]">Higrotermia (ISO 13788)</p>
              <p className="mt-1.5 text-sm font-semibold leading-snug text-[#7A5414]">
                0/12 no cenário simulado, no limite e sem margem de segurança
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5853]">
                Em julho, o canto isolado fica a{" "}
                <strong>{formatarNumeroBr(dadosCaso.tempCantoIsoladoFrioExatoC, 2)} °C</strong>{" "}
                contra o limiar de{" "}
                <strong>{formatarNumeroBr(dadosCaso.limiarMofoExatoC, 2)} °C</strong> (folga de{" "}
                <strong>+{formatarNumeroBr(dadosCaso.folgaMofoIsoladoC, 2)} °C</strong>; ante 12/12
                sem isolante).
              </p>
            </div>

            <div className="lg:px-6">
              <p className="text-xs font-semibold text-[#A14A30]">Qualidade do ar (CO₂)</p>
              <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#255841]">
                {dadosCaso.resumoCo2.suiteComErv8h} ppm
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5853]">
                CO₂ noturno na Suíte Master com ERV (ante{" "}
                {dadosCaso.resumoCo2.suiteSemErv8h.toLocaleString("pt-BR")} ppm fechada).
              </p>
            </div>

            <div className="lg:pl-6">
              <p className="text-xs font-semibold text-[#A14A30]">Luz natural e circadiana</p>
              <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#255841]">
                +{dadosCaso.luz.ganhoLuzPct}%
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5853]">
                Iluminância natural no Home Office ({dadosCaso.luz.luxBase} para{" "}
                {dadosCaso.luz.luxOtimizado} lux) com meta ≥ 250 m-EDI.
              </p>
            </div>
          </div>
        </section>

        {/* ── 3. HIGROTERMIA E MOFO (ISO 13788) ── */}
        <section
          id="higrotermia"
          className="mt-14 scroll-mt-24 border-t border-[#DCE2DD] pt-12 print:break-inside-avoid"
        >
          <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div className="max-w-3xl">
              <span className="text-xs font-semibold text-[#A14A30]">
                Higrotermia · ISO 13788:2012
              </span>
              <h2 className="mt-1.5 text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Por que o mofo nasce 3,5 °C antes da parede “suar”
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A5853]">
                Em Canela (estação INMET A879, série mensal 2021–2025), a umidade relativa média é
                de <strong>{formatarNumeroBr(dadosCaso.urMediaMensalInmet, 1)}%</strong>, ficando
                acima de <strong>80%</strong> em{" "}
                <strong>
                  {dadosCaso.mesesUrAcima80} dos {dadosCaso.totalMesesUr} meses
                </strong>
                . Enquanto a condensação líquida (100% UR) surge a{" "}
                <strong>{pontoOrvalho.toFixed(1).replace(".", ",")} °C</strong>, a ISO 13788:2012
                estabelece que o bolor já germina quando a superfície atinge 80% UR — a{" "}
                <strong>{formatarNumeroBr(dadosCaso.limiarMofoExatoC, 2)} °C</strong>. Em concreto
                aparente sem isolamento contínuo (U = 3,70 W/m²·K), cantos frios na face Sul caem a{" "}
                <strong>12,4 °C</strong> em julho (mínima média externa de{" "}
                {formatarNumeroBr(dadosCaso.mesMaisFrio?.tempMin ?? 8.2, 1)} °C, INMET A879
                2021–2025).
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs text-[#55635D]">
              Rsi 0,25 m²·K/W · 20 °C / 72% UR
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#DCE2DD] bg-white p-4 sm:p-5 lg:col-span-8">
              <p className="mb-3 text-xs font-semibold text-[#18221F]">
                Temperatura superficial interna no canto frio ao longo do ano (INMET A879 — Canela)
              </p>
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={dadosCaso.serieHigrotermica}
                    margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E3" />
                    <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#55635D" }} />
                    <YAxis domain={[6, 22]} unit="°C" tick={{ fontSize: 11, fill: "#55635D" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 10,
                        borderColor: "#DCE2DD",
                        fontSize: 12,
                      }}
                      formatter={(val: number, name: string) => [
                        `${val.toFixed(1).replace(".", ",")} °C`,
                        name,
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine
                      y={limiarMofo}
                      stroke="#C58B2B"
                      strokeDasharray="6 4"
                      label={{
                        value: `Limiar mofo 80% UR (${limiarMofo.toFixed(1).replace(".", ",")} °C)`,
                        position: "insideTopRight",
                        fill: "#7A5412",
                        fontSize: 10,
                      }}
                    />
                    <ReferenceLine
                      y={pontoOrvalho}
                      stroke="#A84432"
                      strokeDasharray="4 4"
                      label={{
                        value: `Ponto de orvalho (${pontoOrvalho.toFixed(1).replace(".", ",")} °C)`,
                        position: "insideBottomRight",
                        fill: "#8C3122",
                        fontSize: 10,
                      }}
                    />
                    <Bar
                      dataKey="tempMinExt"
                      name="Mínima externa INMET"
                      fill="#C9DAE3"
                      radius={[3, 3, 0, 0]}
                      barSize={18}
                    />
                    <Line
                      type="monotone"
                      dataKey="semIsolamento"
                      name="Parede sem isolante (U=3,70)"
                      stroke="#A84432"
                      strokeWidth={2.4}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="comIsolamento"
                      name="Parede isolada (U=0,60)"
                      stroke="#255841"
                      strokeWidth={2.8}
                      dot={{ r: 3.5 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 lg:col-span-4">
              <div className="rounded-xl border border-[#E6C5BC] bg-[#FBF2EF] p-5">
                <span className="text-xs font-semibold text-[#8C3122]">
                  Cenário base — sem isolamento (U 3,70)
                </span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#8C3122]">
                  12,4 °C em julho
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#4A5853]">
                  Fator fRsi = <strong>0,36</strong>. Cruza o ponto de orvalho em{" "}
                  <strong>6 meses/ano</strong> e entra na zona de germinação de mofo nos{" "}
                  <strong>12 meses/ano</strong>.
                </p>
              </div>

              <div className="rounded-xl border border-[#E3D2AE] bg-[#FBF7EE] p-5">
                <span className="text-xs font-semibold text-[#7A5414]">
                  Intervenção — isolamento contínuo (U 0,60)
                </span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#7A5414]">
                  {formatarNumeroBr(dadosCaso.tempCantoIsoladoFrioExatoC, 2)} °C em julho
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#4A5853]">
                  Fator fRsi = <strong>0,86</strong> (limiar crítico:{" "}
                  <strong>{formatarNumeroBr(dadosCaso.limiarMofoExatoC, 2)} °C</strong>, folga de{" "}
                  <strong>{formatarNumeroBr(dadosCaso.folgaMofoIsoladoC, 2)} °C</strong>). Com
                  drywall + 50 mm de lã mineral (ou EIFS externo) e afastamento ventilado da
                  marcenaria, fica em{" "}
                  <strong>0/12 no cenário simulado, no limite e sem margem de segurança</strong> —
                  qualquer aumento da umidade interna ou queda abaixo da mínima média exige isolante
                  mais espesso ou desumidificação.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. OS 4 VIDROS (EN 410 / EN 673) ── */}
        <section
          id="vidros"
          className="mt-14 scroll-mt-24 border-t border-[#DCE2DD] pt-12 print:break-inside-avoid"
        >
          <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div className="max-w-3xl">
              <span className="text-xs font-semibold text-[#A14A30]">
                Envoltória envidraçada · EN 410 / EN 673
              </span>
              <h2 className="mt-1.5 text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                O mito do “vidro térmico” monolítico no inverno
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A5853]">
                Um dos erros mais caros em obras de alto padrão é especificar vidro monolítico de
                controle solar acreditando que ele isola o frio. Sem câmara de ar/argônio, sua
                transmitância continua em <strong>U = 5,6 W/m²·K</strong> — perdendo quase o mesmo calor
                de um vidro comum e escorrendo condensação toda noite fria.
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs text-[#55635D]">
              28 m² · 6 °C ext. / 21 °C int.
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#DCE2DD] bg-white p-4 sm:p-5 lg:col-span-6">
              <p className="mb-3 text-xs font-semibold text-[#18221F]">
                Perda térmica contínua pelos 28 m² de vidro no inverno (Watts)
              </p>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dadosCaso.comparativoVidros}
                    layout="vertical"
                    margin={{ top: 4, right: 28, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E3" horizontal={false} />
                    <XAxis type="number" unit=" W" tick={{ fontSize: 11, fill: "#55635D" }} />
                    <YAxis
                      type="category"
                      dataKey="rotuloCurto"
                      width={145}
                      tick={{ fontSize: 11, fill: "#18221F", fontWeight: 500 }}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: "#DCE2DD", fontSize: 12 }}
                      formatter={(val: number) => [
                        `${val.toLocaleString("pt-BR")} W`,
                        "Perda térmica",
                      ]}
                    />
                    <Bar dataKey="perdaInvernoW" radius={[0, 6, 6, 0]} barSize={26}>
                      {dadosCaso.comparativoVidros.map((entry) => (
                        <Cell key={entry.key} fill={entry.cor} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
              {dadosCaso.comparativoVidros.map((v) => (
                <div
                  key={v.key}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    v.key === "lowE"
                      ? "border-[#255841] bg-[#EDF5F0]"
                      : "border-[#DCE2DD] bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#18221F]">{v.nome}</p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          v.acimaOrvalho
                            ? "bg-[#DCECE2] text-[#255841]"
                            : "bg-[#FBF2EF] text-[#8C3122]"
                        }`}
                      >
                        {v.acimaOrvalho ? "Sem suor" : "Condensa"}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-[11px] text-[#55635D]">
                      U {v.u.toFixed(1).replace(".", ",")} · FS {v.fs.toFixed(2).replace(".", ",")}{" "}
                      · Tv {v.tv.toFixed(2).replace(".", ",")}
                    </p>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between border-t border-[#EAEDE8] pt-2.5">
                    <div>
                      <span className="block text-[11px] text-[#55635D]">Face interna</span>
                      <span className="font-mono text-base font-semibold text-[#18221F]">
                        {v.tempSupInternaC.toFixed(1).replace(".", ",")} °C
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-[#55635D]">Perda (28 m²)</span>
                      <span className="font-mono text-sm font-semibold text-[#18221F]">
                        {v.perdaInvernoW.toLocaleString("pt-BR")} W
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 5. QUALIDADE DO AR: CO₂ E ERV ── */}
        <section
          id="qualidade-ar"
          className="mt-14 scroll-mt-24 border-t border-[#DCE2DD] pt-12 print:break-inside-avoid"
        >
          <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <span className="text-xs font-semibold text-[#A14A30]">
                Qualidade do ar interior · NBR 17037:2023 &amp; WELL
              </span>
              <h2 className="mt-1.5 text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                O paradoxo das casas estanques: vedar sem ventilar degrada o ar
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A5853]">
                Esquadrias estanques barram o vento gelado de 6 °C, reduzindo a infiltração natural
                para <strong>0,25–0,40 ACH</strong>. Sem renovação mecânica com recuperação de calor
                (<strong>ERV entálpico</strong>), o CO₂ acumulado ultrapassa o limite da ABNT NBR
                17037:2023 (1.120 ppm) e compromete o sono e a cognição executiva (Allen et al.,
                2016).
              </p>
            </div>

            {/* Abas editoriais sublinhadas (padrão Notícias / Educativo) */}
            <div className="flex shrink-0 items-center gap-5 border-b border-[#DCE2DD] print:hidden">
              {(
                [
                  { id: "suite", label: "Suíte Master (8h)" },
                  { id: "office", label: "Home Office (8h)" },
                ] as const
              ).map((tab) => {
                const ativo = ambienteCo2 === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAmbienteCo2(tab.id)}
                    className={`relative pb-2.5 text-xs font-semibold transition-colors cursor-pointer sm:!min-h-0 ${
                      ativo ? "text-[#255841]" : "text-[#55635D] hover:text-[#18221F]"
                    }`}
                  >
                    {tab.label}
                    {ativo && (
                      <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#255841]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#DCE2DD] bg-white p-4 sm:p-5 lg:col-span-8">
              <p className="mb-3 text-xs font-semibold text-[#18221F]">
                {ambienteCo2 === "suite"
                  ? "Suíte Master (60,9 m³ · 2 adultos dormindo · 12 L/h/p — Persily & de Jonge, 2017)"
                  : "Home Office (41,8 m³ · 2 adultos trabalhando · 18 L/h/p — Persily & de Jonge, 2017)"}
              </p>
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={serieCo2Ativa}
                    margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E3" />
                    <XAxis dataKey="hora" tick={{ fontSize: 11, fill: "#55635D" }} />
                    <YAxis
                      domain={[350, ambienteCo2 === "suite" ? 2000 : 2600]}
                      tick={{ fontSize: 11, fill: "#55635D" }}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: "#DCE2DD", fontSize: 12 }}
                      formatter={(val: number, name: string) => [
                        `${val.toLocaleString("pt-BR")} ppm`,
                        name,
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine
                      y={CONSTANTES_AR.faixasDidaticasCo2Ppm.valor.alerta}
                      stroke="#C58B2B"
                      strokeDasharray="6 4"
                      label={{
                        value: "ABNT NBR 17037 (1.120 ppm)",
                        position: "insideTopRight",
                        fill: "#7A5412",
                        fontSize: 10,
                      }}
                    />
                    <ReferenceLine
                      y={CONSTANTES_AR.faixasDidaticasCo2Ppm.valor.atencao}
                      stroke="#255841"
                      strokeDasharray="4 4"
                      label={{
                        value: "Meta WELL v1 (800 ppm)",
                        position: "insideBottomRight",
                        fill: "#255841",
                        fontSize: 10,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="semErv"
                      name={
                        ambienteCo2 === "suite"
                          ? "Fechada sem ERV (0,25 ACH)"
                          : "Fechado sem ERV (0,40 ACH)"
                      }
                      stroke="#A84432"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="comErv"
                      name={
                        ambienteCo2 === "suite"
                          ? "Com ERV silencioso (67 m³/h · 1,1 ACH)"
                          : "Com ERV filtrado (100 m³/h · 2,4 ACH)"
                      }
                      stroke="#255841"
                      strokeWidth={2.8}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-xl border border-[#DCE2DD] bg-white p-4">
                <p className="text-xs font-semibold text-[#18221F]">Suíte Master — 8h de sono</p>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-[11px] text-[#55635D]">Sem ERV (0,25 ACH)</span>
                    <span className="font-mono text-lg font-semibold text-[#A84432]">
                      {dadosCaso.resumoCo2.suiteSemErv8h.toLocaleString("pt-BR")} ppm
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] text-[#55635D]">Com ERV (67 m³/h)</span>
                    <span className="font-mono text-lg font-semibold text-[#255841]">
                      {dadosCaso.resumoCo2.suiteComErv8h} ppm
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE2DD] bg-white p-4">
                <p className="text-xs font-semibold text-[#18221F]">Home Office — 2 pessoas</p>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-[11px] text-[#55635D]">Sem ERV (4h / 8h)</span>
                    <span className="font-mono text-base font-semibold text-[#A84432]">
                      {dadosCaso.resumoCo2.officeSemErv4h.toLocaleString("pt-BR")} /{" "}
                      {dadosCaso.resumoCo2.officeSemErv8h.toLocaleString("pt-BR")} ppm
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] text-[#55635D]">Com ERV (100 m³/h)</span>
                    <span className="font-mono text-lg font-semibold text-[#255841]">
                      {dadosCaso.resumoCo2.officeComErv8h} ppm
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE2DD] bg-[#EFECE4] p-4 text-xs leading-relaxed text-[#4A5853]">
                <strong className="text-[#18221F]">Por que ERV entálpico?</strong> Recupera cerca de
                70–80% do calor do ar exaurido (evitando puxar ar de 6 °C direto para o quarto) e
                acopla filtragem <strong className="text-[#18221F]">MERV 13 / F7</strong> contra
                PM2,5 e pólen.
              </div>
            </div>
          </div>
        </section>

        {/* ── 6. ILUMINAÇÃO NATURAL E CIRCADIANA ── */}
        <section
          id="iluminacao"
          className="mt-14 scroll-mt-24 border-t border-[#DCE2DD] pt-12 print:break-inside-avoid"
        >
          <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div className="max-w-3xl">
              <span className="text-xs font-semibold text-[#A14A30]">
                Iluminação natural e circadiana · BRE/Lynes &amp; WELL v2 L03
              </span>
              <h2 className="mt-1.5 text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Mais que lux na mesa: luz que regula foco de dia e melatonina à noite
              </h2>
            </div>
            <span className="shrink-0 font-mono text-xs text-[#55635D]">
              NBR 15575-1 · NBR ISO/CIE 8995-1
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Luz natural */}
            <div className="rounded-xl border border-[#DCE2DD] bg-white p-5 sm:p-6">
              <p className="text-sm font-semibold text-[#18221F]">
                Luz natural no Home Office (céu encoberto 10.000 lux)
              </p>

              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-[#EAEDE8] bg-[#FAFBF8] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#18221F]">
                      Base (vidro Tv 0,50 + paleta grafite R 0,35)
                    </span>
                    <span className="font-mono font-semibold text-[#9A6A1B]">
                      {dadosCaso.luz.luxBase} lux
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E5EAE6]">
                    <div
                      className="h-full rounded-full bg-[#C58B2B]"
                      style={{ width: `${Math.min(100, (dadosCaso.luz.luxBase / 500) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[#55635D]">
                    FLD médio:{" "}
                    <strong>{dadosCaso.luz.fldBase.toFixed(2).replace(".", ",")}%</strong> — em dias
                    nublados na Serra, exige iluminação artificial o dia inteiro.
                  </p>
                </div>

                <div className="rounded-xl border border-[#C9DDD1] bg-[#EDF5F0] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#18221F]">
                      Otimizado (Low-E Tv 0,61 + superfícies claras R 0,58)
                    </span>
                    <span className="font-mono font-semibold text-[#255841]">
                      {dadosCaso.luz.luxOtimizado} lux (+{dadosCaso.luz.ganhoLuzPct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-[#255841]"
                      style={{
                        width: `${Math.min(100, (dadosCaso.luz.luxOtimizado / 500) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[#4A5853]">
                    FLD médio:{" "}
                    <strong>{dadosCaso.luz.fldOtimizado.toFixed(2).replace(".", ",")}%</strong> —
                    supera com folga o nível superior da NBR 15575-1 (
                    {CONSTANTES_LUZ.faixasDidaticasLuzNaturalLux.valor.elevado} lux).
                  </p>
                </div>
              </div>
            </div>

            {/* Camada circadiana */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#DCE2DD] bg-white p-5 sm:p-6">
              <p className="text-sm font-semibold text-[#18221F]">
                Protocolo circadiano — WELL v2 Feature L03
              </p>

              <div className="space-y-3">
                <div className="rounded-xl border border-[#C9DAE3] bg-[#EDF3F6] p-4">
                  <p className="text-xs font-semibold text-[#2E5A72]">
                    Manhã e dia (09h–15h) — Home Office
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#18221F]">
                    <strong>500 lux</strong> horizontais na mesa (UGR ≤ 19, Ra ≥ 90) com luz natural
                    lateral e <em>tunable white</em> (4.000K–5.000K) atingindo{" "}
                    <strong>
                      ≥ {CONSTANTES_LUZ.circadianoWellL03.valor.melanopicEdiDiurno} melanopic EDI
                    </strong>{" "}
                    (~{CONSTANTES_LUZ.circadianoWellL03.valor.emlDiurno} EML) na altura dos olhos.
                  </p>
                </div>

                <div className="rounded-xl border border-[#DCE2DD] bg-[#EFECE4] p-4">
                  <p className="text-xs font-semibold text-[#8C3122]">
                    Entardecer e noite (após 19h) — Estar e Suíte Master
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#18221F]">
                    Cena automatizada quente (<strong>2.700K para 2.200K</strong>), luz indireta
                    baixa sem ofuscamento na linha de visão, mantendo estímulo melanópico{" "}
                    <strong>≤ 10 m-EDI</strong> antes de dormir para preservar a melatonina.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 7. ÁGUA PLUVIAL + PROTOCOLO DE COMISSIONAMENTO EM CAMPO ── */}
        <section
          id="pluvial-campo"
          className="mt-14 scroll-mt-24 border-t border-[#DCE2DD] pt-12 print:break-inside-avoid"
        >
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Água pluvial em faixa areia */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#DCE2DD] bg-[#EFECE4] p-6 lg:col-span-4">
              <div>
                <span className="text-xs font-semibold text-[#2E5A72]">
                  Água pluvial · ABNT NBR 15527
                </span>
                <h2 className="mt-2 text-display text-2xl font-medium leading-snug text-[#18221F]">
                  Autossuficiência não potável e amortecimento de chuvas
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#4A5853]">
                  Com <strong>{formatarNumeroBr(dadosCaso.chuvaAnualMm, 0)} mm/ano</strong> em
                  Canela (média 1991–2020 · grade BR-DWGD / Xavier et al., 2022) e cobertura de{" "}
                  <strong>220 m²</strong> (C = 0,80 · filtro 0,90), a residência capta{" "}
                  <strong>
                    {Math.round(dadosCaso.pluvial?.volumeCaptavelM3Ano ?? 277)} m³/ano
                  </strong>{" "}
                  frente à demanda não potável de{" "}
                  <strong>{Math.round(dadosCaso.pluvial?.demandaNaoPotavelM3Ano ?? 73)} m³/ano</strong>{" "}
                  (4 moradores) — cerca de{" "}
                  <strong>
                    {formatarNumeroBr(
                      (dadosCaso.pluvial?.volumeCaptavelM3Ano ?? 277.1) /
                        (dadosCaso.pluvial?.demandaNaoPotavelM3Ano ?? 73),
                      1,
                    )}
                    ×
                  </strong>{" "}
                  o necessário para bacias, limpeza e paisagismo.
                </p>
              </div>

              <div className="mt-6 rounded-xl border border-[#D7D2C6] bg-white p-4 text-xs text-[#4A5853]">
                <p className="font-mono font-semibold text-[#18221F]">
                  Pico em{" "}
                  {(dadosCaso.captacaoSazonal?.mesMaisChuvoso.mesNome ?? "Outubro").toLowerCase()}:{" "}
                  {formatarNumeroBr(dadosCaso.captacaoSazonal?.mesMaisChuvoso.chuvaMm ?? 183.4, 0)}{" "}
                  mm/mês (1991–2020)
                </p>
                <p className="mt-1 leading-relaxed">
                  Fonte: grade BR-DWGD 1991–2020 (Xavier et al., 2022) no município de Canela.
                  Recomenda-se cisterna com <em>first flush</em> e volume dedicado de detenção
                  pluvial para proteger taludes e a drenagem do lote.
                </p>
              </div>
            </div>

            {/* Comissionamento em campo (sequência real 01–04) */}
            <div className="lg:col-span-8">
              <span className="text-xs font-semibold text-[#A14A30]">
                Validação pós-obra · Comissionamento
              </span>
              <h2 className="mt-1.5 text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Protocolo de verificação em campo
              </h2>

              <ol className="mt-6 divide-y divide-[#DCE2DD] border-t border-b border-[#DCE2DD]">
                {COMISSIONAMENTO_ITEMS.map((item) => (
                  <li key={item.numero} className="py-4 first:pt-4 last:pb-4">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs font-semibold text-[#A14A30]">
                          {item.numero}
                        </span>
                        <h3 className="text-display text-lg font-medium text-[#18221F]">
                          {item.titulo}
                        </h3>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-[#55635D]">
                        {item.subtitulo}
                      </span>
                    </div>
                    <p className="mt-1.5 pl-7 text-sm leading-relaxed text-[#4A5853]">
                      {item.descricao}
                    </p>
                    <p className="mt-2 pl-7 font-mono text-xs font-medium text-[#255841]">
                      Meta: {item.meta}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ── 8. BIBLIOGRAFIA E NORMAS AUDITÁVEIS (Sem 10 caixinhas) ── */}
        <section
          id="referencias-tecnicas"
          className="mt-14 scroll-mt-24 border-t border-[#DCE2DD] pt-12 print:break-inside-avoid"
        >
          <div className="mb-6 max-w-2xl">
            <span className="text-xs font-semibold text-[#A14A30]">Rastreabilidade técnica</span>
            <h2 className="mt-1.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
              Fontes, normas e literatura revisada por pares
            </h2>
          </div>

          <dl className="grid grid-cols-1 gap-x-10 gap-y-5 border-t border-[#DCE2DD] pt-6 md:grid-cols-2">
            {REFERENCIAS_AUDITAVEIS.map((ref) => (
              <div key={ref.codigo} className="border-b border-[#EAEDE8] pb-4 text-xs">
                <dt className="flex flex-wrap items-baseline justify-between gap-2 font-semibold text-[#18221F]">
                  <span>{ref.codigo}</span>
                  {"url" in ref && ref.url ? (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#255841] hover:underline"
                    >
                      {ref.doi}
                      <ExternalLink className="size-2.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </dt>
                <dd className="mt-1 leading-relaxed text-[#55635D]">{ref.detalhe}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ── 9. Fechamento Editorial para Escritórios e Projetos (oculto na impressão) ── */}
        <section className="mt-14 border-t-2 border-[#18221F] pt-10 print:hidden">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Quer aplicar este nível de precisão no seu próximo projeto?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#55635D]">
                Integramos diagnóstico bioclimático, simulação de envoltória, qualidade do ar e
                iluminação circadiana desde o estudo preliminar — respeitando 100% a assinatura
                estética da arquitetura.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-3 sm:items-start lg:items-end">
              <div className="flex flex-wrap items-center gap-3">
                {LIBERAR_ANALISES && (
                  <Link
                    to="/wellness-analise-solar"
                    search={{ obraId: undefined, acesso: undefined }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#255841] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633]"
                  >
                    <Building2 className="size-4" aria-hidden="true" />
                    <span>Pedir Estudo Solar 3D</span>
                  </Link>
                )}
                <a
                  href={CONTACT_WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE2DD] bg-white px-4 py-3 text-sm font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
                >
                  <WhatsAppIcon className="size-4 text-[#1FA855]" />
                  <span>Conversar sobre um projeto</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#55635D]">
                <Link
                  to="/educativo"
                  className="font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 hover:decoration-[#255841]"
                >
                  Testar nos simuladores
                </Link>
                <a
                  href={CONTACT_EMAIL_URL}
                  className="inline-flex items-center gap-1.5 hover:text-[#18221F] hover:underline underline-offset-4"
                >
                  <Mail className="size-3.5" aria-hidden="true" />
                  <span>{CONTACT_EMAIL}</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

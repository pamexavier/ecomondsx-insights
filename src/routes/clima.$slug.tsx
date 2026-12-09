import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  MapPin,
  ShieldCheck,
  Sparkles,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { InstitutionalLayout } from "@/components/InstitutionalLayout";
import ClimogramaInmet from "@/components/clima/ClimogramaInmet";
import {
  buscarMunicipioPorSlug,
  calcularCaptacaoChuva,
  calcularRiscoCondensacao,
  corBadgeZona,
  listarCidadesDoEstado,
  NOMES_UFS,
  obterDiretrizesDaZona,
  obterEstacaoDoMunicipio,
  obterZonaDoMunicipio,
} from "@/lib/climaBrasil";
import { LIBERAR_ANALISES } from "@/lib/flags";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

export const Route = createFileRoute("/clima/$slug")({
  head: ({ params }) => {
    const m = buscarMunicipioPorSlug(params.slug);
    if (!m) {
      return {
        meta: [
          { title: "Município não encontrado · Zoneamento Bioclimático | Vector-X EcomindsX" },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }
    const zona = obterZonaDoMunicipio(m);
    const est = obterEstacaoDoMunicipio(m);
    const canonicalUrl = `${SITE_ORIGIN}/clima/${m.slug}`;
    const title = `Zoneamento Bioclimático de ${m.nome} (${m.uf}) — Zona ${m.zonaCodigo} · NBR 15220-3:2024 e Clima | EcomindsX`;
    const description = `Qual é a Zona Bioclimática de ${m.nome} - ${m.uf}? Classificação oficial Zona ${m.zonaCodigo} (${zona?.nome ?? "ABNT NBR 15220-3:2024"}), climograma real de 12 meses do INMET (${est.codigoWmo}, ${est.chuvaAnualMm} mm/ano), conforto térmico, risco de mofo e diretrizes construtivas.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        {
          name: "keywords",
          content: `zoneamento bioclimático ${m.nome}, zona bioclimática ${m.nome} ${m.uf}, NBR 15220 ${m.nome}, zona ${m.zonaCodigo}, clima ${m.nome}, climograma ${m.nome} INMET, conforto térmico ${m.nome}, arquitetura bioclimática ${m.uf}, diretrizes construtivas ${m.nome}`,
        },
        { property: "og:url", content: canonicalUrl },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: CidadeClimaPage,
});

function CidadeClimaPage() {
  const { slug } = Route.useParams();
  const [areaTelhadoM2, setAreaTelhadoM2] = useState(120);

  const m = buscarMunicipioPorSlug(slug);
  if (!m) {
    return (
      <InstitutionalLayout>
        <section className="mx-auto max-w-2xl py-20 text-center space-y-4">
          <h1 className="text-display text-2xl font-bold text-[#18221F]">
            Município não encontrado
          </h1>
          <p className="text-sm text-[#52605B]">
            Não localizamos o código informado no cadastro dos 5.570 municípios brasileiros.
          </p>
          <Link
            to="/clima"
            className="inline-flex items-center gap-2 rounded-xl bg-[#255841] px-4 py-2.5 text-xs font-bold text-white"
          >
            <ArrowLeft className="size-3.5" />
            Voltar ao Explorador Climático
          </Link>
        </section>
      </InstitutionalLayout>
    );
  }

  const zona = obterZonaDoMunicipio(m);
  const estacao = obterEstacaoDoMunicipio(m);
  const diretrizes = obterDiretrizesDaZona(m.zonaNumero);
  const condensacao = calcularRiscoCondensacao(estacao);
  const chuva = calcularCaptacaoChuva(estacao, areaTelhadoM2);
  const vizinhas = listarCidadesDoEstado(m.uf, m.slug, 12);

  const canonicalUrl = `${SITE_ORIGIN}/clima/${m.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Place",
        name: `${m.nome}, ${m.uf}, Brasil`,
        url: canonicalUrl,
        geo: {
          "@type": "GeoCoordinates",
          latitude: m.latitude,
          longitude: m.longitude,
        },
        description: `Zoneamento Bioclimático de ${m.nome} (${m.uf}): Zona Bioclimática ${m.zonaCodigo} (${zona?.nome ?? ""}) pela ABNT NBR 15220-3:2024, com climograma real da estação INMET ${estacao.nome} (${estacao.codigoWmo}).`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Início",
            item: `${SITE_ORIGIN}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Zoneamento Bioclimático (Clima Brasil)",
            item: `${SITE_ORIGIN}/clima`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${m.nome} (${m.uf})`,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `Qual é a Zona Bioclimática de ${m.nome} (${m.uf}) pela NBR 15220-3:2024?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `${m.nome} (${m.uf}) pertence à Zona Bioclimática ${m.zonaCodigo}${zona?.nome ? ` (${zona.nome})` : ""} de acordo com a ABNT NBR 15220-3:2024.`,
            },
          },
          {
            "@type": "Question",
            name: `Qual é a temperatura média anual e o volume de chuvas em ${m.nome} (${m.uf})?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `${m.nome} (${m.uf}) apresenta ${m.tempMediaAnual != null ? `temperatura média anual de ${m.tempMediaAnual.toFixed(1).replace(".", ",")} °C` : "dados climáticos oficiais"} e acumulado médio real de ${estacao.chuvaAnualMm.toLocaleString("pt-BR")} mm/ano pela estação INMET ${estacao.nome} (${estacao.codigoWmo}).`,
            },
          },
        ],
      },
    ],
  };

  return (
    <InstitutionalLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="mx-auto max-w-6xl space-y-6 py-8 sm:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B7570]">
          <Link to="/" className="hover:text-[#255841]">
            Início
          </Link>
          <span>/</span>
          <Link to="/clima" className="hover:text-[#255841]">
            Clima Brasil
          </Link>
          <span>/</span>
          <span>{NOMES_UFS[m.uf]} ({m.uf})</span>
          <span>/</span>
          <span className="font-semibold text-[#18221F]">{m.nome}</span>
        </nav>

        {/* Hero Editorial da Cidade */}
        <header className="rounded-3xl border border-[#DCE4DF] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF] p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10.5px] font-extrabold uppercase tracking-wider ${corBadgeZona(m.zonaNumero)}`}
              >
                <Compass className="size-3.5" />
                Zona Bioclimática {m.zonaCodigo} · NBR 15220-3:2024
              </span>
              {m.isCapital && (
                <span className="rounded-full border border-[#DCE4DF] bg-white px-2.5 py-1 font-mono text-[10px] font-bold text-[#255841]">
                  Capital Estadual
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#6B7570]">
              <MapPin className="size-3.5 text-[#3A7D5E]" />
              {m.latitude.toFixed(2)}°, {m.longitude.toFixed(2)}°
              {m.altitude != null ? ` · Alt. ${Math.round(m.altitude)} m` : ""}
            </span>
          </div>

          <div>
            <h1 className="text-display text-3xl font-semibold leading-[1.12] text-[#18221F] sm:text-4xl">
              Clima real e Zoneamento Bioclimático de {m.nome} ({m.uf})
            </h1>
            {zona && (
              <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#52605B] sm:text-base">
                <strong className="text-[#18221F]">
                  Zona {zona.codigo} — {zona.nome}:
                </strong>{" "}
                {zona.resumo_climatico ||
                  `Classificação oficial segundo a ABNT NBR 15220-3:2024, combinada com a série climática real de 2021–2025 da estação INMET ${estacao.nome}.`}
              </p>
            )}
          </div>

          {/* 4 KPIs Climáticos Principais */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Temp. média anual
                </span>
                <Thermometer className="size-4 text-rose-500" />
              </div>
              <p className="mt-1.5 font-mono text-2xl font-black text-[#18221F] tabular-nums">
                {m.tempMediaAnual != null
                  ? `${m.tempMediaAnual.toFixed(1).replace(".", ",")} °C`
                  : "—"}
              </p>
              <p className="mt-1 text-[11px] text-[#52605B]">
                Amplitude média:{" "}
                {m.amplitudeTermicaC != null
                  ? `${m.amplitudeTermicaC.toFixed(1).replace(".", ",")} °C`
                  : zona?.amplitude_termica || "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Projeto (Inv × Ver)
                </span>
                <Flame className="size-4 text-amber-600" />
              </div>
              <p className="mt-1.5 font-mono text-2xl font-black text-[#255841] tabular-nums">
                {zona?.temp_projeto_inverno_c != null && zona?.temp_projeto_verao_c != null
                  ? `${zona.temp_projeto_inverno_c}° / ${zona.temp_projeto_verao_c}°C`
                  : `${condensacao.mesMaisFrio.tempMin.toFixed(0)}° / ${Math.max(...estacao.meses.map((x) => x.tempMax)).toFixed(0)}°C`}
              </p>
              <p className="mt-1 text-[11px] text-[#52605B]">
                Umidade média anual:{" "}
                {m.umidadeMediaAnual != null ? `${Math.round(m.umidadeMediaAnual)}% UR` : "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Radiação solar média
                </span>
                <Sun className="size-4 text-amber-500" />
              </div>
              <p className="mt-1.5 font-mono text-2xl font-black text-[#18221F] tabular-nums">
                {m.radiacaoMediaWm2 != null ? `${Math.round(m.radiacaoMediaWm2)} W/m²` : "—"}
              </p>
              <p className="mt-1 text-[11px] text-[#52605B]">
                Vento médio:{" "}
                {m.ventoMedioMs != null
                  ? `${m.ventoMedioMs.toFixed(1).replace(".", ",")} m/s`
                  : "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Chuva acumulada real
                </span>
                <CloudRain className="size-4 text-sky-600" />
              </div>
              <p className="mt-1.5 font-mono text-2xl font-black text-sky-800 tabular-nums">
                {estacao.chuvaAnualMm.toLocaleString("pt-BR")} mm/ano
              </p>
              <p className="mt-1 text-[11px] text-[#52605B]">
                INMET {estacao.codigoWmo} ·{" "}
                {m.distanciaEstacaoKm < 1
                  ? "no município"
                  : `a ${m.distanciaEstacaoKm.toFixed(1).replace(".", ",")} km`}
              </p>
            </div>
          </div>
        </header>

        {/* Climograma Interativo 12 Meses */}
        <ClimogramaInmet
          estacao={estacao}
          distanciaKm={m.distanciaEstacaoKm}
          cidadeNome={m.nome}
        />

        {/* 2 Ferramentas Práticas Aplicadas à Cidade: Mofo (ISO 13788) + Cisterna */}
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Bloco 1: Risco de Condensação e Mofo no Inverno */}
          <div className="rounded-3xl border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                  <Droplets className="size-3.5 text-sky-600" />
                  Risco de Condensação & Mofo · ISO 13788
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                    condensacao.nivel === "alto"
                      ? "bg-rose-100 text-rose-800"
                      : condensacao.nivel === "moderado"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-[#EBF3EE] text-[#255841]"
                  }`}
                >
                  Risco {condensacao.nivel}
                </span>
              </div>

              <h3 className="text-display text-lg font-semibold text-[#18221F]">
                Parede fria suando no inverno em {m.nome}
              </h3>
              <p className="text-xs leading-relaxed text-[#52605B]">{condensacao.resumo}</p>

              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#EEF3F0] bg-[#F7FAF8] p-3 text-center">
                <div>
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Mês mais frio
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F]">
                    {condensacao.mesMaisFrio.mesCurto} ({condensacao.mesMaisFrio.tempMin.toFixed(1).replace(".", ",")}°)
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Canto s/ isolante
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-extrabold text-sky-800">
                    {condensacao.tempCantoFrioC.toFixed(1).replace(".", ",")} °C
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Meses críticos
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F]">
                    {condensacao.mesesCriticos}/12 meses
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#EEF3F0] pt-3">
              <span className="text-[11px] text-[#6B7570]">
                Ref.: parede concreto U 3,70 · quarto 20 °C / 72% UR
              </span>
              <Link
                to="/educativo"
                search={{ trilha: "fisica", fisica: "mofo" }}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#255841] hover:underline"
              >
                Simular mofo
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>

          {/* Bloco 2: Calculadora de Captação de Chuva (Cisterna Sazonal) */}
          <div className="rounded-3xl border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                  <CloudRain className="size-3.5 text-cyan-700" />
                  Potencial de Captação de Chuva · NBR 15527
                </span>
                <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-sky-800">
                  Telhado: {areaTelhadoM2} m²
                </span>
              </div>

              <h3 className="text-display text-lg font-semibold text-[#18221F]">
                Quanta água de chuva seu telhado capta em {m.nome}?
              </h3>

              <div>
                <div className="flex justify-between text-[11px] font-semibold text-[#52605B]">
                  <span>Ajuste a área de telhado / cobertura:</span>
                  <span className="font-mono font-extrabold text-[#255841]">{areaTelhadoM2} m²</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={400}
                  step={10}
                  value={areaTelhadoM2}
                  onChange={(e) => setAreaTelhadoM2(Number(e.currentTarget.value))}
                  aria-label="Área do telhado em metros quadrados"
                  className="mt-1.5 w-full accent-[#255841] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#EEF3F0] bg-[#F7FAF8] p-3 text-center">
                <div>
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Potencial/ano
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#255841] tabular-nums">
                    {(chuva.litrosAno / 1000).toFixed(0)} mil L
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Mês pico
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-extrabold text-sky-800">
                    {chuva.mesMaisChuvoso.mesCurto} ({Math.round(chuva.mesMaisChuvoso.chuvaMm)} mm)
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Meses secos
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F]">
                    {chuva.mesesSecos} (&lt;40 mm)
                  </strong>
                </div>
              </div>
            </div>

            <p className="border-t border-[#EEF3F0] pt-3 text-[11px] text-[#6B7570]">
              Estimativa conforme NBR 15527 com escoamento C = 0,80 e filtro/descarte 0,90 (~
              {chuva.litrosMesMedio.toLocaleString("pt-BR")} L/mês em média).{" "}
              {chuva.mesesSecos >= 3
                ? `Como há ${chuva.mesesSecos} meses secos (mínimo em ${chuva.mesMaisSeco.mesNome}), dimensione cisterna com folga para estiagem.`
                : "Chuvas bem distribuídas ao longo do ano permitem reservatórios mais compactos."}
            </p>
          </div>
        </div>

        {/* Desafios Sazonais & Diretrizes Oficiais NBR 15220-3:2024 */}
        <section className="rounded-3xl border border-[#DCE4DF] bg-white p-6 sm:p-7 shadow-xs space-y-5">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
              Recomendações Oficiais · ABNT NBR 15220-3:2024 (Zona {m.zonaCodigo})
            </span>
            <h2 className="mt-1 text-display text-xl font-semibold text-[#18221F] sm:text-2xl">
              Estratégias construtivas para projetar melhor em {m.nome}
            </h2>
          </div>

          {(zona?.desafio_verao || zona?.desafio_inverno) && (
            <div className="grid gap-3 md:grid-cols-2">
              {zona.desafio_verao && (
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    <Sun className="size-3.5" /> Desafio de Verão
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#2E3532]">
                    {zona.desafio_verao}
                  </p>
                </div>
              )}
              {zona.desafio_inverno && (
                <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-sky-800">
                    <Wind className="size-3.5" /> Desafio de Inverno
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#2E3532]">
                    {zona.desafio_inverno}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#3A7D5E]/25 bg-[#F7FAF8] p-4 space-y-2.5">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
                <CheckCircle2 className="size-3.5" /> Conforto Térmico Passivo
              </p>
              <ul className="space-y-2 text-xs leading-relaxed text-[#2E3532]">
                {diretrizes.conforto.map((item) => (
                  <li key={item.diretriz} className="flex items-start gap-2">
                    <span className="mt-1 size-1.5 shrink-0 rounded-full bg-[#3A7D5E]" />
                    <span>
                      <strong className="text-[#18221F]">{item.diretriz}</strong>
                      {item.detalhamento ? ` — ${item.detalhamento}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-2.5">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
                <ShieldCheck className="size-3.5" /> Resiliência & Envoltória
              </p>
              <ul className="space-y-2 text-xs leading-relaxed text-[#2E3532]">
                {diretrizes.resiliencia.map((item) => (
                  <li key={item.diretriz} className="flex items-start gap-2">
                    <span className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-600" />
                    <span>
                      <strong className="text-[#18221F]">{item.diretriz}</strong>
                      {item.detalhamento ? ` — ${item.detalhamento}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* CTA de Conversão (Macro → Micro: o Terreno Exato) */}
        <section className="rounded-3xl border border-[#3A7D5E]/30 bg-gradient-to-r from-[#18221F] via-[#1F342B] to-[#255841] p-6 sm:p-8 text-white shadow-md">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200">
                <Sparkles className="size-3.5 text-amber-300" />
                Clima da cidade ≠ Sol real do seu lote
              </span>
              <h2 className="mt-2 text-display text-2xl font-semibold text-white sm:text-3xl">
                Analise a insolação 3D do seu terreno ou apartamento em {m.nome}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-emerald-100/90">
                Esses dados mostram o clima geral de {m.nome}. No seu imóvel exato, a orientação da
                fachada, o andar e a sombra dos prédios vizinhos (medida via satélite DSM) definem
                quantas horas de sol realmente entram e qual brise/vidro especificam o melhor
                desempenho.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              {LIBERAR_ANALISES ? (
                <Link
                  to="/wellness-analise-solar"
                  search={{} as any}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-[#18221F] shadow-sm transition-transform hover:scale-[1.02]"
                >
                  <span>Gerar Laudo Solar 3D em {m.nome}</span>
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <Link
                  to="/educativo"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-[#18221F] shadow-sm transition-transform hover:scale-[1.02]"
                >
                  <span>Testar simuladores no Educativo</span>
                  <ArrowRight className="size-4" />
                </Link>
              )}
              <Link
                to="/clima"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-xs font-bold text-white transition-colors hover:bg-white/20"
              >
                <span>Comparar outra cidade</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Cross-linking SEO: Outras cidades do mesmo Estado */}
        {vizinhas.length > 0 && (
          <section className="space-y-3 pt-2">
            <h2 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#255841]">
              Outros municípios em {NOMES_UFS[m.uf]} ({m.uf})
            </h2>
            <div className="flex flex-wrap gap-2">
              {vizinhas.map((v) => (
                <Link
                  key={v.slug}
                  to="/clima/$slug"
                  params={{ slug: v.slug }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE4DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#18221F] transition-colors hover:border-[#3A7D5E] hover:text-[#255841]"
                >
                  <span>{v.nome}</span>
                  <span className="font-mono text-[10px] text-[#6B7570]">({v.zonaCodigo})</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </InstitutionalLayout>
  );
}

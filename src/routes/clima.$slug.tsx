import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Compass,
  Download,
  Droplets,
  Flame,
  MapPin,
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import ClimogramaInmet from "@/components/clima/ClimogramaInmet";
import { GuiasRelacionados } from "@/components/clima/GuiasRelacionados";
import DiaTipico from "@/components/clima/DiaTipico";
import { ModalFichaClimaticaPDF } from "@/components/clima/ModalFichaClimaticaPDF";
import VentosDominantesInmet from "@/components/clima/VentosDominantesInmet";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";
import {
  AVISO_ZONA,
  avisoMedicaoDiferenteDaBase,
  buscarMunicipioPorSlug,
  calcularCaptacaoChuva,
  calcularDistanciaCoordenadasKm,
  calcularRiscoCondensacao,
  ESTACOES_INMET,
  extremosMediosDaCidade,
  corBadgeZona,
  doEstado,
  formatarDistanciaComAlvo,
  listarMesmaZonaOutrosEstados,
  listarVizinhasDoEstado,
  noEstado,
  NOMES_UFS,
  obterDiretrizesDaSubzona,
  obterEstacaoDoMunicipio,
  obterZonaDoMunicipio,
  FONTE_LABEEE,
  fonteDaGrandeza,
  periodoDadosEstacao,
  formatarChuvaAnual,
  formatarChuvaMm,
  formatarNumeroBr,
  formatarRadiacaoDiaria,
  formatarTempC,
  formatarUmidade,
  notaChuvaIncompleta,
} from "@/lib/climaBrasil";
import { LIBERAR_ANALISES } from "@/lib/flags";
import { resumoCidade, textosZonaNaCidade } from "@/lib/textoCidade";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

export const Route = createFileRoute("/clima/$slug")({
  // Import dinâmico: os dados das 5.570 cidades não podem ir no pacote de todas as páginas.
  loader: async ({ params }) => {
    const [clima, texto] = await Promise.all([
      import("@/lib/climaBrasil"),
      import("@/lib/textoCidade"),
    ]);
    const m = clima.buscarMunicipioPorSlug(params.slug);
    if (!m) throw notFound();
    return {
      slug: m.slug,
      nome: m.nome,
      uf: m.uf,
      zonaCodigo: m.zonaCodigo,
      title: texto.tituloCidade(m),
      description: texto.descricaoCidade(m),
    };
  },
  head: ({ loaderData: m }) => {
    if (!m) {
      return {
        meta: [
          { title: "Município não encontrado · Zoneamento Bioclimático | Vector-X EcomindsX" },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }
    const canonicalUrl = `${SITE_ORIGIN}/clima/${m.slug}`;
    const { title, description } = m;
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
  // Responde 404 ao Google; a própria página mostra o aviso de "não encontrado".
  notFoundComponent: CidadeNaoEncontrada,
});

function CidadeNaoEncontrada() {
  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <section className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="text-display text-2xl font-medium text-[#18221F]">
          Município não encontrado
        </h1>
        <p className="text-sm text-[#4A5853]">
          Não localizamos o código informado no cadastro dos 5.570 municípios brasileiros.
        </p>
        <Link
          to="/clima"
          className="inline-flex items-center gap-2 rounded-full bg-[#255841] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4633]"
        >
          <ArrowLeft className="size-4" />
          Voltar ao Explorador Climático
        </Link>
      </section>
    </div>
  );
}

function CidadeClimaPage() {
  const { slug } = Route.useParams();
  const [areaTelhadoM2, setAreaTelhadoM2] = useState(120);
  const [modalFichaAberto, setModalFichaAberto] = useState(false);

  const m = buscarMunicipioPorSlug(slug);
  if (!m) return <CidadeNaoEncontrada />;

  const zona = obterZonaDoMunicipio(m);
  const estacao = obterEstacaoDoMunicipio(m);
  const estacaoAutomatica = ESTACOES_INMET[m.estacaoIdx] ?? ESTACOES_INMET[0];
  const diretrizes = obterDiretrizesDaSubzona(m.zonaCodigo, m.uf);
  const condensacao = calcularRiscoCondensacao(estacao, m.altitude);
  const extremos = extremosMediosDaCidade(m);
  const textosZona = textosZonaNaCidade(m);
  const chuva = calcularCaptacaoChuva(estacao, areaTelhadoM2);
  const resumo = resumoCidade(m);
  const vizinhas = listarVizinhasDoEstado(m, 12);
  const mesmaZona = listarMesmaZonaOutrosEstados(m, 8);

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
              text: `${m.nome} (${m.uf}) apresenta ${m.tempMediaAnual != null ? `temperatura média anual de ${m.tempMediaAnual.toFixed(1).replace(".", ",")} °C` : "dados climáticos oficiais"} e chuva média de ${formatarChuvaAnual(estacao)} mm/ano (${fonteDaGrandeza(estacao, "chuva")}).`,
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10 space-y-8">
        {/* Breadcrumb visível conectado às páginas de Estado */}
        <nav
          aria-label="Navegação estrutural"
          className="flex flex-wrap items-center gap-2 text-xs text-[#55635D]"
        >
          <Link to="/clima" className="font-medium hover:text-[#255841]">
            Clima Brasil
          </Link>
          <span>/</span>
          <Link
            to="/clima/estado/$uf"
            params={{ uf: m.uf.toLowerCase() }}
            className="font-medium hover:text-[#255841]"
          >
            {NOMES_UFS[m.uf]} ({m.uf})
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#18221F]">{m.nome}</span>
        </nav>

        {/* Masthead Editorial da Cidade */}
        <header className="border-b-2 border-[#18221F] pb-6 sm:pb-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/clima/zona/$codigo"
                params={{ codigo: m.zonaCodigo.toLowerCase() }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition-opacity hover:opacity-85 ${corBadgeZona(m.zonaNumero)}`}
              >
                <Compass className="size-3.5" />
                Zona Bioclimática {m.zonaCodigo} · NBR 15220-3:2024
              </Link>
              {m.isCapital && (
                <span className="rounded-full border border-[#DCE2DD] bg-white px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#255841]">
                  Capital Estadual
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#55635D]">
              <MapPin className="size-3.5 text-[#255841]" />
              {formatarNumeroBr(m.latitude, 2)}°, {formatarNumeroBr(m.longitude, 2)}°
              {m.altitude != null ? ` · Alt. ${formatarNumeroBr(m.altitude, 0)} m` : ""}
              {" · "}
              {FONTE_LABEEE}
            </span>
          </div>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
                Clima de {m.nome} ({m.uf}): climograma e zona bioclimática
              </h1>
              {zona && (
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#4A5853] sm:text-base">
                  <strong className="font-semibold text-[#18221F]">
                    Zona {zona.codigo} — {zona.nome}:
                  </strong>{" "}
                  {textosZona.resumo ||
                    `Classificação oficial segundo a ABNT NBR 15220-3:2024, combinada com os dados mensais da estação INMET ${estacao.nome} (${periodoDadosEstacao(estacao)}).`}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setModalFichaAberto(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full border border-[#255841] bg-white px-4 py-2.5 text-xs font-semibold text-[#255841] shadow-xs transition-colors hover:bg-[#255841] hover:text-white lg:self-end"
            >
              <Download className="size-3.5" />
              <span>Baixar Ficha PDF (grátis)</span>
            </button>
          </div>
        </header>

        {/* 4 KPIs Climáticos Principais em Faixa Editorial */}
        <section
          aria-label="Indicadores climáticos anuais"
          className="grid gap-3 rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <div className="flex items-center justify-between text-[#55635D]">
              <span className="font-mono text-[10.5px] font-medium">Temp. média anual</span>
              <Thermometer className="size-4 text-[#A84432]" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#18221F] tabular-nums">
              {m.tempMediaAnual != null ? formatarTempC(m.tempMediaAnual) : "—"}
            </p>
            <p className="mt-1 text-xs text-[#55635D]">
              Amplitude média:{" "}
              {m.amplitudeTermicaC != null
                ? formatarTempC(m.amplitudeTermicaC)
                : zona?.amplitude_termica || "—"}
            </p>
            <FonteDado texto={FONTE_LABEEE} />
          </div>

          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <div className="flex items-center justify-between text-[#55635D]">
              <span
                className="font-mono text-[10.5px] font-medium"
                title="Mínima média do mês mais frio / máxima média do mês mais quente, medidas na estação INMET"
              >
                Mín. inverno × Máx. verão
              </span>
              <Flame className="size-4 text-[#C58B2B]" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#255841] tabular-nums">
              {`${formatarNumeroBr(extremos.minInvernoC, 1)}° / ${formatarTempC(extremos.maxVeraoC)}`}
            </p>
            <p className="mt-1 text-xs text-[#55635D]">
              Umidade média anual: {formatarUmidade(m.umidadeMediaAnual)}
            </p>
            <FonteDado
              texto={`Temperaturas: ${fonteDaGrandeza(estacao, "temperatura")}${extremos.ajusteAltitudeC ? ", estimadas para a altitude da cidade" : ""} · UR: ${FONTE_LABEEE}`}
            />
          </div>

          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <div className="flex items-center justify-between text-[#55635D]">
              <span
                className="font-mono text-[10.5px] font-medium"
                title="Irradiação global horizontal média por dia (kWh/m²·dia)"
              >
                Radiação solar diária
              </span>
              <Sun className="size-4 text-[#C58B2B]" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#18221F] tabular-nums">
              {formatarRadiacaoDiaria(m.radiacaoDiariaWhM2, "kWh/m²")}
            </p>
            <p className="mt-1 text-xs text-[#55635D]">
              Vento médio:{" "}
              {m.ventoMedioMs != null ? `${formatarNumeroBr(m.ventoMedioMs, 1)} m/s` : "—"}
            </p>
            <FonteDado texto={FONTE_LABEEE} />
          </div>

          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <div className="flex items-center justify-between text-[#55635D]">
              <span className="font-mono text-[10.5px] font-medium">Chuva média anual</span>
              <CloudRain className="size-4 text-[#2E5A72]" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#2E5A72] tabular-nums">
              {formatarChuvaAnual(estacao)} mm/ano
            </p>
            <p className="mt-1 text-xs text-[#55635D]">
              {(() => {
                const nfChuva = estacao.normal9120?.chuva ? estacao.normal9120 : null;
                if (nfChuva) {
                  const kmNf =
                    typeof nfChuva.latitude === "number" && typeof nfChuva.longitude === "number"
                      ? calcularDistanciaCoordenadasKm(
                          m.latitude,
                          m.longitude,
                          nfChuva.latitude,
                          nfChuva.longitude,
                        )
                      : m.distanciaEstacaoKm;
                  return `Estação ${nfChuva.codigo} · ${formatarDistanciaComAlvo(kmNf, "cidade")}`;
                }
                if (estacao.chuvaGrade) {
                  return `Grade BR-DWGD · município de ${estacao.chuvaGrade.municipio}`;
                }
                return `Estação ${estacao.codigoWmo} · ${formatarDistanciaComAlvo(m.distanciaEstacaoKm, "cidade")}`;
              })()}
              {notaChuvaIncompleta(estacao) && (
                <span className="block text-amber-800">{notaChuvaIncompleta(estacao)}</span>
              )}
            </p>
            <FonteDado texto={fonteDaGrandeza(estacao, "chuva")} />
          </div>
        </section>

        {/* Resumo em texto, gerado dos dados da cidade */}
        <section aria-labelledby="resumo-cidade-titulo" className="max-w-3xl space-y-4">
          <h2
            id="resumo-cidade-titulo"
            className="text-display text-2xl font-medium text-[#18221F] sm:text-3xl"
          >
            O clima de {m.nome} e o que ele pede no projeto
          </h2>
          <p className="text-base leading-relaxed text-[#4A5853]">{resumo.paragrafo}</p>
          {resumo.recomendacoes.length > 0 && (
            <>
              <p className="text-base leading-relaxed text-[#4A5853]">
                Das diretrizes recomendadas para a Zona {m.zonaCodigo}, estas respondem mais
                diretamente aos dados de {m.nome}:
              </p>
              <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-[#4A5853] marker:text-[#255841]">
                {resumo.recomendacoes.map((r) => (
                  <li key={r.diretriz}>
                    <strong className="font-semibold text-[#18221F]">{r.diretriz}</strong>, porque{" "}
                    {r.porque}.
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Climograma Interativo 12 Meses */}
        <ClimogramaInmet
          estacao={estacao}
          distanciaKm={m.distanciaEstacaoKm}
          cidadeNome={m.nome}
          altitudeLocalM={m.altitude}
          referenciaDistancia={{ lat: m.latitude, lng: m.longitude, alvo: "cidade" }}
          avisoExtra={avisoMedicaoDiferenteDaBase(estacao, m)}
          mostrarTabela
        />

        <DiaTipico
          estacao={estacaoAutomatica}
          distanciaKm={m.distanciaEstacaoKm}
          cidadeNome={m.nome}
          altitudeCidadeM={m.altitude}
          mensalUsaNormal={estacao.normal9120?.temperatura ?? false}
        />

        <VentosDominantesInmet
          estacao={estacao}
          distanciaKm={m.distanciaEstacaoKm}
          alvoDistancia="cidade"
        />

        {/* 2 Ferramentas Práticas Aplicadas à Cidade: Mofo (ISO 13788) + Cisterna */}
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Bloco 1: Risco de Condensação e Mofo no Inverno */}
          <div className="rounded-2xl border border-[#DCE2DD] bg-white p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#255841]">
                  <Droplets className="size-3.5 text-[#2E5A72]" />
                  Condensação e mofo · cenário simplificado
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase ${
                    condensacao.nivel === "alto"
                      ? "border-[#EABAC3] bg-[#FDF2F4] text-[#882236]"
                      : condensacao.nivel === "moderado"
                        ? "border-[#E3D2AE] bg-[#FBF6EC] text-[#7A5414]"
                        : "border-[#C7D9CE] bg-[#EBF3EE] text-[#255841]"
                  }`}
                >
                  Risco {condensacao.nivel}
                </span>
              </div>

              <h3 className="text-display text-xl font-medium text-[#18221F]">
                {condensacao.titulo}
              </h3>
              <p className="text-sm leading-relaxed text-[#4A5853]">{condensacao.resumo}</p>
              <p className="text-xs leading-relaxed text-[#55635D]">
                Hipóteses do cenário: {condensacao.metodologia} Não é avaliação de um imóvel
                específico.
              </p>
              {condensacao.ajusteAltitudeC !== 0 && (
                <p className="text-xs leading-relaxed text-[#55635D]">
                  A estação de referência fica em outra altitude. Por isso, as mínimas dela foram
                  ajustadas em {condensacao.ajusteAltitudeC > 0 ? "+" : "−"}
                  {formatarTempC(Math.abs(condensacao.ajusteAltitudeC))} para estimar o frio em{" "}
                  {m.nome} (0,6 °C a cada 100 m).
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#ECEFE9] bg-[#F8F9F6] p-3 text-center sm:grid-cols-4">
                <div>
                  <span className="block font-mono text-[10px] text-[#55635D]">Mês mais frio</span>
                  <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#18221F]">
                    {condensacao.mesMaisFrio.mesCurto} (
                    {condensacao.mesMaisFrio.tempMin.toFixed(1).replace(".", ",")}°)
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[10px] text-[#55635D]">
                    Canto s/ isolante
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#2E5A72]">
                    {condensacao.tempCantoFrioC.toFixed(1).replace(".", ",")} °C
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[10px] text-[#55635D]">
                    Meses com risco de bolor
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#18221F]">
                    {condensacao.mesesRiscoMofo}/12 meses
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[10px] text-[#55635D]">
                    Orvalho externo
                    {condensacao.mesMaisFrio.pontoOrvalhoAnos != null &&
                    condensacao.mesMaisFrio.pontoOrvalhoAnos > 0
                      ? ` · ${condensacao.mesMaisFrio.pontoOrvalhoAnos} ${
                          condensacao.mesMaisFrio.pontoOrvalhoAnos === 1 ? "ano" : "anos"
                        }`
                      : ""}
                  </span>
                  <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#2E5A72]">
                    {condensacao.mesMaisFrio.pontoOrvalhoMediaC != null
                      ? `${condensacao.mesMaisFrio.pontoOrvalhoMediaC.toFixed(1).replace(".", ",")} °C`
                      : "—"}
                  </strong>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#55635D]">
                Média INMET no mês mais frio. O ponto de orvalho externo complementa a análise; não
                representa as condições internas do imóvel.
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#ECEFE9] pt-3">
              <span className="text-xs text-[#55635D]">
                Ref.: parede concreto U 3,70 · quarto 20 °C / 72% UR
              </span>
              <Link
                to="/educativo"
                search={{ trilha: "fisica", fisica: "mofo" }}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#255841] hover:underline"
              >
                Simular mofo
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>

          {/* Bloco 2: Calculadora de Captação de Chuva (Cisterna Sazonal) */}
          <div className="rounded-2xl border border-[#DCE2DD] bg-white p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#255841]">
                  <CloudRain className="size-3.5 text-[#2E5A72]" />
                  Captação de chuva · NBR 15527
                </span>
                <span className="rounded-full border border-[#C8D9E2] bg-[#EDF3F6] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#2E5A72]">
                  Telhado: {areaTelhadoM2} m²
                </span>
              </div>

              <h3 className="text-display text-xl font-medium text-[#18221F]">
                Quanta água de chuva seu telhado capta em {m.nome}?
              </h3>

              <div>
                <div className="flex justify-between text-xs font-medium text-[#4A5853]">
                  <span>Ajuste a área de telhado / cobertura:</span>
                  <span className="font-mono font-semibold text-[#255841]">{areaTelhadoM2} m²</span>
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

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#ECEFE9] bg-[#F8F9F6] p-3 text-center">
                <div>
                  <span className="block font-mono text-[10px] text-[#55635D]">Potencial/ano</span>
                  <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#255841] tabular-nums">
                    {(chuva.litrosAno / 1000).toFixed(0)} mil L
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[10px] text-[#55635D]">Mês pico</span>
                  <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#2E5A72]">
                    {chuva.mesMaisChuvoso.mesCurto} ({formatarChuvaMm(chuva.mesMaisChuvoso.chuvaMm)}
                    )
                  </strong>
                </div>
                <div>
                  <span className="block font-mono text-[10px] text-[#55635D]">Meses secos</span>
                  <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#18221F]">
                    {chuva.mesesSecos} (&lt;40 mm)
                  </strong>
                </div>
              </div>
            </div>

            <p className="border-t border-[#ECEFE9] pt-3 text-xs text-[#55635D]">
              Estimativa conforme NBR 15527 com escoamento C = 0,80 e filtro/descarte 0,90 (~
              {chuva.litrosMesMedio.toLocaleString("pt-BR")} L/mês em média).{" "}
              {chuva.mesesSecos >= 3
                ? `Como há ${chuva.mesesSecos} meses secos (mínimo em ${chuva.mesMaisSeco.mesNome}), dimensione cisterna com folga para estiagem.`
                : "Chuvas bem distribuídas ao longo do ano permitem reservatórios mais compactos."}
            </p>
          </div>
        </div>

        {/* Desafios sazonais e diretrizes da subzona */}
        <section className="rounded-2xl border border-[#DCE2DD] bg-white p-6 sm:p-7 space-y-5">
          <div>
            <p className="font-mono text-[11px] font-medium text-[#255841]">
              Recomendações para a Zona {m.zonaCodigo}
            </p>
            <h2 className="mt-1 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
              Estratégias construtivas para projetar melhor em {m.nome}
            </h2>
          </div>

          {(textosZona.verao || textosZona.inverno) && (
            <div className="grid gap-3 md:grid-cols-2">
              {textosZona.verao && (
                <div className="rounded-xl border border-[#E3D2AE] border-l-4 border-l-[#B89352] bg-[#FBF7EE] p-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#7A5414]">
                    <Sun className="size-3.5" /> Desafio de verão
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2E3532]">
                    {textosZona.verao}
                  </p>
                </div>
              )}
              {textosZona.inverno && (
                <div className="rounded-xl border border-[#C8D9E2] border-l-4 border-l-[#2E5A72] bg-[#F2F7FA] p-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#1E4458]">
                    <Wind className="size-3.5" /> Desafio de inverno
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2E3532]">
                    {textosZona.inverno}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-[#DCE2DD] bg-[#F8F9F6] p-4 sm:p-5 space-y-3">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#255841]">
                <CheckCircle2 className="size-3.5" /> Conforto térmico passivo
              </p>
              <ul className="space-y-2.5 text-sm leading-relaxed text-[#4A5853]">
                {diretrizes.conforto.map((item) => (
                  <li key={item.diretriz} className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#255841]" />
                    <span>
                      <strong className="font-semibold text-[#18221F]">{item.diretriz}</strong>
                      {item.detalhamento ? ` — ${item.detalhamento}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#DCE2DD] bg-[#F8F9F6] p-4 sm:p-5 space-y-3">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#18221F]">
                <ShieldCheck className="size-3.5 text-[#255841]" /> Resiliência e envoltória
              </p>
              <ul className="space-y-2.5 text-sm leading-relaxed text-[#4A5853]">
                {diretrizes.resiliencia.map((item) => (
                  <li key={item.diretriz} className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#B89352]" />
                    <span>
                      <strong className="font-semibold text-[#18221F]">{item.diretriz}</strong>
                      {item.detalhamento ? ` — ${item.detalhamento}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#55635D]">
            {diretrizes.fontes.length > 1 ? "Fontes" : "Fonte"} das diretrizes:{" "}
            {diretrizes.fontes.join("; ")}. {AVISO_ZONA}
          </p>
        </section>

        {/* CTA de Conversão Editorial (Macro → Micro: o Terreno Exato) */}
        <section className="rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium text-[#255841]">
                Clima da cidade ≠ Sol real do seu lote
              </p>
              <h2 className="mt-1.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                Analise a insolação 3D do seu terreno ou apartamento em {m.nome}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5853]">
                Esses dados mostram o clima geral de {m.nome}. No seu imóvel, a orientação da
                fachada, o andar e a sombra dos prédios vizinhos (estimada com o modelo de
                superfície DSM) ajudam a calcular as horas de sol disponíveis e a indicar o brise ou
                vidro mais adequado.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <a
                href={buildWhatsAppUrl(
                  `Olá! Estava consultando o clima de ${m.nome} (${m.uf}) — Zona Bioclimática ${m.zonaCodigo} no site Vector-X e gostaria de saber como funciona o Estudo Solar 3D para o meu projeto.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#1FA855] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#178A44]"
              >
                <WhatsAppIcon className="size-4 shrink-0" />
                <span>Solicitar análise no WhatsApp</span>
              </a>
              {LIBERAR_ANALISES ? (
                <Link
                  to="/wellness-analise-solar"
                  search={{ obraId: undefined, acesso: undefined }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#255841] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633]"
                >
                  <span>Pedir Estudo Solar 3D</span>
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <Link
                  to="/educativo"
                  className="inline-flex items-center gap-2 rounded-full bg-[#255841] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633]"
                >
                  <span>Testar simuladores</span>
                  <ArrowRight className="size-4" />
                </Link>
              )}
              <Link
                to="/clima"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C6BC] bg-white px-4 py-3 text-sm font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                <span>Comparar outra cidade</span>
              </Link>
            </div>
          </div>
        </section>

        <GuiasRelacionados />

        {/* Cross-linking SEO: Outras cidades do mesmo Estado */}
        {vizinhas.length > 0 && (
          <section className="space-y-3 border-t border-[#DCE2DD] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-medium text-[#255841]">
                Municípios próximos {noEstado(m.uf)} ({m.uf})
              </h2>
              <Link
                to="/clima/estado/$uf"
                params={{ uf: m.uf.toLowerCase() }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#255841] hover:underline"
              >
                Ver todos os municípios {doEstado(m.uf)}
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {vizinhas.map((v) => (
                <Link
                  key={v.slug}
                  to="/clima/$slug"
                  params={{ slug: v.slug }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2DD] bg-white px-3 py-1.5 text-xs font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
                >
                  <span>{v.nome}</span>
                  <span className="font-mono text-[10px] text-[#55635D]">({v.zonaCodigo})</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Cidades da mesma subzona em outros estados */}
        {mesmaZona.length > 0 && (
          <section className="space-y-3 border-t border-[#DCE2DD] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-medium text-[#255841]">
                Cidades da Zona {m.zonaCodigo} em outros estados
              </h2>
              <Link
                to="/clima"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#255841] hover:underline"
              >
                Mapa do Zoneamento Bioclimático Brasileiro
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {mesmaZona.map((v) => (
                <Link
                  key={v.slug}
                  to="/clima/$slug"
                  params={{ slug: v.slug }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2DD] bg-white px-3 py-1.5 text-xs font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
                >
                  <span>{v.nome}</span>
                  <span className="font-mono text-[10px] text-[#55635D]">({v.uf})</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
      <ModalFichaClimaticaPDF
        municipio={m}
        aberto={modalFichaAberto}
        onFechar={() => setModalFichaAberto(false)}
      />
    </div>
  );
}

/** Micro-etiqueta de origem do dado exibido no card (LabEEE × INMET) */
function FonteDado({ texto }: { texto: string }) {
  return (
    <span className="mt-2 block border-t border-[#F0EEE7] pt-1.5 font-mono text-[9.5px] leading-snug text-[#7A857F]">
      Fonte: {texto}
    </span>
  );
}

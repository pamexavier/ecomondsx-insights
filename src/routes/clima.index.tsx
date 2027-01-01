import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight, CloudRain, MapPin, Search, Sun, Thermometer } from "lucide-react";
import { GuiasRelacionados } from "@/components/clima/GuiasRelacionados";
import { MapaZonasBrasil, TabelaComparativaZonas } from "@/components/clima/MapaZonasBrasil";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";
import {
  buscarMunicipios,
  CODIGOS_ZONA_ORDENADOS,
  corBadgeZona,
  ESTACOES_INMET,
  calcularDistanciaCoordenadasKm,
  distanciaDasTemperaturasKm,
  listarCapitais,
  listarPorSlugs,
  MUNICIPIOS_BRASIL,
  NOMES_UFS,
  obterEstacaoDoMunicipio,
  ZONAS_BIOCLIMATICAS,
  formatarDistanciaKm,
  formatarChuvaAnual,
  formatarNumeroBr,
  formatarRadiacaoDiaria,
  formatarTempC,
  LIMITE_ESTACAO_DISTANTE_KM,
} from "@/lib/climaBrasil";
import { LIBERAR_ANALISES } from "@/lib/flags";
import { SLUGS_MAIORES_CIDADES } from "@/data/clima/maioresCidades";

const UFS_ORDENADAS = Object.keys(NOMES_UFS).sort();

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";
const LICENCA_URL = "https://creativecommons.org/licenses/by/4.0/";

const TITULO = "Mapa do Zoneamento Bioclimático Brasileiro (NBR 15220-3:2024)";
const DESCRICAO =
  "Veja o mapa das 12 zonas bioclimáticas do Brasil (NBR 15220-3:2024) com dados climáticos do INMET. Consulte grátis a zona e o clima da sua cidade.";

/** Capital primeiro, depois as maiores cidades de cada estado, em ordem de população. */
const CIDADES_POR_ESTADO = (() => {
  const cidades = [...listarCapitais(), ...listarPorSlugs(SLUGS_MAIORES_CIDADES)];
  return UFS_ORDENADAS.map((uf) => ({ uf, cidades: cidades.filter((m) => m.uf === uf) }));
})();

const FAQ_ZONEAMENTO = [
  {
    pergunta: "O que é o Zoneamento Bioclimático Brasileiro (ABNT NBR 15220-3:2024)?",
    resposta:
      "É a classificação climática oficial do território brasileiro usada em arquitetura bioclimática, engenharia e desempenho térmico de edificações (NBR 15575). A revisão NBR 15220-3:2024 atualizou o mapa bioclimático do Brasil para 6 zonas principais divididas em 12 subzonas (1M, 1R, 2M, 2R, 3A, 3B, 4A, 4B, 5A, 5B, 6A e 6B), indicando diretrizes construtivas como ventilação cruzada, sombreamento, inércia térmica e aquecimento solar passivo.",
  },
  {
    pergunta: "Como descobrir qual é a Zona Bioclimática da minha cidade?",
    resposta:
      "Basta digitar o nome do município ou selecionar o estado na barra de busca acima. A página exibe instantaneamente a classificação oficial pela NBR 15220-3:2024, o climograma mensal da estação INMET mais próxima (Normal Climatológica 1991–2020 onde houver estação oficial no local; nas demais, média medida em 2021–2025), a radiação solar média, o volume anual de chuvas e as recomendações de projeto para conforto térmico.",
  },
  {
    pergunta: "Qual é a diferença entre a NBR 15220-3:2005 e a revisão 2024?",
    resposta:
      "A atualização da ABNT NBR 15220-3:2024, desenvolvida com base em estudos do LabEEE/UFSC e dados climáticos recentes de todos os 5.570 municípios brasileiros, refinou as fronteiras climáticas e introduziu subzonas para refletir melhor o comportamento térmico real entre inverno e verão em cada cidade.",
  },
  {
    pergunta: "Para que servem as diretrizes bioclimáticas no projeto arquitetônico?",
    resposta:
      "Elas orientam decisões de envoltória (paredes, cobertura, transmitância e capacidade térmica), tamanho e sombreamento das aberturas, ventilação natural e controle de condensação e mofo (ISO 13788), reduzindo o consumo de ar-condicionado e aumentando o conforto térmico da edificação.",
  },
] as const;

export const Route = createFileRoute("/clima/")({
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRICAO },
      {
        name: "keywords",
        content:
          "zoneamento bioclimático, zoneamento bioclimático brasileiro, zona bioclimática, mapa bioclimático do Brasil, NBR 15220, NBR 15220-3:2024, zona bioclimática por cidade, climograma INMET, arquitetura bioclimática, conforto térmico, desempenho térmico NBR 15575, estratégias bioclimáticas, diretrizes construtivas",
      },
      {
        property: "og:url",
        content: `${SITE_ORIGIN}/clima`,
      },
      {
        property: "og:title",
        content: TITULO,
      },
      {
        property: "og:description",
        content: DESCRICAO,
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/clima` }],
  }),
  component: ExploradorClimaticoPage,
});

function ExploradorClimaticoPage() {
  const [termo, setTermo] = useState("");
  const [ufFiltro, setUfFiltro] = useState("");
  const [zonaFiltro, setZonaFiltro] = useState("");

  const capitais = useMemo(() => listarCapitais(), []);
  const temFiltro = Boolean(termo.trim() || ufFiltro || zonaFiltro);

  const resultados = useMemo(
    () =>
      buscarMunicipios({
        termo,
        uf: ufFiltro,
        zonaCodigo: zonaFiltro,
        limite: 48,
      }),
    [termo, ufFiltro, zonaFiltro],
  );

  const listaExibida = temFiltro ? resultados : capitais;

  const jsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Dataset",
          name: "Zoneamento Bioclimático do Brasil (NBR 15220-3:2024) e Normais Climáticas INMET",
          description:
            "Compilação da EcomindsX com o zoneamento bioclimático oficial (ABNT NBR 15220-3:2024), climogramas mensais do INMET (Normais 1991–2020 e estações automáticas 2021–2025) e diretrizes construtivas para todos os 5.570 municípios brasileiros.",
          url: `${SITE_ORIGIN}/clima`,
          inLanguage: "pt-BR",
          keywords: [
            "zoneamento bioclimático",
            "NBR 15220-3:2024",
            "mapa bioclimático do Brasil",
            "climograma INMET",
            "conforto térmico",
            "arquitetura bioclimática",
          ],
          license: LICENCA_URL,
          isAccessibleForFree: true,
          creditText:
            "EcomindsX, com dados de INMET, LabEEE/UFSC e BR-DWGD (Xavier et al., 2022; Saldanha et al., doi:10.5281/zenodo.7824920)",
          isBasedOn: [
            "https://portal.inmet.gov.br/normais",
            "https://labeee.ufsc.br/zoneamento/",
            "https://doi.org/10.5281/zenodo.7824920",
          ],
          temporalCoverage: "1991/2025",
          spatialCoverage: {
            "@type": "Place",
            name: "Brasil",
            geo: { "@type": "GeoShape", box: "-33.75 -73.99 5.27 -28.84" },
          },
          creator: {
            "@type": "Organization",
            "@id": `${SITE_ORIGIN}/#organization`,
            name: "EcomindsX",
            url: SITE_ORIGIN,
            email: "pamella@ecomindsx.com.br",
            telephone: "+55-51-98015-3991",
          },
        },
        {
          "@type": "FAQPage",
          mainEntity: FAQ_ZONEAMENTO.map((item) => ({
            "@type": "Question",
            name: item.pergunta,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.resposta,
            },
          })),
        },
      ],
    }),
    [],
  );

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10 space-y-10">
        {/* Masthead Editorial */}
        <header className="border-b-2 border-[#18221F] pb-6 sm:pb-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] font-medium text-[#255841]">
                ABNT NBR 15220-3:2024 · Normais INMET 1991–2020 + INMET 2021–2025
              </p>
              <h1 className="mt-2 text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
                Mapa do Zoneamento Bioclimático Brasileiro e clima por cidade
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4A5853] sm:text-base">
                Consulte o mapa e o{" "}
                <strong className="font-semibold text-[#18221F]">
                  zoneamento bioclimático brasileiro (ABNT NBR 15220-3:2024)
                </strong>{" "}
                de qualquer um dos 5.570 municípios, com climograma mensal real do INMET, risco de
                condensação e mofo (ISO 13788), captação de chuva e estratégias construtivas.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#DCE2DD] pt-4 lg:border-t-0 lg:pt-0 text-sm">
              <div>
                <span className="block font-mono text-lg font-semibold text-[#18221F] tabular-nums">
                  {MUNICIPIOS_BRASIL.length.toLocaleString("pt-BR")}
                </span>
                <span className="text-xs text-[#55635D]">municípios</span>
              </div>
              <div className="h-7 w-px bg-[#DCE2DD]" />
              <div>
                <span className="block font-mono text-lg font-semibold text-[#255841] tabular-nums">
                  {ESTACOES_INMET.length}
                </span>
                <span className="text-xs text-[#55635D]">estações INMET</span>
              </div>
              <div className="h-7 w-px bg-[#DCE2DD]" />
              <div>
                <span className="block font-mono text-lg font-semibold text-[#18221F] tabular-nums">
                  12
                </span>
                <span className="text-xs text-[#55635D]">subzonas 2024</span>
              </div>
            </div>
          </div>
        </header>

        {/* Faixa de Busca Instantânea + Filtros em Areia Editorial */}
        <section
          aria-label="Buscar município e filtrar por estado ou subzona"
          className="rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-4 sm:p-6"
        >
          <div className="grid gap-2.5 md:grid-cols-[1fr_190px_220px]">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#55635D]" />
              <input
                type="search"
                value={termo}
                onChange={(e) => setTermo(e.target.value)}
                placeholder="Buscar cidade ou estado (ex: Curitiba, Gramado, Recife, SP...)"
                className="w-full rounded-xl border border-[#D4D2C7] bg-white py-3 pr-4 pl-10 text-sm text-[#18221F] placeholder:text-[#7A8883] focus:border-[#255841] focus:outline-none focus:ring-2 focus:ring-[#255841]/20"
              />
            </label>

            <select
              value={ufFiltro}
              onChange={(e) => setUfFiltro(e.target.value)}
              aria-label="Filtrar por estado"
              className="rounded-xl border border-[#D4D2C7] bg-white px-3.5 py-3 text-sm font-medium text-[#18221F] focus:border-[#255841] focus:outline-none focus:ring-2 focus:ring-[#255841]/20"
            >
              <option value="">Todos os estados</option>
              {UFS_ORDENADAS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf} — {NOMES_UFS[uf]}
                </option>
              ))}
            </select>

            <select
              value={zonaFiltro}
              onChange={(e) => setZonaFiltro(e.target.value)}
              aria-label="Filtrar por zona bioclimática"
              className="rounded-xl border border-[#D4D2C7] bg-white px-3.5 py-3 text-sm font-medium text-[#18221F] focus:border-[#255841] focus:outline-none focus:ring-2 focus:ring-[#255841]/20"
            >
              <option value="">Todas as 12 subzonas</option>
              {CODIGOS_ZONA_ORDENADOS.map((cod) => (
                <option key={cod} value={cod}>
                  Zona {cod} · {ZONAS_BIOCLIMATICAS[cod]?.nome ?? ""}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[11px] font-medium text-[#55635D]">
              Subzonas 2024:
            </span>
            {CODIGOS_ZONA_ORDENADOS.map((cod) => {
              const ativo = zonaFiltro === cod;
              return (
                <button
                  key={cod}
                  type="button"
                  onClick={() => setZonaFiltro(ativo ? "" : cod)}
                  className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                    ativo
                      ? "border-[#255841] bg-[#255841] text-white"
                      : "border-[#D4D2C7] bg-white text-[#4A5853] hover:border-[#255841] hover:text-[#18221F]"
                  }`}
                >
                  {cod}
                </button>
              );
            })}
            {temFiltro && (
              <button
                type="button"
                onClick={() => {
                  setTermo("");
                  setUfFiltro("");
                  setZonaFiltro("");
                }}
                className="ml-auto text-xs font-semibold text-[#255841] hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </section>

        {/* Quando NÃO há filtro ativo, o Mapa Interativo brilha logo abaixo da busca */}
        {!temFiltro && (
          <MapaZonasBrasil
            onFiltrarZona={(zona) => {
              setZonaFiltro(zona);
              setUfFiltro("");
              setTermo("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onFiltrarUf={(uf) => {
              setUfFiltro(uf);
              setZonaFiltro("");
              setTermo("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {/* Grade de Resultados / 27 Capitais */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#DCE2DD] pb-3">
            <div>
              <p className="font-mono text-[11px] font-medium text-[#255841]">
                {temFiltro ? "Resultados filtrados" : "27 capitais brasileiras"}
              </p>
              <h2 className="mt-0.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                {temFiltro
                  ? `${listaExibida.length} município(s) encontrado(s)`
                  : "Clima real e zoneamento por capital"}
              </h2>
            </div>
            {temFiltro && listaExibida.length === 48 && (
              <span className="text-xs text-[#55635D]">
                Mostrando os 48 primeiros · refine pelo nome ou UF
              </span>
            )}
          </div>

          {listaExibida.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE2DD] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#18221F]">
                Nenhum município encontrado com esses filtros.
              </p>
              <p className="mt-1 text-xs text-[#55635D]">
                Tente buscar apenas pelo nome da cidade (sem acento ou pontuação).
              </p>
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {listaExibida.map((m) => {
                const est = obterEstacaoDoMunicipio(m);
                const zona = ZONAS_BIOCLIMATICAS[m.zonaCodigo];
                return (
                  <Link
                    key={m.slug}
                    to="/clima/$slug"
                    params={{ slug: m.slug }}
                    className="group flex flex-col justify-between rounded-2xl border border-[#DCE2DD] bg-white p-4 transition-colors hover:border-[#255841]/60"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-[#55635D]">
                            <MapPin className="size-3 text-[#255841]" />
                            {m.uf} · {NOMES_UFS[m.uf]}
                          </span>
                          <h3 className="mt-0.5 truncate text-display text-lg font-medium text-[#18221F] group-hover:text-[#255841] transition-colors">
                            {m.nome}
                          </h3>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold ${corBadgeZona(m.zonaNumero)}`}
                        >
                          Zona {m.zonaCodigo}
                        </span>
                      </div>

                      {zona && (
                        <p className="mt-1 line-clamp-1 text-xs text-[#55635D]">{zona.nome}</p>
                      )}

                      <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-[#ECEFE9] bg-[#F8F9F6] p-2.5 text-center">
                        <div>
                          <span className="flex items-center justify-center gap-0.5 font-mono text-[9.5px] text-[#55635D]">
                            <Thermometer className="size-2.5 text-[#A84432]" /> Média
                          </span>
                          <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#18221F] tabular-nums">
                            {formatarTempC(m.tempMediaAnual)}
                          </strong>
                        </div>
                        <div>
                          <span className="flex items-center justify-center gap-0.5 font-mono text-[9.5px] text-[#55635D]">
                            <Sun className="size-2.5 text-[#C58B2B]" /> Sol/dia
                          </span>
                          <strong
                            className="mt-0.5 block font-mono text-xs font-semibold text-[#18221F] tabular-nums"
                            title="Irradiação global horizontal média diária (LabEEE/UFSC)"
                          >
                            {formatarRadiacaoDiaria(m.radiacaoDiariaWhM2, "kWh/m²")}
                          </strong>
                        </div>
                        <div>
                          <span className="flex items-center justify-center gap-0.5 font-mono text-[9.5px] text-[#55635D]">
                            <CloudRain className="size-2.5 text-[#2E5A72]" /> Chuva
                          </span>
                          <strong className="mt-0.5 block font-mono text-xs font-semibold text-[#18221F] tabular-nums">
                            {formatarChuvaAnual(est)} mm
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[#ECEFE9] pt-2.5 text-xs font-semibold text-[#255841]">
                      <span className="truncate font-mono text-[10.5px] font-normal text-[#55635D]">
                        INMET {est.normal9120?.temperatura ? est.normal9120.codigo : est.codigoWmo}{" "}
                        ·{" "}
                        {formatarDistanciaKm(
                          est.normal9120?.temperatura
                            ? calcularDistanciaCoordenadasKm(
                                m.latitude,
                                m.longitude,
                                est.normal9120.latitude ?? est.latitude,
                                est.normal9120.longitude ?? est.longitude,
                              )
                            : m.distanciaEstacaoKm,
                          "local",
                        )}
                        {distanciaDasTemperaturasKm(est, m.distanciaEstacaoKm) >=
                          LIMITE_ESTACAO_DISTANTE_KM && (
                          <span
                            className="ml-1 text-amber-700"
                            title="Estação distante: dados de referência regional"
                          >
                            · regional
                          </span>
                        )}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1">
                        Ver climograma
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Quando há filtro ativo, o Mapa fica logo abaixo dos resultados filtrados */}
        {temFiltro && (
          <MapaZonasBrasil
            onFiltrarZona={(zona) => {
              setZonaFiltro(zona);
              setUfFiltro("");
              setTermo("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onFiltrarUf={(uf) => {
              setUfFiltro(uf);
              setZonaFiltro("");
              setTermo("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {/* Tabela Comparativa das Zonas Bioclimáticas (ZB 1 a 6) */}
        <TabelaComparativaZonas />

        {/* Índice Navegável SEO: 27 Estados + 12 Subzonas Bioclimáticas */}
        <section
          aria-label="Índice por estado e subzona bioclimática"
          className="rounded-2xl border border-[#DCE2DD] bg-white p-6 sm:p-7 space-y-6"
        >
          <div className="space-y-2.5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#255841]">
              Explorar por Subzona Bioclimática (ABNT NBR 15220-3:2024)
            </h2>
            <div className="flex flex-wrap gap-2">
              {CODIGOS_ZONA_ORDENADOS.map((cod) => {
                const zNum = Number(cod.slice(0, 1)) || 1;
                const zInfo = ZONAS_BIOCLIMATICAS[cod];
                return (
                  <Link
                    key={cod}
                    to="/clima/zona/$codigo"
                    params={{ codigo: cod.toLowerCase() }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85 ${corBadgeZona(zNum)}`}
                  >
                    <span className="font-mono">Zona {cod}</span>
                    {zInfo?.nome && (
                      <span className="hidden font-normal opacity-80 sm:inline">
                        · {zInfo.nome}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[#ECEFE9] pt-5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#255841]">
              Explorar todos os 5.570 municípios por Estado (27 UFs)
            </h2>
            <div className="flex flex-wrap gap-2">
              {UFS_ORDENADAS.map((uf) => (
                <Link
                  key={uf}
                  to="/clima/estado/$uf"
                  params={{ uf: uf.toLowerCase() }}
                  className="rounded-full border border-[#DCE2DD] bg-[#F8F9F6] px-3 py-1.5 text-xs font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
                >
                  {NOMES_UFS[uf]} ({uf})
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Links em HTML para as capitais e as 50 maiores cidades, por estado */}
        <section
          aria-labelledby="cidades-por-estado-titulo"
          className="border-t border-[#DCE2DD] pt-8 space-y-6"
        >
          <div>
            <h2
              id="cidades-por-estado-titulo"
              className="text-display text-2xl font-medium text-[#18221F] sm:text-3xl"
            >
              Zona bioclimática das capitais e maiores cidades
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5853]">
              As 27 capitais e os 50 municípios mais populosos fora delas (IBGE, Censo 2022). Para
              ver todos os municípios, abra a página do estado.
            </p>
          </div>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {CIDADES_POR_ESTADO.map(({ uf, cidades }) => (
              <div key={uf} className="border-t border-[#DCE2DD] pt-3">
                <h3 className="text-sm font-semibold text-[#18221F]">
                  <Link
                    to="/clima/estado/$uf"
                    params={{ uf: uf.toLowerCase() }}
                    className="hover:text-[#255841] hover:underline"
                  >
                    {NOMES_UFS[uf]}
                  </Link>
                </h3>
                <ul className="mt-1.5 text-sm text-[#4A5853]">
                  {cidades.map((m) => (
                    <li key={m.slug}>
                      <Link
                        to="/clima/$slug"
                        params={{ slug: m.slug }}
                        className="flex items-baseline justify-between gap-3 py-1 hover:text-[#255841] hover:underline"
                      >
                        <span>{m.nome}</span>
                        <span className="shrink-0 font-mono text-xs text-[#55635D]">
                          Zona {m.zonaCodigo}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ Editorial para Busca Orgânica (Zoneamento Bioclimático / NBR 15220) */}
        <section
          aria-labelledby="faq-zoneamento-titulo"
          className="border-t border-[#DCE2DD] pt-8 space-y-6"
        >
          <div>
            <p className="font-mono text-[11px] font-medium text-[#255841]">
              Guia rápido · Arquitetura bioclimática e conforto térmico
            </p>
            <h2
              id="faq-zoneamento-titulo"
              className="mt-1 text-display text-2xl font-medium text-[#18221F] sm:text-3xl"
            >
              Perguntas frequentes sobre o Zoneamento Bioclimático
            </h2>
          </div>

          <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
            {FAQ_ZONEAMENTO.map((item) => (
              <div key={item.pergunta} className="border-t border-[#DCE2DD] pt-4">
                <h3 className="text-base font-semibold leading-snug text-[#18221F]">
                  {item.pergunta}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5853]">{item.resposta}</p>
              </div>
            ))}
          </div>
        </section>

        <GuiasRelacionados />

        {/* Crédito exigido pela licença dos dados */}
        <section
          aria-label="Fontes e licença dos dados"
          className="border-t border-[#DCE2DD] pt-5 text-xs leading-relaxed text-[#55635D]"
        >
          <p>
            <strong className="font-semibold text-[#18221F]">Fontes e licença.</strong> Compilação
            da EcomindsX sob{" "}
            <a href={LICENCA_URL} rel="license noopener" target="_blank" className="underline">
              CC BY 4.0
            </a>
            : pode ser reutilizada com crédito à EcomindsX e às fontes. Clima: INMET (Normais
            1991–2020 e estações automáticas 2021–2025). Zona e médias anuais dos municípios:
            LabEEE/UFSC. Chuva onde não há normal do INMET: BR-DWGD (Xavier et al., 2022), com
            médias municipais de{" "}
            <a
              href="https://doi.org/10.5281/zenodo.7824920"
              rel="noopener"
              target="_blank"
              className="underline"
            >
              Saldanha et al.
            </a>
            , também CC BY 4.0. A licença não cobre os dados originais do INMET e do LabEEE nem o
            texto da ABNT NBR 15220-3.
          </p>
        </section>

        {/* Ponte Editorial Macro (Cidade) → Micro (Endereço 3D) */}
        <section className="rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium text-[#255841]">
                Da escala da cidade para o seu endereço exato
              </p>
              <h2 className="mt-1.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                Precisa do diagnóstico solar 3D de um lote ou fachada específica?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5853]">
                O clima da cidade é o ponto de partida. No imóvel real, a orientação da fachada, o
                andar e a sombra dos prédios vizinhos (medida por satélite 3D/DSM) definem o
                conforto térmico e o dimensionamento exato de brises e envoltória.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <a
                href={buildWhatsAppUrl(
                  "Olá! Estava explorando o Zoneamento Bioclimático (NBR 15220-3:2024) no Vector-X e gostaria de saber mais sobre o Estudo Solar 3D para o meu projeto.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#1FA855] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#178A44]"
              >
                <WhatsAppIcon className="size-4 shrink-0" />
                <span>Falar no WhatsApp</span>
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
                  <span>Explorar laboratórios</span>
                  <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

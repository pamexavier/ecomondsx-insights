import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CloudRain,
  Compass,
  MapPin,
  Search,
  Sparkles,
  Sun,
  Thermometer,
} from "lucide-react";
import { InstitutionalLayout } from "@/components/InstitutionalLayout";
import { MapaZonasBrasil, TabelaComparativaZonas } from "@/components/clima/MapaZonasBrasil";
import {
  buscarMunicipios,
  CODIGOS_ZONA_ORDENADOS,
  corBadgeZona,
  ESTACOES_INMET,
  listarCapitais,
  MUNICIPIOS_BRASIL,
  NOMES_UFS,
  obterEstacaoDoMunicipio,
  ZONAS_BIOCLIMATICAS,
} from "@/lib/climaBrasil";
import { LIBERAR_ANALISES } from "@/lib/flags";

const UFS_ORDENADAS = Object.keys(NOMES_UFS).sort();

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

const FAQ_ZONEAMENTO = [
  {
    pergunta: "O que é o Zoneamento Bioclimático Brasileiro (ABNT NBR 15220-3:2024)?",
    resposta:
      "É a classificação climática oficial do território brasileiro usada em arquitetura bioclimática, engenharia e desempenho térmico de edificações (NBR 15575). A revisão NBR 15220-3:2024 atualizou o mapa bioclimático do Brasil para 6 zonas principais divididas em 12 subzonas (1M, 1R, 2M, 2R, 3A, 3B, 4A, 4B, 5A, 5B, 6A e 6B), indicando diretrizes construtivas como ventilação cruzada, sombreamento, inércia térmica e aquecimento solar passivo.",
  },
  {
    pergunta: "Como descobrir qual é a Zona Bioclimática da minha cidade?",
    resposta:
      "Basta digitar o nome do município ou selecionar o estado na barra de busca acima. A página exibe instantaneamente a classificação oficial pela NBR 15220-3:2024, o climograma mensal real da estação INMET mais próxima (série 2021–2025), a radiação solar média, o volume anual de chuvas e as recomendações de projeto para conforto térmico.",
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
      {
        title:
          "Zoneamento Bioclimático do Brasil (NBR 15220-3:2024) e Clima por Cidade | Vector-X EcomindsX",
      },
      {
        name: "description",
        content:
          "Consulte gratuitamente o zoneamento bioclimático brasileiro (ABNT NBR 15220-3:2024), mapa bioclimático, climograma real de 12 meses (INMET 2021–2025), conforto térmico, risco de mofo e diretrizes construtivas para todos os 5.570 municípios do Brasil.",
      },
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
        content:
          "Zoneamento Bioclimático do Brasil · 5.570 Municípios (NBR 15220-3:2024 & INMET)",
      },
      {
        property: "og:description",
        content:
          "Mapa interativo do zoneamento bioclimático NBR 15220-3:2024, climograma mensal real do INMET, captação de chuva e estratégias passivas para cada cidade brasileira.",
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
            "Base interativa com o zoneamento bioclimático oficial (ABNT NBR 15220-3:2024), climogramas mensais reais do INMET (2021–2025) e diretrizes construtivas para todos os 5.570 municípios brasileiros.",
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
          creator: {
            "@type": "Organization",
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
    <InstitutionalLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="mx-auto max-w-6xl space-y-8 py-8 sm:py-12">
        {/* Hero Editorial */}
        <div className="rounded-3xl border border-[#DCE4DF] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF] p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3A7D5E]/25 bg-[#EBF3EE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
                <Compass className="size-3.5 text-[#3A7D5E]" />
                Zoneamento Bioclimático · NBR 15220-3:2024 + INMET
              </span>
              <h1 className="mt-3 text-display text-3xl font-semibold leading-[1.12] text-[#18221F] sm:text-4xl">
                Zoneamento Bioclimático e clima real dos 5.570 municípios do Brasil
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#52605B] sm:text-base">
                Consulte o mapa e o{" "}
                <strong className="text-[#18221F]">
                  zoneamento bioclimático brasileiro (ABNT NBR 15220-3:2024)
                </strong>{" "}
                de qualquer cidade, com{" "}
                <strong className="text-[#18221F]">climograma mensal real (INMET 2021–2025)</strong>,
                risco de condensação/mofo (ISO 13788), potencial de captação de chuva e estratégias
                de arquitetura bioclimática e conforto térmico.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 lg:min-w-[330px]">
              {[
                { v: MUNICIPIOS_BRASIL.length.toLocaleString("pt-BR"), l: "Municípios" },
                { v: String(ESTACOES_INMET.length), l: "Estações INMET" },
                { v: "12", l: "Subzonas 2024" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="rounded-2xl border border-[#DCE4DF] bg-white/90 p-3 text-center"
                >
                  <span className="block font-mono text-lg font-black text-[#255841] tabular-nums">
                    {s.v}
                  </span>
                  <span className="mt-0.5 block text-[10px] font-medium text-[#52605B]">{s.l}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Barra de Busca Instantânea + Filtro por UF e Zona */}
          <div className="mt-6 grid gap-2.5 md:grid-cols-[1fr_180px_210px]">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#6B7570]" />
              <input
                type="search"
                value={termo}
                onChange={(e) => setTermo(e.target.value)}
                placeholder="Buscar cidade ou estado (ex: Curitiba, Gramado, Recife, SP...)"
                className="w-full rounded-xl border border-[#CFDAD1] bg-white py-3 pr-4 pl-10 text-sm text-[#18221F] placeholder:text-[#7A8883] focus:border-[#3A7D5E] focus:outline-none focus:ring-2 focus:ring-[#3A7D5E]/20"
              />
            </label>

            <select
              value={ufFiltro}
              onChange={(e) => setUfFiltro(e.target.value)}
              aria-label="Filtrar por estado"
              className="rounded-xl border border-[#CFDAD1] bg-white px-3.5 py-3 text-sm font-medium text-[#18221F] focus:border-[#3A7D5E] focus:outline-none focus:ring-2 focus:ring-[#3A7D5E]/20"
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
              className="rounded-xl border border-[#CFDAD1] bg-white px-3.5 py-3 text-sm font-medium text-[#18221F] focus:border-[#3A7D5E] focus:outline-none focus:ring-2 focus:ring-[#3A7D5E]/20"
            >
              <option value="">Todas as 12 subzonas</option>
              {CODIGOS_ZONA_ORDENADOS.map((cod) => (
                <option key={cod} value={cod}>
                  Zona {cod} · {ZONAS_BIOCLIMATICAS[cod]?.nome ?? ""}
                </option>
              ))}
            </select>
          </div>

          {/* Atalhos rápidos por Subzona */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#6B7570]">
              Subzonas 2024:
            </span>
            {CODIGOS_ZONA_ORDENADOS.map((cod) => {
              const ativo = zonaFiltro === cod;
              return (
                <button
                  key={cod}
                  type="button"
                  onClick={() => setZonaFiltro(ativo ? "" : cod)}
                  className={`rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-bold transition-all cursor-pointer ${
                    ativo
                      ? "border-[#255841] bg-[#255841] text-white shadow-2xs"
                      : "border-[#DCE4DF] bg-white text-[#52605B] hover:border-[#3A7D5E]"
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
                className="ml-auto text-xs font-bold text-[#255841] hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        {/* Quando NÃO há filtro ativo, o Mapa Interativo brilha logo abaixo da busca! */}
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
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
                {temFiltro ? "Resultados da busca" : "27 Capitais Brasileiras em destaque"}
              </span>
              <h2 className="mt-0.5 text-display text-xl font-semibold text-[#18221F] sm:text-2xl">
                {temFiltro
                  ? `${listaExibida.length} município(s) encontrado(s)`
                  : "Explore o clima real e o zoneamento por capital"}
              </h2>
            </div>
            {temFiltro && listaExibida.length === 48 && (
              <span className="text-xs text-[#6B7570]">
                Mostrando os 48 primeiros · refine pelo nome ou UF
              </span>
            )}
          </div>

          {listaExibida.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-8 text-center">
              <p className="text-sm font-bold text-[#18221F]">
                Nenhum município encontrado com esses filtros.
              </p>
              <p className="mt-1 text-xs text-[#52605B]">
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
                    className="group flex flex-col justify-between rounded-2xl border border-[#DCE4DF] bg-white p-4 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#3A7D5E]/60 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                            <MapPin className="size-3 text-[#3A7D5E]" />
                            {m.uf} · {NOMES_UFS[m.uf]}
                          </span>
                          <h3 className="mt-0.5 truncate text-base font-extrabold text-[#18221F] group-hover:text-[#255841] transition-colors">
                            {m.nome}
                          </h3>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold ${corBadgeZona(m.zonaNumero)}`}
                        >
                          Zona {m.zonaCodigo}
                        </span>
                      </div>

                      {zona && (
                        <p className="mt-1.5 line-clamp-1 text-xs text-[#52605B]">{zona.nome}</p>
                      )}

                      <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-[#EEF3F0] bg-[#F7FAF8] p-2.5 text-center">
                        <div>
                          <span className="flex items-center justify-center gap-0.5 font-mono text-[9px] uppercase text-[#6B7570]">
                            <Thermometer className="size-2.5 text-rose-500" /> Média
                          </span>
                          <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F] tabular-nums">
                            {m.tempMediaAnual != null
                              ? `${m.tempMediaAnual.toFixed(1).replace(".", ",")}°C`
                              : "—"}
                          </strong>
                        </div>
                        <div>
                          <span className="flex items-center justify-center gap-0.5 font-mono text-[9px] uppercase text-[#6B7570]">
                            <Sun className="size-2.5 text-amber-500" /> Sol
                          </span>
                          <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F] tabular-nums">
                            {m.radiacaoMediaWm2 != null ? `${Math.round(m.radiacaoMediaWm2)} W` : "—"}
                          </strong>
                        </div>
                        <div>
                          <span className="flex items-center justify-center gap-0.5 font-mono text-[9px] uppercase text-[#6B7570]">
                            <CloudRain className="size-2.5 text-sky-600" /> Chuva
                          </span>
                          <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F] tabular-nums">
                            {est.chuvaAnualMm.toLocaleString("pt-BR")} mm
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[#EEF3F0] pt-2.5 text-[11px] font-bold text-[#255841]">
                      <span className="truncate font-mono text-[10px] font-medium text-[#6B7570]">
                        INMET {est.codigoWmo} ·{" "}
                        {m.distanciaEstacaoKm < 1
                          ? "local"
                          : `${Math.round(m.distanciaEstacaoKm)} km`}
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
        </div>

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

        {/* FAQ Editorial para Busca Orgânica (Zoneamento Bioclimático / NBR 15220) */}
        <section
          aria-labelledby="faq-zoneamento-titulo"
          className="rounded-3xl border border-[#DCE4DF] bg-white p-6 sm:p-8 shadow-xs space-y-5"
        >
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
              Guia Rápido · Arquitetura Bioclimática & Conforto Térmico
            </span>
            <h2
              id="faq-zoneamento-titulo"
              className="mt-1 text-display text-xl font-semibold text-[#18221F] sm:text-2xl"
            >
              Perguntas frequentes sobre o Zoneamento Bioclimático Brasileiro
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {FAQ_ZONEAMENTO.map((item) => (
              <div
                key={item.pergunta}
                className="rounded-2xl border border-[#EEF3F0] bg-[#F7FAF8] p-4 sm:p-5"
              >
                <h3 className="text-sm font-bold leading-snug text-[#18221F]">
                  {item.pergunta}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#52605B] sm:text-[13px]">
                  {item.resposta}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Banner Ponte Macro (Cidade) → Micro (Endereço 3D) */}
        <div className="rounded-3xl border border-[#3A7D5E]/30 bg-gradient-to-r from-[#18221F] via-[#1F342B] to-[#255841] p-6 sm:p-8 text-white shadow-sm">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200">
                <Sparkles className="size-3.5 text-amber-300" />
                Da escala da cidade para o seu imóvel exato
              </span>
              <h2 className="mt-2 text-display text-2xl font-semibold text-white sm:text-3xl">
                Precisa do diagnóstico solar 3D de um endereço ou fachada específica?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-emerald-100/90">
                O clima da cidade é o ponto de partida. No imóvel real, a orientação da fachada, o
                andar e a sombra dos prédios vizinhos (medida por satélite 3D/DSM) definem o conforto
                térmico e o dimensionamento exato de brises e envoltória.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              {LIBERAR_ANALISES ? (
                <Link
                  to="/wellness-analise-solar"
                  search={{} as any}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-[#18221F] shadow-sm transition-transform hover:scale-[1.02]"
                >
                  <span>Gerar Diagnóstico do meu endereço</span>
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <Link
                  to="/educativo"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-[#18221F] shadow-sm transition-transform hover:scale-[1.02]"
                >
                  <span>Explorar Laboratório Educativo</span>
                  <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    </InstitutionalLayout>
  );
}

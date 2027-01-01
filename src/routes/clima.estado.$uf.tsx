import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Compass, MapPin, Search, Sun } from "lucide-react";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";
import { GuiasRelacionados } from "@/components/clima/GuiasRelacionados";
import {
  CODIGOS_ZONA_ORDENADOS,
  corBadgeZona,
  doEstado,
  MUNICIPIOS_BRASIL,
  noEstado,
  NOMES_UFS,
  normalizarTexto,
  ZONAS_BIOCLIMATICAS,
} from "@/lib/climaBrasil";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";
/** No celular a lista abre curta; os links continuam todos na página para o Google. */
const CIDADES_NO_CELULAR = 30;
const UFS_ORDENADAS = Object.keys(NOMES_UFS).sort();

function listarMunicipiosDoEstado(ufUpper: string) {
  return MUNICIPIOS_BRASIL.filter((m) => m.uf === ufUpper);
}

export const Route = createFileRoute("/clima/estado/$uf")({
  // Import dinâmico: os dados das 5.570 cidades não podem ir no pacote de todas as páginas.
  loader: async ({ params }) => {
    const clima = await import("@/lib/climaBrasil");
    const ufUpper = params.uf.toUpperCase();
    const nomeEstado = clima.NOMES_UFS[ufUpper];
    if (!nomeEstado) throw notFound();
    const cidades = clima.MUNICIPIOS_BRASIL.filter((m) => m.uf === ufUpper);
    const presentes = new Set(cidades.map((c) => c.zonaCodigo));
    return {
      ufUpper,
      nomeEstado,
      doEstado: clima.doEstado(ufUpper),
      totalCidades: cidades.length,
      zonas: clima.CODIGOS_ZONA_ORDENADOS.filter((z) => presentes.has(z)).join(", "),
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Estado não encontrado · Zoneamento Bioclimático | Vector-X EcomindsX" },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }
    const { ufUpper, nomeEstado, doEstado: doNome, totalCidades, zonas } = loaderData;
    const canonicalUrl = `${SITE_ORIGIN}/clima/estado/${ufUpper.toLowerCase()}`;
    const umaCidade = totalCidades === 1;
    const title = umaCidade
      ? `Zona bioclimática ${doNome} (${ufUpper}) pela NBR 15220-3`
      : `Zonas bioclimáticas ${doNome} (${ufUpper}) por município`;
    const description = umaCidade
      ? `A zona bioclimática ${doNome} é a ${zonas}, pela NBR 15220-3:2024. Veja as diretrizes de projeto e abra o climograma.`
      : `Veja a zona bioclimática dos ${totalCidades} municípios ${doNome} (${zonas}), pela NBR 15220-3:2024, e abra o climograma de cada cidade.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        {
          name: "keywords",
          content: `zoneamento bioclimático ${nomeEstado}, zona bioclimática ${ufUpper}, NBR 15220 ${nomeEstado}, clima ${nomeEstado}, municípios ${ufUpper} NBR 15220-3:2024, arquitetura bioclimática ${nomeEstado}`,
        },
        { property: "og:url", content: canonicalUrl },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: EstadoClimaPage,
  // Responde 404 ao Google; a própria página mostra o aviso de "não encontrado".
  notFoundComponent: EstadoNaoEncontrado,
});

function EstadoNaoEncontrado() {
  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <section className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="text-display text-2xl font-medium">Estado não encontrado</h1>
        <p className="text-sm text-[#4A5853]">
          Selecione um dos 27 estados brasileiros no Explorador Climático.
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

function EstadoClimaPage() {
  const { uf } = Route.useParams();
  const ufUpper = uf.toUpperCase();
  const nomeEstado = NOMES_UFS[ufUpper];
  const [busca, setBusca] = useState("");
  const [verTodas, setVerTodas] = useState(false);
  const [zonaFiltro, setZonaFiltro] = useState("");

  const cidades = useMemo(
    () => (nomeEstado ? listarMunicipiosDoEstado(ufUpper) : []),
    [nomeEstado, ufUpper],
  );

  const contagemPorZona = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const c of cidades) {
      mapa.set(c.zonaCodigo, (mapa.get(c.zonaCodigo) ?? 0) + 1);
    }
    return Array.from(mapa.entries()).sort(
      (a, b) =>
        CODIGOS_ZONA_ORDENADOS.indexOf(a[0] as (typeof CODIGOS_ZONA_ORDENADOS)[number]) -
        CODIGOS_ZONA_ORDENADOS.indexOf(b[0] as (typeof CODIGOS_ZONA_ORDENADOS)[number]),
    );
  }, [cidades]);

  const cidadesFiltradas = useMemo(() => {
    const termo = normalizarTexto(busca);
    return cidades.filter((c) => {
      if (zonaFiltro && c.zonaCodigo !== zonaFiltro) return false;
      if (termo && !normalizarTexto(c.nome).includes(termo)) return false;
      return true;
    });
  }, [cidades, busca, zonaFiltro]);

  if (!nomeEstado) return <EstadoNaoEncontrado />;

  const capital = cidades.find((c) => c.isCapital);
  const canonicalUrl = `${SITE_ORIGIN}/clima/estado/${ufUpper.toLowerCase()}`;
  const zonasListaTexto = contagemPorZona.map(([z, n]) => `Zona ${z} (${n} municípios)`).join(", ");
  const whatsappUrl = buildWhatsAppUrl(
    `Olá! Estava consultando o zoneamento bioclimático de ${nomeEstado} (${ufUpper}) no site Vector-X e gostaria de saber mais sobre o Estudo Solar 3D para um projeto.`,
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_ORIGIN}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Zoneamento Bioclimático (Clima Brasil)",
            item: `${SITE_ORIGIN}/clima`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${nomeEstado} (${ufUpper})`,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `Quais são as Zonas Bioclimáticas de ${nomeEstado} (${ufUpper}) pela NBR 15220-3:2024?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `${nomeEstado} (${ufUpper}) possui ${cidades.length} municípios distribuídos nas seguintes subzonas da ABNT NBR 15220-3:2024: ${zonasListaTexto}.`,
            },
          },
          ...(capital
            ? [
                {
                  "@type": "Question",
                  name: `Qual é a Zona Bioclimática de ${capital.nome} (${ufUpper})?`,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: `${capital.nome}, capital de ${nomeEstado}, pertence à Zona Bioclimática ${capital.zonaCodigo} (${ZONAS_BIOCLIMATICAS[capital.zonaCodigo]?.nome ?? "ABNT NBR 15220-3:2024"}).`,
                  },
                },
              ]
            : []),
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

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10 space-y-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Navegação estrutural"
          className="flex flex-wrap items-center gap-2 text-xs text-[#55635D]"
        >
          <Link to="/clima" className="hover:text-[#255841] font-medium">
            Clima Brasil
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#18221F]">
            {nomeEstado} ({ufUpper})
          </span>
        </nav>

        {/* Masthead */}
        <header className="border-b-2 border-[#18221F] pb-6 sm:pb-8 space-y-4">
          <p className="font-mono text-[11px] font-medium text-[#255841]">
            ABNT NBR 15220-3:2024 · {cidades.length}{" "}
            {cidades.length === 1 ? "município" : "municípios"}
          </p>
          <h1 className="text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
            {cidades.length === 1 ? "Zona bioclimática" : "Zonas bioclimáticas"} {doEstado(ufUpper)}{" "}
            ({ufUpper})
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[#4A5853] sm:text-base">
            Consulte a classificação oficial da{" "}
            <strong className="font-semibold text-[#18221F]">ABNT NBR 15220-3:2024</strong>,
            climograma real do INMET, risco de mofo e diretrizes construtivas de cada município{" "}
            {doEstado(ufUpper)}.
            {capital && (
              <>
                {" "}
                A capital{" "}
                <Link
                  to="/clima/$slug"
                  params={{ slug: capital.slug }}
                  className="font-semibold text-[#255841] underline decoration-[#255841]/40 underline-offset-2 hover:decoration-[#255841]"
                >
                  {capital.nome}
                </Link>{" "}
                está classificada na <strong>Zona {capital.zonaCodigo}</strong>.
              </>
            )}
          </p>
        </header>

        {/* Distribuição por Subzona no Estado */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#255841]">
              Subzonas bioclimáticas presentes {noEstado(ufUpper)}
            </h2>
            {zonaFiltro && (
              <button
                type="button"
                onClick={() => setZonaFiltro("")}
                className="text-xs font-medium text-[#255841] hover:underline"
              >
                Limpar filtro de zona
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {contagemPorZona.map(([codigo, qtd]) => {
              const zInfo = ZONAS_BIOCLIMATICAS[codigo];
              const zNum = Number(codigo.slice(0, 1)) || 1;
              const ativa = zonaFiltro === codigo;
              return (
                <div
                  key={codigo}
                  className={`rounded-xl border bg-white p-4 transition-colors ${
                    ativa ? "border-[#255841] ring-1 ring-[#255841]" : "border-[#DCE2DD]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${corBadgeZona(zNum)}`}
                    >
                      <Compass className="size-3" />
                      Zona {codigo}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#18221F] tabular-nums">
                      {qtd} {qtd === 1 ? "município" : "municípios"}
                    </span>
                  </div>
                  {zInfo?.nome && (
                    <p className="mt-2 text-xs font-medium text-[#4A5853]">{zInfo.nome}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between border-t border-[#ECEFE9] pt-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setZonaFiltro(ativa ? "" : codigo)}
                      className="font-medium text-[#55635D] hover:text-[#255841]"
                    >
                      {ativa ? "Mostrando só esta zona" : "Filtrar lista abaixo"}
                    </button>
                    <Link
                      to="/clima/zona/$codigo"
                      params={{ codigo: codigo.toLowerCase() }}
                      className="inline-flex items-center gap-1 font-semibold text-[#255841] hover:underline"
                    >
                      Ver diretrizes
                      <ArrowRight className="size-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Lista completa de municípios (links HTML reais para indexação pelo Google) */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-display text-2xl font-medium text-[#18221F]">
                Todos os municípios {doEstado(ufUpper)} ({cidadesFiltradas.length})
              </h2>
              <p className="text-xs text-[#55635D]">
                Clique em qualquer cidade para abrir o climograma INMET, a zona da NBR 15220-3:2024
                e as diretrizes de projeto.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#55635D]" />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={`Filtrar cidade em ${ufUpper}...`}
                className="w-full rounded-xl border border-[#DCE2DD] bg-white py-2 pl-9 pr-3 text-sm text-[#18221F] placeholder:text-[#7A8782] focus:border-[#255841] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {cidadesFiltradas.map((c, indice) => (
              <Link
                key={c.slug}
                to="/clima/$slug"
                params={{ slug: c.slug }}
                className={`group items-center justify-between gap-2 rounded-xl border border-[#DCE2DD] bg-white px-3.5 py-2.5 text-sm transition-colors hover:border-[#255841] ${
                  !verTodas && indice >= CIDADES_NO_CELULAR ? "hidden sm:flex" : "flex"
                }`}
              >
                <span className="truncate font-medium text-[#18221F] group-hover:text-[#255841]">
                  {c.nome}
                  {c.isCapital ? " ★" : ""}
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${corBadgeZona(c.zonaNumero)}`}
                >
                  {c.zonaCodigo}
                </span>
              </Link>
            ))}
          </div>
          {!verTodas && cidadesFiltradas.length > CIDADES_NO_CELULAR && (
            <button
              type="button"
              onClick={() => setVerTodas(true)}
              className="w-full rounded-xl border border-[#255841]/40 bg-white px-4 py-3 text-sm font-semibold text-[#255841] transition-colors hover:border-[#255841] sm:hidden"
            >
              Ver todas as {cidadesFiltradas.length} cidades
            </button>
          )}
        </section>

        {/* CTA WhatsApp / Estudo Solar 3D */}
        <section className="rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#255841]">
                <Sun className="size-3.5" />
                Projetando ou construindo {noEstado(ufUpper)}?
              </p>
              <h2 className="mt-1.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                Leve o diagnóstico solar 3D e o relatório bioclimático para o seu terreno
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5853]">
                Além da zona bioclimática do município, analisamos a orientação solar real da
                fachada, a sombra dos prédios vizinhos via satélite DSM e entregamos recomendações
                de conforto térmico e valorização imobiliária.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#1FA855] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#178A44]"
              >
                <WhatsAppIcon className="size-4 shrink-0" />
                <span>Falar no WhatsApp</span>
              </a>
              <Link
                to="/clima"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C6BC] bg-white px-4 py-3 text-sm font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                <span>Ver mapa do Brasil</span>
              </Link>
            </div>
          </div>
        </section>

        <GuiasRelacionados />

        {/* Cross-linking para outros estados */}
        <section className="space-y-3 border-t border-[#DCE2DD] pt-6">
          <h2 className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#255841]">
            <MapPin className="size-3.5" />
            Outros estados do Brasil (Zoneamento NBR 15220-3:2024)
          </h2>
          <div className="flex flex-wrap gap-2">
            {UFS_ORDENADAS.filter((u) => u !== ufUpper).map((u) => (
              <Link
                key={u}
                to="/clima/estado/$uf"
                params={{ uf: u.toLowerCase() }}
                className="rounded-full border border-[#DCE2DD] bg-white px-3 py-1.5 text-xs font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                {NOMES_UFS[u]} ({u})
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

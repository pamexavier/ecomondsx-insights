import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Search,
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";
import { GuiasRelacionados } from "@/components/clima/GuiasRelacionados";
import {
  AVISO_ZONA,
  CODIGOS_ZONA_ORDENADOS,
  corBadgeZona,
  formatarNumeroBr,
  formatarTempC,
  MUNICIPIOS_BRASIL,
  NOMES_UFS,
  normalizarTexto,
  obterDiretrizesDaSubzona,
  ZONAS_BIOCLIMATICAS,
} from "@/lib/climaBrasil";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";
/** No celular a lista abre curta; os links continuam todos na página para o Google. */
const CIDADES_NO_CELULAR = 30;

function listarMunicipiosDaZona(codigoUpper: string) {
  return MUNICIPIOS_BRASIL.filter((m) => m.zonaCodigo === codigoUpper);
}

export const Route = createFileRoute("/clima/zona/$codigo")({
  // Import dinâmico: os dados das 5.570 cidades não podem ir no pacote de todas as páginas.
  loader: async ({ params }) => {
    const clima = await import("@/lib/climaBrasil");
    const codigoUpper = params.codigo.toUpperCase();
    const zona = clima.ZONAS_BIOCLIMATICAS[codigoUpper];
    if (!zona) throw notFound();
    return {
      codigoUpper,
      zona: { codigo: zona.codigo, nome: zona.nome },
      totalCidades: clima.MUNICIPIOS_BRASIL.filter((m) => m.zonaCodigo === codigoUpper).length,
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Subzona Bioclimática não encontrada | Vector-X EcomindsX" },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }
    const { codigoUpper, zona, totalCidades } = loaderData;
    const canonicalUrl = `${SITE_ORIGIN}/clima/zona/${codigoUpper.toLowerCase()}`;
    const nomeZona = zona.nome.charAt(0).toLowerCase() + zona.nome.slice(1);
    const tituloCompleto = `Zona Bioclimática ${zona.codigo} (${nomeZona}): diretrizes e cidades`;
    const title =
      tituloCompleto.length <= 65
        ? tituloCompleto
        : `Zona Bioclimática ${zona.codigo}: diretrizes e cidades`;
    const description = `O que é a Zona Bioclimática ${zona.codigo} (${nomeZona}) da NBR 15220-3:2024, o que fazer no projeto no verão e no inverno, e a lista das ${totalCidades.toLocaleString("pt-BR")} cidades.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        {
          name: "keywords",
          content: `zona bioclimática ${zona.codigo}, subzona ${zona.codigo}, NBR 15220-3:2024 zona ${zona.codigo}, diretrizes construtivas zona ${zona.codigo}, cidades zona bioclimática ${zona.codigo}, arquitetura bioclimática`,
        },
        { property: "og:url", content: canonicalUrl },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: ZonaBioclimaticaPage,
  // Responde 404 ao Google; a própria página mostra o aviso de "não encontrado".
  notFoundComponent: ZonaNaoEncontrada,
});

function ZonaNaoEncontrada() {
  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <section className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="text-display text-2xl font-medium">Subzona Bioclimática não encontrada</h1>
        <p className="text-sm text-[#4A5853]">
          As subzonas oficiais da ABNT NBR 15220-3:2024 são 1R, 1M, 2R, 2M, 3A, 3B, 4A, 4B, 5A, 5B,
          6A e 6B.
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

function ZonaBioclimaticaPage() {
  const { codigo } = Route.useParams();
  const codigoUpper = codigo.toUpperCase();
  const zona = ZONAS_BIOCLIMATICAS[codigoUpper];
  const [busca, setBusca] = useState("");
  const [verTodas, setVerTodas] = useState(false);
  const [ufFiltro, setUfFiltro] = useState("");

  const cidades = useMemo(
    () => (zona ? listarMunicipiosDaZona(codigoUpper) : []),
    [zona, codigoUpper],
  );

  const ufsPresentes = useMemo(
    () => Array.from(new Set(cidades.map((c) => c.uf))).sort(),
    [cidades],
  );

  const cidadesFiltradas = useMemo(() => {
    const termo = normalizarTexto(busca);
    return cidades.filter((c) => {
      if (ufFiltro && c.uf !== ufFiltro) return false;
      if (termo && !normalizarTexto(`${c.nome} ${c.uf}`).includes(termo)) return false;
      return true;
    });
  }, [cidades, busca, ufFiltro]);

  if (!zona) return <ZonaNaoEncontrada />;

  const diretrizes = obterDiretrizesDaSubzona(zona.codigo);
  const canonicalUrl = `${SITE_ORIGIN}/clima/zona/${codigoUpper.toLowerCase()}`;
  const whatsappUrl = buildWhatsAppUrl(
    `Olá! Estava consultando as diretrizes da Zona Bioclimática ${zona.codigo} (${zona.nome}) no Vector-X e gostaria de conversar sobre um projeto nessa região.`,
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
            name: `Zona Bioclimática ${zona.codigo}`,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `O que caracteriza a Zona Bioclimática ${zona.codigo} na NBR 15220-3:2024?`,
            acceptedAnswer: {
              "@type": "Answer",
              text:
                zona.resumo_climatico ||
                `A Zona Bioclimática ${zona.codigo} (${zona.nome}) reúne ${cidades.length} municípios brasileiros segundo a ABNT NBR 15220-3:2024.`,
            },
          },
          {
            "@type": "Question",
            name: `Quantos municípios pertencem à Zona Bioclimática ${zona.codigo}?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `Atualmente ${cidades.length.toLocaleString("pt-BR")} municípios em ${ufsPresentes.length} estados brasileiros pertencem à Zona Bioclimática ${zona.codigo} (${ufsPresentes.join(", ")}).`,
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
          <span className="font-semibold text-[#18221F]">Zona Bioclimática {zona.codigo}</span>
        </nav>

        {/* Masthead */}
        <header className="border-b-2 border-[#18221F] pb-6 sm:pb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${corBadgeZona(zona.zona)}`}
            >
              <Compass className="size-3.5" />
              ABNT NBR 15220-3:2024 · Subzona {zona.codigo}
            </span>
            <span className="rounded-full border border-[#DCE2DD] bg-white px-2.5 py-1 font-mono text-[11px] text-[#55635D]">
              {cidades.length.toLocaleString("pt-BR")} municípios · {ufsPresentes.length} estados
            </span>
          </div>
          <h1 className="text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
            Zona Bioclimática {zona.codigo} — {zona.nome}
          </h1>
          {zona.resumo_climatico && (
            <p className="max-w-3xl text-sm leading-relaxed text-[#4A5853] sm:text-base">
              {zona.resumo_climatico}
            </p>
          )}
        </header>

        {/* Indicadores técnicos da subzona */}
        <section className="grid gap-3 rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#55635D]">
              <Thermometer className="size-3.5 text-[#255841]" /> Temperatura média anual
            </span>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#18221F] tabular-nums">
              {zona.temp_bulbo_seco_min != null && zona.temp_bulbo_seco_max != null
                ? `${formatarNumeroBr(zona.temp_bulbo_seco_min, 1)} a ${formatarTempC(zona.temp_bulbo_seco_max)}`
                : zona.temp_bulbo_seco_max != null
                  ? `≤ ${formatarTempC(zona.temp_bulbo_seco_max)}`
                  : zona.temp_bulbo_seco_min != null
                    ? `> ${formatarTempC(zona.temp_bulbo_seco_min)}`
                    : "—"}
            </p>
            <p className="mt-1 text-xs text-[#55635D]">
              Amplitude: {zona.amplitude_termica || "conforme estação"}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <span className="font-mono text-[10.5px] text-[#55635D]">Cidade representativa</span>
            <p className="mt-1.5 text-lg font-semibold text-[#18221F]">
              {zona.cidade_representativa
                ? `${zona.cidade_representativa} (${zona.estado_representativo ?? ""})`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-[#55635D]">Referência NBR 15220-3</p>
          </div>
          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <span className="font-mono text-[10.5px] text-[#55635D]">Abrangência nacional</span>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#255841] tabular-nums">
              {cidades.length.toLocaleString("pt-BR")}
            </p>
            <p className="mt-1 text-xs text-[#55635D]">municípios em {ufsPresentes.length} UFs</p>
          </div>
          <div className="rounded-xl border border-[#E5E2D8] bg-white p-4">
            <span className="font-mono text-[10.5px] text-[#55635D]">Critério normativo</span>
            <p className="mt-1.5 text-xs leading-relaxed text-[#18221F]">
              {zona.criterio_classificacao ||
                "Classificação térmica e higrométrica NBR 15220-3:2024"}
            </p>
          </div>
        </section>

        {/* Desafios e diretrizes da subzona */}
        <section className="rounded-2xl border border-[#DCE2DD] bg-white p-6 sm:p-7 space-y-5">
          <div>
            <p className="font-mono text-[11px] font-medium text-[#255841]">
              Estratégias recomendadas para a Zona {zona.codigo}
            </p>
            <h2 className="mt-1 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
              Diretrizes construtivas para a Zona Bioclimática {zona.codigo}
            </h2>
          </div>

          {(zona.desafio_verao || zona.desafio_inverno) && (
            <div className="grid gap-3 md:grid-cols-2">
              {zona.desafio_verao && (
                <div className="rounded-xl border border-[#E3D2AE] border-l-4 border-l-[#B89352] bg-[#FBF7EE] p-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#7A5414]">
                    <Sun className="size-3.5" /> Desafio de verão
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2E3532]">
                    {zona.desafio_verao}
                  </p>
                </div>
              )}
              {zona.desafio_inverno && (
                <div className="rounded-xl border border-[#C8D9E2] border-l-4 border-l-[#2E5A72] bg-[#F2F7FA] p-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#1E4458]">
                    <Wind className="size-3.5" /> Desafio de inverno
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2E3532]">
                    {zona.desafio_inverno}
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

        {/* Lista de municípios nessa subzona */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-display text-2xl font-medium text-[#18221F]">
                Municípios na Zona Bioclimática {zona.codigo} ({cidadesFiltradas.length})
              </h2>
              <p className="text-xs text-[#55635D]">
                Selecione uma cidade para consultar o climograma mensal real do INMET e risco de
                mofo.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={ufFiltro}
                onChange={(e) => setUfFiltro(e.target.value)}
                aria-label="Filtrar por estado"
                className="rounded-xl border border-[#DCE2DD] bg-white px-3 py-2 text-sm text-[#18221F] focus:border-[#255841] focus:outline-none"
              >
                <option value="">Todos os estados ({ufsPresentes.length})</option>
                {ufsPresentes.map((u) => (
                  <option key={u} value={u}>
                    {NOMES_UFS[u] ?? u} ({u})
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#55635D]" />
                <input
                  type="search"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Filtrar cidade..."
                  className="w-full rounded-xl border border-[#DCE2DD] bg-white py-2 pl-9 pr-3 text-sm text-[#18221F] placeholder:text-[#7A8782] focus:border-[#255841] focus:outline-none"
                />
              </div>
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
                <span className="shrink-0 font-mono text-[11px] text-[#55635D]">{c.uf}</span>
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

        {/* CTA WhatsApp */}
        <section className="rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium text-[#255841]">
                Da norma geral para o seu projeto real
              </p>
              <h2 className="mt-1.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                Precisa aplicar a Zona {zona.codigo} em um terreno ou empreendimento?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5853]">
                Fazemos o estudo solar 3D completo do lote, sombreamento dos vizinhos via satélite e
                recomendações práticas de brises, vidros e envoltória alinhadas à NBR 15220 e NBR
                15575.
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
                <span>Solicitar no WhatsApp</span>
              </a>
              <Link
                to="/clima"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C6BC] bg-white px-4 py-3 text-sm font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                <span>Ver todas as cidades</span>
              </Link>
            </div>
          </div>
        </section>

        <GuiasRelacionados />

        {/* Cross-linking entre as 12 subzonas */}
        <section className="space-y-3 border-t border-[#DCE2DD] pt-6">
          <h2 className="font-mono text-[11px] font-medium text-[#255841]">
            Outras subzonas bioclimáticas da NBR 15220-3:2024
          </h2>
          <div className="flex flex-wrap gap-2">
            {CODIGOS_ZONA_ORDENADOS.filter((z) => z !== codigoUpper).map((z) => (
              <Link
                key={z}
                to="/clima/zona/$codigo"
                params={{ codigo: z.toLowerCase() }}
                className="rounded-full border border-[#DCE2DD] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                Zona {z}
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

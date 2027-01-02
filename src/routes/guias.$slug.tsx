import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";
import { buscarGuiaPorSlug, GUIAS_SEO } from "@/data/guiasSeo";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

export const Route = createFileRoute("/guias/$slug")({
  loader: ({ params }) => {
    if (!buscarGuiaPorSlug(params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const guia = buscarGuiaPorSlug(params.slug);
    if (!guia) {
      return {
        meta: [
          { title: "Guia não encontrado | Vector-X EcomindsX" },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }
    const canonicalUrl = `${SITE_ORIGIN}/guias/${guia.slug}`;
    return {
      meta: [
        { title: guia.metaTitle },
        { name: "description", content: guia.metaDescription },
        { name: "keywords", content: guia.keywords },
        { property: "og:url", content: canonicalUrl },
        { property: "og:title", content: guia.metaTitle },
        { property: "og:description", content: guia.metaDescription },
        { property: "og:type", content: "article" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: GuiaDetalhePage,
  notFoundComponent: GuiaNaoEncontrado,
});

function GuiaNaoEncontrado() {
  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <section className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="text-display text-2xl font-medium">Guia não encontrado</h1>
        <p className="text-sm text-[#4A5853]">
          Confira todos os nossos guias técnicos de arquitetura bioclimática e conforto térmico.
        </p>
        <Link
          to="/guias"
          className="inline-flex items-center gap-2 rounded-full bg-[#255841] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4633]"
        >
          <ArrowLeft className="size-4" />
          Ver todos os guias
        </Link>
      </section>
    </div>
  );
}

function GuiaDetalhePage() {
  const { slug } = Route.useParams();
  const guia = buscarGuiaPorSlug(slug);

  if (!guia) return <GuiaNaoEncontrado />;

  const canonicalUrl = `${SITE_ORIGIN}/guias/${guia.slug}`;
  const outrosGuias = GUIAS_SEO.filter((g) => g.slug !== guia.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: guia.titulo,
        description: guia.metaDescription,
        datePublished: guia.dataPublicacao,
        dateModified: guia.dataPublicacao,
        inLanguage: "pt-BR",
        mainEntityOfPage: canonicalUrl,
        image: `${SITE_ORIGIN}/og-cover.png`,
        author: {
          "@type": "Organization",
          name: "EcomindsX",
          url: SITE_ORIGIN,
        },
        publisher: {
          "@type": "Organization",
          name: "EcomindsX",
          logo: {
            "@type": "ImageObject",
            url: `${SITE_ORIGIN}/apple-touch-icon.png`,
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Guias Técnicos", item: `${SITE_ORIGIN}/guias` },
          { "@type": "ListItem", position: 3, name: guia.titulo, item: canonicalUrl },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: guia.faqs.map((f) => ({
          "@type": "Question",
          name: f.pergunta,
          acceptedAnswer: {
            "@type": "Answer",
            text: f.resposta,
          },
        })),
      },
    ],
  };

  return (
    <main className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="mx-auto max-w-4xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10 space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Navegação estrutural" className="flex flex-wrap items-center gap-2 text-xs text-[#55635D]">
          <Link to="/" className="font-medium hover:text-[#255841]">
            Início
          </Link>
          <span>/</span>
          <Link to="/guias" className="font-medium hover:text-[#255841]">
            Guias Técnicos
          </Link>
          <span>/</span>
          <span className="truncate font-semibold text-[#18221F]">{guia.categoria}</span>
        </nav>

        {/* Cabeçalho Editorial */}
        <header className="border-b-2 border-[#18221F] pb-6 sm:pb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-full bg-[#EBF3EE] px-3 py-1 font-mono text-[11px] font-semibold text-[#255841]">
              {guia.categoria}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#55635D]">
              <Clock className="size-3.5" />
              {guia.tempoLeitura}
            </span>
          </div>

          <h1 className="text-display text-3xl font-medium leading-[1.1] tracking-tight text-[#18221F] sm:text-5xl">
            {guia.titulo}
          </h1>

          <p className="text-base leading-relaxed text-[#4A5853] sm:text-lg">{guia.resumo}</p>
        </header>

        {/* Seções do artigo */}
        <div className="space-y-8">
          {guia.secoes.map((sec) => (
            <section key={sec.subtitulo} className="space-y-4">
              <h2 className="text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                {sec.subtitulo}
              </h2>

              {sec.paragrafos.map((p, idx) => (
                <p key={idx} className="text-sm leading-relaxed text-[#2E3834] sm:text-base">
                  {p}
                </p>
              ))}

              {sec.tabela && (
                <div className="overflow-x-auto rounded-2xl border border-[#DCE2DD] bg-white">
                  <table className="tabela-fichas w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#DCE2DD] bg-[#F1F4F0]">
                        {sec.tabela.colunas.map((col) => (
                          <th
                            key={col}
                            className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#255841]"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEFE9]">
                      {sec.tabela.linhas.map((linha, rIdx) => (
                        <tr key={rIdx} className="align-top">
                          {linha.map((cel, cIdx) => (
                            <td
                              key={cIdx}
                              data-rotulo={cIdx === 0 ? undefined : sec.tabela?.colunas[cIdx]}
                              className={`px-4 py-3 text-xs leading-relaxed sm:text-sm ${
                                cIdx === 0
                                  ? "font-semibold text-[#18221F]"
                                  : "text-[#4A5853]"
                              }`}
                            >
                              {cel}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sec.lista && (
                <ul className="space-y-2.5 rounded-2xl border border-[#DCE2DD] bg-white p-5">
                  {sec.lista.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-[#2E3834]">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#255841]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}

              {sec.destaque && (
                <aside className="rounded-xl border border-[#E3D2AE] border-l-4 border-l-[#B89352] bg-[#FBF7EE] p-5">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#7A5414]">
                    {sec.destaque.titulo}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2E3532]">
                    {sec.destaque.texto}
                  </p>
                </aside>
              )}
            </section>
          ))}
        </div>

        {/* FAQ estruturado */}
        <section className="border-t border-[#DCE2DD] pt-8 space-y-5">
          <h2 className="text-display text-2xl font-medium text-[#18221F]">
            Perguntas frequentes
          </h2>
          <div className="space-y-4">
            {guia.faqs.map((f) => (
              <div
                key={f.pergunta}
                className="rounded-xl border border-[#DCE2DD] bg-white p-5 space-y-2"
              >
                <h3 className="text-base font-semibold text-[#18221F]">{f.pergunta}</h3>
                <p className="text-sm leading-relaxed text-[#4A5853]">{f.resposta}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA de Conversão */}
        <section className="rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-6 sm:p-8 space-y-4">
          <p className="font-mono text-[11px] font-medium text-[#255841]">
            Vector-X by EcomindsX · Estudo Solar 3D
          </p>
          <h2 className="text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
            {guia.ctaTitulo}
          </h2>
          <p className="text-sm leading-relaxed text-[#4A5853]">{guia.ctaDescricao}</p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <a
              href={buildWhatsAppUrl(guia.whatsappMensagem)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#177F41] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#136936]"
            >
              <WhatsAppIcon className="size-4 shrink-0" />
              <span>Solicitar análise no WhatsApp</span>
            </a>
            <Link
              to={guia.atalhoFerramenta.to}
              className="inline-flex items-center gap-2 rounded-full bg-[#255841] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633]"
            >
              <span>{guia.atalhoFerramenta.label}</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>

        {/* Cross-linking outros guias */}
        <section className="border-t border-[#DCE2DD] pt-6 space-y-3">
          <h2 className="font-mono text-[11px] font-medium text-[#255841]">
            Continue lendo outros guias práticos
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {outrosGuias.map((o) => (
              <Link
                key={o.slug}
                to="/guias/$slug"
                params={{ slug: o.slug }}
                className="rounded-xl border border-[#DCE2DD] bg-white p-4 text-sm font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                {o.titulo}
              </Link>
            ))}
          </div>
        </section>
      </article>
    </main>
  );
}

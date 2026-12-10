import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";
import { GUIAS_SEO } from "@/data/guiasSeo";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

export const Route = createFileRoute("/guias/")({
  head: () => ({
    meta: [
      {
        title:
          "Guias Práticos de Arquitetura Bioclimática, Insolação 3D, Mofo e NBR 15220 | Vector-X EcomindsX",
      },
      {
        name: "description",
        content:
          "Artigos técnicos claros sobre melhor posição solar para apartamento/terreno, como evitar mofo e condensação (ISO 13788), mudanças da ABNT NBR 15220-3:2024 e estudo de sombreamento 3D.",
      },
      { property: "og:url", content: `${SITE_ORIGIN}/guias` },
      {
        property: "og:title",
        content: "Guias Práticos de Conforto Térmico, Insolação e NBR 15220 | Vector-X",
      },
      {
        property: "og:description",
        content:
          "Conteúdo técnico objetivo para arquitetos, engenheiros e compradores decidirem melhor com base em clima real e normas brasileiras.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/guias` }],
  }),
  component: GuiasIndexPage,
});

function GuiasIndexPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Guias Técnicos Vector-X by EcomindsX",
    url: `${SITE_ORIGIN}/guias`,
    inLanguage: "pt-BR",
    hasPart: GUIAS_SEO.map((g) => ({
      "@type": "Article",
      headline: g.titulo,
      url: `${SITE_ORIGIN}/guias/${g.slug}`,
      datePublished: g.dataPublicacao,
    })),
  };

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10 space-y-10">
        <header className="border-b-2 border-[#18221F] pb-6 sm:pb-8 space-y-3">
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#255841]">
            <BookOpen className="size-3.5" />
            Biblioteca prática · Engenharia ambiental traduzida para decisões reais
          </p>
          <h1 className="text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
            Guias de Insolação, Conforto Térmico e NBR 15220
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[#4A5853] sm:text-base">
            Respostas diretas para as dúvidas mais comuns na hora de projetar, construir ou escolher
            um imóvel — com base nas normas brasileiras (NBR 15220-3:2024, NBR 15575, ISO 13788) e
            dados reais do INMET.
          </p>
        </header>

        <section className="grid gap-5 md:grid-cols-2">
          {GUIAS_SEO.map((g) => (
            <Link
              key={g.slug}
              to="/guias/$slug"
              params={{ slug: g.slug }}
              className="group flex flex-col justify-between rounded-2xl border border-[#DCE2DD] bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-[#255841] hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-[#EBF3EE] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#255841]">
                    {g.categoria}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#55635D]">
                    <Clock className="size-3" />
                    {g.tempoLeitura}
                  </span>
                </div>
                <h2 className="text-display text-2xl font-medium leading-snug text-[#18221F] group-hover:text-[#255841]">
                  {g.titulo}
                </h2>
                <p className="text-sm leading-relaxed text-[#4A5853]">{g.resumo}</p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#ECEFE9] pt-4 text-xs font-semibold text-[#255841]">
                <span>Ler guia completo</span>
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </section>

        <section className="rounded-2xl border border-[#DFDCD2] bg-[#EFECE4] p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium text-[#255841]">
                Fale direto com a equipe EcomindsX
              </p>
              <h2 className="mt-1.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                Quer aplicar essas análises no seu terreno ou empreendimento?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5853]">
                Fazemos o estudo solar 3D completo com sombra real de prédios vizinhos, climograma do
                INMET e diretrizes bioclimáticas em Relatório A4 para apoiar a decisão.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <a
                href={buildWhatsAppUrl(
                  "Olá! Estava lendo os guias técnicos no Vector-X e gostaria de saber mais sobre o Estudo Solar 3D.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#1FA855] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#178A44]"
              >
                <WhatsAppIcon className="size-4 shrink-0" />
                <span>Conversar no WhatsApp</span>
              </a>
              <Link
                to="/clima"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C6BC] bg-white px-4 py-3 text-sm font-medium text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                <span>Consultar clima da cidade</span>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

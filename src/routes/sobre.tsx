import { createFileRoute, Link } from "@tanstack/react-router";
import { useId } from "react";
import { Building2, Mail } from "lucide-react";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_URL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_URL,
  WhatsAppIcon,
} from "@/components/FloatingContact";
import { TOTAL_ESTACOES_INMET, TOTAL_MUNICIPIOS } from "@/data/clima/totais";
import { LIBERAR_ANALISES } from "@/lib/flags";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

const PILARES = [
  {
    id: "engenharia",
    subtitulo: "O projeto começa antes da planta",
    titulo: "Leitura ambiental do lugar",
    corpo:
      "Clima, sol, vento, chuva e relevo urbano não são pano de fundo. Transformamos essas variáveis em critérios concretos de implantação, orientação solar, envoltória e materiais para que cada decisão responda ao terreno real.",
    entregas: "NBR 15220-3:2024 · Leitura solar 3D do entorno",
  },
  {
    id: "filosofia",
    subtitulo: "O ambiente dialoga com quem o vive",
    titulo: "Engenharia traduzida para pessoas",
    corpo:
      "Entender rotina, conforto visual, acústica e permanência é tão importante quanto dominar a física construtiva. Traduzimos dados complexos em escolhas claras para quem projeta, constrói ou vai morar no espaço.",
    entregas: "Experiência do ocupante · Simuladores interativos",
  },
  {
    id: "wellness",
    subtitulo: "Bem-estar também é desempenho",
    titulo: "Saúde e conforto mensuráveis",
    corpo:
      "Qualidade do ar, iluminação circadiana, conforto térmico e ausência de mofo impactam saúde, consumo energético e liquidez do imóvel. Medidos com rigor normativo, deixam de ser discurso e viram valor patrimonial.",
    entregas: "ISO 13788 · Certificações e valorização",
  },
] as const;

const METODO_ETAPAS = [
  {
    passo: "01",
    titulo: "Clima e zoneamento oficial",
    desc: "Cruzamos a coordenada exata com as 12 subzonas da ABNT NBR 15220-3:2024 (LabEEE/UFSC), as Normais Climatológicas INMET 1991–2020, a grade pluviométrica BR-DWGD 1991–2020 e as medições 2021–2025 das 521 estações automáticas do INMET.",
    norma: "ABNT NBR 15220-3:2024 · INMET 1991–2020 / 2021–2025",
  },
  {
    passo: "02",
    titulo: "Relevo 3D e insolação real",
    desc: "Modelamos a trajetória solar nas quatro estações considerando o gabarito e o sombreamento real de prédios e árvores do entorno via satélite (DSM).",
    norma: "Satélite DSM · Carta solar 3D",
  },
  {
    passo: "03",
    titulo: "Física das construções",
    desc: "Avaliamos risco de condensação e mofo por ponto de orvalho, ganho térmico em fachadas, iluminação em camadas e potencial de captação pluvial.",
    norma: "ISO 13788 · NBR 15575 · NBR 15527",
  },
  {
    passo: "04",
    titulo: "Decisão, relatório e certificações",
    desc: "Entregamos relatórios técnicos claros em A4 e pré-diagnósticos alinhados aos critérios de LEED, WELL, EDGE, AQUA-HQE e Selo Casa Azul + CAIXA.",
    norma: "Relatório PDF A4 · Roteiro de selos",
  },
] as const;

const PERFIS_ATENDIDOS = [
  {
    tag: "Arquitetos e engenheiros",
    titulo: "Decisões técnicas respaldadas em minutos",
    desc: "Consulte o zoneamento bioclimático, o climograma real e a carta solar do lote antes de definir aberturas, brises, vidros e especificação de envoltória.",
    ctaLabel: "Explorar Clima BR",
    ctaTo: "/clima" as const,
  },
  {
    tag: "Incorporadoras e construtoras",
    titulo: "Menos patologias, crédito verde e mais VGV",
    desc: "Reduza riscos de superaquecimento e mofo no pós-obra, qualifique o produto para financiamentos com juros menores e apresente diferenciais auditáveis.",
    ctaLabel: "Ver guia de certificações",
    ctaTo: "/referencias" as const,
  },
  {
    tag: "Compradores e investidores",
    titulo: "Clareza antes de comprar ou reformar",
    desc: "Descubra como o sol bate em cada fachada e andar ao longo do ano, se há risco de calor excessivo à tarde ou umidade no inverno — sem surpresas após a entrega.",
    ctaLabel: "Abrir laboratório educativo",
    ctaTo: "/educativo" as const,
  },
] as const;

function SobreHeroIllustration() {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 600 440"
      className="h-auto w-full select-none"
      role="img"
      aria-label="Diagrama arquitetônico de leitura solar, ventilação natural e território aplicados ao edifício"
    >
      <defs>
        <linearGradient id={`${uid}-terrain`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E6EFEA" />
          <stop offset="100%" stopColor="#F5F6F2" />
        </linearGradient>
        <marker
          id={`${uid}-wind-arr`}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#2E5A72" />
        </marker>
      </defs>

      {/* Território isométrico limpo */}
      <g transform="translate(55, 34)">
        <path
          d="M 35 274 L 244 168 L 472 276 L 262 384 Z"
          fill={`url(#${uid}-terrain)`}
          stroke="#255841"
          strokeOpacity="0.4"
          strokeWidth="1.2"
        />
        {/* Linhas de malha topográfica */}
        <g fill="none" stroke="#255841" strokeOpacity="0.18" strokeWidth="1">
          <path d="M 85 298 L 294 192 M 136 322 L 345 216 M 188 348 L 397 242" />
          <path d="M 108 238 L 336 346 M 176 203 L 404 311" />
        </g>

        {/* Sombra projetada do edifício no terreno */}
        <polygon points="185,244 106,272 198,316 278,288" fill="#18221F" opacity="0.08" />

        {/* Volume arquitetônico isométrico */}
        <path
          d="M 185 244 V 130 L 285 79 V 193 Z"
          fill="#255841"
          stroke="#18221F"
          strokeWidth="1.2"
        />
        <path
          d="M 285 79 L 378 124 V 238 L 285 193 Z"
          fill="#FFFFFF"
          stroke="#18221F"
          strokeWidth="1.2"
        />
        <path
          d="M 185 130 L 285 79 L 378 124 L 278 175 Z"
          fill="#EFECE4"
          stroke="#18221F"
          strokeWidth="1.2"
        />

        {/* Aberturas na fachada sombreada */}
        {[0, 1, 2].map((row) =>
          [0, 1].map((col) => (
            <path
              key={`${row}-${col}`}
              d={`M ${203 + col * 35} ${150 + row * 28} l 22 -11 v 20 l -22 11 z`}
              fill="#DCE9F0"
              stroke="#2E5A72"
              strokeWidth="0.9"
              opacity="0.9"
            />
          )),
        )}

        {/* Fachada solar com brises horizontais */}
        {[0, 1, 2].map((row) => (
          <g key={row}>
            <path
              d={`M 302 ${118 + row * 34} l 56 27 v 18 l -56 -27 z`}
              fill="#EFECE4"
              stroke="#B8A98E"
              strokeWidth="0.9"
            />
            <line
              x1="300"
              y1={118 + row * 34}
              x2="360"
              y2={147 + row * 34}
              stroke="#C86D51"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Arco da trajetória solar e sol em ocre */}
        <path
          d="M 122 104 Q 290 -10 434 72"
          fill="none"
          stroke="#C58B2B"
          strokeWidth="1.3"
          strokeDasharray="4 4"
          opacity="0.7"
        />
        <circle cx="404" cy="52" r="22" fill="#EFECE4" />
        <circle cx="404" cy="52" r="12" fill="#C58B2B" />
        <line
          x1="391"
          y1="67"
          x2="342"
          y2="132"
          stroke="#C58B2B"
          strokeWidth="1.4"
          strokeDasharray="4 4"
        />

        {/* Vegetação em silhueta botânica sóbria */}
        <g>
          <circle cx="116" cy="240" r="22" fill="#DCECE2" stroke="#255841" strokeWidth="1.1" />
          <circle cx="136" cy="252" r="16" fill="#EBF3EE" stroke="#255841" strokeWidth="1" />
          <line x1="122" y1="286" x2="122" y2="250" stroke="#255841" strokeWidth="2" />
        </g>

        {/* Fluxo de ventilação cruzada */}
        <path
          d="M 42 152 C 88 134, 128 156, 174 146"
          fill="none"
          stroke="#2E5A72"
          strokeWidth="1.8"
          strokeDasharray="5 4"
          markerEnd={`url(#${uid}-wind-arr)`}
        />
        <path
          d="M 52 174 C 94 158, 130 176, 174 168"
          fill="none"
          stroke="#2E5A72"
          strokeWidth="1.6"
          opacity="0.75"
          markerEnd={`url(#${uid}-wind-arr)`}
        />

        {/* Legendas técnicas limpas de prancha */}
        <text x="44" y="138" fill="#2E5A72" fontSize="10.5" fontWeight="600" fontFamily="sans-serif">
          Ventilação predominante
        </text>
        <text x="404" y="22" textAnchor="middle" fill="#9A6A1B" fontSize="10.5" fontWeight="600" fontFamily="sans-serif">
          Trajetória solar
        </text>
        <text x="262" y="398" textAnchor="middle" fill="#55635D" fontSize="10.5" fontFamily="sans-serif">
          Clima local, relevo 3D e envoltória lidos em conjunto
        </text>
      </g>
    </svg>
  );
}

export const Route = createFileRoute("/sobre")({
  head: () => ({
    meta: [
      {
        title: "Sobre a EcomindsX & Vector-X · Inteligência Bioclimática e Arquitetura Sustentável",
      },
      {
        name: "description",
        content:
          "Conheça a EcomindsX e a plataforma Vector-X: unimos dados climáticos do INMET, ABNT NBR 15220-3:2024, relevo solar 3D e ciência do conforto ambiental para decisões de projeto mais eficientes.",
      },
      { property: "og:url", content: `${SITE_ORIGIN}/sobre` },
      {
        property: "og:title",
        content: "Sobre a EcomindsX & Vector-X · Engenharia Bioclimática Baseada em Evidências",
      },
      {
        property: "og:description",
        content:
          "Conectamos clima, território e bem-estar mensurável para orientar projetos mais eficientes, saudáveis e resilientes no Brasil.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/sobre` }],
  }),
  component: SobrePage,
});

function SobrePage() {
  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] selection:bg-[#255841] selection:text-white">
      <main className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-8">
        {/* ── 1. Cabeçalho Editorial de Caderno (padrão Notícias, Educativo & Certificações) ── */}
        <header className="border-b-2 border-[#18221F] pb-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h1 className="text-display text-4xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
              Sobre a EcomindsX
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-[#4A5853]">
              No Vector-X, unimos climatologia oficial do Brasil, relevo urbano 3D e física das
              construções para orientar edificações mais eficientes e saudáveis.
            </p>
          </div>
        </header>

        {/* ── 2. Manifesto + Prancha Arquitetônica ── */}
        <section className="grid grid-cols-1 items-center gap-10 border-b border-[#DCE2DD] py-12 lg:grid-cols-12 lg:gap-12 lg:py-16">
          <div className="lg:col-span-6">
            <h2 className="text-display text-[clamp(1.85rem,3vw,2.75rem)] font-medium leading-[1.12] tracking-[-0.02em] text-[#18221F]">
              Inteligência ambiental para transformar dados reais em decisões melhores de projeto.
            </h2>

            <p className="mt-5 max-w-[58ch] text-base leading-relaxed text-[#4A5853]">
              A EcomindsX nasceu para tirar a sustentabilidade do discurso abstrato e trazê-la para
              a engenharia prática — antes que a primeira linha da planta seja fechada ou que um
              imóvel seja comprado no escuro.
            </p>

            <p className="mt-3.5 max-w-[58ch] text-sm leading-relaxed text-[#55635D]">
              Trabalhamos com métricas oficiais, normas brasileiras atualizadas e leitura clara para
              que arquitetos, engenheiros, incorporadoras e moradores consigam enxergar como sol,
              umidade, vento e materiais atuam em cada fachada.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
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

              <Link
                to="/clima"
                className="inline-flex items-center justify-center rounded-xl border border-[#DCE2DD] bg-white px-4 py-3 text-sm font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
              >
                Explorar Clima BR
              </Link>

              <a
                href={CONTACT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 transition-colors hover:decoration-[#255841]"
              >
                <WhatsAppIcon className="size-4 text-[#1FA855]" />
                <span>Falar no WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#DCE2DD] bg-[#FAFBF8] p-3 sm:p-5">
              <SobreHeroIllustration />
            </div>
          </div>
        </section>

        {/* ── 3. Base Técnica em Números (Faixa Limpa, Sem Caixas Aninhadas) ── */}
        <dl className="grid grid-cols-2 gap-6 border-b border-[#DCE2DD] py-8 lg:grid-cols-4">
          {[
            {
              valor: TOTAL_MUNICIPIOS.toLocaleString("pt-BR"),
              rotulo: "Municípios mapeados",
              detalhe: "ABNT NBR 15220-3:2024",
            },
            {
              valor: String(TOTAL_ESTACOES_INMET),
              rotulo: "Estações oficiais INMET",
              detalhe: "Normais 1991–2020 + série 2021–2025",
            },
            {
              valor: "3D DSM",
              rotulo: "Relevo e sombra real",
              detalhe: "Insolação por fachada",
            },
            {
              valor: "6 selos",
              rotulo: "Roteiro de certificações",
              detalhe: "LEED, WELL, EDGE e Casa Azul",
            },
          ].map((stat, idx) => (
            <div
              key={stat.rotulo}
              className={`flex flex-col ${idx > 0 ? "lg:border-l lg:border-[#DCE2DD] lg:pl-6" : ""}`}
            >
              <dt className="order-2 mt-1 text-sm font-medium text-[#18221F]">{stat.rotulo}</dt>
              <dd className="text-display text-2xl font-medium tabular-nums text-[#255841] sm:text-3xl">
                {stat.valor}
              </dd>
              <dd className="order-last mt-0.5 font-mono text-xs text-[#55635D]">{stat.detalhe}</dd>
            </div>
          ))}
        </dl>

        {/* ── Quem faz ── */}
        <section id="quem-faz" className="border-b border-[#DCE2DD] py-12">
          <div className="max-w-2xl">
            <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
              Quem faz
            </h2>
            <p className="mt-4 text-base font-semibold text-[#18221F]">Pamella Ávila</p>
            <p className="text-sm text-[#55635D]">Estudante de Engenharia Ambiental</p>
            <p className="mt-3 text-sm leading-relaxed text-[#4A5853] sm:text-base">
              Criou a EcomindsX e o Vector-X, e assina os estudos. Eles são um apoio para decidir
              antes de comprar, reformar ou projetar. Não substituem o projeto
              nem a avaliação de um arquiteto ou engenheiro com registro.
            </p>
          </div>
        </section>

        {/* ── 4. Três Pilares (Colunas Editoriais com Filetes, Sem Cards Repetitivos) ── */}
        <section id="pilares" className="py-16">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
              Projetar melhor é enxergar além da planta.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#55635D] sm:text-base">
              Três leituras se encontram em cada decisão: o lugar onde se constrói, as pessoas que
              vão viver ali e a física que sustenta o conforto ao longo do tempo.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 border-t border-[#DCE2DD] pt-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[#DCE2DD]">
            {PILARES.map((pilar, idx) => (
              <article
                key={pilar.id}
                className={`flex flex-col justify-between ${
                  idx === 0
                    ? "md:pr-8"
                    : idx === 1
                      ? "md:px-8"
                      : "md:pl-8"
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#A14A30]">{pilar.subtitulo}</p>
                  <h3 className="mt-1.5 text-display text-2xl font-medium leading-snug text-[#18221F]">
                    {pilar.titulo}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#4A5853]">{pilar.corpo}</p>
                </div>

                <p className="mt-5 border-t border-[#EAEDE8] pt-3 font-mono text-xs text-[#255841]">
                  {pilar.entregas}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* ── 5. Método Vector-X: Sequência Real em 4 Camadas (Faixa Areia #EFECE4) ── */}
        <section className="rounded-2xl border border-[#DCE2DD] bg-[#EFECE4] p-6 sm:p-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Como o Vector-X transforma física ambiental em clareza prática
              </h2>
              <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-[#4A5853]">
                Sem tabelas genéricas nem suposições: cada diagnóstico percorre quatro etapas
                auditáveis, do macroclima brasileiro ao detalhe de cada fachada.
              </p>
            </div>

            <ol className="divide-y divide-[#D7D2C6] border-t border-b border-[#D7D2C6] lg:col-span-7">
              {METODO_ETAPAS.map((etapa) => (
                <li key={etapa.passo} className="py-5 first:pt-4 last:pb-4">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-xs font-semibold text-[#A14A30]">
                        {etapa.passo}
                      </span>
                      <h3 className="text-display text-xl font-medium text-[#18221F]">
                        {etapa.titulo}
                      </h3>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[#255841]">{etapa.norma}</span>
                  </div>
                  <p className="mt-2 pl-7 text-sm leading-relaxed text-[#4A5853]">{etapa.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── 6. Para Quem Construímos ── */}
        <section className="py-16">
          <div className="mb-8 max-w-2xl">
            <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
              Feito para quem projeta, incorpora ou escolhe um imóvel com critério.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {PERFIS_ATENDIDOS.map((perfil) => (
              <div
                key={perfil.tag}
                className="flex flex-col justify-between rounded-xl border border-[#DCE2DD] bg-white p-6"
              >
                <div>
                  <span className="text-xs font-semibold text-[#A14A30]">{perfil.tag}</span>
                  <h3 className="mt-2 text-display text-xl font-medium leading-snug text-[#18221F]">
                    {perfil.titulo}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#55635D]">{perfil.desc}</p>
                </div>

                <div className="mt-6 border-t border-[#EAEDE8] pt-4">
                  <Link
                    to={perfil.ctaTo}
                    className="text-sm font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 transition-colors hover:decoration-[#255841]"
                  >
                    {perfil.ctaLabel}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── 7. Fechamento Editorial de Contato Direto ── */}
        <section className="border-t-2 border-[#18221F] pt-10">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Quer levar inteligência bioclimática ou certificação para o seu empreendimento?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#55635D]">
                Fale direto com a EcomindsX para pedir um estudo do seu imóvel ou propor uma
                parceria com seu escritório ou incorporadora.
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
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE2DD] bg-white px-4 py-3 text-sm font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
                >
                  <WhatsAppIcon className="size-4 text-[#1FA855]" />
                  <span>WhatsApp: {CONTACT_WHATSAPP_DISPLAY}</span>
                </a>
              </div>

              <a
                href={CONTACT_EMAIL_URL}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#55635D] hover:text-[#18221F] hover:underline underline-offset-4"
              >
                <Mail className="size-3.5" aria-hidden="true" />
                <span>{CONTACT_EMAIL}</span>
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

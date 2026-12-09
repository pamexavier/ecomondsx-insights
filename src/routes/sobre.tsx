import { createFileRoute, Link } from "@tanstack/react-router";
import { useId } from "react";
import {
  ArrowRight,
  Award,
  Building2,
  CloudRain,
  Compass,
  Droplets,
  FileText,
  Home,
  Mail,
  Ruler,
  Sparkles,
  Sun,
} from "lucide-react";
import { InstitutionalLayout } from "@/components/InstitutionalLayout";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_URL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_URL,
  WhatsAppIcon,
} from "@/components/FloatingContact";
import { ESTACOES_INMET, MUNICIPIOS_BRASIL } from "@/lib/climaBrasil";
import { LIBERAR_ANALISES } from "@/lib/flags";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

const PILARES = [
  {
    id: "engenharia",
    numero: "01",
    titulo: "Leitura Ambiental",
    subtitulo: "O projeto começa antes da planta",
    corpo:
      "Clima, sol, vento, chuva e relevo urbano não são pano de fundo. Transformamos essas variáveis em critérios concretos de implantação, orientação solar, envoltória e materiais para que cada decisão responda ao lugar real.",
    entregas: ["Zoneamento NBR 15220-3:2024", "Leitura solar 3D do entorno"],
    cor: "#255841",
  },
  {
    id: "filosofia",
    numero: "02",
    titulo: "Projeto para Pessoas",
    subtitulo: "O ambiente precisa dialogar com quem o vive",
    corpo:
      "Entender rotina, conforto visual, acústica e permanência é tão importante quanto dominar a física construtiva. Traduzimos dados complexos em escolhas claras para quem projeta, constrói ou vai morar no espaço.",
    entregas: ["Experiência do ocupante", "Simuladores visuais interativos"],
    cor: "#0F766E",
  },
  {
    id: "wellness",
    numero: "03",
    titulo: "Wellness Mensurável",
    subtitulo: "Bem-estar também é desempenho",
    corpo:
      "Qualidade do ar, iluminação circadiana, conforto térmico e ausência de mofo impactam diretamente saúde, consumo energético e liquidez do imóvel. Quando medidos com rigor normativo, deixam de ser discurso e viram valor patrimonial.",
    entregas: ["Conforto higrotérmico (ISO 13788)", "Certificações & valorização"],
    cor: "#B45309",
  },
] as const;

const METODO_ETAPAS = [
  {
    passo: "01",
    icon: Compass,
    titulo: "Clima & Zoneamento Oficial",
    desc: "Cruzamos a coordenada exata com as 12 subzonas da ABNT NBR 15220-3:2024 e a série histórica real de 2021–2025 das 521 estações do INMET.",
    norma: "ABNT NBR 15220-3:2024 · INMET",
  },
  {
    passo: "02",
    icon: Sun,
    titulo: "Relevo 3D & Insolação Real",
    desc: "Modelamos a trajetória solar nas 4 estações considerando o gabarito e o sombreamento real de prédios e árvores do entorno via satélite (DSM).",
    norma: "Satélite DSM · Carta Solar 3D",
  },
  {
    passo: "03",
    icon: Droplets,
    titulo: "Física das Construções",
    desc: "Avaliamos risco de condensação e mofo por ponto de orvalho, ganho térmico em fachadas, iluminação em camadas e potencial de captação pluvial.",
    norma: "ISO 13788 · NBR 15575 · NBR 15527",
  },
  {
    passo: "04",
    icon: FileText,
    titulo: "Decisão, Laudo & Selos",
    desc: "Entregamos relatórios técnicos claros em A4 e pré-diagnósticos alinhados aos critérios de LEED, WELL, EDGE, AQUA-HQE e Selo Casa Azul + CAIXA.",
    norma: "Laudo A4 · Roteiro de Certificação",
  },
] as const;

const PERFIS_ATENDIDOS = [
  {
    icon: Ruler,
    tag: "Arquitetos & Engenheiros",
    titulo: "Decisões técnicas respaldadas em minutos",
    desc: "Consulte o zoneamento bioclimático, o climograma real e a carta solar do lote antes de definir aberturas, brises, vidros e especificação de envoltória.",
    ctaLabel: "Explorar Clima BR",
    ctaTo: "/clima" as const,
  },
  {
    icon: Building2,
    tag: "Incorporadoras & Construtoras",
    titulo: "Menos patologias, crédito verde e mais VGV",
    desc: "Reduza riscos de superaquecimento e mofo no pós-obra, qualifique o produto para financiamentos com juros menores e apresente diferenciais auditáveis.",
    ctaLabel: "Ver Guia de Certificações",
    ctaTo: "/referencias" as const,
  },
  {
    icon: Home,
    tag: "Compradores & Investidores",
    titulo: "Clareza antes de comprar ou reformar",
    desc: "Descubra como o sol bate em cada fachada e andar ao longo do ano, se há risco de calor excessivo à tarde ou umidade no inverno — sem surpresas após a entrega.",
    ctaLabel: "Abrir Laboratório Educativo",
    ctaTo: "/educativo" as const,
  },
] as const;

function SobreHeroIllustration() {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 640 520"
      className="h-full w-full"
      role="img"
      aria-label="Diagrama de clima, território e bem-estar aplicados à arquitetura"
    >
      <defs>
        <radialGradient id={`${uid}-sobreGlow`} cx="55%" cy="42%" r="65%">
          <stop offset="0%" stopColor="var(--primary, #255841)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--primary, #255841)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-sobreTerrain`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--primary, #255841)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--primary, #255841)" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <circle cx="330" cy="255" r="250" fill={`url(#${uid}-sobreGlow)`} />

      <g transform="translate(75,75)">
        {/* território em perspectiva */}
        <path
          d="M35 286L244 179 475 287 263 402z"
          fill={`url(#${uid}-sobreTerrain)`}
          stroke="var(--primary, #255841)"
          strokeOpacity="0.58"
          strokeWidth="1.5"
        />
        <g fill="none" stroke="var(--primary, #255841)" strokeOpacity="0.3" strokeWidth="1">
          <path d="M83 310L292 204 426 267M131 333L340 227 378 245M178 357L387 251M244 179v93M190 207v93M137 234v93M85 260v92" />
        </g>

        {/* edifício / ambiente */}
        <path
          d="M185 251L285 200 378 245 278 298z"
          fill="var(--primary, #255841)"
          fillOpacity="0.22"
          stroke="var(--primary, #255841)"
          strokeOpacity="0.75"
        />
        <path
          d="M185 251v-114l100-51v114z"
          fill="#15261F"
          stroke="var(--primary, #255841)"
          strokeOpacity="0.7"
        />
        <path
          d="M285 86l93 45v114l-93-45z"
          fill="var(--primary, #255841)"
          fillOpacity="0.14"
          stroke="var(--primary, #255841)"
          strokeOpacity="0.7"
        />
        {[0, 1, 2].map((row) =>
          [0, 1].map((col) => (
            <path
              key={`${row}-${col}`}
              d={`M${203 + col * 35} ${157 + row * 29}l22-11v23l-22 11z`}
              fill="#7dd3fc"
              fillOpacity="0.28"
              stroke="#7dd3fc"
              strokeOpacity="0.55"
            />
          )),
        )}
        <path
          d="M302 128l52 25v30l-52-25zM302 193l52 25v18l-52-25z"
          fill="#f59e0b"
          fillOpacity="0.38"
        />

        {/* sol e leitura solar */}
        <g stroke="#d97706" strokeLinecap="round" strokeWidth="2">
          <circle cx="413" cy="52" r="21" fill="#f59e0b" fillOpacity="0.18" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => {
            const r = (d * Math.PI) / 180;
            return (
              <line
                key={d}
                x1={413 + Math.cos(r) * 31}
                y1={52 + Math.sin(r) * 31}
                x2={413 + Math.cos(r) * 40}
                y2={52 + Math.sin(r) * 40}
              />
            );
          })}
        </g>
        <path
          d="M399 73L340 160"
          stroke="#d97706"
          strokeOpacity="0.75"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />

        {/* vegetação e ventilação */}
        <g fill="var(--primary, #255841)">
          <path d="M104 293c-35-32-20-77 9-88 24 26 14 65-9 88z" opacity="0.75" />
          <path d="M112 289c4-39 33-53 55-38-7 26-27 42-55 38z" opacity="0.55" />
          <path d="M119 303v-74" stroke="var(--primary, #255841)" strokeWidth="3" />
        </g>
        <g
          fill="none"
          stroke="var(--primary, #255841)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.75"
        >
          <path d="M57 143c37-30 66-22 85 0 17 20 37 19 59 2" strokeDasharray="6 7">
            <animate
              attributeName="stroke-dashoffset"
              from="0"
              to="-39"
              dur="3s"
              repeatCount="indefinite"
            />
          </path>
          <path d="M48 165c34-24 60-17 79 1 17 18 34 17 49 4" />
        </g>
      </g>

      {/* etiquetas técnicas */}
      <g transform="translate(32,102)">
        <rect width="154" height="60" rx="10" fill="#18221F" stroke="#2D4A3E" strokeWidth="1.2" />
        <circle cx="18" cy="20" r="4" fill="#4ADE80">
          <animate attributeName="opacity" values="1;.3;1" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <text
          x="30"
          y="24"
          fontSize="9"
          fill="#86EFAC"
          fontFamily="monospace"
          fontWeight="bold"
          letterSpacing="1"
        >
          CLIMA E TERRITÓRIO
        </text>
        <text x="14" y="44" fontSize="10" fill="#E2E8F0" fontFamily="monospace">
          sol · vento · água · solo
        </text>
      </g>
      <g transform="translate(414,383)">
        <rect width="178" height="61" rx="10" fill="#18221F" stroke="#2D4A3E" strokeWidth="1.2" />
        <text
          x="14"
          y="23"
          fontSize="9"
          fill="#86EFAC"
          fontFamily="monospace"
          fontWeight="bold"
          letterSpacing="1"
        >
          BEM-ESTAR MENSURÁVEL
        </text>
        <text x="14" y="44" fontSize="10" fill="#E2E8F0" fontFamily="monospace">
          luz · ar · conforto · saúde
        </text>
      </g>
    </svg>
  );
}

function PilarIcon({ id, color }: { id: (typeof PILARES)[number]["id"]; color: string }) {
  if (id === "engenharia") {
    return (
      <svg viewBox="0 0 80 80" className="size-14" fill="none" aria-hidden="true">
        <path
          d="M13 57L39 17l28 40H13z"
          fill={color}
          fillOpacity=".12"
          stroke={color}
          strokeWidth="1.75"
        />
        <path d="M13 57l27-14 27 14M40 17v40" stroke={color} strokeOpacity=".8" strokeWidth="1.5" />
        <circle cx="40" cy="43" r="4" fill={color}>
          <animate attributeName="r" values="3;5;3" dur="2s" repeatCount="indefinite" />
        </circle>
      </svg>
    );
  }
  if (id === "filosofia") {
    return (
      <svg viewBox="0 0 80 80" className="size-14" fill="none" aria-hidden="true">
        <circle
          cx="40"
          cy="27"
          r="10"
          fill={color}
          fillOpacity=".18"
          stroke={color}
          strokeWidth="1.75"
        />
        <path
          d="M22 63c1-15 9-23 18-23s17 8 18 23M13 43c8-6 14-7 20-2M67 43c-8-6-14-7-20-2"
          stroke={color}
          strokeLinecap="round"
          strokeWidth="1.75"
        />
        <circle cx="14" cy="43" r="3" fill={color} />
        <circle cx="66" cy="43" r="3" fill={color} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className="size-14" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="25" stroke={color} strokeOpacity=".35" strokeWidth="1.75" />
      <path
        d="M22 41h9l5-12 8 24 5-12h10"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.1"
      />
      <circle cx="40" cy="40" r="4" fill={color}>
        <animate attributeName="opacity" values="1;.3;1" dur="1.8s" repeatCount="indefinite" />
      </circle>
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
    <InstitutionalLayout>
      {/* ── 1. Hero Editorial ── */}
      <section className="grid grid-cols-1 items-center gap-8 pb-12 pt-10 sm:gap-12 sm:pb-16 sm:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:pt-20">
        <div className="animate-fade-up">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#3A7D5E]/25 bg-[#EBF3EE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#255841]">
            <Sparkles className="size-3.5 text-[#3A7D5E]" />
            EcomindsX · Plataforma Vector-X
          </div>

          <h1 className="max-w-3xl text-display text-3xl font-semibold leading-[1.08] tracking-tight text-[#18221F] sm:text-4xl md:text-5xl">
            Inteligência ambiental para transformar dados em{" "}
            <span className="text-[#255841]">decisões melhores de projeto.</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4F5E59] sm:text-lg">
            Conectamos clima real, relevo urbano 3D e ciência do conforto para orientar edificações
            mais eficientes, saudáveis e resilientes — antes que a primeira linha da planta seja
            fechada.
          </p>

          <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-[#5D6B66] sm:text-base">
            A <strong className="font-semibold text-[#18221F]">EcomindsX</strong> nasceu para tirar
            a sustentabilidade do campo abstrato e levá-la para a engenharia prática: com métricas
            oficiais, normas brasileiras atualizadas e leitura clara para arquitetos, incorporadoras
            e clientes finais.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link
              to="/clima"
              className="inline-flex items-center gap-2 rounded-xl bg-[#255841] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-[#1D4633]"
            >
              <Compass className="size-4" />
              <span>Explorar Zoneamento (Clima BR)</span>
              <ArrowRight className="size-4" />
            </Link>
            <a
              href={CONTACT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CFDAD1] bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#18221F] transition hover:border-[#255841] hover:text-[#255841]"
            >
              <WhatsAppIcon className="size-4 text-[#1FA855]" />
              <span>Conversar com a equipe</span>
            </a>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
          <div className="pointer-events-none absolute inset-[12%] rounded-full bg-[#3A7D5E]/10 blur-3xl" />
          <div className="relative aspect-[1.2] overflow-hidden rounded-3xl border border-[#DCE4DF] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF] p-3 shadow-[0_22px_50px_-28px_rgba(24,34,31,0.28)] sm:p-5">
            <SobreHeroIllustration />
          </div>
        </div>
      </section>

      {/* ── 2. Faixa de Evidências & Base Técnica ── */}
      <section className="mb-14 sm:mb-20">
        <div className="grid grid-cols-2 gap-3 rounded-3xl border border-[#DCE4DF] bg-white p-4 shadow-2xs sm:p-6 lg:grid-cols-4">
          {[
            {
              valor: MUNICIPIOS_BRASIL.length.toLocaleString("pt-BR"),
              rotulo: "Municípios mapeados",
              detalhe: "ABNT NBR 15220-3:2024",
              icon: Compass,
            },
            {
              valor: String(ESTACOES_INMET.length),
              rotulo: "Estações INMET reais",
              detalhe: "Série mensal 2021–2025",
              icon: CloudRain,
            },
            {
              valor: "3D DSM",
              rotulo: "Relevo & sombra real",
              detalhe: "Análise solar por fachada",
              icon: Sun,
            },
            {
              valor: "6 Selos",
              rotulo: "Roteiro de certificações",
              detalhe: "LEED · WELL · EDGE · Casa Azul",
              icon: Award,
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.rotulo}
                className="rounded-2xl border border-[#EEF3F0] bg-[#F7FAF8] p-3.5 sm:p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-2xl font-bold text-[#255841] sm:text-3xl tabular-nums">
                    {stat.valor}
                  </span>
                  <span className="inline-flex size-8 items-center justify-center rounded-xl bg-white text-[#3A7D5E] border border-[#DCE4DF]">
                    <Icon className="size-4" />
                  </span>
                </div>
                <p className="mt-2 text-xs sm:text-sm font-bold text-[#18221F]">{stat.rotulo}</p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#6B7570]">
                  {stat.detalhe}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 3. Os Três Pilares ── */}
      <section id="pilares" className="mb-16 sm:mb-24">
        <div className="mb-3 flex items-center gap-3">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#255841]">
            Três Pilares
          </span>
          <span className="h-px flex-1 bg-[#DCE4DF]" />
        </div>
        <h2 className="mb-3 max-w-2xl text-display text-2xl font-semibold leading-tight text-[#18221F] sm:text-3xl md:text-4xl">
          Projetar melhor é enxergar além da planta.
        </h2>
        <p className="mb-8 max-w-2xl text-sm leading-relaxed text-[#52605B] sm:mb-10 sm:text-base">
          Três leituras se encontram em cada decisão: o lugar onde se constrói, as pessoas que vão
          viver ali e as condições físicas que sustentam seu conforto e saúde ao longo do tempo.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
          {PILARES.map((pilar) => (
            <article
              key={pilar.id}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#DCE4DF] bg-white p-5 text-left shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:border-[#3A7D5E]/50 hover:shadow-md sm:p-6"
            >
              <span
                className="absolute inset-x-0 top-0 h-1"
                style={{ background: pilar.cor, opacity: 0.85 }}
              />

              <div>
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div
                    className="flex size-14 items-center justify-center rounded-2xl border"
                    style={{
                      borderColor: `${pilar.cor}33`,
                      backgroundColor: `${pilar.cor}10`,
                    }}
                  >
                    <PilarIcon id={pilar.id} color={pilar.cor} />
                  </div>
                  <span
                    className="font-mono text-xs font-bold tracking-[0.2em]"
                    style={{ color: pilar.cor }}
                  >
                    {pilar.numero}
                  </span>
                </div>

                <p
                  className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em]"
                  style={{ color: pilar.cor }}
                >
                  {pilar.subtitulo}
                </p>
                <h3 className="mb-2.5 text-display text-xl font-semibold text-[#18221F]">
                  {pilar.titulo}
                </h3>
                <p className="text-sm leading-relaxed text-[#52605B]">{pilar.corpo}</p>
              </div>

              <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#EEF3F0] pt-4">
                {pilar.entregas.map((entrega) => (
                  <span
                    key={entrega}
                    className="rounded-full border px-2.5 py-1 font-mono text-[9.5px] font-semibold"
                    style={{
                      color: pilar.cor,
                      borderColor: `${pilar.cor}35`,
                      backgroundColor: `${pilar.cor}0D`,
                    }}
                  >
                    {entrega}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ── 4. Método Vector-X (Do Território ao Laudo) ── */}
      <section className="mb-16 sm:mb-24 rounded-3xl border border-[#D4E2D8] bg-gradient-to-br from-[#F4F8F5] via-white to-[#EAF2EC] p-6 sm:p-8 lg:p-10">
        <div className="max-w-2xl">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#255841]">
            Metodologia · Ciência Aplicada
          </span>
          <h2 className="mt-1.5 text-display text-2xl font-semibold leading-tight text-[#18221F] sm:text-3xl">
            Como o Vector-X transforma física ambiental em clareza prática
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#52605B]">
            Sem tabelas genéricas nem suposições: cada diagnóstico segue quatro camadas auditáveis,
            do macroclima brasileiro ao detalhe da fachada.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {METODO_ETAPAS.map((etapa) => {
            const Icon = etapa.icon;
            return (
              <div
                key={etapa.passo}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE4DF] bg-white p-5 shadow-2xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl bg-[#EBF3EE] text-[#255841]">
                      <Icon className="size-4" />
                    </span>
                    <span className="font-mono text-xs font-bold text-[#7A8D84]">
                      {etapa.passo}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#18221F]">{etapa.titulo}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#52605B]">{etapa.desc}</p>
                </div>
                <span className="mt-4 block border-t border-[#EEF3F0] pt-3 font-mono text-[10px] font-semibold text-[#255841]">
                  {etapa.norma}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 5. Para Quem Construímos ── */}
      <section className="mb-16 sm:mb-24">
        <div className="mb-3 flex items-center gap-3">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#255841]">
            Aplicações Reais
          </span>
          <span className="h-px flex-1 bg-[#DCE4DF]" />
        </div>
        <h2 className="mb-8 max-w-2xl text-display text-2xl font-semibold leading-tight text-[#18221F] sm:text-3xl">
          Feito para quem projeta, incorpora ou escolhe um imóvel com critério.
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 sm:gap-5">
          {PERFIS_ATENDIDOS.map((perfil) => {
            const Icon = perfil.icon;
            return (
              <div
                key={perfil.tag}
                className="flex flex-col justify-between rounded-3xl border border-[#DCE4DF] bg-white p-6 shadow-2xs transition hover:border-[#3A7D5E]/50 hover:shadow-md"
              >
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#3A7D5E]/25 bg-[#EBF3EE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
                    <Icon className="size-3.5" />
                    {perfil.tag}
                  </span>
                  <h3 className="mt-4 text-display text-xl font-semibold leading-snug text-[#18221F]">
                    {perfil.titulo}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#52605B]">{perfil.desc}</p>
                </div>

                <Link
                  to={perfil.ctaTo}
                  className="mt-6 inline-flex items-center gap-1.5 border-t border-[#EEF3F0] pt-4 text-xs font-bold text-[#255841] hover:underline"
                >
                  <span>{perfil.ctaLabel}</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 6. CTA Editorial de Contato Direto ── */}
      <section className="rounded-3xl border border-[#3A7D5E]/30 bg-gradient-to-r from-[#18221F] via-[#1F342B] to-[#255841] p-6 text-white shadow-sm sm:p-9">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200">
              <Sparkles className="size-3.5 text-amber-300" />
              Vamos conversar sobre o seu projeto
            </span>
            <h2 className="mt-2 text-display text-2xl font-semibold text-white sm:text-3xl">
              Quer levar inteligência bioclimática ou certificação para o seu empreendimento?
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-emerald-100/90">
              Fale diretamente com a equipe da EcomindsX para diagnósticos sob medida, estudos de
              zoneamento, consultoria de conforto ambiental ou parcerias com escritórios e
              incorporadoras.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col shrink-0">
            <a
              href={CONTACT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#1EBE5D]"
            >
              <WhatsAppIcon className="size-4" />
              <span>WhatsApp · {CONTACT_WHATSAPP_DISPLAY}</span>
            </a>
            <a
              href={CONTACT_EMAIL_URL}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              <Mail className="size-4" />
              <span>{CONTACT_EMAIL}</span>
            </a>
            {LIBERAR_ANALISES && (
              <Link
                to="/wellness-analise-solar"
                search={{} as any}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-[#18221F] transition hover:bg-emerald-50"
              >
                <span>Gerar Diagnóstico 3D</span>
                <ArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
        </div>
      </section>
    </InstitutionalLayout>
  );
}

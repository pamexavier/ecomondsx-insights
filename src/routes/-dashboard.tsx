import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  CloudRain,
  Compass,
  Droplets,
  FileText,
  Lightbulb,
  MapPin,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import { ComparadorHeroHome, VitrineEstudosHome } from "@/components/ComparadorHeroHome";
import {
  buscarMunicipios,
  corBadgeZona,
  ESTACOES_INMET,
  MUNICIPIOS_BRASIL,
  NOMES_UFS,
} from "@/lib/climaBrasil";
import { LIBERAR_ANALISES } from "@/lib/flags";

const ROTA_ANALISE = "/wellness-analise-solar";

const ENTREGAS_LAUDO = [
  {
    numero: "01",
    icon: Sun,
    tag: "Trajetória + Satélite DSM",
    titulo: "Simulação Solar 3D & Sombra Real do Entorno",
    desc: "Veja hora a hora, nas 4 estações, onde o sol entra na fachada e quais prédios ou árvores bloqueiam a insolação real.",
    metrica: "Carta solar + maquete 3D",
  },
  {
    numero: "02",
    icon: CloudRain,
    tag: "521 Estações Oficiais",
    titulo: "Climograma Real de 12 Meses (INMET)",
    desc: "Temperaturas máximas, mínimas, umidade relativa e chuvas mês a mês da estação meteorológica mais próxima do imóvel.",
    metrica: "Série 2021–2025",
  },
  {
    numero: "03",
    icon: Droplets,
    tag: "ISO 13788 & NBR 15527",
    titulo: "Risco de Mofo no Inverno & Captação de Chuva",
    desc: "Diagnóstico higrotérmico de parede fria com ponto de orvalho, meses críticos do ano e volume aproveitável de água pluvial.",
    metrica: "Prevenção de patologias",
  },
  {
    numero: "04",
    icon: FileText,
    tag: "Pronto para Apresentação",
    titulo: "Laudo Técnico em PDF A4 Personalizável",
    desc: "Relatório completo e paginado com guia de cômodos, materiais recomendados e captura 3D — pronto para cliente ou incorporadora.",
    metrica: "Exportação A4 imediata",
  },
] as const;

export default function Home() {
  const navigate = useNavigate();
  const [termoCidade, setTermoCidade] = useState("");
  const [buscaFocada, setBuscaFocada] = useState(false);

  const sugestoesCidade = useMemo(() => {
    const q = termoCidade.trim();
    if (!q) return [];
    return buscarMunicipios({ termo: q, limite: 6 });
  }, [termoCidade]);

  const abrirPrimeiraCidade = () => {
    if (sugestoesCidade.length === 0) {
      navigate({ to: "/clima" });
      return;
    }
    navigate({ to: "/clima/$slug", params: { slug: sugestoesCidade[0].slug } });
  };

  return (
    <div className="home-theme relative min-h-screen bg-background text-foreground selection:bg-[#255841] selection:text-white">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .home-theme {
              --font-display: 'Newsreader', Georgia, serif;
              --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
              --font-mono: 'JetBrains Mono', monospace;
              --background: #F5F6F2;
              --foreground: #18221F;
              --card: #FFFFFF;
              --card-foreground: #18221F;
              --primary: #255841;
              --primary-foreground: #FFFFFF;
              --secondary: #EBF0EC;
              --secondary-foreground: #18221F;
              --muted: #EBF0EC;
              --muted-foreground: #6E7D77;
              --accent: #DCEFE3;
              --accent-foreground: #255841;
              --border: #DCE2DD;
              --border-strong: #CFDAD1;
              --input: #DCE2DD;
              --ring: #3A7D5E;
              font-family: var(--font-sans);
            }
            body:has(.home-theme) > header {
              --color-line: #DCE2DD;
              --color-surface: #F5F6F2;
              --color-ink-soft: #6E7D77;
              --color-brand-strong: #255841;
              --color-brand: #3A7D5E;
              --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
              background-color: rgb(245 246 242 / 95%);
              font-family: var(--font-sans);
            }
          `,
        }}
      />

      <main className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 pb-20 sm:pb-28 overflow-x-clip">
        {/* ── 1. HERO EDITORIAL + AÇÃO IMEDIATA + COMPARADOR ESCURO EM LARGURA TOTAL ── */}
        <section className="pt-4 sm:pt-6 lg:pt-7 pb-10 sm:pb-14">
          <div className="space-y-5 sm:space-y-6">
            <div className="w-full space-y-3 sm:space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/8 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-primary">
                  <Sparkles className="size-3" />
                  Vector-X · Inteligência Bioclimática &amp; Solar 3D
                </span>
                <div className="hidden sm:flex flex-wrap gap-x-4 text-[10.5px] font-mono uppercase tracking-wider text-muted-foreground">
                  <span>NBR 15220-3:2024</span>
                  <span>{ESTACOES_INMET.length} estações INMET</span>
                  <span>{MUNICIPIOS_BRASIL.length.toLocaleString("pt-BR")} municípios</span>
                </div>
              </div>

              <h1 className="text-display text-[clamp(1.7rem,3.2vw,2.85rem)] font-medium tracking-tight text-foreground leading-[1.07]">
                Descubra como o sol, o clima e a luz se comportam no seu imóvel —{" "}
                <span className="text-primary">antes de comprar, projetar ou reformar.</span>
              </h1>

              <p className="text-[clamp(0.875rem,1.12vw,1.02rem)] text-muted-foreground leading-relaxed max-w-4xl">
                Somos a EcomindsX. No Vector-X, transformamos dados reais de sol, relevo 3D de
                satélite e clima oficial do Brasil em diagnósticos claros de conforto, energia e
                bem-estar para imóveis e projetos.
              </p>

              {/* Barra de Ação Imediata: Busca de Cidade (Clima BR) + CTA Direto para o Laudo 3D */}
              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 max-w-xl">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={termoCidade}
                    onFocus={() => setBuscaFocada(true)}
                    onBlur={() => window.setTimeout(() => setBuscaFocada(false), 160)}
                    onChange={(e) => setTermoCidade(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        abrirPrimeiraCidade();
                      }
                    }}
                    placeholder="Consultar clima de uma cidade (ex: Porto Alegre, Curitiba, São Paulo...)"
                    aria-label="Buscar clima de qualquer município do Brasil"
                    className="w-full rounded-xl border border-[#CFDAD1] bg-white py-2.5 sm:py-3 pr-24 pl-10 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/80 shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="button"
                    onClick={abrirPrimeiraCidade}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-lg bg-[#EBF3EE] px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-primary transition hover:bg-primary hover:text-white cursor-pointer !min-h-0"
                  >
                    Clima BR →
                  </button>

                  {buscaFocada && sugestoesCidade.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white shadow-xl">
                      {sugestoesCidade.map((m) => (
                        <Link
                          key={m.slug}
                          to="/clima/$slug"
                          params={{ slug: m.slug }}
                          className="flex items-center justify-between gap-2 border-b border-[#EEF3F0] px-3.5 py-2.5 text-left transition last:border-b-0 hover:bg-[#F7FAF8]"
                        >
                          <div className="min-w-0">
                            <span className="block truncate text-xs sm:text-sm font-bold text-[#18221F]">
                              {m.nome} — {m.uf}
                            </span>
                            <span className="block text-[10.5px] text-[#6B7570]">
                              {NOMES_UFS[m.uf]} · climograma 12 meses + mofo ISO 13788
                            </span>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-extrabold ${corBadgeZona(m.zonaNumero)}`}
                          >
                            ZB {m.zonaCodigo}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {LIBERAR_ANALISES ? (
                  <Link
                    to={ROTA_ANALISE as any}
                    search={{} as any}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                  >
                    <Building2 className="size-4" />
                    <span>Gerar Laudo Solar 3D</span>
                    <ArrowRight className="size-4" />
                  </Link>
                ) : (
                  <Link
                    to="/educativo"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                  >
                    <span>Explorar Laboratório</span>
                    <ArrowRight className="size-4" />
                  </Link>
                )}
              </div>
            </div>

            {/* Palco Comparador Cinematográfico */}
            <ComparadorHeroHome />
          </div>
        </section>

        {/* ── 2. SEÇÃO ÂNCORA ESCURA: O QUE VOCÊ RECEBE NO LAUDO VECTOR-X ── */}
        <section className="mb-14 sm:mb-16 overflow-hidden rounded-3xl border border-[#233B30] bg-gradient-to-br from-[#102019] via-[#152B21] to-[#1D3C2E] p-6 sm:p-9 lg:p-10 text-white shadow-[0_24px_60px_-24px_rgba(16,32,25,0.5)]">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between border-b border-white/10 pb-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                <Sparkles className="size-3.5 text-amber-300" />
                O que entrega na prática · Da coordenada ao PDF A4
              </span>
              <h2 className="mt-2 text-display text-2xl sm:text-3xl lg:text-[2.1rem] font-medium leading-tight text-white">
                Um diagnóstico técnico completo do seu endereço, pronto para decidir ou apresentar.
              </h2>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-emerald-100/80">
                Sem achismo nem tabela genérica: cruzamos o seu ponto exato no mapa com relevo 3D
                urbano, normal climatológica real do INMET e critérios da NBR 15220-3:2024.
              </p>
            </div>

            {LIBERAR_ANALISES && (
              <Link
                to={ROTA_ANALISE as any}
                search={{} as any}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-xs sm:text-sm font-extrabold text-[#102019] shadow-sm transition hover:bg-emerald-50"
              >
                <span>Analisar meu endereço agora</span>
                <ArrowRight className="size-4" />
              </Link>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ENTREGAS_LAUDO.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.numero}
                  className="flex flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.05] p-4 sm:p-5 backdrop-blur-xs transition hover:border-emerald-400/35 hover:bg-white/[0.08]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
                        <Icon className="size-4" />
                      </span>
                      <span className="font-mono text-[10px] font-bold text-emerald-200/60">
                        {item.numero}
                      </span>
                    </div>
                    <p className="mt-3 font-mono text-[9.5px] font-bold uppercase tracking-wider text-emerald-300">
                      {item.tag}
                    </p>
                    <h3 className="mt-1 text-display text-base sm:text-lg font-medium leading-snug text-white">
                      {item.titulo}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-emerald-100/75">{item.desc}</p>
                  </div>
                  <div className="mt-4 border-t border-white/10 pt-2.5 font-mono text-[10px] font-semibold text-amber-200/90">
                    ✓ {item.metrica}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── 3. AS 3 PORTAS DE ENTRADA DA PLATAFORMA ── */}
        <section className="mb-14 sm:mb-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                Ecossistema Vector-X
              </span>
              <h2 className="mt-1 text-display text-2xl sm:text-3xl font-medium text-foreground">
                Comece pelo que faz mais sentido para você hoje
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {/* Porta 1: Diagnóstico 3D */}
            <Link
              to={(LIBERAR_ANALISES ? ROTA_ANALISE : "/educativo") as any}
              search={{} as any}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Building2 className="size-5" />
                  </span>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                    Endereço exato
                  </span>
                </div>
                <h3 className="mt-4 text-display text-xl font-medium text-foreground group-hover:text-primary transition-colors">
                  Diagnóstico Solar 3D &amp; Laudo PDF
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                  Para quem está avaliando um apartamento, terreno ou projeto: simule a sombra real
                  dos prédios vizinhos, carta solar, climograma e gere o PDF A4.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs font-bold text-primary">
                <span>Abrir Diagnóstico por Endereço</span>
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>

            {/* Porta 2: Clima BR (com o Mapa Interativo + 5.570 cidades) */}
            <Link
              to="/clima"
              className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-700">
                    <Compass className="size-5" />
                  </span>
                  <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-sky-800">
                    Mapa + 5.570 cidades
                  </span>
                </div>
                <h3 className="mt-4 text-display text-xl font-medium text-foreground group-hover:text-primary transition-colors">
                  Clima BR · Mapa &amp; Zonas NBR 15220
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                  Explore o mapa interativo das 12 zonas bioclimáticas do Brasil, consulte o
                  climograma real de 12 meses, risco de mofo e calculadora de cisterna da sua
                  cidade.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs font-bold text-primary">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5" />
                  Explorar Mapa e Municípios
                </span>
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>

            {/* Porta 3: Laboratório Educativo */}
            <Link
              to="/educativo"
              className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-700">
                    <Lightbulb className="size-5" />
                  </span>
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                    Simuladores visuais
                  </span>
                </div>
                <h3 className="mt-4 text-display text-xl font-medium text-foreground group-hover:text-primary transition-colors">
                  Laboratório Educativo Interativo
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                  Teste ao vivo iluminação sem reflexo na TV, fachada Oeste com brise, física do
                  mofo (ponto de orvalho), ventilação cruzada e simulador de cômodo 3D.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs font-bold text-primary">
                <span>Abrir Laboratório Educativo</span>
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          </div>
        </section>

        {/* ── 4. VITRINE FOTOGRÁFICA DE ESTUDOS DE CASO ── */}
        <VitrineEstudosHome />

        {/* ── 5. RODAPÉ EDITORIAL LEVE (NOTÍCIAS & WELLNESS) ── */}
        <section className="border-t border-border pt-12 sm:pt-14 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div>
            <span className="text-mono text-[10px] font-bold uppercase tracking-[0.15em] text-primary">
              Radar técnico &amp; Wellness
            </span>
            <h3 className="mt-1 text-display text-xl sm:text-2xl font-medium text-foreground">
              Acompanhe novidades em construção sustentável, certificações e bem-estar.
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/noticias"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              <span>Explorar notícias</span>
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              to="/padroes-wellness"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-xs sm:text-sm font-semibold text-foreground transition hover:border-primary/50 hover:text-primary"
            >
              <span>Padrões Wellness</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

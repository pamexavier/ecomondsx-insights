import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Building2, Search } from "lucide-react";
import { ExemploRelatorioHome } from "@/components/ExemploRelatorioHome";
import { VitrineEstudosHome } from "@/components/VitrineEstudosHome";
import { CAPITAIS_HOME, TOTAL_ESTACOES_INMET, TOTAL_MUNICIPIOS } from "@/data/clima/totais";
import { LIBERAR_ANALISES } from "@/lib/flags";

/** A base das 5.570 cidades só é baixada quando a pessoa usa a busca. */
type BaseClima = typeof import("@/lib/climaBrasil");

const ROTA_ANALISE = "/wellness-analise-solar";

const ENTREGAS_RELATORIO = [
  {
    id: "solar-3d",
    titulo: "Simulação solar 3D e sombra real do entorno",
    desc: "Mapeamento hora a hora nas quatro estações, estimando onde o sol incide na fachada e quais prédios ou árvores bloqueiam a luz.",
    especificacao: "Carta solar + relevo DSM",
  },
  {
    id: "climograma",
    titulo: "Climograma real de 12 meses",
    desc: "Temperaturas máximas e mínimas, umidade relativa e chuvas mês a mês: Normal Climatológica 1991–2020 onde há estação convencional local, grade BR-DWGD 1991–2020 para chuvas e série 2021–2025 das estações automáticas.",
    especificacao: "Normais 1991–2020 + 521 estações INMET",
  },
  {
    id: "higrotermico",
    titulo: "Risco de mofo no inverno e captação de chuva",
    desc: "Diagnóstico higrotérmico de parede fria com cálculo de ponto de orvalho, meses críticos e volume aproveitável de água pluvial.",
    especificacao: "ISO 13788 / NBR 15527",
  },
  {
    id: "pdf-a4",
    titulo: "Relatório técnico em PDF A4 pronto para entrega",
    desc: "Documento paginado com recomendações por cômodo, especificação de materiais e capturas 3D — pronto para cliente ou incorporadora.",
    especificacao: "Exportação A4 imediata",
  },
] as const;

export default function Home() {
  const navigate = useNavigate();
  const [termoCidade, setTermoCidade] = useState("");
  const [buscaFocada, setBuscaFocada] = useState(false);

  const [baseClima, setBaseClima] = useState<BaseClima | null>(null);
  const [avisoBusca, setAvisoBusca] = useState<string | null>(null);
  const campoCidadeRef = useRef<HTMLInputElement>(null);

  const carregarBase = async (): Promise<BaseClima | null> => {
    if (baseClima) return baseClima;
    try {
      const base = await import("@/lib/climaBrasil");
      setBaseClima(base);
      return base;
    } catch {
      return null;
    }
  };

  const sugestoesCidade = useMemo(() => {
    const q = termoCidade.trim();
    if (!q || !baseClima) return [];
    return baseClima.buscarMunicipios({ termo: q, limite: 6 });
  }, [termoCidade, baseClima]);
  const nadaEncontrado = Boolean(
    baseClima && termoCidade.trim() && sugestoesCidade.length === 0,
  );

  const abrirPrimeiraCidade = async () => {
    const termo = campoCidadeRef.current?.value.trim() ?? "";
    if (!termo) {
      setAvisoBusca("Digite o nome de uma cidade.");
      campoCidadeRef.current?.focus();
      return;
    }
    const base = await carregarBase();
    if (!base) {
      setAvisoBusca("Não foi possível buscar agora. Confira a conexão e tente de novo.");
      return;
    }
    const [primeira] = base.buscarMunicipios({ termo, limite: 1 });
    if (primeira) navigate({ to: "/clima/$slug", params: { slug: primeira.slug } });
    else campoCidadeRef.current?.focus();
  };

  return (
    <div className="home-theme relative min-h-screen bg-background font-sans text-foreground selection:bg-[#234B3A] selection:text-white">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .home-theme {
              --background: #F5F6F2;
              --foreground: #18221F;
              --card: #FFFFFF;
              --card-foreground: #18221F;
              --primary: #234B3A;
              --primary-foreground: #FFFFFF;
              --secondary: #EBF1EC;
              --secondary-foreground: #18221F;
              --muted: #EBF1EC;
              --muted-foreground: #55635D;
              --accent: #DCECE2;
              --accent-foreground: #234B3A;
              --border: #D7E0D9;
              --border-strong: #C6D3C9;
              --input: #C6D3C9;
              --ring: #234B3A;
            }
            body:has(.home-theme) > header {
              --color-line: #D7E0D9;
              --color-surface: #F5F6F2;
              --color-ink-soft: #55635D;
              --color-brand-strong: #234B3A;
              --color-brand: #2F664F;
              background-color: rgb(245 246 242 / 94%);
            }
          `,
        }}
      />

      <main className="relative mx-auto w-full max-w-6xl px-4 sm:px-6 pb-20 sm:pb-28 overflow-x-clip">
        {/* ── 1. ABERTURA EDITORIAL + AÇÃO PRINCIPAL + EXEMPLO DO RELATÓRIO ── */}
        <section className="animate-fade-up pt-8 pb-16 sm:pt-12 sm:pb-20">
          <div className="max-w-4xl">
            <h1 className="text-display text-[clamp(2.1rem,3.8vw,3.35rem)] font-medium leading-[1.08] tracking-[-0.025em] text-[#18221F]">
              Saiba como o sol, a sombra e o clima atingem o seu imóvel antes de comprar, projetar
              ou reformar.
            </h1>

            <p className="mt-4 max-w-[62ch] text-base leading-[1.6] text-[#55635D] sm:text-[1.0625rem]">
              No Vector-X da EcomindsX, cruzamos o relevo 3D urbano, estações oficiais do INMET e a
              NBR 15220-3:2024 para gerar um relatório técnico claro de insolação, conforto térmico e
              risco de mofo.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
              {LIBERAR_ANALISES ? (
                <Link
                  to={ROTA_ANALISE as any}
                  search={{} as any}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#234B3A] px-6 py-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1B3B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F6F2]"
                >
                  <Building2 className="size-4" aria-hidden="true" />
                  <span>Gerar Estudo Solar 3D</span>
                </Link>
              ) : (
                <Link
                  to="/educativo"
                  className="inline-flex items-center justify-center rounded-xl bg-[#234B3A] px-6 py-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1B3B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F6F2]"
                >
                  Abrir laboratório educativo
                </Link>
              )}

              <a
                href="#relatorio"
                className="inline-flex items-center justify-center py-2 text-sm font-semibold text-[#18221F] underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#234B3A] hover:decoration-[#234B3A]"
              >
                Ver o que entra no relatório
              </a>

              <a
                href="#clima-cidade"
                className="inline-flex items-center justify-center py-2 text-sm font-medium text-[#55635D] transition-colors hover:text-[#18221F]"
              >
                Consultar clima da minha cidade
              </a>
            </div>
          </div>

          {/* Especificações técnicas discretas ligando o cabeçalho ao palco visual */}
          <dl className="mt-8 mb-5 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-[#D7E0D9] pt-4 text-xs text-[#55635D]">
            <div className="flex items-baseline gap-2">
              <dt className="sr-only">Norma de referência</dt>
              <dd className="font-mono font-medium text-[#18221F]">ABNT NBR 15220-3:2024</dd>
              <span>zoneamento bioclimático</span>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="sr-only">Estações meteorológicas</dt>
              <dd className="font-mono font-medium text-[#18221F]">{TOTAL_ESTACOES_INMET}</dd>
              <span>estações oficiais do INMET</span>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="sr-only">Municípios cobertos</dt>
              <dd className="font-mono font-medium text-[#18221F]">
                {TOTAL_MUNICIPIOS.toLocaleString("pt-BR")}
              </dd>
              <span>municípios brasileiros cobertos</span>
            </div>
          </dl>

          {/* Exemplo do relatório: maquete, local, alturas do DSM e bloqueios */}
          <ExemploRelatorioHome />

          {/* Próximo passo de quem viu o exemplo: o próprio endereço ou o laboratório */}
          <div className="mt-12 flex flex-col gap-6 border-t border-[#D7E0D9] pt-10 lg:mt-14 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
            <div className="max-w-xl">
              <h2 className="text-display text-[clamp(1.5rem,2.2vw,2rem)] font-medium leading-[1.18] tracking-[-0.02em] text-[#18221F]">
                {LIBERAR_ANALISES
                  ? "Agora veja o sol no seu endereço."
                  : "Agora teste você mesmo no laboratório."}
              </h2>
              <p className="mt-2.5 text-base leading-relaxed text-[#55635D]">
                {LIBERAR_ANALISES &&
                  "Informe o endereço e veja a sombra dos vizinhos no seu imóvel. Ainda está só explorando? "}
                No laboratório, você compara fotos de antes e depois e testa luz, calor e mofo.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:shrink-0">
              {LIBERAR_ANALISES && (
                <Link
                  to={ROTA_ANALISE as any}
                  search={{} as any}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#234B3A] px-6 py-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1B3B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F6F2]"
                >
                  <Building2 className="size-4" aria-hidden="true" />
                  <span>Gerar Estudo Solar 3D</span>
                </Link>
              )}
              <Link
                to="/educativo"
                className="inline-flex items-center justify-center rounded-xl border border-[#234B3A]/30 bg-white px-6 py-3.5 text-sm font-semibold text-[#18221F] transition-colors hover:border-[#234B3A] hover:text-[#234B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F6F2]"
              >
                Conhecer o laboratório
              </Link>
            </div>
          </div>
        </section>

        {/* ── 2. O QUE ENTRA NO RELATÓRIO (COMPOSIÇÃO ASSIMÉTRICA EM 2 COLUNAS, SEM PAREDE DE CARDS) ── */}
        <section
          id="relatorio"
          className="relative border-t border-[#D7E0D9] py-16 sm:py-20 scroll-mt-20"
        >
          {/* Mantém links antigos com #laudo apontando para esta seção. */}
          <span id="laudo" className="absolute top-0 scroll-mt-20" aria-hidden="true" />
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
              <h2 className="text-display text-[clamp(1.7rem,2.6vw,2.35rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#18221F]">
                Da coordenada no mapa ao relatório técnico em PDF.
              </h2>
              <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-[#55635D] sm:text-base">
                Sem achismo nem tabela genérica: o diagnóstico cruza a geometria real da vizinhança
                com a série climática da estação mais próxima do terreno.
              </p>

              {LIBERAR_ANALISES && (
                <div className="mt-7">
                  <Link
                    to={ROTA_ANALISE as any}
                    search={{} as any}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#234B3A] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1B3B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F6F2]"
                  >
                    <Building2 className="size-4" aria-hidden="true" />
                    <span>Gerar Estudo Solar 3D</span>
                  </Link>
                  <p className="mt-2.5 text-xs text-[#55635D]">
                    PDF A4 paginado, pronto para apresentação a clientes ou incorporadoras.
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              <div className="divide-y divide-[#D7E0D9] border-t border-b border-[#D7E0D9]">
                {ENTREGAS_RELATORIO.map((item) => (
                  <div key={item.id} className="py-6 first:pt-5 last:pb-5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                      <h3 className="text-display text-xl font-medium leading-snug text-[#18221F]">
                        {item.titulo}
                      </h3>
                      <span className="shrink-0 font-mono text-xs font-medium text-[#234B3A]">
                        {item.especificacao}
                      </span>
                    </div>
                    <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#55635D]">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. CONSULTA GRATUITA POR CIDADE (CLIMA BR) + LABORATÓRIO EDUCATIVO ── */}
        <section
          id="clima-cidade"
          className="scroll-mt-20 rounded-2xl border border-[#D7E0D9] bg-[#EBF1EC] p-6 sm:p-10"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Busca imediata nos 5.570 municípios */}
            <div className="lg:col-span-7">
              <h2 className="text-display text-[clamp(1.5rem,2.2vw,2rem)] font-medium leading-[1.18] tracking-[-0.02em] text-[#18221F]">
                Ainda pesquisando a região? Consulte o clima de qualquer cidade do Brasil.
              </h2>
              <p className="mt-2.5 max-w-[58ch] text-sm leading-relaxed text-[#55635D]">
                Veja gratuitamente a zona bioclimática (NBR 15220-3:2024), o climograma de 12 meses,
                o risco sazonal de mofo e a calculadora de água de chuva do município.
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#55635D]"
                    aria-hidden="true"
                  />
                  <input
                    ref={campoCidadeRef}
                    type="search"
                    value={termoCidade}
                    aria-describedby="aviso-busca-cidade"
                    onFocus={() => {
                      setBuscaFocada(true);
                      void carregarBase();
                    }}
                    onBlur={() => window.setTimeout(() => setBuscaFocada(false), 160)}
                    onChange={(e) => {
                      setTermoCidade(e.target.value);
                      setAvisoBusca(null);
                      void carregarBase();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void abrirPrimeiraCidade();
                      }
                    }}
                    placeholder="Digite sua cidade"
                    aria-label="Buscar clima de qualquer município do Brasil"
                    className="w-full rounded-xl border border-[#C6D3C9] bg-white py-3 pr-4 pl-10 text-sm text-[#18221F] placeholder:text-[#55635D]/75 focus:border-[#234B3A] focus:outline-none focus:ring-2 focus:ring-[#234B3A]/20"
                  />

                  {buscaFocada && baseClima && sugestoesCidade.length > 0 && (
                    <div className="absolute right-0 left-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-[#D7E0D9] bg-white shadow-lg">
                      {sugestoesCidade.map((m) => (
                        <Link
                          key={m.slug}
                          to="/clima/$slug"
                          params={{ slug: m.slug }}
                          className="flex items-center justify-between gap-3 border-b border-[#EBF1EC] px-3.5 py-2.5 text-left transition-colors last:border-b-0 hover:bg-[#F5F6F2]"
                        >
                          <div className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-[#18221F]">
                              {m.nome}, {m.uf}
                            </span>
                            <span className="block text-xs text-[#55635D]">
                              {baseClima.NOMES_UFS[m.uf]} — climograma de 12 meses e risco de mofo
                            </span>
                          </div>
                          <span
                            className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${baseClima.corBadgeZona(m.zonaNumero)}`}
                          >
                            ZB {m.zonaCodigo}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void abrirPrimeiraCidade()}
                  className="shrink-0 rounded-xl bg-[#18221F] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#234B3A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#EBF1EC]"
                >
                  Consultar cidade
                </button>
              </div>
              <p
                id="aviso-busca-cidade"
                role="status"
                className="mt-2 text-sm font-medium text-[#8E1B2B] empty:hidden"
              >
                {nadaEncontrado
                  ? `Não achamos "${termoCidade.trim()}". Confira como o nome foi escrito.`
                  : avisoBusca}
              </p>

              <div className="mt-4">
                <Link
                  to="/clima"
                  className="text-sm font-semibold text-[#234B3A] underline decoration-[#234B3A]/35 underline-offset-4 transition-colors hover:decoration-[#234B3A]"
                >
                  Explorar o mapa das 12 zonas bioclimáticas
                </Link>
              </div>

              <nav aria-label="Clima das capitais" className="mt-5">
                <p className="text-sm text-[#55635D]">Ou vá direto para uma capital:</p>
                <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {CAPITAIS_HOME.map((m) => (
                    <li key={m.slug}>
                      <Link
                        to="/clima/$slug"
                        params={{ slug: m.slug }}
                        className="inline-block py-1 font-medium text-[#18221F] underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#234B3A] hover:decoration-[#234B3A]"
                      >
                        {m.nome}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            {/* Laboratório Educativo */}
            <div className="flex flex-col justify-between border-t border-[#D7E0D9] pt-8 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
              <div>
                <h2 className="text-display text-[clamp(1.35rem,1.9vw,1.7rem)] font-medium leading-[1.2] text-[#18221F]">
                  Laboratório educativo interativo
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#55635D]">
                  Teste ao vivo como orientação solar, brises, vidro seletivo, ventilação cruzada e
                  iluminação em camadas alteram temperatura, luz e umidade dentro de um ambiente.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/educativo"
                  className="inline-flex items-center justify-center rounded-xl border border-[#234B3A]/30 bg-white px-5 py-3 text-sm font-semibold text-[#18221F] transition-colors hover:border-[#234B3A] hover:text-[#234B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A]"
                >
                  Abrir laboratório educativo
                </Link>
                <Link
                  to="/comparador-materiais"
                  className="text-sm font-semibold text-[#234B3A] underline decoration-[#234B3A]/35 underline-offset-4 transition-colors hover:decoration-[#234B3A]"
                >
                  Comparador de materiais
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. ESTUDOS DE CASO EM DESTAQUE (GALERIA EDITORIAL 2×2 LIMPA) ── */}
        <VitrineEstudosHome />

        {/* ── 5. FECHAMENTO DE CONVERSÃO + RADAR EDITORIAL ── */}
        <section className="border-t border-[#D7E0D9] pt-14 sm:pt-16">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <h2 className="text-display text-[clamp(1.65rem,2.4vw,2.2rem)] font-medium leading-[1.16] tracking-[-0.02em] text-[#18221F]">
                Pronto para avaliar o seu terreno ou imóvel?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#55635D] sm:text-base">
                Insira o endereço para estimar a insolação 3D da vizinhança e emitir o relatório técnico
                em PDF.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {LIBERAR_ANALISES && (
                <Link
                  to={ROTA_ANALISE as any}
                  search={{} as any}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#234B3A] px-6 py-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1B3B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F6F2]"
                >
                  <Building2 className="size-4" aria-hidden="true" />
                  <span>Gerar Estudo Solar 3D</span>
                </Link>
              )}

              <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-[#55635D]">
                <Link
                  to="/comparador-materiais"
                  className="underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#18221F] hover:decoration-[#18221F]"
                >
                  Comparar Materiais
                </Link>
                <Link
                  to="/noticias"
                  className="underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#18221F] hover:decoration-[#18221F]"
                >
                  Notícias
                </Link>
                <Link
                  to="/padroes-wellness"
                  className="underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#18221F] hover:decoration-[#18221F]"
                >
                  Padrões Wellness
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

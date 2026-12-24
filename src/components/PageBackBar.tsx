import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

const ROTULOS_ROTAS: Array<{ prefixo: string; label: string; pai: { to: string; label: string } }> = [
  { prefixo: "/comparador-materiais", label: "Comparador de Materiais", pai: { to: "/", label: "Início" } },
  { prefixo: "/clima/", label: "Município", pai: { to: "/clima", label: "Clima BR" } },
  { prefixo: "/clima", label: "Clima BR", pai: { to: "/", label: "Início" } },
  { prefixo: "/guias/", label: "Guia Técnico", pai: { to: "/guias", label: "Guias Técnicos" } },
  { prefixo: "/guias", label: "Guias Técnicos", pai: { to: "/", label: "Início" } },
  { prefixo: "/educativo", label: "Educativo & Laboratórios", pai: { to: "/", label: "Início" } },
  { prefixo: "/cases", label: "Estudo de Caso", pai: { to: "/", label: "Início" } },
  { prefixo: "/noticias", label: "Notícias & Sinais", pai: { to: "/", label: "Início" } },
  { prefixo: "/alertas-rs", label: "Alertas RS", pai: { to: "/", label: "Início" } },
  { prefixo: "/sobre", label: "Sobre", pai: { to: "/", label: "Início" } },
  { prefixo: "/referencias", label: "Certificações & Normas", pai: { to: "/", label: "Início" } },
  { prefixo: "/padroes-wellness", label: "Padrões Wellness", pai: { to: "/", label: "Início" } },
  {
    prefixo: "/wellness-analise-solar",
    label: "Diagnóstico Bioclimático",
    pai: { to: "/", label: "Início" },
  },
  { prefixo: "/wellness", label: "Wellness", pai: { to: "/", label: "Início" } },
  { prefixo: "/privacidade", label: "Privacidade e Termos de Uso", pai: { to: "/", label: "Início" } },
  { prefixo: "/acervo", label: "Acervo", pai: { to: "/", label: "Início" } },
  { prefixo: "/radar", label: "Radar", pai: { to: "/", label: "Início" } },
  { prefixo: "/inteligencia", label: "Inteligência", pai: { to: "/", label: "Início" } },
];

export function PageBackBar() {
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (pathname === "/") return null;

  const rotaAtual = ROTULOS_ROTAS.find(
    (r) => pathname === r.prefixo || pathname.startsWith(r.prefixo),
  );
  const pai = rotaAtual?.pai ?? { to: "/", label: "Início" };
  const ehPaginaCidade = pathname.startsWith("/clima/") && pathname.length > "/clima/".length;
  const ehPaginaGuiaDetalhe = pathname.startsWith("/guias/") && pathname.length > "/guias/".length;
  const temBreadcrumbProprio = ehPaginaCidade || ehPaginaGuiaDetalhe;

  const handleVoltar = () => {
    const state = router.history.location.state as { __TSR_index?: number } | undefined;
    const temHistoricoInterno =
      typeof state?.__TSR_index === "number"
        ? state.__TSR_index > 0
        : typeof window !== "undefined" && window.history.length > 1 && document.referrer.startsWith(window.location.origin);

    if (temHistoricoInterno) {
      router.history.back();
      return;
    }

    router.navigate({ to: pai.to as any });
  };

  return (
    <div className="border-b border-[#DCE2DD]/80 bg-[#F5F6F2] print:hidden">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-8">
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={handleVoltar}
            className="inline-flex items-center gap-1.5 font-semibold text-[#255841] transition-colors hover:text-[#18221F] cursor-pointer sm:!min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] rounded-xs"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Voltar</span>
          </button>

          {!temBreadcrumbProprio && (
            <>
              <span className="text-[#C6D3C9]" aria-hidden="true">
                |
              </span>
              <nav aria-label="Caminho da página" className="flex items-center gap-1.5 text-[#55635D]">
                <Link
                  to="/"
                  className="transition-colors hover:text-[#255841] hover:underline underline-offset-4"
                >
                  Início
                </Link>
                {rotaAtual && (
                  <>
                    <span className="text-[#C6D3C9]" aria-hidden="true">
                      /
                    </span>
                    <span className="font-medium text-[#18221F]">{rotaAtual.label}</span>
                  </>
                )}
              </nav>
            </>
          )}
        </div>

        <Link
          to="/"
          className="hidden text-xs font-medium text-[#55635D] transition-colors hover:text-[#255841] sm:inline"
        >
          Ir para a página inicial
        </Link>
      </div>
    </div>
  );
}

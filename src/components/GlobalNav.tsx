import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { EcomondsLogo } from "@/components/EcomondsLogo";

const ITEMS = [
  { label: "Notícias", href: "/noticias" },
  { label: "Alertas RS", href: "/alertas-rs" },
  { label: "Clima BR", href: "/clima" },
  { label: "Educativo", href: "/educativo" },
  { label: "Sobre", href: "/sobre" },
  { label: "Certificações", href: "/referencias" },
  { label: "Wellness", href: "/padroes-wellness" },
] as const;

export function GlobalNav() {
  const [menuAberto, setMenuAberto] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAtivo = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/80 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-center justify-between py-3 sm:py-4">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-80 sm:gap-3"
          >
            <EcomondsLogo size={32} />
            <div className="flex flex-col">
              <span className="font-sans text-sm font-semibold leading-none tracking-tight sm:text-xl">
                Vector-X
              </span>
              <span className="mt-1 text-xs font-medium text-ink-soft opacity-70 sm:text-sm">
                By EcomindsX
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 lg:hidden">
            <Link
              to={"/alertas-rs" as any}
              className="whitespace-nowrap rounded-full bg-orange-100 px-3 py-2 text-xs font-semibold text-orange-900 ring-1 ring-orange-200 transition-colors hover:bg-orange-200"
            >
              Alertas RS
            </Link>
            <button
              type="button"
              aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menuAberto}
              aria-controls="mobile-primary-navigation"
              onClick={() => setMenuAberto((aberto) => !aberto)}
              className="inline-flex size-10 items-center justify-center rounded-xl border border-line bg-surface text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong"
            >
              {menuAberto ? (
                <X aria-hidden="true" className="size-5" />
              ) : (
                <Menu aria-hidden="true" className="size-5" />
              )}
            </button>
          </div>

          <nav
            className="hidden lg:block"
            aria-label="Navegação principal"
          >
            <div className="flex items-center gap-1 px-1 sm:gap-1.5">
              {ITEMS.map((item) => {
                const ativo = isAtivo(item.href);
                return (
                  <Link
                    key={item.label}
                    to={item.href as any}
                    aria-current={ativo ? "page" : undefined}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
                      item.href === "/alertas-rs"
                        ? ativo
                          ? "bg-orange-200 font-semibold text-orange-950 ring-1 ring-orange-400"
                          : "bg-orange-100 text-orange-900 ring-1 ring-orange-200 hover:bg-orange-200"
                        : ativo
                          ? "bg-[#EBF3EE] font-semibold text-[#255841] ring-1 ring-[#3A7D5E]/25"
                          : "text-ink-soft hover:bg-[#F4F7F3] hover:text-brand-strong"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                to={"/wellness-analise-solar" as any}
                search={{} as any}
                aria-current={isAtivo("/wellness-analise-solar") ? "page" : undefined}
                className={`ml-1 whitespace-nowrap rounded-full border-transparent px-3 py-1.5 text-xs font-semibold text-white transition-all sm:px-4 sm:text-sm ${
                  isAtivo("/wellness-analise-solar")
                    ? "bg-[#1D4633] ring-2 ring-[#4C9A74]/40"
                    : "bg-[#255841] hover:bg-[#1D4633]"
                }`}
              >
                Diagnóstico bioclimático
              </Link>
            </div>
          </nav>
        </div>

        <nav
          id="mobile-primary-navigation"
          aria-label="Menu principal"
          hidden={!menuAberto}
          className="border-t border-line py-3 lg:hidden"
          onKeyDown={(event) => {
            if (event.key === "Escape") setMenuAberto(false);
          }}
        >
          <div className="grid gap-1">
            {ITEMS.filter((item) => item.href !== "/alertas-rs").map((item) => {
              const ativo = isAtivo(item.href);
              return (
                <Link
                  key={item.label}
                  to={item.href as any}
                  onClick={() => setMenuAberto(false)}
                  aria-current={ativo ? "page" : undefined}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    ativo
                      ? "bg-[#EBF3EE] font-semibold text-[#255841]"
                      : "text-ink-soft hover:bg-surface-soft hover:text-brand-strong"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              to={"/wellness-analise-solar" as any}
              search={{} as any}
              onClick={() => setMenuAberto(false)}
              className="mt-1 rounded-lg bg-brand-strong px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand"
            >
              Diagnóstico bioclimático
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Menu, X } from "lucide-react";
import { EcomindsLogo } from "@/components/EcomindsLogo";

const CONTENT_ITEMS = [
  { label: "Notícias", href: "/noticias" },
  { label: "Guias", href: "/guias" },
  { label: "Educativo", href: "/educativo" },
  { label: "Materiais", href: "/comparador-materiais" },
] as const;

const PROJECT_ITEMS = [
  { label: "Cases", href: "/cases" },
  { label: "Certificações", href: "/referencias" },
  { label: "Wellness", href: "/padroes-wellness" },
] as const;

type DropdownName = "conteudo" | "projetos";

const DROPDOWNS = [
  { name: "conteudo", label: "Conteúdo", items: CONTENT_ITEMS },
  { name: "projetos", label: "Referências", items: PROJECT_ITEMS },
] as const;

export function GlobalNav() {
  const [menuAberto, setMenuAberto] = useState(false);
  const [dropdownAberto, setDropdownAberto] = useState<DropdownName | null>(null);
  const [grupoMobileAberto, setGrupoMobileAberto] = useState<DropdownName | null>(null);
  const conteudoButtonRef = useRef<HTMLButtonElement>(null);
  const projetosButtonRef = useRef<HTMLButtonElement>(null);
  const mobileConteudoButtonRef = useRef<HTMLButtonElement>(null);
  const mobileProjetosButtonRef = useRef<HTMLButtonElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAtivo = (href: string) => {
    const normalizedHref = href.replace(/\/+$/, "") || "/";
    return normalizedHref === "/"
      ? pathname === "/"
      : pathname === normalizedHref || pathname.startsWith(`${normalizedHref}/`);
  };

  const fecharDropdown = () => {
    setDropdownAberto(null);
  };

  const handleDesktopKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || !dropdownAberto) return;

    event.preventDefault();
    setDropdownAberto(null);
    if (dropdownAberto === "conteudo") {
      conteudoButtonRef.current?.focus();
    } else {
      projetosButtonRef.current?.focus();
    }
  };

  const handleMobileKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;

    event.preventDefault();
    if (grupoMobileAberto) {
      setGrupoMobileAberto(null);
      if (grupoMobileAberto === "conteudo") {
        mobileConteudoButtonRef.current?.focus();
      } else {
        mobileProjetosButtonRef.current?.focus();
      }
    } else {
      setMenuAberto(false);
      mobileButtonRef.current?.focus();
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/80 backdrop-blur-md print:hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3">
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-2 rounded-md transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:gap-2.5"
          >
            <EcomindsLogo size={30} />
            <span className="flex flex-col">
              <span className="font-sans text-sm font-semibold leading-none tracking-tight sm:text-lg">
                Vector-X
              </span>
              <span className="mt-0.5 text-[11px] font-medium text-ink-soft opacity-70 sm:text-xs">
                By EcomindsX
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2 lg:hidden">
            <Link
              to="/alertas-rs"
              aria-current={isAtivo("/alertas-rs") ? "page" : undefined}
              className="whitespace-nowrap rounded-full bg-orange-100 px-3 py-1.5 text-xs font-semibold text-orange-900 ring-1 ring-orange-200 transition-colors hover:bg-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700 focus-visible:ring-offset-2"
            >
              Alertas RS
            </Link>
            <button
              ref={mobileButtonRef}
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
            onKeyDown={handleDesktopKeyDown}
            onBlur={(event) => {
              const nextTarget = event.relatedTarget;
              if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                fecharDropdown();
              }
            }}
          >
            <div className="flex items-center gap-0.5 px-1 xl:gap-1.5">
              <Link
                to="/clima"
                aria-current={isAtivo("/clima") ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium transition-colors xl:px-3 xl:text-sm ${
                  isAtivo("/clima")
                    ? "bg-[#EBF3EE] font-semibold text-[#255841] ring-1 ring-[#3A7D5E]/25"
                    : "text-ink-soft hover:bg-[#F4F7F3] hover:text-brand-strong"
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong`}
              >
                Clima BR
              </Link>

              {DROPDOWNS.map((dropdown) => {
                const aberto = dropdownAberto === dropdown.name;
                const ativo = dropdown.items.some((item) => isAtivo(item.href));
                const buttonRef =
                  dropdown.name === "conteudo" ? conteudoButtonRef : projetosButtonRef;

                return (
                  <div key={dropdown.name} className="relative">
                    <button
                      ref={buttonRef}
                      type="button"
                      aria-expanded={aberto}
                      aria-controls={`${dropdown.name}-desktop-menu`}
                      onClick={() =>
                        setDropdownAberto((atual) =>
                          atual === dropdown.name ? null : dropdown.name,
                        )
                      }
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong xl:px-3 xl:text-sm ${
                        ativo || aberto
                          ? "bg-[#EBF3EE] font-semibold text-[#255841]"
                          : "text-ink-soft hover:bg-[#F4F7F3] hover:text-brand-strong"
                      }`}
                    >
                      {dropdown.label}
                      <ChevronDown
                        aria-hidden="true"
                        className={`size-3.5 transition-transform ${aberto ? "rotate-180" : ""}`}
                      />
                    </button>
                    <div
                      id={`${dropdown.name}-desktop-menu`}
                      hidden={!aberto}
                      className={`absolute left-0 top-full z-50 mt-2 min-w-48 gap-1 rounded-xl border border-line bg-surface p-2 shadow-lg ${
                        aberto ? "grid" : "hidden"
                      }`}
                    >
                      {dropdown.items.map((item) => {
                        const itemAtivo = isAtivo(item.href);
                        return (
                          <Link
                            key={item.label}
                            to={item.href}
                            aria-current={itemAtivo ? "page" : undefined}
                            onClick={fecharDropdown}
                            className={`rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong ${
                              itemAtivo
                                ? "bg-[#EBF3EE] font-semibold text-[#255841]"
                                : "text-ink-soft hover:bg-surface-soft hover:text-brand-strong"
                            }`}
                          >
                            {item.label}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <Link
                to="/sobre"
                aria-current={isAtivo("/sobre") ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium transition-colors xl:px-3 xl:text-sm ${
                  isAtivo("/sobre")
                    ? "bg-[#EBF3EE] font-semibold text-[#255841] ring-1 ring-[#3A7D5E]/25"
                    : "text-ink-soft hover:bg-[#F4F7F3] hover:text-brand-strong"
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong`}
              >
                Sobre
              </Link>

              <Link
                to="/alertas-rs"
                aria-current={isAtivo("/alertas-rs") ? "page" : undefined}
                className={`ml-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors xl:text-sm ${
                  isAtivo("/alertas-rs")
                    ? "bg-orange-200 text-orange-950 ring-orange-400"
                    : "bg-orange-100 text-orange-900 ring-orange-200 hover:bg-orange-200"
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700 focus-visible:ring-offset-2`}
              >
                Alertas RS
              </Link>
              <Link
                to="/wellness-analise-solar"
                search={{ obraId: undefined, acesso: undefined }}
                aria-current={isAtivo("/wellness-analise-solar") ? "page" : undefined}
                className={`ml-1 whitespace-nowrap rounded-full border-transparent px-3 py-1.5 text-xs font-semibold text-white transition-colors xl:px-4 xl:text-sm ${
                  isAtivo("/wellness-analise-solar")
                    ? "bg-[#1D4633] ring-2 ring-[#4C9A74]/40"
                    : "bg-[#255841] hover:bg-[#1D4633]"
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2`}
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
          onKeyDown={handleMobileKeyDown}
        >
          <div className="grid gap-1">
            <Link
              to="/clima"
              onClick={() => setMenuAberto(false)}
              aria-current={isAtivo("/clima") ? "page" : undefined}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isAtivo("/clima")
                  ? "bg-[#EBF3EE] font-semibold text-[#255841]"
                  : "text-ink-soft hover:bg-surface-soft hover:text-brand-strong"
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong`}
            >
              Clima BR
            </Link>

            {DROPDOWNS.map((dropdown) => {
              const aberto = grupoMobileAberto === dropdown.name;
              const ativo = dropdown.items.some((item) => isAtivo(item.href));

              return (
                <div key={dropdown.name}>
                  <button
                    ref={
                      dropdown.name === "conteudo"
                        ? mobileConteudoButtonRef
                        : mobileProjetosButtonRef
                    }
                    type="button"
                    aria-expanded={aberto}
                    aria-controls={`${dropdown.name}-mobile-menu`}
                    onClick={() =>
                      setGrupoMobileAberto((atual) =>
                        atual === dropdown.name ? null : dropdown.name,
                      )
                    }
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong ${
                      ativo || aberto
                        ? "bg-[#EBF3EE] font-semibold text-[#255841]"
                        : "text-ink-soft hover:bg-surface-soft hover:text-brand-strong"
                    }`}
                  >
                    {dropdown.label}
                    <ChevronDown
                      aria-hidden="true"
                      className={`size-4 transition-transform ${aberto ? "rotate-180" : ""}`}
                    />
                  </button>
                  <div
                    id={`${dropdown.name}-mobile-menu`}
                    hidden={!aberto}
                    className={`ml-3 gap-1 border-l border-line py-1 pl-3 ${
                      aberto ? "grid" : "hidden"
                    }`}
                  >
                    {dropdown.items.map((item) => {
                      const itemAtivo = isAtivo(item.href);
                      return (
                        <Link
                          key={item.label}
                          to={item.href}
                          onClick={() => {
                            setGrupoMobileAberto(null);
                            setMenuAberto(false);
                          }}
                          aria-current={itemAtivo ? "page" : undefined}
                          className={`rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong ${
                            itemAtivo
                              ? "bg-[#EBF3EE] font-semibold text-[#255841]"
                              : "text-ink-soft hover:bg-surface-soft hover:text-brand-strong"
                          }`}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <Link
              to="/sobre"
              onClick={() => setMenuAberto(false)}
              aria-current={isAtivo("/sobre") ? "page" : undefined}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isAtivo("/sobre")
                  ? "bg-[#EBF3EE] font-semibold text-[#255841]"
                  : "text-ink-soft hover:bg-surface-soft hover:text-brand-strong"
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong`}
            >
              Sobre
            </Link>
            <Link
              to="/alertas-rs"
              onClick={() => setMenuAberto(false)}
              aria-current={isAtivo("/alertas-rs") ? "page" : undefined}
              className="rounded-lg bg-orange-100 px-3 py-2.5 text-sm font-semibold text-orange-900 ring-1 ring-orange-200 transition-colors hover:bg-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700"
            >
              Alertas RS
            </Link>
            <Link
              to="/wellness-analise-solar"
              search={{ obraId: undefined, acesso: undefined }}
              onClick={() => setMenuAberto(false)}
              aria-current={isAtivo("/wellness-analise-solar") ? "page" : undefined}
              className="mt-1 rounded-lg bg-brand-strong px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2"
            >
              Diagnóstico bioclimático
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}

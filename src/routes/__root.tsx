import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { GlobalNav } from "@/components/GlobalNav";
import { PageBackBar } from "@/components/PageBackBar";
import { GlobalFooter } from "@/components/GlobalFooter";
import { FloatingContact } from "@/components/FloatingContact";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        name: "google-site-verification",
        content: "KX-4yc3CTRPHL8sx5T31XwwbZ8FYMbo0G7jG4JwriEM",
      },
      { title: "Vector-X by EcomindsX — Zoneamento Bioclimático, Clima e Análise Solar" },
      {
        name: "description",
        content:
          "Plataforma da EcomindsX para zoneamento bioclimático NBR 15220-3:2024, climogramas reais do INMET, diagnóstico solar 3D e conforto térmico na construção civil sustentável.",
      },
      { name: "author", content: "EcomindsX" },
      { name: "robots", content: "index, follow" },
      { property: "og:site_name", content: "Vector-X · EcomindsX" },
      { property: "og:locale", content: "pt_BR" },
      {
        property: "og:title",
        content: "Vector-X by EcomindsX — Zoneamento Bioclimático e Análise Solar",
      },
      {
        property: "og:description",
        content:
          "Consulte o zoneamento bioclimático NBR 15220-3:2024 dos 5.570 municípios brasileiros, climogramas do INMET e inteligência para construção civil sustentável.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <>
      <GlobalNav />
      <PageBackBar />
      <Outlet />
      <GlobalFooter />
      <FloatingContact />
    </>
  );
}

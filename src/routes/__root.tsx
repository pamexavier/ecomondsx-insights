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
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao início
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
      { property: "og:image", content: "https://vector.ecomindsx.com.br/og-cover.png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:type", content: "image/png" },
      {
        property: "og:image:alt",
        content: "Vector-X by EcomindsX — Zoneamento Bioclimático e Clima Real do Brasil",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://vector.ecomindsx.com.br/og-cover.png" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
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

const SITE_SCHEMA_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://vector.ecomindsx.com.br/#organization",
      name: "EcomindsX",
      url: "https://vector.ecomindsx.com.br",
      logo: "https://vector.ecomindsx.com.br/apple-touch-icon.png",
      email: "pamella@ecomindsx.com.br",
      telephone: "+55-51-98015-3991",
      contactPoint: [
        {
          "@type": "ContactPoint",
          telephone: "+55-51-98015-3991",
          contactType: "sales",
          availableLanguage: ["Portuguese"],
        },
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://vector.ecomindsx.com.br/#website",
      url: "https://vector.ecomindsx.com.br",
      name: "Vector-X by EcomindsX",
      inLanguage: "pt-BR",
      publisher: { "@id": "https://vector.ecomindsx.com.br/#organization" },
    },
  ],
});

const CLARITY_PROJECT_ID = (() => {
  const raw = String(import.meta.env.VITE_CLARITY_PROJECT_ID ?? "").trim();
  return /^[a-zA-Z0-9]+$/.test(raw) ? raw : "";
})();

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: SITE_SCHEMA_JSON_LD }}
        />
        {CLARITY_PROJECT_ID && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_PROJECT_ID}");`,
            }}
          />
        )}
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

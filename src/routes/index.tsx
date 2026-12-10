import { createFileRoute } from "@tanstack/react-router";
import Dashboard from "./-dashboard";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title:
          "Vector-X by EcomindsX — Zoneamento Bioclimático NBR 15220-3:2024, Clima e Análise Solar 3D",
      },
      {
        name: "description",
        content:
          "Consulte gratuitamente o zoneamento bioclimático (ABNT NBR 15220-3:2024) e climogramas reais do INMET dos 5.570 municípios brasileiros, além de diagnóstico solar 3D para arquitetura e engenharia.",
      },
      { property: "og:url", content: `${SITE_ORIGIN}/` },
      {
        property: "og:title",
        content: "Vector-X by EcomindsX — Zoneamento Bioclimático e Análise Solar 3D",
      },
      {
        property: "og:description",
        content:
          "Consulte o zoneamento bioclimático NBR 15220-3:2024 dos 5.570 municípios brasileiros, climogramas reais do INMET e Estudo Solar 3D.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/` }],
  }),
  component: Dashboard,
});
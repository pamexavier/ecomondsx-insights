import { createFileRoute } from "@tanstack/react-router";
import Noticias from "./-noticias";

export const Route = createFileRoute("/noticias")({
  head: () => ({
    meta: [
      {
        title:
          "Notícias de Construção Sustentável, Clima e Arquitetura Bioclimática | Vector-X EcomindsX",
      },
      {
        name: "description",
        content:
          "Curadoria atualizada de notícias e tendências sobre arquitetura bioclimática, normas técnicas, eficiência energética e construção civil sustentável no Brasil.",
      },
      { property: "og:url", content: "https://vector.ecomindsx.com.br/noticias" },
      {
        property: "og:title",
        content: "Notícias e Tendências em Construção Sustentável | Vector-X EcomindsX",
      },
      {
        property: "og:description",
        content:
          "Acompanhe novidades de sustentabilidade, conforto térmico e mercado imobiliário de alto desempenho.",
      },
    ],
    links: [{ rel: "canonical", href: "https://vector.ecomindsx.com.br/noticias" }],
  }),
  component: Noticias,
});
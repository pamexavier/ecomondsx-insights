import { createFileRoute, redirect } from "@tanstack/react-router";

/** Página antiga, fora dos menus; o conteúdo atual está em Notícias. */
export const Route = createFileRoute("/inteligencia")({
  beforeLoad: () => {
    throw redirect({ to: "/noticias", statusCode: 301 });
  },
});

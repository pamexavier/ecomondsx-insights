import { createFileRoute, redirect } from "@tanstack/react-router";

// Endereço antigo do painel: leva ao diagnóstico atual, que exige código de acesso.
export const Route = createFileRoute("/wellness")({
  validateSearch: (search: Record<string, unknown>) => ({
    obraId:
      typeof search.obraId === "string" && search.obraId.trim()
        ? search.obraId.trim()
        : undefined,
  }),
  beforeLoad: ({ search }) => {
    throw redirect({
      to: "/wellness-analise-solar",
      search: { obraId: search.obraId, acesso: undefined },
      statusCode: 301,
    });
  },
});

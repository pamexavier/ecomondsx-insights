import { createFileRoute } from "@tanstack/react-router";
import {
  cabecalhoRetryAfter,
  criarClienteSupabaseAdmin,
  runtimeEnv,
  validarCodigoComLimite,
} from "@/lib/acesso-servidor";

function jsonResponse(
  body: object,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export const Route = createFileRoute("/api/comparativo-materiais")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = runtimeEnv();
        let body: {
          codigo?: string;
          materialAId?: string | number;
          materialBId?: string | number;
        } = {};
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return jsonResponse({ autorizado: false, erro: "Requisição inválida." }, 400);
        }

        const codigoHeader = request.headers.get("x-vectorx-codigo") ?? "";
        const codigo = body.codigo || codigoHeader;

        const validacao = await validarCodigoComLimite(request, env, codigo, {
          atualizarUltimoAcesso: true,
        });
        if (!validacao.autorizado) {
          return jsonResponse(
            { autorizado: false, erro: validacao.erro },
            validacao.status,
            cabecalhoRetryAfter(validacao.retryAfterSec),
          );
        }

        const idA = String(body.materialAId ?? "").trim();
        const idB = String(body.materialBId ?? "").trim();
        if (!idA || !idB || idA === idB) {
          return jsonResponse(
            { autorizado: false, erro: "Selecione dois materiais diferentes." },
            400,
          );
        }

        const db = criarClienteSupabaseAdmin(env);
        if (!db) {
          return jsonResponse(
            {
              autorizado: false,
              erro: "Serviço de banco indisponível no momento.",
            },
            503,
          );
        }

        const { data, error } = await db
          .schema("normas")
          .from("materiais_construtivos")
          .select("*")
          .eq("status_revisao", "validado")
          .in("id", [idA, idB]);

        if (error) {
          console.error("[api/comparativo-materiais] Erro Supabase:", error.message);
          return jsonResponse(
            {
              autorizado: false,
              erro: "Não foi possível carregar os dados técnicos dos materiais.",
            },
            502,
          );
        }

        const lista = (data ?? []) as Array<Record<string, unknown>>;
        const materialA = lista.find((m) => String(m.id) === idA) ?? null;
        const materialB = lista.find((m) => String(m.id) === idB) ?? null;

        if (!materialA || !materialB) {
          return jsonResponse(
            { autorizado: false, erro: "Um ou ambos os materiais não foram encontrados." },
            404,
          );
        }

        return jsonResponse({
          autorizado: true,
          cliente: validacao.cliente,
          tipo: validacao.tipo,
          materialA,
          materialB,
        });
      },
    },
  },
});

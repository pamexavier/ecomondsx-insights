import { createFileRoute } from "@tanstack/react-router";
import {
  cabecalhoRetryAfter,
  montarRuntimeConfig,
  runtimeEnv,
  validarCodigoComLimite,
  verificarGateAtivo,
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

export const Route = createFileRoute("/api/validar-acesso")({
  server: {
    handlers: {
      // GET informa se o controle por código está ativo (fail-closed: nunca vaza chaves quando ativo ou em erro)
      GET: async () => {
        const env = runtimeEnv();
        const gateAtivo = await verificarGateAtivo(env);
        if (gateAtivo) {
          return jsonResponse({ gateAtivo: true });
        }
        return jsonResponse({
          gateAtivo: false,
          config: montarRuntimeConfig(env),
        });
      },

      // POST valida um código de acesso (com igualdade exata e rate limit por IP)
      POST: async ({ request }) => {
        const env = runtimeEnv();
        let body: { codigo?: string; registrarUso?: boolean } = {};
        try {
          body = (await request.json()) as {
            codigo?: string;
            registrarUso?: boolean;
          };
        } catch {
          return jsonResponse(
            { autorizado: false, erro: "Requisição inválida." },
            400,
          );
        }

        const resultado = await validarCodigoComLimite(request, env, body.codigo, {
          registrarUso: Boolean(body.registrarUso),
          atualizarUltimoAcesso: true,
        });

        if (!resultado.autorizado) {
          return jsonResponse(
            { autorizado: false, erro: resultado.erro },
            resultado.status,
            cabecalhoRetryAfter(resultado.retryAfterSec),
          );
        }

        return jsonResponse({
          autorizado: true,
          cliente: resultado.cliente,
          tipo: resultado.tipo,
          validadeAte: resultado.validadeAte,
          limiteUsos: resultado.limiteUsos,
          usosRealizados: resultado.usosRealizados,
          config: montarRuntimeConfig(env),
        });
      },
    },
  },
});

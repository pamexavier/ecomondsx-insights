import { createFileRoute } from "@tanstack/react-router";
import {
  montarRuntimeConfig,
  runtimeEnv,
  validarCodigoAcesso,
  verificarGateAtivo,
} from "@/lib/acesso-servidor";

// Rate limit em memória por IP (mitiga força bruta dentro da instância do Worker)
const JANELA_RATE_MS = 5 * 60 * 1000;
const MAX_TENTATIVAS_IP = 15;
const tentativasPorIp = new Map<string, { count: number; resetAt: number }>();

function extrairIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "desconhecido";
}

function verificarRateLimit(ip: string): { bloqueado: boolean; retryAfterSec: number } {
  const agora = Date.now();
  // Limpeza oportunista para evitar crescimento infinito do Map
  if (tentativasPorIp.size > 500) {
    for (const [k, v] of tentativasPorIp.entries()) {
      if (v.resetAt <= agora) tentativasPorIp.delete(k);
    }
  }

  const registro = tentativasPorIp.get(ip);
  if (!registro || registro.resetAt <= agora) {
    tentativasPorIp.set(ip, { count: 1, resetAt: agora + JANELA_RATE_MS });
    return { bloqueado: false, retryAfterSec: 0 };
  }

  if (registro.count >= MAX_TENTATIVAS_IP) {
    return {
      bloqueado: true,
      retryAfterSec: Math.max(1, Math.ceil((registro.resetAt - agora) / 1000)),
    };
  }

  registro.count += 1;
  return { bloqueado: false, retryAfterSec: 0 };
}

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
        const ip = extrairIp(request);
        const rl = verificarRateLimit(ip);
        if (rl.bloqueado) {
          return jsonResponse(
            {
              autorizado: false,
              erro: "Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.",
            },
            429,
            { "Retry-After": String(rl.retryAfterSec) },
          );
        }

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

        const resultado = await validarCodigoAcesso(env, body.codigo, {
          registrarUso: Boolean(body.registrarUso),
          atualizarUltimoAcesso: true,
        });

        if (!resultado.autorizado) {
          return jsonResponse(
            { autorizado: false, erro: resultado.erro },
            resultado.status,
          );
        }

        // Sucesso limpa o contador de tentativas do IP
        tentativasPorIp.delete(ip);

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

import { createFileRoute } from "@tanstack/react-router";
import {
  acessoServicoHorizonte,
  cabecalhoRetryAfter,
  runtimeEnv,
  validarCodigoComLimite,
  verificarGateAtivo,
} from "@/lib/acesso-servidor";

const TEMPO_LIMITE_MS = 60_000;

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

// Repassa a detecção de fachadas ao serviço de relevo. A chave do serviço fica
// só aqui no servidor: o navegador envia apenas as coordenadas e o código.
export const Route = createFileRoute("/api/paredes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = runtimeEnv();

        if (await verificarGateAtivo(env)) {
          const validacao = await validarCodigoComLimite(
            request,
            env,
            request.headers.get("x-vectorx-codigo"),
          );
          if (!validacao.autorizado) {
            return jsonResponse(
              { erro: validacao.erro },
              validacao.status,
              cabecalhoRetryAfter(validacao.retryAfterSec),
            );
          }
        }

        let corpo: { lat?: unknown; lng?: unknown } | null = null;
        try {
          corpo = (await request.json()) as { lat?: unknown; lng?: unknown };
        } catch {
          // tratado abaixo como coordenada inválida
        }
        const lat = corpo?.lat;
        const lng = corpo?.lng;
        if (
          typeof lat !== "number" ||
          typeof lng !== "number" ||
          Math.abs(lat) > 90 ||
          Math.abs(lng) > 180
        ) {
          return jsonResponse({ erro: "Coordenadas inválidas." }, 400);
        }

        const { url, chave } = acessoServicoHorizonte(env);
        if (!chave) {
          console.error("[api/paredes] HORIZONTE_API_KEY ausente no ambiente.");
          return jsonResponse({ erro: "Detecção de fachadas indisponível." }, 503);
        }

        try {
          const upstream = await fetch(`${url}/paredes`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-api-key": chave },
            body: JSON.stringify({ lat, lng }),
            signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
          });
          if (!upstream.ok) {
            console.error("[api/paredes] Serviço retornou HTTP", upstream.status);
            return jsonResponse({ erro: "Detecção de fachadas indisponível." }, 502);
          }
          return jsonResponse((await upstream.json()) as object);
        } catch (err) {
          console.error("[api/paredes] Falha ao chamar o serviço:", err);
          return jsonResponse({ erro: "Detecção de fachadas indisponível." }, 502);
        }
      },
    },
  },
});

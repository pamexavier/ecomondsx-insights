import { createFileRoute } from "@tanstack/react-router";

const N8N_FALLBACK_URL = "https://n8n.ecomindsx.com.br/webhook/analise-solar";

interface RuntimeEnv {
  VITE_N8N_WEBHOOK_URL?: string;
  N8N_WEBHOOK_URL?: string;
}

function runtimeEnv(): RuntimeEnv {
  return (
    globalThis as typeof globalThis & {
      process?: { env?: RuntimeEnv };
    }
  ).process?.env ?? {};
}

function limparEnv(valor?: string): string {
  return String(valor ?? "")
    .trim()
    .replace(/^["']|["']$/g, "");
}

function jsonResponse(body: object, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/analise-solar")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = runtimeEnv();
        const webhookUrl =
          limparEnv(
            env.N8N_WEBHOOK_URL ||
              env.VITE_N8N_WEBHOOK_URL ||
              import.meta.env.VITE_N8N_WEBHOOK_URL,
          ) || N8N_FALLBACK_URL;

        let payloadTexto = "";
        try {
          payloadTexto = await request.text();
          if (!payloadTexto.trim()) {
            return jsonResponse({ erro: "Corpo da requisição vazio." }, 400);
          }
        } catch {
          return jsonResponse({ erro: "Não foi possível ler os dados enviados." }, 400);
        }

        try {
          const upstream = await fetch(webhookUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: payloadTexto,
          });

          const text = await upstream.text();
          if (!upstream.ok) {
            return jsonResponse(
              {
                erro: `Servidor de análise retornou HTTP ${upstream.status}`,
                detalhe: text.slice(0, 300),
              },
              upstream.status >= 400 && upstream.status < 600
                ? upstream.status
                : 502,
            );
          }

          return new Response(text, {
            status: 200,
            headers: {
              "Content-Type":
                upstream.headers.get("Content-Type") ||
                "application/json; charset=utf-8",
              "Cache-Control": "no-store",
            },
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/analise-solar] Falha ao chamar n8n:", msg);
          return jsonResponse(
            {
              erro: "Falha de conexão do servidor com o motor de análise (n8n).",
              detalhe: msg.slice(0, 200),
            },
            502,
          );
        }
      },
    },
  },
});

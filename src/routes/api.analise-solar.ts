import { createFileRoute } from "@tanstack/react-router";
import {
  acessoServicoHorizonte,
  limparEnv,
  registrarConsumoCodigo,
  runtimeEnv,
  validarCodigoAcesso,
  verificarGateAtivo,
} from "@/lib/acesso-servidor";

const N8N_FALLBACK_URL = "https://n8n.ecomindsx.com.br/webhook/analise-solar";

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
        const gateAtivo = await verificarGateAtivo(env);

        let registroIdParaConsumo: string | null = null;
        let usosAtuaisParaConsumo = 0;

        if (gateAtivo) {
          const codigoHeader = request.headers.get("x-vectorx-codigo") ?? "";
          if (!codigoHeader.trim()) {
            return jsonResponse(
              {
                erro: "Acesso não autorizado. Informe um código de acesso válido para gerar o diagnóstico.",
              },
              401,
            );
          }

          const validacao = await validarCodigoAcesso(env, codigoHeader);
          if (!validacao.autorizado) {
            return jsonResponse({ erro: validacao.erro }, validacao.status);
          }

          if (validacao.origem === "supabase" && validacao.registroId) {
            registroIdParaConsumo = validacao.registroId;
            usosAtuaisParaConsumo = validacao.usosRealizados;
          }
        }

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
          return jsonResponse(
            { erro: "Não foi possível ler os dados enviados." },
            400,
          );
        }

        // O webhook do n8n exige esta credencial (a mesma do serviço de relevo),
        // para que só o servidor do site consiga gerar análises.
        const { chave } = acessoServicoHorizonte(env);

        try {
          const upstream = await fetch(webhookUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...(chave ? { "x-api-key": chave } : {}),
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

          // Só contabiliza o uso quando a análise foi concluída com sucesso (evita cobrar erro de localização/fachada)
          let fachadaNaoLocalizada = false;
          try {
            const parsed = JSON.parse(text) as Record<string, unknown>;
            const inner = (
              Array.isArray(parsed)
                ? parsed[0]
                : parsed?.data || parsed?.body || parsed
            ) as Record<string, unknown> | undefined;
            if (
              inner?.disponivel === false &&
              inner?.status === "fachada_nao_localizada"
            ) {
              fachadaNaoLocalizada = true;
            }
          } catch {
            // resposta não-JSON ou parcial; segue normalmente
          }

          let usosAtualizados: number | null = null;
          if (registroIdParaConsumo && !fachadaNaoLocalizada) {
            usosAtualizados = await registrarConsumoCodigo(
              env,
              registroIdParaConsumo,
              usosAtuaisParaConsumo,
            );
          }

          const headers: Record<string, string> = {
            "Content-Type":
              upstream.headers.get("Content-Type") ||
              "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          };
          if (usosAtualizados !== null) {
            headers["X-VectorX-Usos-Realizados"] = String(usosAtualizados);
          }

          return new Response(text, {
            status: 200,
            headers,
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

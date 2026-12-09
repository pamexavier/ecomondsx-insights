import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";

const SUPABASE_URL_FALLBACK = "https://grcayroeyqsmoahaagbh.supabase.co";

interface RuntimeEnv {
  VITE_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  VECTORX_MASTER_CODE?: string;
  VECTORX_ACCESS_CODES?: string;
  VITE_GOOGLE_MAPS_API_KEY?: string;
  VITE_GOOGLE_3D_TILES_KEY?: string;
  VITE_N8N_WEBHOOK_URL?: string;
  VITE_HORIZONTE_API_URL?: string;
  VITE_HORIZONTE_API_KEY?: string;
}

function limparEnv(valor?: string): string {
  return String(valor ?? "")
    .trim()
    .replace(/^["']|["']$/g, "");
}

function montarRuntimeConfig(env: RuntimeEnv) {
  const googleMapsApiKey = limparEnv(
    env.VITE_GOOGLE_MAPS_API_KEY || import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
  );
  const google3DTilesKey =
    limparEnv(
      env.VITE_GOOGLE_3D_TILES_KEY || import.meta.env.VITE_GOOGLE_3D_TILES_KEY,
    ) || googleMapsApiKey;
  const n8nWebhookUrl =
    limparEnv(env.VITE_N8N_WEBHOOK_URL || import.meta.env.VITE_N8N_WEBHOOK_URL) ||
    "https://n8n.ecomindsx.com.br/webhook/analise-solar";
  const horizonteApiUrl =
    limparEnv(
      env.VITE_HORIZONTE_API_URL || import.meta.env.VITE_HORIZONTE_API_URL,
    ) || "https://horizonte.ecomindsx.com.br";
  const horizonteApiKey = limparEnv(
    env.VITE_HORIZONTE_API_KEY || import.meta.env.VITE_HORIZONTE_API_KEY,
  );

  return {
    googleMapsApiKey,
    google3DTilesKey,
    n8nWebhookUrl,
    horizonteApiUrl,
    horizonteApiKey,
  };
}

function runtimeEnv(): RuntimeEnv {
  return (
    globalThis as typeof globalThis & {
      process?: { env?: RuntimeEnv };
    }
  ).process?.env ?? {};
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

function criarClienteSupabase(env: RuntimeEnv) {
  const url =
    import.meta.env.VITE_SUPABASE_URL ||
    env.VITE_SUPABASE_URL ||
    SUPABASE_URL_FALLBACK;
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function normalizarCodigo(valor: unknown): string {
  return String(valor ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function codigosEnv(env: RuntimeEnv): string[] {
  const lista: string[] = [];
  if (env.VECTORX_MASTER_CODE) {
    lista.push(normalizarCodigo(env.VECTORX_MASTER_CODE));
  }
  if (env.VECTORX_ACCESS_CODES) {
    for (const part of env.VECTORX_ACCESS_CODES.split(",")) {
      const limpo = normalizarCodigo(part);
      if (limpo) lista.push(limpo);
    }
  }
  return Array.from(new Set(lista.filter(Boolean)));
}

export const Route = createFileRoute("/api/validar-acesso")({
  server: {
    handlers: {
      // GET informa se o controle por código já está ativo no ambiente (tabela criada com códigos ou env configurada)
      GET: async () => {
        const env = runtimeEnv();
        const envCodes = codigosEnv(env);
        if (envCodes.length > 0) {
          return jsonResponse({ gateAtivo: true });
        }

        const db = criarClienteSupabase(env);
        if (!db) {
          return jsonResponse({
            gateAtivo: false,
            config: montarRuntimeConfig(env),
          });
        }

        try {
          const { data, error } = await db
            .from("codigos_acesso")
            .select("id")
            .eq("ativo", true)
            .limit(1);

          if (error) {
            // Se a tabela ainda não foi criada no Supabase, mantém aberto para não travar a equipe
            return jsonResponse({
              gateAtivo: false,
              config: montarRuntimeConfig(env),
            });
          }
          const ativo = Array.isArray(data) && data.length > 0;
          return jsonResponse(
            ativo
              ? { gateAtivo: true }
              : { gateAtivo: false, config: montarRuntimeConfig(env) },
          );
        } catch {
          return jsonResponse({
            gateAtivo: false,
            config: montarRuntimeConfig(env),
          });
        }
      },

      // POST valida um código de acesso (e opcionalmente registra o consumo de 1 análise)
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

        const codigo = normalizarCodigo(body.codigo);
        if (!codigo || codigo.length < 3) {
          return jsonResponse(
            { autorizado: false, erro: "Informe um código de acesso válido." },
            400,
          );
        }

        // 1. Verifica variável de ambiente secreta (ex: VECTORX_MASTER_CODE na Cloudflare)
        const envCodes = codigosEnv(env);
        if (envCodes.includes(codigo)) {
          return jsonResponse({
            autorizado: true,
            cliente: "EcomindsX · Acesso Master",
            tipo: "master",
            validadeAte: null,
            limiteUsos: null,
            usosRealizados: 0,
            config: montarRuntimeConfig(env),
          });
        }

        // 2. Consulta tabela protegida `codigos_acesso` no Supabase
        const db = criarClienteSupabase(env);
        if (!db) {
          return jsonResponse(
            {
              autorizado: false,
              erro: "Código inválido ou não encontrado.",
            },
            401,
          );
        }

        try {
          const { data: registro, error } = await db
            .from("codigos_acesso")
            .select(
              "id, codigo, cliente, tipo, ativo, validade_ate, limite_usos, usos_realizados",
            )
            .ilike("codigo", codigo)
            .maybeSingle();

          if (error) {
            console.error("[api/validar-acesso] Erro Supabase:", error.message);
            return jsonResponse(
              {
                autorizado: false,
                erro: "Não foi possível validar o código agora. Tente novamente em instantes.",
              },
              502,
            );
          }

          if (!registro) {
            return jsonResponse(
              {
                autorizado: false,
                erro: "Código não encontrado. Confira se digitou corretamente ou solicite seu acesso pelo WhatsApp.",
              },
              401,
            );
          }

          if (!registro.ativo) {
            return jsonResponse(
              {
                autorizado: false,
                erro: "Este código foi desativado. Fale com a equipe pelo WhatsApp para reativar.",
              },
              403,
            );
          }

          if (registro.validade_ate) {
            const expMs = new Date(registro.validade_ate).getTime();
            if (Number.isFinite(expMs) && expMs < Date.now()) {
              const dataFmt = new Date(expMs).toLocaleDateString("pt-BR");
              return jsonResponse(
                {
                  autorizado: false,
                  erro: `Este código expirou em ${dataFmt}. Fale conosco no WhatsApp para renovar seu acesso.`,
                },
                403,
              );
            }
          }

          const usosAtuais = Number(registro.usos_realizados) || 0;
          const limite =
            typeof registro.limite_usos === "number"
              ? registro.limite_usos
              : null;
          if (limite != null && usosAtuais >= limite) {
            return jsonResponse(
              {
                autorizado: false,
                erro: `Este código atingiu o limite de ${limite} análise(s). Fale conosco no WhatsApp para ampliar seu pacote.`,
              },
              403,
            );
          }

          const novosUsos = body.registrarUso ? usosAtuais + 1 : usosAtuais;
          await db
            .from("codigos_acesso")
            .update({
              ultimo_acesso_em: new Date().toISOString(),
              ...(body.registrarUso ? { usos_realizados: novosUsos } : {}),
            })
            .eq("id", registro.id);

          return jsonResponse({
            autorizado: true,
            cliente: registro.cliente,
            tipo: registro.tipo,
            validadeAte: registro.validade_ate,
            limiteUsos: limite,
            usosRealizados: novosUsos,
            config: montarRuntimeConfig(env),
          });
        } catch (err) {
          console.error("[api/validar-acesso] Falha inesperada:", err);
          return jsonResponse(
            {
              autorizado: false,
              erro: "Erro ao validar acesso. Tente novamente.",
            },
            502,
          );
        }
      },
    },
  },
});

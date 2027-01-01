import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import {
  avisarEquipe,
  linkWhatsappDoContato,
  type EvolutionEnv,
} from "@/lib/aviso-whatsapp";
import { ERRO_LIMITE, extrairIp, limiteLeads } from "@/lib/limite-requisicoes";

const SUPABASE_URL_FALLBACK = "https://grcayroeyqsmoahaagbh.supabase.co";
const PERFIS_VALIDOS = new Set([
  "arquiteto",
  "engenheiro",
  "construtora",
  "proprietario",
  "outro",
]);

function runtimeEnv(): EvolutionEnv {
  return (
    globalThis as typeof globalThis & {
      process?: { env?: EvolutionEnv };
    }
  ).process?.env ?? {};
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

function limparTexto(valor: unknown, maxLen: number): string {
  return String(valor ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, maxLen);
}

export const Route = createFileRoute("/api/capturar-lead")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const limite = limiteLeads.consumir(extrairIp(request));
        if (limite.bloqueado) {
          return jsonResponse({ ok: false, salvo: false, erro: ERRO_LIMITE }, 429, {
            "Retry-After": String(limite.retryAfterSec),
          });
        }

        let body: Record<string, unknown> = {};
        try {
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return jsonResponse({ ok: false, erro: "Payload inválido." }, 400);
        }

        const nome = limparTexto(body.nome, 120);
        const contato = limparTexto(body.contato, 160);
        const perfilRaw = limparTexto(body.perfil, 30).toLowerCase();
        const perfil = PERFIS_VALIDOS.has(perfilRaw) ? perfilRaw : "outro";
        const cidadeSlug = limparTexto(body.cidadeSlug, 120);
        const cidadeNome = limparTexto(body.cidadeNome, 120);
        const uf = limparTexto(body.uf, 4).toUpperCase();
        const zonaCodigo = limparTexto(body.zonaCodigo, 10).toUpperCase();
        const origemUrl = limparTexto(body.origemUrl, 240) || null;

        if (nome.length < 2 || contato.length < 5) {
          return jsonResponse(
            { ok: false, erro: "Informe seu nome e WhatsApp ou e-mail." },
            400,
          );
        }

        const env = runtimeEnv();
        const url =
          import.meta.env.VITE_SUPABASE_URL ||
          env.VITE_SUPABASE_URL ||
          SUPABASE_URL_FALLBACK;

        if (!env.SUPABASE_SERVICE_ROLE_KEY) {
          console.error("[api/capturar-lead] SUPABASE_SERVICE_ROLE_KEY ausente no ambiente.");
          return jsonResponse(
            {
              ok: false,
              salvo: false,
              erro: "Serviço de registro temporariamente indisponível. Fale conosco pelo WhatsApp.",
            },
            503,
          );
        }

        try {
          const db = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, {
            auth: { autoRefreshToken: false, persistSession: false },
          });

          const { error } = await db.from("leads_ficha_climatica").insert({
            nome,
            contato,
            perfil,
            cidade_slug: cidadeSlug || "desconhecida",
            cidade_nome: cidadeNome || "Não informada",
            uf: uf || "--",
            zona_codigo: zonaCodigo || "--",
            origem_url: origemUrl,
          });

          if (error) {
            console.error("[api/capturar-lead] Erro Supabase:", error.message);
            return jsonResponse(
              {
                ok: false,
                salvo: false,
                erro: "Não foi possível registrar seu contato agora. Tente novamente em instantes.",
              },
              502,
            );
          }

          // A falha no aviso não invalida o contato, que já está salvo.
          const chamar = linkWhatsappDoContato(contato);
          await avisarEquipe(
            env,
            [
              `🌦️ *Novo contato — Ficha climática em PDF*`,
              `👤 *Nome:* ${nome}`,
              `📱 *Contato:* ${contato}`,
              chamar ? `💬 *Chamar:* ${chamar}` : null,
              `🧰 *Perfil:* ${perfil}`,
              `📍 *Cidade:* ${cidadeNome || "Não informada"}/${uf || "--"}${zonaCodigo ? ` (Zona ${zonaCodigo})` : ""}`,
            ],
            "api/capturar-lead",
          );

          return jsonResponse({ ok: true, salvo: true });
        } catch (err) {
          console.error("[api/capturar-lead] Falha inesperada:", err);
          return jsonResponse(
            {
              ok: false,
              salvo: false,
              erro: "Erro inesperado ao registrar seu contato. Tente novamente em instantes.",
            },
            502,
          );
        }
      },
    },
  },
});

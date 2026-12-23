import { createFileRoute } from "@tanstack/react-router";
import { ERRO_LIMITE, extrairIp, limitePedidos } from "@/lib/limite-requisicoes";
import {
  criarClienteSupabaseAdmin,
  limparEnv,
  runtimeEnv,
  type RuntimeEnv,
} from "@/lib/acesso-servidor";

interface EvolutionEnv extends RuntimeEnv {
  EVOLUTION_API_URL?: string;
  EVOLUTION_API_KEY?: string;
  EVOLUTION_INSTANCE?: string;
  ALERTA_WHATSAPP_DESTINO?: string;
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

const ORIENTACOES_VALIDAS = new Set(["Norte", "Sul", "Leste", "Oeste"]);

export const Route = createFileRoute("/api/solicitar-comparativo")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const limite = limitePedidos.consumir(extrairIp(request));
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

        const nome = limparTexto(body.nome, 160);
        const contato = limparTexto(body.contato, 200);
        const municipioId = body.municipio_id;
        const cidadeNome = limparTexto(body.cidade_nome, 120);
        const uf = limparTexto(body.uf, 2).toUpperCase();
        const zona = Number(body.zona);
        const subzona = limparTexto(body.subzona, 4).toUpperCase();
        const materialAId = limparTexto(body.material_a_id, 60);
        const materialANome = limparTexto(body.material_a_nome, 180);
        const materialBId = limparTexto(body.material_b_id, 60);
        const materialBNome = limparTexto(body.material_b_nome, 180);
        const orientacaoRaw = limparTexto(body.orientacao_fachada, 20);
        const orientacaoFachada = ORIENTACOES_VALIDAS.has(orientacaoRaw)
          ? orientacaoRaw
          : null;
        const cep = limparTexto(body.cep, 12).replace(/\D/g, "").slice(0, 8) || null;
        const endereco = limparTexto(body.endereco, 260) || null;

        if (
          nome.length < 2 ||
          contato.length < 5 ||
          !cidadeNome ||
          !uf ||
          !Number.isFinite(zona) ||
          zona < 1 ||
          zona > 6 ||
          !materialAId ||
          !materialBId ||
          materialAId === materialBId
        ) {
          return jsonResponse(
            { ok: false, erro: "Preencha nome, contato, cidade e dois materiais diferentes." },
            400,
          );
        }

        const env = runtimeEnv() as EvolutionEnv;
        const db = criarClienteSupabaseAdmin(env);
        if (!db) {
          console.error("[api/solicitar-comparativo] SUPABASE_SERVICE_ROLE_KEY ausente.");
          return jsonResponse(
            { ok: false, erro: "Serviço temporariamente indisponível. Fale pelo WhatsApp." },
            503,
          );
        }

        const { data: inserted, error } = await db
          .schema("normas")
          .from("solicitacoes_cruzamento_climatico")
          .insert({
            nome,
            contato,
            municipio_id: municipioId,
            cidade_nome: cidadeNome,
            uf,
            zona,
            subzona,
            material_a_id: materialAId,
            material_a_nome: materialANome,
            material_b_id: materialBId,
            material_b_nome: materialBNome,
            orientacao_fachada: orientacaoFachada,
            cep,
            endereco,
            consentimento_em: new Date().toISOString(),
            // Comparador gratuito: nada a cobrar (a coluna só aceita pendente, pago ou cancelado)
            valor: 0,
            status_pagamento: "pago",
          })
          .select("id")
          .maybeSingle();

        if (error) {
          console.error("[api/solicitar-comparativo] Erro Supabase:", error.message);
          return jsonResponse(
            { ok: false, erro: "Não foi possível registrar seu pedido agora. Tente novamente." },
            502,
          );
        }

        // Dispara alerta instantâneo no WhatsApp via Evolution API (falha no alerta não invalida o pedido salvo)
        let notificado = false;
        let motivoAviso: string | null = null;
        const evoKey = limparEnv(env.EVOLUTION_API_KEY);
        if (!evoKey) {
          motivoAviso = "sem_chave";
          console.error("[api/solicitar-comparativo] EVOLUTION_API_KEY ausente: aviso não enviado.");
        } else {
          const evoUrl =
            limparEnv(env.EVOLUTION_API_URL) || "https://evo.ecomindsx.com.br";
          const evoInstance = limparEnv(env.EVOLUTION_INSTANCE) || "vector";
          const destino = limparEnv(env.ALERTA_WHATSAPP_DESTINO) || "5551980153991";

          const linkPronto = `https://vector.ecomindsx.com.br/comparador-materiais?a=${encodeURIComponent(materialAId)}&b=${encodeURIComponent(materialBId)}`;
          const foneLead = contato.split("·")[0].includes("@")
            ? ""
            : contato.split("·")[0].replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
          const linhas = [
            `🧱 *Novo contato — PDF gratuito do Comparador*`,
            inserted?.id ? `🆔 *Pedido:* #${inserted.id}` : null,
            `👤 *Cliente:* ${nome}`,
            `📱 *Contato:* ${contato}`,
            foneLead.length >= 10 ? `💬 *Chamar:* https://wa.me/55${foneLead}` : null,
            `⚖️ *Duelo:* ${materialANome} *vs* ${materialBNome}`,
            `📍 *Local:* ${cidadeNome}/${uf} (Zona ${zona}${subzona})${orientacaoFachada ? ` · Fachada ${orientacaoFachada}` : ""}`,
            endereco ? `🏠 *Endereço:* ${endereco}${cep ? ` (CEP ${cep})` : ""}` : null,
            ``,
            `📄 *Ver a comparação:*`,
            linkPronto,
          ].filter((l): l is string => l !== null);

          try {
            const respEvo = await fetch(
              `${evoUrl.replace(/\/+$/, "")}/message/sendText/${encodeURIComponent(evoInstance)}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  apikey: evoKey,
                },
                body: JSON.stringify({
                  number: destino,
                  text: linhas.join("\n"),
                }),
              },
            );
            notificado = respEvo.ok;
            if (!respEvo.ok) {
              motivoAviso = `http_${respEvo.status}`;
              const errTxt = await respEvo.text().catch(() => "");
              console.error(
                "[api/solicitar-comparativo] Evolution retornou",
                respEvo.status,
                errTxt.slice(0, 200),
              );
            }
          } catch (evoErr) {
            motivoAviso = "sem_conexao";
            console.error("[api/solicitar-comparativo] Falha ao notificar WhatsApp:", evoErr);
          }
        }

        return jsonResponse({
          ok: true,
          pedidoId: inserted?.id ?? null,
          notificado,
          motivoAviso,
        });
      },
    },
  },
});

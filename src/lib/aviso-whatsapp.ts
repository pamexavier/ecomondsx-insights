import { limparEnv, type RuntimeEnv } from "@/lib/acesso-servidor";
import type { ContatoRecebido } from "@/lib/contato";

export interface EvolutionEnv extends RuntimeEnv {
  EVOLUTION_API_URL?: string;
  EVOLUTION_API_KEY?: string;
  EVOLUTION_INSTANCE?: string;
  ALERTA_WHATSAPP_DESTINO?: string;
}

/** Linhas do aviso à equipe: o contato e se a pessoa autorizou ser chamada no WhatsApp. */
export function linhasDoContato(contato: ContatoRecebido): string[] {
  const chamar = contato.whatsapp ? linkWhatsappDoContato(contato.whatsapp) : null;
  return [
    `✉️ *Contato:* ${contato.texto}`,
    chamar
      ? `💬 *Autorizou WhatsApp:* ${chamar}`
      : `🚫 *Não autorizou WhatsApp:* responder só por e-mail`,
  ];
}

/** Link para chamar o contato no WhatsApp, ou null quando o contato é e-mail ou está incompleto. */
export function linkWhatsappDoContato(contato: string): string | null {
  const principal = contato.split("·")[0];
  if (principal.includes("@")) return null;
  const fone = principal.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return fone.length >= 10 && fone.length <= 11 ? `https://wa.me/55${fone}` : null;
}

/** Avisa a equipe no WhatsApp. Nunca lança erro: o pedido já está salvo quando isto roda. */
export async function avisarEquipe(
  env: EvolutionEnv,
  linhas: (string | null)[],
  origem: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ notificado: boolean; motivoAviso: string | null }> {
  const chave = limparEnv(env.EVOLUTION_API_KEY);
  if (!chave) {
    console.error(`[${origem}] EVOLUTION_API_KEY ausente: aviso não enviado.`);
    return { notificado: false, motivoAviso: "sem_chave" };
  }

  const url = limparEnv(env.EVOLUTION_API_URL) || "https://evo.ecomindsx.com.br";
  const instancia = limparEnv(env.EVOLUTION_INSTANCE) || "vector";
  const destino = limparEnv(env.ALERTA_WHATSAPP_DESTINO) || "5551980153991";

  try {
    const resposta = await fetchImpl(
      `${url.replace(/\/+$/, "")}/message/sendText/${encodeURIComponent(instancia)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: chave },
        body: JSON.stringify({
          number: destino,
          text: linhas.filter((l): l is string => l !== null).join("\n"),
        }),
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (resposta.ok) return { notificado: true, motivoAviso: null };
    const texto = await resposta.text().catch(() => "");
    console.error(`[${origem}] Evolution retornou`, resposta.status, texto.slice(0, 200));
    return { notificado: false, motivoAviso: `http_${resposta.status}` };
  } catch (erro) {
    console.error(`[${origem}] Falha ao notificar WhatsApp:`, erro);
    return { notificado: false, motivoAviso: "sem_conexao" };
  }
}

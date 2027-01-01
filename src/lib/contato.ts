/** Contato de quem baixa um PDF: sempre o e-mail; WhatsApp só quando a pessoa marca a caixinha. */

export function formatarTelefone(valor: string): string {
  const d = valor
    .replace(/\D/g, "")
    .replace(/^55(?=\d{10,11}$)/, "")
    .slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  const corte = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`;
}

export function emailValido(valor: string): boolean {
  return /^[^\s@·]+@[^\s@·]+\.[^\s@·]{2,}$/.test(valor.trim());
}

/** Mensagem de erro para o formulário, ou null quando o contato está completo. */
export function erroNoContato(c: {
  email: string;
  aceitaWhatsapp: boolean;
  whatsapp: string;
}): string | null {
  if (!emailValido(c.email)) return "Confira seu e-mail.";
  if (c.aceitaWhatsapp && formatarTelefone(c.whatsapp).replace(/\D/g, "").length < 10) {
    return "Informe o WhatsApp com DDD ou desmarque a caixinha.";
  }
  return null;
}

export interface ContatoRecebido {
  /** Texto guardado no banco: e-mail e, se autorizado, o telefone com a autorização escrita. */
  texto: string;
  /** Telefone que a pessoa autorizou chamar no WhatsApp; null quando ela não autorizou. */
  whatsapp: string | null;
}

/** Lê o contato enviado pelo formulário; null quando falta e-mail ou telefone válido. */
export function lerContato(body: Record<string, unknown>): ContatoRecebido | null {
  const email = String(body.email ?? "")
    .trim()
    .slice(0, 120);
  if (!email) {
    // Página aberta antes da mudança: o campo único antigo. Sem caixinha, não há autorização.
    const antigo = String(body.contato ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 160);
    return antigo.length >= 5 ? { texto: antigo, whatsapp: null } : null;
  }
  const aceitaWhatsapp = body.aceitaWhatsapp === true;
  const whatsapp = String(body.whatsapp ?? "").slice(0, 30);
  if (erroNoContato({ email, aceitaWhatsapp, whatsapp })) return null;
  if (!aceitaWhatsapp) return { texto: email, whatsapp: null };
  const fone = formatarTelefone(whatsapp);
  return { texto: `${email} · ${fone} (autorizou WhatsApp)`, whatsapp: fone };
}

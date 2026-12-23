// Limite de requisições por IP, em memória. Vale por instância do Worker: segura
// abuso comum, mas não substitui uma regra de rate limiting na Cloudflare.

interface Registro {
  count: number;
  resetAt: number;
}

export interface SituacaoLimite {
  bloqueado: boolean;
  retryAfterSec: number;
}

const MAX_IPS_EM_MEMORIA = 5000;

export function extrairIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "desconhecido";
}

export function criarLimitador(max: number, janelaMs: number) {
  const registros = new Map<string, Registro>();

  return {
    /** Reserva uma tentativa para o IP ou informa que ele está bloqueado. */
    consumir(ip: string): SituacaoLimite {
      const agora = Date.now();
      if (registros.size > 500) {
        for (const [k, v] of registros) {
          if (v.resetAt <= agora) registros.delete(k);
        }
      }

      const atual = registros.get(ip);
      if (!atual || atual.resetAt <= agora) {
        // Teto de memória: descarta o registro mais antigo
        if (registros.size >= MAX_IPS_EM_MEMORIA) {
          const maisAntigo = registros.keys().next().value;
          if (maisAntigo !== undefined) registros.delete(maisAntigo);
        }
        registros.delete(ip);
        registros.set(ip, { count: 1, resetAt: agora + janelaMs });
        return { bloqueado: false, retryAfterSec: 0 };
      }

      if (atual.count >= max) {
        return {
          bloqueado: true,
          retryAfterSec: Math.max(1, Math.ceil((atual.resetAt - agora) / 1000)),
        };
      }

      atual.count += 1;
      return { bloqueado: false, retryAfterSec: 0 };
    },

    /** Devolve uma tentativa reservada que não deve contar contra o IP. */
    devolver(ip: string): void {
      const atual = registros.get(ip);
      if (atual && atual.count > 0) atual.count -= 1;
    },
  };
}

// Compartilhado por todas as rotas que aceitam código de acesso: só erros de código contam.
export const limiteCodigoAcesso = criarLimitador(15, 5 * 60 * 1000);
export const limiteLeads = criarLimitador(10, 10 * 60 * 1000);
export const limitePedidos = criarLimitador(5, 10 * 60 * 1000);

export const ERRO_LIMITE =
  "Muitas tentativas. Aguarde alguns minutos e tente novamente.";

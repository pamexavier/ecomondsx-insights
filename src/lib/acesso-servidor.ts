import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  ERRO_LIMITE,
  extrairIp,
  limiteCodigoAcesso,
} from "@/lib/limite-requisicoes";

const SUPABASE_URL_FALLBACK = "https://grcayroeyqsmoahaagbh.supabase.co";
const CODIGO_REGEX = /^[A-Z0-9@._#$!+-]{3,64}$/;

export interface RuntimeEnv {
  VITE_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  VECTORX_MASTER_CODE?: string;
  VECTORX_ACCESS_CODES?: string;
  VECTORX_DISABLE_GATE?: string;
  VITE_GOOGLE_MAPS_API_KEY?: string;
  VITE_GOOGLE_3D_TILES_KEY?: string;
  VITE_N8N_WEBHOOK_URL?: string;
  N8N_WEBHOOK_URL?: string;
  HORIZONTE_API_URL?: string;
  HORIZONTE_API_KEY?: string;
  VITE_HORIZONTE_API_URL?: string;
  VITE_HORIZONTE_API_KEY?: string;
}

export function runtimeEnv(): RuntimeEnv {
  return (
    (
      globalThis as typeof globalThis & {
        process?: { env?: RuntimeEnv };
      }
    ).process?.env ?? {}
  );
}

export function limparEnv(valor?: string): string {
  return String(valor ?? "")
    .trim()
    .replace(/^["']|["']$/g, "");
}

// Uso exclusivo do servidor: nunca incluir este retorno em resposta ao navegador.
export function acessoServicoHorizonte(env: RuntimeEnv) {
  const url =
    limparEnv(
      env.HORIZONTE_API_URL ||
        env.VITE_HORIZONTE_API_URL ||
        import.meta.env.VITE_HORIZONTE_API_URL,
    ) || "https://horizonte.ecomindsx.com.br";
  const chave = limparEnv(
    env.HORIZONTE_API_KEY ||
      env.VITE_HORIZONTE_API_KEY ||
      import.meta.env.VITE_HORIZONTE_API_KEY,
  );
  return { url: url.replace(/\/+$/, ""), chave };
}

// Configuração entregue ao navegador: só o que o mapa precisa para abrir.
export function montarRuntimeConfig(env: RuntimeEnv) {
  const googleMapsApiKey = limparEnv(
    env.VITE_GOOGLE_MAPS_API_KEY || import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
  );
  const google3DTilesKey =
    limparEnv(
      env.VITE_GOOGLE_3D_TILES_KEY || import.meta.env.VITE_GOOGLE_3D_TILES_KEY,
    ) || googleMapsApiKey;

  return {
    googleMapsApiKey,
    google3DTilesKey,
  };
}

export function criarClienteSupabaseAdmin(
  env: RuntimeEnv,
): SupabaseClient | null {
  const url =
    import.meta.env.VITE_SUPABASE_URL ||
    env.VITE_SUPABASE_URL ||
    SUPABASE_URL_FALLBACK;
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function normalizarCodigo(valor: unknown): string {
  return String(valor ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

export function codigoTemFormatoValido(codigo: string): boolean {
  return CODIGO_REGEX.test(codigo);
}

export function codigosEnv(env: RuntimeEnv): string[] {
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

export function gateDesativadoExplicitamente(env: RuntimeEnv): boolean {
  return limparEnv(env.VECTORX_DISABLE_GATE).toLowerCase() === "true";
}

export async function verificarGateAtivo(env: RuntimeEnv): Promise<boolean> {
  if (gateDesativadoExplicitamente(env)) return false;

  const envCodes = codigosEnv(env);
  if (envCodes.length > 0) return true;

  const db = criarClienteSupabaseAdmin(env);
  if (!db) {
    // Fail-closed: sem service role configurada, mantém o gate fechado
    return true;
  }

  try {
    const { data, error } = await db
      .from("codigos_acesso")
      .select("id")
      .eq("ativo", true)
      .limit(1);

    if (error) {
      // Fail-closed: em caso de erro de consulta, nunca liberar acesso gratuito
      console.error("[acesso-servidor] Erro ao consultar gate:", error.message);
      return true;
    }

    return Array.isArray(data) && data.length > 0;
  } catch (err) {
    console.error("[acesso-servidor] Falha inesperada ao verificar gate:", err);
    return true;
  }
}

export type ResultadoValidacaoAcesso =
  | {
      autorizado: true;
      origem: "env" | "supabase";
      registroId?: string;
      codigo: string;
      cliente: string;
      tipo: string;
      validadeAte: string | null;
      limiteUsos: number | null;
      usosRealizados: number;
    }
  | {
      autorizado: false;
      status: number;
      erro: string;
      retryAfterSec?: number;
    };

export async function validarCodigoAcesso(
  env: RuntimeEnv,
  codigoBruto: unknown,
  opcoes?: { registrarUso?: boolean; atualizarUltimoAcesso?: boolean },
): Promise<ResultadoValidacaoAcesso> {
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigo || !codigoTemFormatoValido(codigo)) {
    return {
      autorizado: false,
      status: 400,
      erro: "Informe um código de acesso válido.",
    };
  }

  // 1. Verifica variável de ambiente secreta (ex: VECTORX_MASTER_CODE na Cloudflare)
  const envCodes = codigosEnv(env);
  if (envCodes.includes(codigo)) {
    return {
      autorizado: true,
      origem: "env",
      codigo,
      cliente: "EcomindsX · Acesso Master",
      tipo: "master",
      validadeAte: null,
      limiteUsos: null,
      usosRealizados: 0,
    };
  }

  // 2. Consulta tabela protegida `codigos_acesso` no Supabase com igualdade exata (sem curingas ILIKE)
  const db = criarClienteSupabaseAdmin(env);
  if (!db) {
    return {
      autorizado: false,
      status: 503,
      erro: "Serviço de validação indisponível no momento. Tente novamente em instantes.",
    };
  }

  try {
    const { data: registro, error } = await db
      .from("codigos_acesso")
      .select(
        "id, codigo, cliente, tipo, ativo, validade_ate, limite_usos, usos_realizados",
      )
      .eq("codigo", codigo)
      .maybeSingle();

    if (error) {
      console.error("[acesso-servidor] Erro Supabase:", error.message);
      return {
        autorizado: false,
        status: 502,
        erro: "Não foi possível validar o código agora. Tente novamente em instantes.",
      };
    }

    if (!registro) {
      return {
        autorizado: false,
        status: 401,
        erro: "Código não encontrado. Confira se digitou corretamente ou solicite seu acesso pelo WhatsApp.",
      };
    }

    if (!registro.ativo) {
      return {
        autorizado: false,
        status: 403,
        erro: "Este código foi desativado. Fale com a equipe pelo WhatsApp para reativar.",
      };
    }

    if (registro.validade_ate) {
      const expMs = new Date(registro.validade_ate).getTime();
      if (Number.isFinite(expMs) && expMs < Date.now()) {
        const dataFmt = new Date(expMs).toLocaleDateString("pt-BR");
        return {
          autorizado: false,
          status: 403,
          erro: `Este código expirou em ${dataFmt}. Fale conosco no WhatsApp para renovar seu acesso.`,
        };
      }
    }

    const usosAtuais = Number(registro.usos_realizados) || 0;
    const limite =
      typeof registro.limite_usos === "number" ? registro.limite_usos : null;
    if (limite != null && usosAtuais >= limite) {
      return {
        autorizado: false,
        status: 403,
        erro: `Este código atingiu o limite de ${limite} análise(s). Fale conosco no WhatsApp para ampliar seu pacote.`,
      };
    }

    const novosUsos = opcoes?.registrarUso ? usosAtuais + 1 : usosAtuais;
    if (opcoes?.registrarUso || opcoes?.atualizarUltimoAcesso) {
      await db
        .from("codigos_acesso")
        .update({
          ultimo_acesso_em: new Date().toISOString(),
          ...(opcoes?.registrarUso ? { usos_realizados: novosUsos } : {}),
        })
        .eq("id", registro.id);
    }

    return {
      autorizado: true,
      origem: "supabase",
      registroId: String(registro.id),
      codigo: String(registro.codigo),
      cliente: String(registro.cliente),
      tipo: String(registro.tipo),
      validadeAte: registro.validade_ate ?? null,
      limiteUsos: limite,
      usosRealizados: novosUsos,
    };
  } catch (err) {
    console.error("[acesso-servidor] Falha inesperada:", err);
    return {
      autorizado: false,
      status: 502,
      erro: "Erro ao validar acesso. Tente novamente.",
    };
  }
}

// Toda rota que recebe código de acesso deve usar esta função, e não
// validarCodigoAcesso direto: ela bloqueia quem fica tentando adivinhar códigos.
export async function validarCodigoComLimite(
  request: Request,
  env: RuntimeEnv,
  codigoBruto: unknown,
  opcoes?: { registrarUso?: boolean; atualizarUltimoAcesso?: boolean },
): Promise<ResultadoValidacaoAcesso> {
  const ip = extrairIp(request);
  // Reserva antes de validar, para que tentativas simultâneas também contem
  const limite = limiteCodigoAcesso.consumir(ip);
  if (limite.bloqueado) {
    return {
      autorizado: false,
      status: 429,
      erro: ERRO_LIMITE,
      retryAfterSec: limite.retryAfterSec,
    };
  }

  const resultado = await validarCodigoAcesso(env, codigoBruto, opcoes);
  // Acertos e falhas do próprio servidor não contam como tentativa
  if (resultado.autorizado || resultado.status >= 500) {
    limiteCodigoAcesso.devolver(ip);
  }
  return resultado;
}

export function cabecalhoRetryAfter(
  retryAfterSec?: number,
): Record<string, string> {
  return retryAfterSec ? { "Retry-After": String(retryAfterSec) } : {};
}

export async function registrarConsumoCodigo(
  env: RuntimeEnv,
  registroId: string,
  usosAtuais: number,
): Promise<number> {
  const db = criarClienteSupabaseAdmin(env);
  if (!db) return usosAtuais;

  const novosUsos = usosAtuais + 1;
  const { error } = await db
    .from("codigos_acesso")
    .update({
      usos_realizados: novosUsos,
      ultimo_acesso_em: new Date().toISOString(),
    })
    .eq("id", registroId);

  if (error) {
    console.error(
      "[acesso-servidor] Falha ao registrar consumo de uso:",
      error.message,
    );
    return usosAtuais;
  }
  return novosUsos;
}

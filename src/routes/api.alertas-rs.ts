import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import { avisoVencido, type AlertaInmet } from "@/lib/inmet-alertas";

const TEMPO_LIMITE_DADOS_MINUTOS = 30;
const SUPABASE_URL_FALLBACK = "https://grcayroeyqsmoahaagbh.supabase.co";

interface RuntimeEnv {
  VITE_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

interface Snapshot {
  alerts: AlertaInmet[];
  updatedAt: string | null;
  isStale: boolean;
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
  const url = import.meta.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || SUPABASE_URL_FALLBACK;
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY não está configurada.");
  }

  return createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function lerSnapshot(database: ReturnType<typeof criarClienteSupabase>): Promise<Snapshot> {
  const [alertasResult, statusResult] = await Promise.all([
    database.from("alertas_inmet").select("*").order("inicio", { ascending: true }),
    database
      .from("inmet_sync_status")
      .select("atualizado_em")
      .eq("id", "rs")
      .maybeSingle(),
  ]);

  if (alertasResult.error) throw new Error(alertasResult.error.message);
  if (statusResult.error) throw new Error(statusResult.error.message);

  const updatedAt: string | null = statusResult.data?.atualizado_em ?? null;
  const agora = Date.now();
  const alerts = ((alertasResult.data ?? []) as AlertaInmet[]).filter(
    (alerta) => !avisoVencido(alerta, new Date(agora)),
  );
  const atualizadoEmMs = updatedAt ? new Date(updatedAt).getTime() : Number.NaN;
  const minutosDesdeAtualizacao = Number.isFinite(atualizadoEmMs)
    ? (agora - atualizadoEmMs) / 60_000
    : Number.POSITIVE_INFINITY;

  return {
    alerts,
    updatedAt,
    isStale: minutosDesdeAtualizacao > TEMPO_LIMITE_DADOS_MINUTOS,
  };
}

export const Route = createFileRoute("/api/alertas-rs")({
  server: {
    handlers: {
      GET: async () => {
        const env = runtimeEnv();

        if (!env.SUPABASE_SERVICE_ROLE_KEY) {
          console.error("SUPABASE_SERVICE_ROLE_KEY não está configurada.");
          return jsonResponse(
            {
              alerts: [],
              updatedAt: null,
              isStale: true,
              error: "O serviço de avisos está fora do ar.",
            },
            503,
          );
        }

        try {
          const database = criarClienteSupabase(env);
          const snapshot = await lerSnapshot(database);
          return jsonResponse({
            ...snapshot,
            error: null,
          });
        } catch (error) {
          console.error("Falha ao consultar os alertas meteorológicos do RS.", error);

          return jsonResponse(
            {
              alerts: [],
              updatedAt: null,
              isStale: true,
              error:
                "Não foi possível consultar os avisos salvos. Tente novamente mais tarde.",
            },
            502,
          );
        }
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { runTask } from "nitro/task";

export const Route = createFileRoute("/api/sync-alertas")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("Authorization") ?? "";
        const expected =
          (
            globalThis as typeof globalThis & {
              process?: { env?: { SUPABASE_SERVICE_ROLE_KEY?: string } };
            }
          ).process?.env?.SUPABASE_SERVICE_ROLE_KEY ?? "";

        if (!expected || auth !== `Bearer ${expected}`) {
          return new Response(JSON.stringify({ error: "Não autorizado" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        try {
          const res = await runTask("inmet:sync");
          return new Response(JSON.stringify({ ok: true, res }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return new Response(JSON.stringify({ ok: false, error: message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});

import { createClient } from "@supabase/supabase-js";
import { defineTask } from "nitro/task";
import {
  avisosForaDaLista,
  paginasDeAvisosRecentes,
  parsearAlertasDefesaCivilRs,
  parsearFeedInmet,
  textoDaPaginaDeAviso,
  type AlertaInmet,
} from "@/lib/inmet-alertas";
import {
  enviarTelegram,
  publicarAlertasElegiveis,
  type ArmazenamentoPublicacoes,
} from "@/lib/alertas-rs-telegram";

const FEED_URL = "https://apiprevmet3.inmet.gov.br/avisos/rss";
const DEFESA_CIVIL_RS_URL = "https://www.defesacivil.rs.gov.br/alertas";
const SUPABASE_URL_FALLBACK = "https://grcayroeyqsmoahaagbh.supabase.co";
const LOCK_TTL_SECONDS = 15 * 60;

interface WorkerSecrets {
  VITE_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
}

function secrets(): WorkerSecrets {
  return (
    globalThis as typeof globalThis & {
      process?: { env?: WorkerSecrets };
    }
  ).process?.env ?? {};
}

function criarClienteSupabase(env: WorkerSecrets) {
  const url = import.meta.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || SUPABASE_URL_FALLBACK;
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Configure SUPABASE_SERVICE_ROLE_KEY como segredo do Worker.");
  }

  return createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export default defineTask({
  meta: {
    name: "inmet:sync",
    description: "Atualiza alertas do Inmet e Defesa Civil RS e publica nos canais regionais.",
  },
  async run() {
    const env = secrets();
    const database = criarClienteSupabase(env);
    const agora = new Date();
    const agoraIso = agora.toISOString();

    const [inmetRes, dcRes] = await Promise.allSettled([
      fetch(FEED_URL, {
        headers: { "User-Agent": "EcomindsX-AlertasRS/1.0" },
        signal: AbortSignal.timeout(20_000),
      }),
      fetch(DEFESA_CIVIL_RS_URL, {
        headers: { "User-Agent": "EcomindsX-AlertasRS/1.0" },
        signal: AbortSignal.timeout(20_000),
      }),
    ]);

    // Uma fonte que falhou não pode apagar os alertas já salvos dela.
    let inmetOk = false;
    let defesaCivilOk = false;

    let alertasInmet: AlertaInmet[] = [];
    if (inmetRes.status === "fulfilled" && inmetRes.value.ok) {
      try {
        const xml = await inmetRes.value.text();
        alertasInmet = parsearFeedInmet(xml, agora);
        inmetOk = true;
      } catch (err) {
        console.error("Aviso: falha ao interpretar XML do Inmet:", err);
      }
    } else {
      console.error("Aviso: falha ao consultar feed do Inmet nesta rodada.");
    }

    let alertasDefesaCivil: AlertaInmet[] = [];
    let idsMantidos: string[] = [];
    if (dcRes.status === "fulfilled" && dcRes.value.ok) {
      try {
        const html = await dcRes.value.text();
        if (!/artigo__titulo|media-heading/i.test(html)) {
          throw new Error("A resposta não parece ser a página de alertas da Defesa Civil RS.");
        }
        // Se a página de um aviso falhar, ele segue com a regra de quem não informa prazo.
        const textos = new Map<string, string>();
        await Promise.allSettled(
          paginasDeAvisosRecentes(html, agora).map(async (pagina) => {
            const resp = await fetch(new URL(pagina, DEFESA_CIVIL_RS_URL), {
              headers: { "User-Agent": "EcomindsX-AlertasRS/1.0" },
              signal: AbortSignal.timeout(10_000),
            });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            textos.set(pagina, textoDaPaginaDeAviso(await resp.text()));
          }),
        );
        const { data: salvos, error: salvosError } = await database
          .from("alertas_inmet")
          .select("id, evento, inicio, fim, link")
          .like("id", "dcrs-%");
        if (salvosError) throw new Error(salvosError.message);
        alertasDefesaCivil = parsearAlertasDefesaCivilRs(html, agora, textos, salvos ?? []);

        const fora = avisosForaDaLista(salvos ?? [], alertasDefesaCivil, html, agora);
        // Só sai antes do prazo se a Defesa Civil tiver retirado a página do aviso.
        const mantidos = await Promise.all(
          fora.map(async (aviso) => {
            try {
              const resp = await fetch(aviso.link, {
                headers: { "User-Agent": "EcomindsX-AlertasRS/1.0" },
                signal: AbortSignal.timeout(10_000),
              });
              await resp.body?.cancel();
              return resp.status === 404 || resp.status === 410 ? null : aviso.id;
            } catch {
              return aviso.id;
            }
          }),
        );
        idsMantidos = mantidos.filter((id) => id !== null);
        defesaCivilOk = true;
      } catch (err) {
        console.error("Aviso: falha ao interpretar HTML da Defesa Civil RS:", err);
      }
    } else {
      console.error("Aviso: falha ao consultar portal da Defesa Civil RS nesta rodada.");
    }

    const alertas = [...new Map([...alertasInmet, ...alertasDefesaCivil].map((a) => [a.id, a])).values()];

    if (alertas.length > 0) {
      const linhas = alertas.map((a) => ({ ...a, atualizado_em: agoraIso }));
      const { error: upsertError } = await database
        .from("alertas_inmet")
        .upsert(linhas, { onConflict: "id" });
      if (upsertError) {
        throw new Error(`Falha ao gravar alertas no Supabase: ${upsertError.message}`);
      }
    }

    // Remove só o que saiu do ar em cada fonte consultada com sucesso.
    const removerInativos = async (ativos: string[], daDefesaCivil: boolean) => {
      const base = database.from("alertas_inmet").delete();
      let consulta = daDefesaCivil
        ? base.like("id", "dcrs-%")
        : base.not("id", "like", "dcrs-%");
      if (ativos.length > 0) {
        const ids = ativos.map((id) => `"${id.replace(/"/g, '\\"')}"`).join(",");
        consulta = consulta.not("id", "in", `(${ids})`);
      }
      const { error } = await consulta;
      if (error) throw new Error(`Falha ao remover alertas inativos: ${error.message}`);
    };
    if (inmetOk) await removerInativos(alertasInmet.map((a) => a.id), false);
    if (defesaCivilOk) {
      await removerInativos([...alertasDefesaCivil.map((a) => a.id), ...idsMantidos], true);
    }

    // O horário só avança com as duas fontes em dia; assim a página avisa se os dados envelhecerem.
    if (inmetOk && defesaCivilOk) {
      const { error: statusError } = await database
        .from("inmet_sync_status")
        .upsert({ id: "rs", atualizado_em: agoraIso }, { onConflict: "id" });
      if (statusError) {
        throw new Error(`Falha ao atualizar status no Supabase: ${statusError.message}`);
      }
    }

    const botToken = env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      console.warn("TELEGRAM_BOT_TOKEN não configurado; alertas salvos no banco sem envio ao Telegram.");
      return { result: { publicados: 0, falhas: 0, total: alertas.length } };
    }

    const armazenamento: ArmazenamentoPublicacoes = {
      async reservar(alertaId, regiao, canal) {
        const { data, error } = await database.rpc("reservar_publicacao_alerta_inmet", {
          p_alerta_id: alertaId,
          p_regiao: regiao,
          p_canal: canal,
          p_lease_seconds: LOCK_TTL_SECONDS,
        });
        if (error) throw new Error(`Falha ao reservar a publicação do alerta: ${error.message}`);
        return data === true;
      },
      async marcarPublicado(alertaId, regiao) {
        const { error } = await database.rpc("marcar_publicacao_alerta_inmet", {
          p_alerta_id: alertaId,
          p_regiao: regiao,
        });
        if (error) throw new Error(`Falha ao registrar publicação no Supabase: ${error.message}`);
      },
      async liberarReserva(alertaId, regiao) {
        const { error } = await database.rpc("liberar_reserva_publicacao_alerta_inmet", {
          p_alerta_id: alertaId,
          p_regiao: regiao,
        });
        if (error) throw new Error(`Falha ao liberar a reserva de publicação: ${error.message}`);
      },
    };

    const resultado = await publicarAlertasElegiveis(
      alertas,
      agora,
      armazenamento,
      (canal, mensagem) => enviarTelegram(botToken, canal, mensagem),
    );

    if (resultado.falhas > 0) {
      console.error(`${resultado.falhas} alerta(s) não foram publicados e serão tentados novamente.`);
    }

    console.info(
      `Coleta concluída: ${alertasInmet.length} INMET + ${alertasDefesaCivil.length} Defesa Civil RS, ${resultado.publicados} publicação(ões).`,
    );
    return { result: resultado };
  },
});


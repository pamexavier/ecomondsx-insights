import { chaveArea, mesorregiaoDaArea, textoVigencia } from "@/lib/inmet-alertas";
import type { AlertaInmet } from "@/lib/inmet-alertas";

export const CANAIS_TELEGRAM_RS = {
  "Noroeste Rio-grandense": "https://t.me/alertas_rs_noroeste",
  "Nordeste Rio-grandense": "https://t.me/alertasrs_nordeste",
  "Centro Ocidental Rio-grandense": "https://t.me/alertasrs_centroocidental",
  "Centro Oriental Rio-grandense": "https://t.me/alertasrs_centrooriental",
  "Metropolitana de Porto Alegre": "https://t.me/alertasrs_metropoa",
  "Sudoeste Rio-grandense": "https://t.me/alertasrs_sudoeste",
  "Sudeste Rio-grandense": "https://t.me/alertasrs_sudeste",
} as const;

export const TOPICOS_NTFY_RS: Record<keyof typeof CANAIS_TELEGRAM_RS, string> = {
  "Noroeste Rio-grandense": "alerta-rs-noroeste-ecomindsx",
  "Nordeste Rio-grandense": "alerta-rs-nordeste-ecomindsx",
  "Centro Ocidental Rio-grandense": "alerta-rs-centroocidental-ecomindsx",
  "Centro Oriental Rio-grandense": "alerta-rs-centrooriental-ecomindsx",
  "Metropolitana de Porto Alegre": "alerta-rs-metropoa-ecomindsx",
  "Sudoeste Rio-grandense": "alerta-rs-sudoeste-ecomindsx",
  "Sudeste Rio-grandense": "alerta-rs-sudeste-ecomindsx",
};

/** Cidades que o alarme de tempestade vigia (workers/nowcast_config.json). */
export const CIDADES_ALARME_RS: Record<keyof typeof CANAIS_TELEGRAM_RS, string> = {
  "Noroeste Rio-grandense": "Passo Fundo e Soledade",
  "Nordeste Rio-grandense": "Caxias do Sul",
  "Centro Ocidental Rio-grandense": "Santa Maria",
  "Centro Oriental Rio-grandense": "Santa Cruz do Sul",
  "Metropolitana de Porto Alegre": "Porto Alegre",
  "Sudoeste Rio-grandense": "Uruguaiana",
  "Sudeste Rio-grandense": "Pelotas",
};

const CANAIS_POR_REGIAO = new Map(
  Object.entries(CANAIS_TELEGRAM_RS).map(([regiao, url]) => [
    chaveArea(regiao),
    { regiao, canal: `@${new URL(url).pathname.slice(1)}` },
  ]),
);

const ANTECEDENCIA_MAXIMA_MS = 24 * 60 * 60 * 1000;

export interface PublicacaoAlertaPendente {
  alerta: AlertaInmet;
  regiao: string;
  canal: string;
  chaveRegiao: string;
}

export interface ArmazenamentoPublicacoes {
  reservar(alertaId: string, regiao: string, canal: string): Promise<boolean>;
  marcarPublicado(alertaId: string, regiao: string): Promise<void>;
  liberarReserva(alertaId: string, regiao: string): Promise<void>;
}

export type EnviadorTelegram = (
  canal: string,
  texto: string,
  alertaId: string,
  regiao: string,
) => Promise<void>;

export function regioesDoAlerta(alerta: AlertaInmet): PublicacaoAlertaPendente[] {
  const encontradas = new Map<string, { regiao: string; canal: string }>();

  for (const area of alerta.areas) {
    const mesorregiao = CANAIS_POR_REGIAO.get(chaveArea(area));
    if (mesorregiao) encontradas.set(chaveArea(area), mesorregiao);
  }

  return [...encontradas.entries()].map(([chaveRegiao, destino]) => ({
    alerta,
    ...destino,
    chaveRegiao,
  }));
}

export function alertasElegiveisParaPublicacao(
  alertas: AlertaInmet[],
  agora: Date,
): PublicacaoAlertaPendente[] {
  const agoraMs = agora.getTime();
  const limiteMs = agoraMs + ANTECEDENCIA_MAXIMA_MS;

  return alertas
    .filter((alerta) => alerta.nivel >= 2 && alerta.nivel <= 3)
    .filter((alerta) => alerta.inicio !== null)
    .filter((alerta) => {
      const inicioMs = new Date(alerta.inicio!).getTime();
      return inicioMs <= limiteMs && (!alerta.fim || new Date(alerta.fim).getTime() >= agoraMs);
    })
    .flatMap(regioesDoAlerta);
}

export async function publicarAlertasElegiveis(
  alertas: AlertaInmet[],
  agora: Date,
  armazenamento: ArmazenamentoPublicacoes,
  enviar: EnviadorTelegram,
): Promise<{ publicados: number; falhas: number }> {
  let publicados = 0;
  let falhas = 0;

  for (const publicacao of alertasElegiveisParaPublicacao(alertas, agora)) {
    const reservado = await armazenamento.reservar(
      publicacao.alerta.id,
      publicacao.chaveRegiao,
      publicacao.canal,
    );
    if (!reservado) continue;

    try {
      await enviar(
        publicacao.canal,
        formatarMensagemAlerta(publicacao.alerta, publicacao.regiao, agora),
        publicacao.alerta.id,
        publicacao.chaveRegiao,
      );
    } catch (error) {
      await armazenamento.liberarReserva(publicacao.alerta.id, publicacao.chaveRegiao);
      console.error(
        `Não foi possível publicar o alerta ${publicacao.alerta.id} em ${publicacao.canal}.`,
        error,
      );
      falhas += 1;
      continue;
    }

    await armazenamento.marcarPublicado(publicacao.alerta.id, publicacao.chaveRegiao);
    publicados += 1;
  }

  return { publicados, falhas };
}

function dataMensagem(valor: string | null): string {
  if (!valor) return "não informado";

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(valor));
}

function textoSeguroTelegram(valor: string): string {
  return valor.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * O que fazer, conforme o perigo. Enchente pede o contrário de tempestade: sair da área de risco.
 * Base: orientações do governo do RS para inundações e para temporais (estado.rs.gov.br).
 */
// Fontes: enchente e temporal, estado.rs.gov.br ("Saiba como agir"); deslizamento, Defesa Civil RJ;
// calor e frio, notas técnicas do Ministério da Saúde (2023 e 5/2025); aquecedor, Defesa Civil de Curitiba.
export function orientacoesDoAviso(alerta: Pick<AlertaInmet, "evento" | "descricao">): string[] {
  const evento = chaveArea(alerta.evento);
  const orientacoes: string[] = [];
  const inundacao = /inunda|enchente|alagament|enxurrada|\bcheia|elevacao d/.test(evento);
  const deslizamento = /desliza|movimentos? de massa/.test(evento);
  const calorOuSeca = /calor|baixa umidade/.test(evento);
  const frio = /\bfrio\b|geada|friagem|declinio de temperatura|queda de temperatura|\bneve\b/.test(evento);

  if (inundacao) {
    orientacoes.push(
      "Se você está em área que alaga, prepare-se para sair e vá para um lugar seguro. Siga a Defesa Civil da sua cidade.",
      "Não atravesse áreas alagadas, nem a pé nem de carro. Só volte para casa quando a Defesa Civil liberar.",
    );
  }
  if (deslizamento) {
    orientacoes.push(
      "Se você está em encosta ou perto de barranco, saia e vá para um lugar seguro. Siga a Defesa Civil da sua cidade.",
      "Rachaduras no chão ou em muros e árvores ou postes inclinados são sinais de perigo. Só volte quando a área for liberada.",
    );
  }
  if (calorOuSeca) {
    orientacoes.push("Beba água mesmo sem sede. Evite sol e esforço físico, principalmente entre 10h e 15h.");
  }
  if (frio) {
    orientacoes.push(
      "Agasalhe-se e proteja do frio crianças, idosos e animais. Troque logo roupas molhadas.",
      "Ao usar aquecedor ou lareira, deixe uma fresta na janela ou na porta.",
    );
  }
  // Tempestade, vento, granizo, chuva forte e qualquer perigo que a lista acima não conheça.
  const tempestade = /tempestade|temporal|vendaval|vento|granizo|tornado|ciclone|chuva|raio/.test(evento);
  if (tempestade || orientacoes.length === 0) {
    orientacoes.push(
      "Procure abrigo em construção sólida. Evite janelas, árvores, postes e áreas alagáveis.",
    );
  }
  return orientacoes;
}

export function formatarMensagemAlerta(
  alerta: AlertaInmet,
  regiao: string,
  agora: Date,
): string {
  const cor = alerta.nivel === 3 ? "VERMELHO" : "LARANJA";
  const estado =
    alerta.inicio && new Date(alerta.inicio).getTime() > agora.getTime()
      ? "PREVISTO"
      : "EM VIGOR";
  const daDefesaCivil = alerta.id.startsWith("dcrs-");
  const enderecoOficial = daDefesaCivil
    ? /^https:\/\/www\.defesacivil\.rs\.gov\.br\//i
    : /^https:\/\/avisos\.inmet\.gov\.br\//i;
  const link =
    alerta.link && enderecoOficial.test(alerta.link)
      ? `\n<a href="${textoSeguroTelegram(alerta.link)}">${daDefesaCivil ? "Ver aviso na Defesa Civil RS" : "Ver gráfico do Inmet"}</a>`
      : "";

  const datas = textoVigencia(alerta, dataMensagem);

  return [
    `⚠️ <b>ALERTA ${cor} (${textoSeguroTelegram(alerta.severidade)}) · ${estado}</b>`,
    `<b>${textoSeguroTelegram(alerta.evento)}</b>`,
    `Região: ${textoSeguroTelegram(regiao)}`,
    `${datas.rotulo}: ${datas.texto}`,
    "",
    textoSeguroTelegram(alerta.descricao.slice(0, 1200)),
    "",
    daDefesaCivil
      ? "Aviso da Defesa Civil RS. Este canal recebe os avisos de toda a região."
      : "O Inmet emite o aviso para a região inteira, não para um ponto exato.",
    ...orientacoesDoAviso(alerta),
    "ANIMAIS: não deixe animais acorrentados ou presos ao ar livre — solte-os e coloque-os em abrigo seguro.",
    "Emergência: Defesa Civil 199 · Bombeiros 193.",
    "Serviço informativo e experimental: não substitui a Defesa Civil (SMS 40199).",
    link,
  ]
    .filter((linha) => linha !== "")
    .join("\n");
}

export async function enviarTelegram(
  token: string,
  canal: string,
  texto: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const response = await fetchImpl(
    `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: canal,
        text: texto,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );
  const resultado: unknown = await response.json();

  if (
    !response.ok ||
    typeof resultado !== "object" ||
    resultado === null ||
    !("ok" in resultado) ||
    resultado.ok !== true
  ) {
    throw new Error(`O Telegram recusou o envio para ${canal} (HTTP ${response.status}).`);
  }
}

export function areaEhMesorregiaoRs(area: string): boolean {
  return mesorregiaoDaArea(area);
}
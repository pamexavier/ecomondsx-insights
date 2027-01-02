import municipiosRsData from "@/data/municipios-rs.json";

export interface AlertaInmet {
  id: string;
  evento: string;
  severidade: string;
  nivel: number;
  inicio: string | null;
  fim: string | null;
  descricao: string;
  areas: string[];
  link: string | null;
  payload_bruto: {
    titulo: string;
    link: string;
    guid: string;
    descricao: string;
    status: string;
  };
  atualizado_em?: string;
}

interface MunicipioRs {
  nome: string;
  mesorregiao: string;
}

interface CamposAviso {
  titulo: string;
  link: string;
  guid: string;
  descricao: string;
}

const MUNICIPIOS_RS = municipiosRsData as MunicipioRs[];

const TODAS_MESORREGIOES_RS = [
  "Noroeste Rio-grandense",
  "Nordeste Rio-grandense",
  "Centro Ocidental Rio-grandense",
  "Centro Oriental Rio-grandense",
  "Metropolitana de Porto Alegre",
  "Sudoeste Rio-grandense",
  "Sudeste Rio-grandense",
];

const MESORREGIOES_RS = new Set([
  "noroeste rio grandense",
  "nordeste rio grandense",
  "centro ocidental rio grandense",
  "centro oriental rio grandense",
  "metropolitana de porto alegre",
  "sudoeste rio grandense",
  "sudeste rio grandense",
]);

const NIVEIS: Record<string, number> = {
  "perigo potencial": 1,
  perigo: 2,
  "grande perigo": 3,
};

export function chaveArea(texto: string): string {
  return texto
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function mesorregiaoDaArea(area: string): boolean {
  return MESORREGIOES_RS.has(chaveArea(area));
}

function decodificarEntidades(texto: string): string {
  const entidades: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
    aacute: "á",
    agrave: "à",
    acirc: "â",
    atilde: "ã",
    eacute: "é",
    ecirc: "ê",
    iacute: "í",
    oacute: "ó",
    ocirc: "ô",
    otilde: "õ",
    uacute: "ú",
    ccedil: "ç",
    Aacute: "Á",
    Acirc: "Â",
    Atilde: "Ã",
    Eacute: "É",
    Ecirc: "Ê",
    Iacute: "Í",
    Oacute: "Ó",
    Ocirc: "Ô",
    Otilde: "Õ",
    Uacute: "Ú",
    Ccedil: "Ç",
  };

  return texto.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entidade, codigo: string) => {
    if (codigo[0] === "#") {
      const hexadecimal = codigo[1]?.toLowerCase() === "x";
      const ponto = Number.parseInt(codigo.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      return Number.isFinite(ponto) ? String.fromCodePoint(ponto) : entidade;
    }

    return entidades[codigo] ?? entidades[codigo.toLowerCase()] ?? entidade;
  });
}

function textoHtml(html: string): string {
  return decodificarEntidades(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function campoXml(xml: string, nome: string): string {
  const elemento = new RegExp(`<${nome}\\b[^>]*>([\\s\\S]*?)<\\/${nome}\\s*>`, "i").exec(xml);
  if (!elemento) return "";

  const conteudo = elemento[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(conteudo);
  return cdata ? cdata[1].trim() : decodificarEntidades(conteudo);
}

function parsearTabela(html: string): Record<string, string> {
  const campos: Record<string, string> = {};

  for (const linha of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)) {
    const rotulo = /<th\b[^>]*>([\s\S]*?)<\/th\s*>/i.exec(linha[1]);
    const valor = /<td\b[^>]*>([\s\S]*?)<\/td\s*>/i.exec(linha[1]);
    if (!rotulo || !valor) continue;

    const chave = chaveArea(textoHtml(rotulo[1]));
    campos[chave] = `${campos[chave] ?? ""}${textoHtml(valor[1])}`.trim();
  }

  return campos;
}

function parsearData(valor: string): string | null {
  if (!valor) return null;

  const texto = valor.trim().slice(0, 19);
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(texto)) return null;

  const [data, horario] = texto.split(" ");
  const [ano, mes, dia] = data.split("-").map(Number);
  const [hora, minuto, segundo] = horario.split(":").map(Number);
  const dataLocal = new Date(Date.UTC(ano, mes - 1, dia, hora, minuto, segundo));
  if (
    dataLocal.getUTCFullYear() !== ano ||
    dataLocal.getUTCMonth() !== mes - 1 ||
    dataLocal.getUTCDate() !== dia ||
    dataLocal.getUTCHours() !== hora ||
    dataLocal.getUTCMinutes() !== minuto ||
    dataLocal.getUTCSeconds() !== segundo
  ) {
    return null;
  }

  return new Date(dataLocal.getTime() + 3 * 60 * 60 * 1000).toISOString();
}

function parsearItem(campos: CamposAviso): (AlertaInmet & { status: string }) | null {
  const tabela = parsearTabela(campos.descricao);
  const status = tabela.status ?? "";
  const titulo = textoHtml(campos.titulo);
  const severidadeRaw =
    tabela.severidade ??
    /(Grande Perigo|Perigo Potencial|Perigo)\s*$/i.exec(titulo)?.[1] ??
    "";
  const severidadeNormalizada = chaveArea(severidadeRaw);
  const severidade =
    Object.keys(NIVEIS).find((nome) => nome === severidadeNormalizada)
      ?.replace(/\b\w/g, (letra) => letra.toUpperCase()) ?? severidadeRaw.trim();
  const evento =
    tabela.evento ??
    /Aviso de (.+?)\.\s*Severidade/i.exec(titulo)?.[1]?.trim() ??
    titulo;
  const areaBruta = (tabela.area ?? "").replace(
    /^\s*aviso\s+para\s+(?:as|a)\s+[áa]reas?:?\s*/i,
    "",
  );
  const areas = areaBruta
    .split(",")
    .map((area) => area.trim())
    .filter(Boolean);
  const linkGrafico = tabela["link grafico"] || campos.link;
  const nivel = NIVEIS[severidadeNormalizada] ?? 0;

  return {
    id: campos.guid || campos.link || titulo,
    evento,
    severidade,
    nivel,
    inicio: parsearData(tabela.inicio ?? ""),
    fim: parsearData(tabela.fim ?? ""),
    descricao: tabela.descricao ?? "",
    areas,
    link: /^https?:\/\//i.test(linkGrafico) ? linkGrafico : campos.link || null,
    payload_bruto: {
      titulo,
      link: campos.link,
      guid: campos.guid,
      descricao: campos.descricao,
      status,
    },
    status,
  };
}

export function parsearFeedInmet(xml: string, agora = new Date()): AlertaInmet[] {
  if (!/<rss\b/i.test(xml) || !/<channel\b/i.test(xml)) {
    throw new Error("A resposta do Inmet não contém um feed RSS válido.");
  }

  const alertas: AlertaInmet[] = [];
  const totalItens = [...xml.matchAll(/<item\b/gi)].length;
  const itens = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item\s*>/gi)];
  if (itens.length !== totalItens) {
    throw new Error("O feed do Inmet contém um item incompleto.");
  }

  for (const item of itens) {
    const itemXml = item[1];
    const alerta = parsearItem({
      titulo: campoXml(itemXml, "title"),
      link: campoXml(itemXml, "link"),
      guid: campoXml(itemXml, "guid"),
      descricao: campoXml(itemXml, "description"),
    });

    if (!alerta || chaveArea(alerta.status).includes("cancel")) continue;
    if (alerta.fim && new Date(alerta.fim).getTime() < agora.getTime()) continue;
    if (!alerta.areas.some(mesorregiaoDaArea)) continue;

    const { status: _status, ...alertaValido } = alerta;
    alertas.push(alertaValido);
  }

  return alertas;
}

const semPontuacao = (texto: string) => chaveArea(texto).replace(/[^a-z0-9\s]/g, " ");

/** Nomes mais longos primeiro: "Santa Maria do Herval" não conta também como "Santa Maria". */
let municipiosParaBusca: Array<{ municipio: MunicipioRs; alvo: string }> | null = null;
function listarMunicipiosParaBusca() {
  municipiosParaBusca ??= MUNICIPIOS_RS.map((municipio) => ({
    municipio,
    alvo: semPontuacao(municipio.nome).replace(/\s+/g, " ").trim(),
  }))
    .filter(({ alvo }) => alvo.length > 2)
    .sort((a, b) => b.alvo.length - a.alvo.length);
  return municipiosParaBusca;
}

/**
 * Cidades citadas no aviso. O nome do estado e os nomes de rios não contam: o rio Santa Maria
 * passa em Rosário do Sul, em outra região, e não na cidade de Santa Maria.
 */
export function detectarMunicipiosNoTexto(texto: string): MunicipioRs[] {
  let resto = ` ${semPontuacao(texto).replace(/\s+/g, " ").trim()} `
    .replace(/ rio grande do sul(?= )/g, " # ")
    // "rios Taquari e Caí: risco alto em Lajeado" — a lista de rios vai até a próxima indicação de lugar.
    .replace(/(?<! entre) rios .*?(?= (?:em|entre|risco|nas?|nos?|proximo|proxima|$))/g, " # ");
  const encontrados: MunicipioRs[] = [];
  for (const { municipio, alvo } of listarMunicipiosParaBusca()) {
    const rio = alvo.startsWith("rio ") ? `(?:do|no|o) ${alvo}` : `(?:rio|arroio) (?:d[aeo]s? )?${alvo}`;
    resto = resto.replace(new RegExp(` ${rio}(?= )`, "g"), " # ");
    if (!resto.includes(` ${alvo} `)) continue;
    encontrados.push(municipio);
    resto = resto.replaceAll(` ${alvo} `, " # ");
  }
  return encontrados;
}

function classificarSeveridadeDefesaCivil(texto: string): { severidade: string; nivel: number } {
  const norm = chaveArea(texto);
  if (/\b(muito alto|extremo|severo|vermelho)\b/.test(norm)) {
    return { severidade: "Grande Perigo", nivel: 3 };
  }
  if (/\b(alto|laranja|chuva pontualmente forte|granizo|vendaval)\b/.test(norm)) {
    return { severidade: "Perigo", nivel: 2 };
  }
  return { severidade: "Perigo Potencial", nivel: 1 };
}

/** Aviso da Defesa Civil sem prazo escrito: fica na página por 24 h, sem inventar um fim. */
const EXIBICAO_SEM_PRAZO_MS = 24 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;
const MESES = [
  "janeiro",
  "fevereiro",
  "marco",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const DIAS_SEMANA = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

/**
 * Lê o prazo escrito no aviso, como "Válido até as 10h da quarta-feira", "válido até 18h30 de
 * hoje" ou "válido até 30/12 às 10h". Devolve null quando não há prazo que se possa ler.
 */
export function prazoEscritoDefesaCivil(texto: string, publicado: Date): Date | null {
  const trecho = /(?:valid[oa]s?|validade) ate ([^.!;]{1,60})/.exec(chaveArea(texto))?.[1];
  if (!trecho) return null;

  const horario = /(?:^|\D)(\d{1,2})\s*(?:h(?:oras?)?|:)\s*(\d{2})?/.exec(trecho);
  const meiaNoite = /\bmeia noite\b/.test(trecho);
  const meioDia = /\bmeio dia\b/.test(trecho);
  const porExtenso = new RegExp(`\\b(\\d{1,2})o? de (${MESES.join("|")})\\b`).exec(trecho);
  const soDia = /\bdia (\d{1,2})\b/.exec(trecho);
  const barra = /(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/.exec(trecho);
  // "até o dia 30", sem hora, vale até o fim do dia.
  if (!horario && !meiaNoite && !meioDia && !porExtenso && !soDia && !barra) return null;
  const hora = horario ? Number(horario[1]) : meioDia ? 12 : 24;
  const minuto = horario ? Number(horario[2] ?? 0) : 0;
  if (hora > 24 || minuto > 59) return null;

  // Relógio de Brasília (UTC-3): as contas de dia são feitas nele.
  const local = new Date(publicado.getTime() - 3 * 60 * 60 * 1000);
  let dia = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const data = barra
    ? { dia: Number(barra[1]), mes: Number(barra[2]) - 1, ano: barra[3] }
    : porExtenso
      ? { dia: Number(porExtenso[1]), mes: MESES.indexOf(porExtenso[2]), ano: undefined }
      : null;
  const semana = DIAS_SEMANA.findIndex((nome) => new RegExp(`\\b${nome}\\b`).test(trecho));
  if (data) {
    dia = Date.UTC(Number(data.ano ?? local.getUTCFullYear()), data.mes, data.dia);
    // "02/01" num aviso de dezembro é do ano seguinte.
    if (!data.ano && dia < publicado.getTime() - 180 * DIA_MS) {
      dia = Date.UTC(local.getUTCFullYear() + 1, data.mes, data.dia);
    }
  } else if (soDia) {
    // "dia 2" num aviso do dia 30 é do mês seguinte.
    const viraMes = Number(soDia[1]) < local.getUTCDate() ? 1 : 0;
    dia = Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + viraMes, Number(soDia[1]));
  } else if (/\bamanha\b/.test(trecho)) {
    dia += DIA_MS;
  } else if (semana >= 0) {
    dia += ((semana - local.getUTCDay() + 7) % 7) * DIA_MS;
  }

  const paraUtc = (inicioDoDia: number) =>
    inicioDoDia + (hora + 3) * 60 * 60 * 1000 + minuto * 60 * 1000;
  let fim = paraUtc(dia);
  if (fim <= publicado.getTime()) {
    // "até as 6h", publicado às 22h, é do dia seguinte; o mesmo dia da semana é o da próxima.
    if (data || soDia || /\bhoje\b/.test(trecho)) return null;
    fim = paraUtc(dia + (semana >= 0 ? 7 : 1) * DIA_MS);
  }
  return new Date(fim);
}

/** Avisos sem prazo saem da página 24 h depois de publicados; os demais, no fim do prazo. */
export function avisoVencido(
  aviso: Pick<AlertaInmet, "id" | "inicio" | "fim">,
  agora: Date,
): boolean {
  if (aviso.fim) return new Date(aviso.fim).getTime() < agora.getTime();
  if (!aviso.id.startsWith("dcrs-") || !aviso.inicio) return false;
  return new Date(aviso.inicio).getTime() + EXIBICAO_SEM_PRAZO_MS <= agora.getTime();
}

/**
 * Avisos já salvos que ainda valem mas saíram da lista: a página da Defesa Civil
 * mostra só os 4 mais novos, então sair dela não quer dizer que o aviso acabou.
 */
export function avisosForaDaLista<
  T extends Pick<AlertaInmet, "id" | "evento" | "inicio" | "fim" | "link">,
>(salvos: T[], ativos: AlertaInmet[], html: string, agora: Date): T[] {
  const chave = (a: Pick<AlertaInmet, "evento" | "inicio">) =>
    `${a.evento}|${a.inicio ? new Date(a.inicio).getTime() : ""}`;
  const ids = new Set(ativos.map((a) => a.id));
  const vistos = new Set(ativos.map(chave));
  return salvos.filter((aviso) => {
    if (!aviso.id.startsWith("dcrs-") || ids.has(aviso.id) || !aviso.link) return false;
    if (avisoVencido(aviso, agora)) return false;
    // Ainda na lista, mas descartado na leitura: prazo mudou ou é cópia.
    if (html.includes(`"${new URL(aviso.link).pathname}"`)) return false;
    if (vistos.has(chave(aviso))) return false;
    vistos.add(chave(aviso));
    return true;
  });
}

/** Linha de datas do aviso. A Defesa Civil publica a hora do aviso, nem sempre o prazo. */
export function textoVigencia(
  aviso: Pick<AlertaInmet, "id" | "inicio" | "fim">,
  formatar: (valor: string | null) => string,
): { rotulo: string; texto: string } {
  if (!aviso.id.startsWith("dcrs-")) {
    return { rotulo: "Vigência", texto: `${formatar(aviso.inicio)} até ${formatar(aviso.fim)}` };
  }
  return {
    rotulo: "Publicado em",
    texto: aviso.fim
      ? `${formatar(aviso.inicio)}. Válido até ${formatar(aviso.fim)}`
      : `${formatar(aviso.inicio)}. O aviso não informa até quando vale`,
  };
}

/** Lê datas como "23/12/2026 - 13h47min" ou "13/10/2023 às 00h00min" (horário de Brasília). */
function datasDefesaCivil(html: string): Date[] {
  const datas: Date[] = [];
  const padrao = /(\d{2})\/(\d{2})\/(\d{4})\D{1,12}(\d{1,2})h(\d{2})/g;
  for (const [, dia, mes, ano, hora, minuto] of textoHtml(html).matchAll(padrao)) {
    const iso = parsearData(`${ano}-${mes}-${dia} ${hora.padStart(2, "0")}:${minuto}:00`);
    if (iso) datas.push(new Date(iso));
  }
  return datas;
}

/** Avisos mais antigos que isto não têm a página aberta para procurar o prazo. */
const IDADE_MAXIMA_PRAZO_MS = 7 * DIA_MS;
const MAXIMO_PAGINAS_AVISO = 8;

/** Páginas dos avisos recentes da lista: o prazo costuma estar só nelas. */
export function paginasDeAvisosRecentes(html: string, agora = new Date()): string[] {
  const paginas: string[] = [];
  let anterior = 0;
  for (const bloco of html.matchAll(/<h3[^>]*class="[^"]*media-heading[^"]*"[^>]*>[\s\S]*?<\/h3>/gi)) {
    const publicado = datasDefesaCivil(html.slice(anterior, bloco.index)).at(-1);
    anterior = bloco.index + bloco[0].length;
    const href = /<a\b[^>]*href=["'](\/[^/"'][^"']*)["']/i.exec(bloco[0])?.[1];
    if (!href || !publicado) continue;
    if (publicado.getTime() + IDADE_MAXIMA_PRAZO_MS > agora.getTime()) paginas.push(href);
  }
  return [...new Set(paginas)].slice(0, MAXIMO_PAGINAS_AVISO);
}

/** Texto do aviso na página dele, sem o menu nem os avisos relacionados. */
export function textoDaPaginaDeAviso(html: string): string {
  const resumo = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1] ?? "";
  const inicio = html.search(/class="[^"]*artigo__texto/i);
  const corpo =
    inicio < 0
      ? ""
      : html.slice(html.indexOf(">", inicio) + 1).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
  return textoHtml(`${resumo}. ${corpo.slice(0, 4000)}`);
}

export function parsearAlertasDefesaCivilRs(
  html: string,
  agora = new Date(),
  /** Texto da página de cada aviso, pelo endereço que está na lista. */
  textosDosAvisos: ReadonlyMap<string, string> = new Map(),
  /** Avisos já no banco: mantêm o id e, se a página deles não abriu, o prazo já lido. */
  salvos: readonly Pick<AlertaInmet, "id" | "fim" | "link">[] = [],
): AlertaInmet[] {
  const alertas: AlertaInmet[] = [];
  const base = "https://www.defesacivil.rs.gov.br";
  const fimEscrito = (texto: string, publicado: Date) =>
    prazoEscritoDefesaCivil(texto, publicado)?.toISOString() ?? null;
  const venceu = (publicado: Date, fim: string | null) =>
    avisoVencido({ id: "dcrs-", inicio: publicado.toISOString(), fim }, agora);
  const blocos = [
    ...html.matchAll(/<h3[^>]*class="[^"]*media-heading[^"]*"[^>]*>([\s\S]*?)<\/h3>/gi),
  ];
  let itens = 0;
  let itensComData = 0;
  const vistos = new Set<string>();
  const salvosPorLink = new Map(salvos.map((a) => [a.link, a]));

  const destaque = /<h1[^>]*class="[^"]*artigo__titulo[^"]*"[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const tituloDestaque = destaque?.[1];
  // A data do destaque vem depois do título, na linha "Publicação:".
  const aposDestaque = destaque
    ? textoHtml(html.slice(destaque.index + destaque[0].length, blocos[0]?.index))
    : "";
  const publicadoDestaque = datasDefesaCivil(
    /Publicação:(.{0,60})/i.exec(aposDestaque)?.[1] ?? "",
  )[0];
  const descDestaque = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1];
  const tituloDoDestaque = textoHtml(tituloDestaque ?? "");
  const descricaoDoDestaque = textoHtml(descDestaque ?? tituloDoDestaque);
  const fimDestaque = publicadoDestaque
    ? fimEscrito(`${tituloDoDestaque}. ${descricaoDoDestaque}`, publicadoDestaque)
    : null;
  if (tituloDoDestaque && publicadoDestaque && !venceu(publicadoDestaque, fimDestaque)) {
    const titulo = tituloDoDestaque;
    const descricao = descricaoDoDestaque;
    const encontrados = detectarMunicipiosNoTexto(`${titulo} ${descricao}`);
    const areas = encontrados.length
      ? [...new Set(encontrados.map((m) => m.mesorregiao))]
      : TODAS_MESORREGIOES_RS;
    const { severidade, nivel } = classificarSeveridadeDefesaCivil(`${titulo} ${descricao}`);
    // A data entra no id para que um novo alerta com o mesmo título também vá ao Telegram.
    const idSlug = `${chaveArea(titulo).replace(/\s+/g, "-").slice(0, 70)}-${publicadoDestaque.toISOString().slice(0, 16)}`;

    alertas.push({
      id: `dcrs-destaque-${idSlug}`,
      evento: `[Defesa Civil RS] ${titulo}`,
      severidade,
      nivel,
      inicio: publicadoDestaque.toISOString(),
      fim: fimDestaque,
      descricao,
      areas,
      link: `${base}/alertas`,
      payload_bruto: {
        titulo,
        link: `${base}/alertas`,
        guid: `dcrs-destaque-${idSlug}`,
        descricao,
        status: "Ativo",
      },
    });
  }

  let fimAnterior = destaque ? destaque.index + destaque[0].length : 0;
  for (const bloco of blocos) {
    // Na lista, a data vem antes do título de cada item.
    const datas = datasDefesaCivil(html.slice(fimAnterior, bloco.index));
    // Antes do primeiro item também está a data do destaque, que não é dele.
    if (bloco === blocos[0] && publicadoDestaque) datas.shift();
    const publicado = datas.at(-1);
    fimAnterior = bloco.index + bloco[0].length;
    const linkMatch = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i.exec(bloco[1]);
    if (!linkMatch) continue;

    const href = linkMatch[1].startsWith("http") ? linkMatch[1] : `${base}${linkMatch[1]}`;
    const titulo = textoHtml(linkMatch[2]);
    if (!titulo) continue;

    itens += 1;
    if (!publicado) continue;
    itensComData += 1;
    const salvo = salvosPorLink.get(href);
    const textoAviso = textosDosAvisos.get(linkMatch[1]);
    const fim =
      fimEscrito(`${titulo}. ${textoAviso ?? ""}`, publicado) ??
      (textoAviso === undefined ? (salvo?.fim ?? null) : null);
    if (venceu(publicado, fim)) continue;

    // A Defesa Civil às vezes publica o mesmo aviso em dois endereços.
    const chave = `${titulo}|${publicado.toISOString()}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);

    const encontrados = detectarMunicipiosNoTexto(titulo);
    const areas = encontrados.length
      ? [...new Set(encontrados.map((m) => m.mesorregiao))]
      : TODAS_MESORREGIOES_RS;
    const { severidade, nivel } = classificarSeveridadeDefesaCivil(titulo);
    // Endereço inteiro: cortado, avisos de cidades diferentes ficavam com o mesmo id.
    const id = salvo?.id ?? `dcrs-${linkMatch[1].replace(/^\/+/, "")}`;

    alertas.push({
      id,
      evento: `[Defesa Civil RS] ${titulo}`,
      severidade,
      nivel,
      inicio: publicado.toISOString(),
      fim,
      descricao: `${titulo}. Fonte: Defesa Civil Estadual do RS. Emergência ligue 199 ou 193.`,
      areas,
      link: href,
      payload_bruto: {
        titulo,
        link: href,
        guid: id,
        descricao: titulo,
        status: "Ativo",
      },
    });
  }

  // Lista sem nenhuma data legível: o formato da página mudou: é falha da fonte, não ausência de alertas.
  if (itens > 0 && itensComData === 0) {
    throw new Error("Nenhuma data de publicação foi lida na lista da Defesa Civil RS.");
  }

  return alertas;
}

export function mesorregiaoDoMunicipio(nome: string): string | null {
  const procurado = chaveArea(nome);
  return MUNICIPIOS_RS.find((municipio) => chaveArea(municipio.nome) === procurado)
    ?.mesorregiao ?? null;
}

export function listarMunicipiosRs(): MunicipioRs[] {
  return MUNICIPIOS_RS;
}



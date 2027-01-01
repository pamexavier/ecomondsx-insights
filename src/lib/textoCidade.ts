/**
 * Título, descrição e resumo em texto das páginas /clima/<cidade>-<uf>.
 * Tudo sai dos dados do município, da estação INMET de referência e das diretrizes da zona.
 */
import {
  ajusteAltitudeDaEstacao,
  avaliarRepresentatividadeEstacao,
  distanciaDasTemperaturasKm,
  calcularCaptacaoChuva,
  calcularDistanciaCoordenadasKm,
  FONTE_BRDWGD,
  FONTE_NORMAL_9120,
  fonteDaGrandeza,
  formatarDistanciaComAlvo,
  formatarNumeroBr,
  formatarTempC,
  MUNICIPIOS_BRASIL,
  obterDiretrizesDaSubzona,
  obterEstacaoDoMunicipio,
  obterZonaDoMunicipio,
  type DiretrizItem,
  type EstacaoInmetResumo,
  type MunicipioClima,
} from "@/lib/climaBrasil";

const LIMITE_TITULO = 65;
const LIMITE_DESCRICAO = 155;

type Motivo = "frio" | "calor" | "sol" | "umidade" | "amplitude" | "seca" | "picoChuva";

interface Candidata {
  /** Igual ao campo `diretriz` de zonasDiretrizes.json. */
  diretriz: string;
  motivo: Motivo;
}

/**
 * Diretrizes de cada subzona que podem ser justificadas por um dado climático da cidade.
 * A primeira é a estratégia central da subzona e sempre aparece; as demais disputam as outras
 * duas vagas conforme o dado que mais se destaca na cidade em relação à sua subzona.
 */
const ZONA_1_COMUNS: Candidata[] = [
  { diretriz: "Isolamento térmico reforçado na cobertura e nas paredes", motivo: "frio" },
  {
    diretriz: "Aquecimento solar passivo nas fachadas Norte, Nordeste e Noroeste",
    motivo: "sol",
  },
  {
    diretriz: "Paredes internas e pisos com inércia térmica para retenção de calor",
    motivo: "amplitude",
  },
];
const ZONA_2: Candidata[] = [
  {
    diretriz: "Aproveitamento do ganho solar de inverno com sombreamento seletivo de verão",
    motivo: "frio",
  },
  {
    diretriz: "Isolamento térmico na cobertura e envoltória com inércia térmica moderada a alta",
    motivo: "amplitude",
  },
  { diretriz: "Ventilação cruzada controlada", motivo: "calor" },
  {
    diretriz: "Prevenção de pontes térmicas para controle de umidade e condensação",
    motivo: "umidade",
  },
];

export const CANDIDATAS_POR_SUBZONA: Record<string, Candidata[]> = {
  "1R": [
    ...ZONA_1_COMUNS,
    {
      diretriz: "Esquadrias de alta estanqueidade ao ar e vidros duplos/insulados",
      motivo: "umidade",
    },
  ],
  "1M": [
    ...ZONA_1_COMUNS,
    {
      diretriz: "Controle de infiltração de ar frio e ventilação seletiva no verão",
      motivo: "calor",
    },
  ],
  "2R": ZONA_2,
  "2M": ZONA_2,
  "3A": [
    {
      diretriz: "Ventilação cruzada desobstruída para desumidificação e alívio térmico",
      motivo: "umidade",
    },
    {
      diretriz: "Brises horizontais, verticais ou mistos, dependendo da orientação solar",
      motivo: "sol",
    },
    { diretriz: "Fachadas ventiladas e beirais ampliados", motivo: "calor" },
    { diretriz: "Insolação controlada nos ambientes de permanência no inverno", motivo: "frio" },
  ],
  "3B": [
    {
      diretriz: "Envoltória com alta inércia térmica e estímulo ao microclima vegetado",
      motivo: "amplitude",
    },
    {
      diretriz: "Brises horizontais, verticais ou mistos, dependendo da orientação solar",
      motivo: "sol",
    },
    { diretriz: "Fachadas ventiladas e beirais ampliados", motivo: "calor" },
    { diretriz: "Insolação controlada nos ambientes de permanência no inverno", motivo: "frio" },
  ],
  "4A": [
    { diretriz: "Cobertura com isolamento térmico robusto", motivo: "sol" },
    { diretriz: "Fachadas de alta refletância e sombreamento profundo", motivo: "calor" },
    { diretriz: "Fachadas ventiladas e beirais ampliados", motivo: "umidade" },
    {
      diretriz: "Drenagem de alta capacidade e reservatórios de detenção",
      motivo: "picoChuva",
    },
  ],
  "4B": [
    { diretriz: "Cobertura com isolamento térmico robusto", motivo: "sol" },
    { diretriz: "Ventilação noturna voltada para alívio térmico", motivo: "amplitude" },
    { diretriz: "Fachadas de alta refletância e sombreamento profundo", motivo: "calor" },
    { diretriz: "Captação de água pluvial destinada ao reuso", motivo: "seca" },
  ],
  "5A": [
    {
      diretriz: "Ventilação natural abundante combinada com fachadas ventiladas",
      motivo: "umidade",
    },
    { diretriz: "Sombras profundas utilizando marquises e brises", motivo: "sol" },
    { diretriz: "Telhados duplos ventilados", motivo: "calor" },
    {
      diretriz:
        "Drenagem rápida com declividade mínima elevada, drenagem ampliada e calhas superdimensionadas",
      motivo: "picoChuva",
    },
  ],
  "5B": [
    { diretriz: "Paredes com alta inércia térmica", motivo: "amplitude" },
    { diretriz: "Telhados duplos ventilados", motivo: "calor" },
    { diretriz: "Sombras profundas utilizando marquises e brises", motivo: "sol" },
    {
      diretriz: "Espelhos d'água ou pátios sombreados para gerar microclima",
      motivo: "seca",
    },
  ],
  "6A": [
    {
      diretriz: "Permeabilidade máxima aos ventos predominantes e envoltória leve/sombreada",
      motivo: "umidade",
    },
    { diretriz: "Telhados duplos ventilados", motivo: "calor" },
    { diretriz: "Sombras profundas formadas por marquises e brises", motivo: "sol" },
    { diretriz: "Drenagem rápida com declividade mínima elevada", motivo: "picoChuva" },
  ],
  "6B": [
    { diretriz: "Paredes de alta inércia térmica", motivo: "amplitude" },
    { diretriz: "Telhados duplos ventilados", motivo: "calor" },
    { diretriz: "Sombras profundas formadas por marquises e brises", motivo: "sol" },
    {
      diretriz: "Espelhos d'água ou pátios sombreados para melhoria do microclima",
      motivo: "seca",
    },
  ],
};

interface Indicadores extends Record<Motivo, number> {
  temperatura: number;
}

/** Valores em que "maior" significa "mais motivo para adotar a diretriz". */
function indicadores(m: MunicipioClima): Indicadores {
  const est = obterEstacaoDoMunicipio(m);
  const chuva = calcularCaptacaoChuva(est, 100);
  const ajuste = ajusteAltitudeDaEstacao(est.altitude, m.altitude);
  return {
    temperatura: m.tempMediaAnual ?? 0,
    frio: -(Math.min(...est.meses.map((x) => x.tempMin)) + ajuste),
    calor: Math.max(...est.meses.map((x) => x.tempMax)) + ajuste,
    sol: m.radiacaoDiariaWhM2 ?? 0,
    umidade: m.umidadeMediaAnual ?? 0,
    amplitude: m.amplitudeTermicaC ?? 0,
    seca: chuva.mesesSecos,
    picoChuva: chuva.mesMaisChuvoso.chuvaMm ?? 0,
  };
}

const cacheSubzona = new Map<string, Indicadores[]>();

function indicadoresDaSubzona(codigo: string): Indicadores[] {
  let lista = cacheSubzona.get(codigo);
  if (!lista) {
    lista = MUNICIPIOS_BRASIL.filter((x) => x.zonaCodigo === codigo).map(indicadores);
    cacheSubzona.set(codigo, lista);
  }
  return lista;
}

function mediana(valores: number[]): number {
  const s = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(s.length / 2);
  return s.length % 2 ? s[meio] : (s[meio - 1] + s[meio]) / 2;
}

function minuscula(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** "1.495 mm", ou "pelo menos 1.400 mm" quando faltam meses de leitura. */
function chuvaAnualTexto(est: { chuvaAnualMm: number; chuvaMesesSemDado: number }): string {
  const valor = `${formatarNumeroBr(est.chuvaAnualMm, 0)} mm`;
  return est.chuvaMesesSemDado > 0 ? `pelo menos ${valor}` : valor;
}

function fonteChuvaTexto(est: EstacaoInmetResumo): string {
  const fonte = fonteDaGrandeza(est, "chuva");
  if (fonte === FONTE_NORMAL_9120) return "a Normal INMET 1991–2020";
  if (fonte === FONTE_BRDWGD) return "a grade BR-DWGD 1991–2020";
  return "medições do INMET de 2021–2025";
}

/** Começa por "Clima de <cidade>", que é como as pessoas buscam. */
export function tituloCidade(m: MunicipioClima): string {
  const base = `Clima de ${m.nome}-${m.uf}`;
  const completo = `${base}: climograma e zona bioclimática`;
  return completo.length <= LIMITE_TITULO ? completo : `${base}: climograma`;
}

export function descricaoCidade(m: MunicipioClima): string {
  const zona = obterZonaDoMunicipio(m);
  const est = obterEstacaoDoMunicipio(m);
  const dados = `média de ${formatarTempC(m.tempMediaAnual)}, umidade de ${formatarNumeroBr(m.umidadeMediaAnual, 0)}% e ${chuvaAnualTexto(est)} de chuva por ano`;
  const base = `Clima de ${m.nome}-${m.uf} mês a mês: ${dados}. Zona Bioclimática ${m.zonaCodigo}`;
  const nomeZona = zona ? ` (${minuscula(zona.nome)})` : "";
  const opcoes = [`${base}${nomeZona}, NBR 15220-3.`, `${base}${nomeZona}.`, `${base}.`];
  return opcoes.find((o) => o.length <= LIMITE_DESCRICAO) ?? `${base}.`;
}

export interface RecomendacaoCidade extends DiretrizItem {
  /** Dado da cidade que justifica a diretriz, pronto para entrar numa frase. */
  porque: string;
}

export interface ResumoCidade {
  paragrafo: string;
  recomendacoes: RecomendacaoCidade[];
}

export function resumoCidade(m: MunicipioClima): ResumoCidade {
  const zona = obterZonaDoMunicipio(m);
  const est = obterEstacaoDoMunicipio(m);
  const chuva = calcularCaptacaoChuva(est, 100);
  const subzona = indicadoresDaSubzona(m.zonaCodigo);
  const local = indicadores(m);

  const maisFrio = est.meses.reduce((a, b) => (b.tempMin < a.tempMin ? b : a));
  const maisQuente = est.meses.reduce((a, b) => (b.tempMax > a.tempMax ? b : a));
  const mes = (x: { mesNome: string }) => x.mesNome.toLowerCase();

  const frases: string[] = [];

  const naUf = MUNICIPIOS_BRASIL.filter(
    (x) => x.zonaCodigo === m.zonaCodigo && x.uf === m.uf,
  ).length;
  const altitude =
    m.altitude != null ? `, a ${formatarNumeroBr(m.altitude, 0)} m de altitude,` : "";
  const companhia =
    naUf > 1
      ? `, a mesma de outros ${subzona.length - 1} municípios do país (${naUf - 1} em ${m.uf})`
      : `, a mesma de outros ${subzona.length - 1} municípios do país`;
  frases.push(
    `${m.nome} (${m.uf})${altitude} fica na Zona Bioclimática ${m.zonaCodigo}${zona ? `, ${minuscula(zona.nome)}` : ""}${companhia}.`,
  );

  const dif =
    Math.round((local.temperatura - mediana(subzona.map((x) => x.temperatura))) * 10) / 10;
  const comparacao =
    dif === 0
      ? "igual à mediana da zona"
      : `${formatarTempC(Math.abs(dif))} ${dif > 0 ? "acima" : "abaixo"} da mediana da zona`;
  frases.push(
    `A temperatura média anual é de ${formatarTempC(m.tempMediaAnual)}, ${comparacao}, e a umidade relativa média é de ${formatarNumeroBr(m.umidadeMediaAnual, 0)}%.`,
  );

  const nfTemp = est.normal9120?.temperatura ? est.normal9120 : null;
  const nomeEstTemp = nfTemp
    ? `${nfTemp.nome} — ${nfTemp.codigo}, Normal 1991–2020`
    : `${est.nome} — ${est.codigoWmo}, série 2021–2025`;
  const distTempKm =
    nfTemp && typeof nfTemp.latitude === "number" && typeof nfTemp.longitude === "number"
      ? calcularDistanciaCoordenadasKm(m.latitude, m.longitude, nfTemp.latitude, nfTemp.longitude)
      : m.distanciaEstacaoKm;
  frases.push(
    `Na estação INMET de referência (${nomeEstTemp}, ${formatarDistanciaComAlvo(distTempKm, "cidade")}), a mínima média de ${mes(maisFrio)} é de ${formatarTempC(maisFrio.tempMin)} e a máxima média de ${mes(maisQuente)} chega a ${formatarTempC(maisQuente.tempMax)}.`,
  );

  const pico = chuva.mesMaisChuvoso;
  const seco = chuva.mesMaisSeco;
  if (pico.chuvaMm != null && seco.chuvaMm != null) {
    const estiagem =
      chuva.mesesSecos > 0
        ? `, com ${chuva.mesesSecos} ${chuva.mesesSecos === 1 ? "mês" : "meses"} abaixo de 40 mm`
        : ", sem nenhum mês abaixo de 40 mm";
    frases.push(
      `A chuva soma ${chuvaAnualTexto(est)} por ano, segundo ${fonteChuvaTexto(est)}, de ${formatarNumeroBr(seco.chuvaMm, 0)} mm em ${mes(seco)} a ${formatarNumeroBr(pico.chuvaMm, 0)} mm em ${mes(pico)}${estiagem}.`,
    );
  }

  const { aviso } = avaliarRepresentatividadeEstacao(
    distanciaDasTemperaturasKm(est, m.distanciaEstacaoKm),
    m.altitude,
    est.altitude,
  );
  if (aviso) frases.push(aviso);

  const estimada = ajusteAltitudeDaEstacao(est.altitude, m.altitude) ? " estimada" : "";
  const porque: Record<Motivo, string> = {
    frio: `a mínima média${estimada} de ${mes(maisFrio)} é de ${formatarTempC(-local.frio)}`,
    calor: `a máxima média${estimada} de ${mes(maisQuente)} chega a ${formatarTempC(local.calor)}`,
    sol: `a radiação solar média é de ${formatarNumeroBr(local.sol / 1000, 2)} kWh/m² por dia`,
    umidade: `a umidade relativa média é de ${formatarNumeroBr(local.umidade, 0)}%`,
    amplitude: `a amplitude térmica média é de ${formatarTempC(local.amplitude)}`,
    seca: `${chuva.mesesSecos} ${chuva.mesesSecos === 1 ? "mês tem" : "meses têm"} menos de 40 mm de chuva`,
    picoChuva: `${mes(pico)} tem média de ${formatarNumeroBr(local.picoChuva, 0)} mm de chuva`,
  };

  // Fração da subzona com valor menor que o da cidade: mede o quanto o dado se destaca.
  const destaque = (motivo: Motivo) =>
    subzona.filter((x) => x[motivo] < local[motivo]).length / subzona.length;
  const [central, ...demais] = CANDIDATAS_POR_SUBZONA[m.zonaCodigo] ?? [];
  const escolhidas = central
    ? [
        central,
        ...demais
          .filter((c) => c.motivo !== "seca" || chuva.mesesSecos > 0)
          .map((c) => ({ c, peso: destaque(c.motivo) }))
          .sort((a, b) => b.peso - a.peso)
          .slice(0, 2)
          .map((x) => x.c),
      ]
    : [];

  const { conforto, resiliencia } = obterDiretrizesDaSubzona(m.zonaCodigo, m.uf);
  const catalogo = new Map([...conforto, ...resiliencia].map((d) => [d.diretriz, d]));
  const recomendacoes = escolhidas.flatMap((c) => {
    const d = catalogo.get(c.diretriz);
    return d ? [{ ...d, porque: porque[c.motivo] }] : [];
  });

  return { paragrafo: frases.join(" "), recomendacoes };
}

export interface TextosZonaNaCidade {
  resumo: string | null;
  verao: string | null;
  inverno: string | null;
}

/**
 * Textos da subzona com os números da própria cidade onde a regra geral não vale para todas:
 * calor do verão (2R), estação seca (3B e 4B), época de chuva (5A e 6A), variação entre dia e
 * noite (5A) e volume de chuva (6B).
 */
export function textosZonaNaCidade(m: MunicipioClima): TextosZonaNaCidade {
  const zona = obterZonaDoMunicipio(m);
  const textos: TextosZonaNaCidade = {
    resumo: zona?.resumo_climatico ?? null,
    verao: zona?.desafio_verao ?? null,
    inverno: zona?.desafio_inverno ?? null,
  };
  const est = obterEstacaoDoMunicipio(m);
  const chuvaCompleta = est.chuvaMesesSemDado === 0 && est.chuvaAnualMm > 0;
  const n = (v: number, casas = 0) => formatarNumeroBr(v, casas);

  const ajuste = ajusteAltitudeDaEstacao(est.altitude, m.altitude);
  const media = ajuste ? "média estimada" : "média";

  if (m.zonaCodigo === "2R") {
    const quente = est.meses.reduce((a, b) => (b.tempMax > a.tempMax ? b : a));
    textos.verao = `A máxima ${media} de ${quente.mesNome.toLowerCase()} chega a ${formatarTempC(quente.tempMax + ajuste)}. Com a umidade alta, pede sombreamento eficaz (brises que barrem o sol de verão sem bloquear o sol de inverno) e ventilação cruzada seletiva.`;
  }

  if (
    (m.zonaCodigo === "3B" || m.zonaCodigo === "4B") &&
    chuvaCompleta &&
    m.tempMediaAnual != null &&
    m.umidadeMediaAnual != null &&
    m.amplitudeTermicaC != null
  ) {
    const { mesesSecos } = calcularCaptacaoChuva(est, 100);
    const chuva =
      mesesSecos === 0
        ? "nenhum mês tem menos de 40 mm de chuva"
        : `${mesesSecos} ${mesesSecos === 1 ? "mês tem" : "meses têm"} menos de 40 mm de chuva`;
    textos.resumo = `Clima ${m.zonaCodigo === "3B" ? "misto" : "levemente quente"} e seco pela classificação da norma, com média anual de ${formatarTempC(m.tempMediaAnual)} e umidade relativa média de ${n(m.umidadeMediaAnual)}%. A variação média entre dia e noite é de ${formatarTempC(m.amplitudeTermicaC)}. Em média, ${chuva}.`;
    if (mesesSecos === 0) {
      const frio = est.meses.reduce((a, b) => (b.tempMin < a.tempMin ? b : a));
      const minima = `A mínima ${media} de ${frio.mesNome.toLowerCase()} é de ${formatarTempC(frio.tempMin + ajuste)}`;
      textos.inverno = `${minima}, sem estação seca marcada. A inércia térmica da envoltória ajuda a liberar à noite o calor acumulado durante o dia.`;
      if (m.zonaCodigo === "3B") {
        textos.verao =
          "Insolação intensa. Exige sombreamento rigoroso das aberturas, coberturas isoladas e ventilação nas horas mais frescas. Como chove o ano todo, umidificar o ar não é prioridade.";
      }
    }
  }

  if (m.zonaCodigo === "5A" && m.umidadeMediaAnual != null && m.amplitudeTermicaC != null) {
    textos.resumo = `Clima quente e úmido (Intervalo 2 da NBR 15575), com temperaturas elevadas e umidade relativa média de ${n(m.umidadeMediaAnual)}% no ano. A variação média entre dia e noite é de ${formatarTempC(m.amplitudeTermicaC)}.`;
  }

  if (m.zonaCodigo === "6B" && m.tempMediaAnual != null && m.umidadeMediaAnual != null) {
    const { mesesSecos } = calcularCaptacaoChuva(est, 100);
    const chuva = chuvaCompleta
      ? ` A chuva soma ${n(est.chuvaAnualMm)} mm por ano, com ${mesesSecos} ${mesesSecos === 1 ? "mês" : "meses"} abaixo de 40 mm.`
      : "";
    textos.resumo = `Clima muito quente e seco (Intervalo 3 da NBR 15575), com radiação solar intensa, média anual de ${formatarTempC(m.tempMediaAnual)} e umidade relativa média de ${n(m.umidadeMediaAnual)}%.${chuva}`;
  }

  if ((m.zonaCodigo === "5A" || m.zonaCodigo === "6A") && chuvaCompleta) {
    const junAgo = est.meses.slice(5, 8).reduce((soma, x) => soma + (x.chuvaMm ?? 0), 0);
    const pct = Math.round((junAgo / est.chuvaAnualMm) * 100);
    const pico = calcularCaptacaoChuva(est, 100).mesMaisChuvoso;
    // Três meses com chuva igual à média do ano somariam 25%.
    const epoca =
      pct < 20
        ? `Junho a agosto tem pouca chuva para a região: ${pct}% do total do ano.`
        : pct > 30
          ? `Junho a agosto é chuvoso: concentra ${pct}% do total do ano.`
          : `Junho a agosto tem chuva próxima da média: ${pct}% do total do ano.`;
    textos.inverno = `Sem exigência de aquecimento. ${epoca} O mês mais chuvoso é ${pico.mesNome.toLowerCase()} (${n(pico.chuvaMm ?? 0)} mm): é ele que define a drenagem e a proteção das aberturas contra chuva dirigida. Prefira materiais resistentes a fungos.`;
  }

  return textos;
}

import zonasDiretrizesRaw from "@/data/clima/zonasDiretrizes.json";
import estacoesNormaisRaw from "@/data/clima/estacoesNormais.json";
import municipiosBrasilRaw from "@/data/clima/municipiosBrasil.json";
import climaPorCidadeRaw from "@/data/clima/climaPorCidade.json";

export interface ZonaBioclimaticaInfo {
  zona: number;
  subzona: string;
  codigo: string;
  nome: string;
  temp_bulbo_seco_min: number | null;
  temp_bulbo_seco_max: number | null;
  umidade_relativa_limiar: number | null;
  umidade_relativa_condicao: string | null;
  intervalo_nbr15575: number | null;
  cidade_representativa: string | null;
  estado_representativo: string | null;
  resumo_climatico: string | null;
  criterio_classificacao: string | null;
  desafio_inverno: string | null;
  desafio_verao: string | null;
  amplitude_termica: string | null;
  temp_projeto_inverno_c: number | null;
  temp_projeto_verao_c: number | null;
}

export interface DiretrizItem {
  diretriz: string;
  detalhamento: string | null;
  /** "TODAS" vale para a zona inteira; "A", "B", "R" ou "M" só para aquela subzona. */
  subzona: string;
  fonte: string | null;
}

export interface NormalMensal {
  mes: number;
  mesCurto: string;
  mesNome: string;
  tempMedia: number;
  tempMax: number;
  tempMin: number;
  /** Umidade relativa média do mês (%). `null` quando a estação não tem higrômetro válido no mês. */
  umidadePct: number | null;
  /** Chuva média do mês (mm). `null` quando o pluviômetro não teve cobertura suficiente. */
  chuvaMm: number | null;
  pontoOrvalhoMediaC: number | null;
  pontoOrvalhoAnos: number | null;
  /**
   * `true` quando a leitura de temperatura do mês foi descartada por inconsistência física
   * (sensor com defeito) e os valores exibidos foram interpolados entre os meses vizinhos válidos.
   */
  temperaturaEstimada: boolean;
  /** Estação usada para estimar a temperatura ("A012 Goiás - GO, 95 km"); `null` = interpolação entre meses. */
  fonteTemperaturaEstimada: string | null;
  /** `true` quando a chuva do mês não foi medida e veio de uma estação vizinha. */
  chuvaEstimada: boolean;
  fonteChuvaEstimada: string | null;
  /** `true` quando o pluviômetro da estação inteira foi descartado (mede muito menos que as vizinhas). */
  pluviometroDescartado: boolean;
}

export interface VentoDominanteResumo {
  setor: number | null;
  frequenciaPct: number | null;
  velocidadeMediaMs: number | null;
  observacoes: number;
}

export interface EstacaoInmetResumo {
  codigoWmo: string;
  nome: string;
  uf: string;
  latitude: number;
  longitude: number;
  altitude: number | null;
  /**
   * Soma exata das médias mensais de chuva medidas (mm, 1 casa) — fecha com a tabela mensal.
   * Quando `chuvaMesesSemDado > 0`, é um piso: o total real é maior.
   */
  chuvaAnualMm: number;
  /** Meses sem leitura confiável de chuva (0 = total anual completo). */
  chuvaMesesSemDado: number;
  /**
   * Quando a estação tem uma estação da Normal Climatológica INMET 1991-2020 no mesmo local,
   * temperatura / umidade / chuva mensais vêm dessa normal de 30 anos (em vez de 2021-2025).
   */
  normal9120: {
    codigo: string;
    nome: string;
    distanciaKm: number;
    latitude?: number;
    longitude?: number;
    /** Distância até a sede, quando a estação convencional fica na própria cidade. */
    distanciaCidadeKm?: number;
    temperatura: boolean;
    umidade: boolean;
    chuva: boolean;
  } | null;
  /**
   * Sem normal oficial de chuva na cidade: chuva mensal = média 1991-2020 da grade BR-DWGD
   * (Xavier et al., 2022) na área do próprio município (ou, sem cidade, no da estação).
   */
  chuvaGrade: { municipio: string; distanciaKm: number } | null;
  ventosPorPeriodo: VentoDominanteResumo[];
  meses: NormalMensal[];
}

export interface MunicipioClima {
  slug: string;
  nome: string;
  uf: string;
  zonaCodigo: string;
  zonaNumero: number;
  isCapital: boolean;
  latitude: number;
  longitude: number;
  altitude: number | null;
  tempMediaAnual: number | null;
  umidadeMediaAnual: number | null;
  /**
   * Irradiação global horizontal média diária em Wh/(m²·dia) — base LabEEE/UFSC.
   * (A planilha de origem rotula a coluna como "W/m²", mas os valores 3.594–6.086 são energia diária.)
   */
  radiacaoDiariaWhM2: number | null;
  ventoMedioMs: number | null;
  amplitudeTermicaC: number | null;
  estacaoIdx: number;
  distanciaEstacaoKm: number;
}

export const MESES_CURTOS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

export const MESES_NOMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export const NOMES_UFS: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

const UFS_MASCULINAS = new Set("AC AP AM CE DF ES MA PA PR PI RJ RN RS TO".split(" "));
const UFS_FEMININAS = new Set(["BA", "PB"]);

/** "do Ceará", "da Bahia", "de Minas Gerais". */
export function doEstado(uf: string): string {
  const artigo = UFS_MASCULINAS.has(uf) ? "do" : UFS_FEMININAS.has(uf) ? "da" : "de";
  return `${artigo} ${NOMES_UFS[uf]}`;
}

/** "no Ceará", "na Bahia", "em Minas Gerais". */
export function noEstado(uf: string): string {
  const artigo = UFS_MASCULINAS.has(uf) ? "no" : UFS_FEMININAS.has(uf) ? "na" : "em";
  return `${artigo} ${NOMES_UFS[uf]}`;
}

// ---------------------------------------------------------------------------
// Formatação numérica pt-BR — fonte única para as rotas /clima* e a Ficha PDF
// ---------------------------------------------------------------------------

const FORMATADORES_BR = new Map<number, Intl.NumberFormat>();

/** Formata número em pt-BR com casas decimais fixas (vírgula decimal, ponto de milhar). */
export function formatarNumeroBr(valor: number | null | undefined, casas = 1, vazio = "—"): string {
  if (valor == null || !Number.isFinite(valor)) return vazio;
  let fmt = FORMATADORES_BR.get(casas);
  if (!fmt) {
    fmt = new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: casas,
      maximumFractionDigits: casas,
    });
    FORMATADORES_BR.set(casas, fmt);
  }
  const txt = fmt.format(valor);
  // Evita "-0,0" quando o valor arredondado é zero
  return /^-0(,0+)?$/.test(txt) ? txt.slice(1) : txt;
}

/** Temperatura com 1 casa: "10,5 °C" */
export function formatarTempC(valor: number | null | undefined, vazio = "—"): string {
  return valor == null || !Number.isFinite(valor) ? vazio : `${formatarNumeroBr(valor, 1)} °C`;
}

/** Umidade relativa inteira: "79% UR" (ou "—" sem medição) */
export function formatarUmidade(
  valor: number | null | undefined,
  sufixo = "% UR",
  vazio = "—",
): string {
  return valor == null || !Number.isFinite(valor)
    ? vazio
    : `${formatarNumeroBr(valor, 0)}${sufixo}`;
}

/** Chuva com 1 casa (mensal) ou 0 casas (anual): "226,4 mm" */
export function formatarChuvaMm(valor: number | null | undefined, casas = 1, vazio = "—"): string {
  return valor == null || !Number.isFinite(valor) ? vazio : `${formatarNumeroBr(valor, casas)} mm`;
}

/**
 * Total anual de chuva sem unidade: "1.625", ou "≥ 1.400" quando há meses sem leitura
 * (a soma dos meses medidos é só um piso).
 */
export function formatarChuvaAnual(estacao: {
  chuvaAnualMm: number;
  chuvaMesesSemDado: number;
}): string {
  const valor = formatarNumeroBr(estacao.chuvaAnualMm, 0);
  return estacao.chuvaMesesSemDado > 0 ? `≥ ${valor}` : valor;
}

/** "2 meses sem leitura de chuva" ou `null` quando o ano está completo. */
export function notaChuvaIncompleta(estacao: { chuvaMesesSemDado: number }): string | null {
  const n = estacao.chuvaMesesSemDado;
  if (n <= 0) return null;
  return `${n} ${n === 1 ? "mês" : "meses"} sem leitura de chuva`;
}

/** Distância da estação: "no município" (< 1 km) ou "4,3 km" */
export function formatarDistanciaKm(km: number, textoLocal = "no município"): string {
  return km < 1 ? textoLocal : `${formatarNumeroBr(km, 1)} km`;
}

/** Converte Wh/(m²·dia) → "4,60 kWh/m²·dia" */
export function formatarRadiacaoDiaria(
  whM2Dia: number | null | undefined,
  unidade = "kWh/m²·dia",
  vazio = "—",
): string {
  return whM2Dia == null || !Number.isFinite(whM2Dia)
    ? vazio
    : `${formatarNumeroBr(whM2Dia / 1000, 2)} ${unidade}`;
}

/** Etiquetas de origem dos dados exibidos nos cards de /clima */
export const FONTE_LABEEE = "LabEEE/UFSC · NBR 15220-3:2024";
export const FONTE_INMET = "INMET · 2021–2025";
export const FONTE_NORMAL_9120 = "Normal INMET 1991–2020";
export const FONTE_BRDWGD = "BR-DWGD 1991–2020 (grade)";

type FonteEstacao = {
  normal9120: EstacaoInmetResumo["normal9120"];
  chuvaGrade?: EstacaoInmetResumo["chuvaGrade"];
};

/** Etiqueta curta da origem de uma grandeza mensal da estação (para os cards). */
export function fonteDaGrandeza(
  est: FonteEstacao,
  grandeza: "temperatura" | "umidade" | "chuva",
): string {
  if (est.normal9120?.[grandeza]) return FONTE_NORMAL_9120;
  if (grandeza === "chuva" && est.chuvaGrade) return FONTE_BRDWGD;
  return FONTE_INMET;
}

function descreverChuvaGrade(
  g: NonNullable<EstacaoInmetResumo["chuvaGrade"]>,
  opcoes?: OpcoesFonteDados,
): string {
  const munGrade = buscarMunicipioPorNomeUf(g.municipio, opcoes?.ufEstacao);
  let sufixoDist = "";
  if (
    munGrade &&
    opcoes?.referencia &&
    Number.isFinite(opcoes.referencia.lat) &&
    Number.isFinite(opcoes.referencia.lng)
  ) {
    const d =
      Math.round(
        distanciaHaversineKm(
          opcoes.referencia.lat,
          opcoes.referencia.lng,
          munGrade.latitude,
          munGrade.longitude,
        ) * 10,
      ) / 10;
    const alvo = opcoes.referencia.alvo === "imovel" ? "do imóvel" : "do centro da cidade";
    sufixoDist =
      d < 1 || (alvo === "do centro da cidade" && d < 2)
        ? ""
        : ` (sede a ${formatarDistanciaKm(d)} ${alvo})`;
  }
  return `Chuva: média 1991–2020 da grade BR-DWGD (Xavier et al., 2022), média da área do município de ${g.municipio}${sufixoDist}; estimativa interpolada, não medição local (até 18% de diferença em teste com 55 estações do INMET).`;
}

export interface ReferenciaDistanciaClima {
  lat: number;
  lng: number;
  alvo: "cidade" | "imovel";
}

interface OpcoesFonteDados {
  referencia?: ReferenciaDistanciaClima | null;
  ufEstacao?: string;
}

/** Formata distância calculada por coordenadas indicando explicitamente o ponto de referência. */
export function formatarDistanciaComAlvo(km: number, alvo: "cidade" | "imovel" = "cidade"): string {
  const sufixo = alvo === "imovel" ? "do imóvel" : "do centro da cidade";
  return km < 1 ? `a < 1 km ${sufixo}` : `a ${formatarDistanciaKm(km)} ${sufixo}`;
}

/** Calcula a distância em linha reta (Haversine, em km, 1 casa) entre duas coordenadas. */
export function calcularDistanciaCoordenadasKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  return Math.round(distanciaHaversineKm(lat1, lng1, lat2, lng2) * 10) / 10;
}

/**
 * Descrição completa da origem dos dados mensais da estação, para o climograma e o PDF.
 * Quando `referencia` (coordenadas do centro da cidade ou do imóvel) é informada, calcula a
 * distância real até cada estação (convencional 1991–2020 e automática 2021–2025) e explicita o alvo.
 */
export function descreverFonteDados(
  est: FonteEstacao & {
    codigoWmo: string;
    nome?: string;
    uf?: string;
    latitude?: number;
    longitude?: number;
  },
  referencia?: ReferenciaDistanciaClima | null,
): string {
  const nf = est.normal9120;
  const grade = !nf?.chuva ? est.chuvaGrade : null;
  const temRef =
    referencia != null && Number.isFinite(referencia.lat) && Number.isFinite(referencia.lng);

  let distAutoTxt = "";
  if (temRef && typeof est.latitude === "number" && typeof est.longitude === "number") {
    const dAuto = calcularDistanciaCoordenadasKm(
      referencia.lat,
      referencia.lng,
      est.latitude,
      est.longitude,
    );
    distAutoTxt = `, ${formatarDistanciaComAlvo(dAuto, referencia.alvo)}`;
  }

  const nomeAuto = est.nome ? ` ${est.nome}` : "";
  const automatica = `estação automática INMET ${est.codigoWmo}${nomeAuto}${distAutoTxt}, média 2021–2025 (até 5 anos por mês; não é normal de 30 anos)`;
  const todos = ["temperatura", "umidade", "chuva"] as const;
  const grupos = todos.filter((g) => nf?.[g]);
  const resto = todos.filter((g) => !nf?.[g] && !(g === "chuva" && grade));
  const lista = (gs: readonly string[]) =>
    gs.length > 1 ? `${gs.slice(0, -1).join(", ")} e ${gs[gs.length - 1]}` : gs.join("");
  const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const partes: string[] = [];
  if (nf && grupos.length) {
    let distNormalTxt: string;
    if (temRef && typeof nf.latitude === "number" && typeof nf.longitude === "number") {
      const dNf = calcularDistanciaCoordenadasKm(
        referencia.lat,
        referencia.lng,
        nf.latitude,
        nf.longitude,
      );
      distNormalTxt = formatarDistanciaComAlvo(dNf, referencia.alvo);
    } else if (temRef && typeof est.latitude === "number" && typeof est.longitude === "number") {
      const dEst = calcularDistanciaCoordenadasKm(
        referencia.lat,
        referencia.lng,
        est.latitude,
        est.longitude,
      );
      distNormalTxt = formatarDistanciaComAlvo(dEst, referencia.alvo);
    } else {
      distNormalTxt =
        nf.distanciaKm < 1
          ? "no mesmo local da estação automática"
          : `a ${formatarNumeroBr(nf.distanciaKm, 1)} km da estação automática`;
    }
    partes.push(
      `${capital(lista(grupos))}: Normal Climatológica INMET 1991–2020 (estação convencional ${nf.codigo} ${nf.nome}, ${distNormalTxt}).`,
    );
  }
  if (grade) {
    partes.push(descreverChuvaGrade(grade, { referencia, ufEstacao: est.uf }));
  }
  partes.push(`${capital(lista([...resto, "vento", "ponto de orvalho"]))}: ${automatica}.`);
  return partes.join(" ");
}

/** Período curto para cabeçalhos ("INMET 1991-2020", "INMET 2021-2025" ou combinações). */
export function periodoDadosEstacao(est: FonteEstacao): string {
  const nf = est.normal9120;
  const partes: string[] = [];
  if (nf) partes.push("Normal INMET 1991–2020");
  if (!nf?.chuva && est.chuvaGrade) partes.push("BR-DWGD 1991–2020");
  if (!(nf?.temperatura && nf.umidade)) partes.push("INMET 2021–2025");
  return partes.join(" + ");
}

/** A partir desta distância a estação INMET passa a ser referência apenas regional. */
export const LIMITE_ESTACAO_DISTANTE_KM = 50;
/** Diferença de altitude que já altera as temperaturas em ~1 °C (gradiente ~0,6 °C/100 m). */
export const LIMITE_DIF_ALTITUDE_M = 150;
const GRADIENTE_TERMICO_C_POR_M = 0.006;

/** °C a somar às temperaturas da estação para estimar as da cidade (0 = altitudes parecidas). */
export function ajusteAltitudeDaEstacao(
  altitudeEstacaoM?: number | null,
  altitudeLocalM?: number | null,
): number {
  if (altitudeEstacaoM == null || altitudeLocalM == null) return 0;
  const difM = altitudeEstacaoM - altitudeLocalM;
  if (Math.round(Math.abs(difM)) < LIMITE_DIF_ALTITUDE_M) return 0;
  return Math.round(difM * GRADIENTE_TERMICO_C_POR_M * 10) / 10;
}

/**
 * Distância até a estação que mediu as temperaturas: a convencional da própria cidade,
 * quando existe, ou a automática mais próxima.
 */
export function distanciaDasTemperaturasKm(
  est: Pick<EstacaoInmetResumo, "normal9120">,
  distanciaAutomaticaKm: number,
): number {
  const nf = est.normal9120;
  return nf?.temperatura && nf.distanciaCidadeKm != null
    ? nf.distanciaCidadeKm
    : distanciaAutomaticaKm;
}

/** O texto final da norma é pago; a zona vem da base pública da universidade que a elaborou. */
export const AVISO_ZONA =
  "Zona obtida da base pública do LabEEE/UFSC; para projeto ou aprovação, confirme no texto da NBR 15220-3:2024.";

/**
 * Cidade com estação convencional própria: avisa quando a medição de 30 anos difere da média
 * anual da base da norma (estimada por interpolação), que aparece nos quadros de resumo.
 */
export function avisoMedicaoDiferenteDaBase(
  est: Pick<EstacaoInmetResumo, "normal9120" | "meses">,
  m: { tempMediaAnual: number | null; umidadeMediaAnual: number | null },
): string | null {
  const nf = est.normal9120;
  if (nf?.distanciaCidadeKm == null) return null;
  const media = (valores: (number | null)[]) =>
    valores.every((v): v is number => v != null)
      ? valores.reduce((a, b) => a + b, 0) / valores.length
      : null;
  const t = nf.temperatura ? media(est.meses.map((x) => x.tempMedia)) : null;
  const ur = nf.umidade ? media(est.meses.map((x) => x.umidadePct)) : null;
  const partes: string[] = [];
  if (t != null && m.tempMediaAnual != null && Math.abs(t - m.tempMediaAnual) >= 1) {
    partes.push(`média anual de ${formatarTempC(t)}, e não ${formatarTempC(m.tempMediaAnual)}`);
  }
  if (ur != null && m.umidadeMediaAnual != null && Math.abs(ur - m.umidadeMediaAnual) >= 8) {
    partes.push(
      `umidade de ${formatarNumeroBr(ur, 0)}%, e não ${formatarNumeroBr(m.umidadeMediaAnual, 0)}%`,
    );
  }
  if (!partes.length) return null;
  return `A estação do INMET ${nf.nome} mediu ${partes.join("; ")}, que é a estimativa da base da norma. Para o clima real, prefira a medição.`;
}

/**
 * Avalia se a estação INMET representa bem o município (distância e altitude).
 * Retorna um aviso em texto quando os dados devem ser lidos como referência regional.
 */
export function avaliarRepresentatividadeEstacao(
  distanciaKm: number,
  altitudeLocalM?: number | null,
  altitudeEstacaoM?: number | null,
): { distante: boolean; difAltitudeM: number | null; aviso: string | null } {
  const distante = distanciaKm >= LIMITE_ESTACAO_DISTANTE_KM;
  const difAltitudeM =
    altitudeLocalM != null && altitudeEstacaoM != null
      ? Math.round(altitudeLocalM - altitudeEstacaoM)
      : null;
  const altitudeRelevante = difAltitudeM != null && Math.abs(difAltitudeM) >= LIMITE_DIF_ALTITUDE_M;

  const partes: string[] = [];
  if (distante) {
    partes.push(
      `A estação INMET mais próxima fica a ${formatarNumeroBr(distanciaKm, 0)} km: use a temperatura e a umidade mensais como referência regional, não como medição do município.`,
    );
  }
  if (altitudeRelevante && difAltitudeM != null) {
    const deltaT = Math.abs(difAltitudeM) * GRADIENTE_TERMICO_C_POR_M;
    partes.push(
      `O município está ${formatarNumeroBr(Math.abs(difAltitudeM), 0)} m ${difAltitudeM > 0 ? "acima" : "abaixo"} da estação; as temperaturas locais tendem a ser ~${formatarNumeroBr(deltaT, 1)} °C ${difAltitudeM > 0 ? "mais baixas" : "mais altas"}.`,
    );
  }

  return {
    distante,
    difAltitudeM,
    aviso: partes.length > 0 ? partes.join(" ") : null,
  };
}

type RawEstacao = {
  c: string;
  n: string;
  u: string;
  la: number;
  lo: number;
  al: number | null;
  ch: number | null;
  /** Normal INMET 1991-2020 aplicada (estação convencional no mesmo local). v: t/u/p trocados. */
  nf?: { c: string; n: string; km: number; la?: number; lo?: number; v: string };
  gr?: { m: string; km: number };
  m: Array<
    [
      number | null,
      number | null,
      number | null,
      number | null,
      number | null,
      number | null,
      number | null,
    ]
  >;
  w?: Array<[number | null, number | null, number | null, number]>;
};

type RawMunicipioTuple = [
  string, // slug
  string, // nome
  string, // uf
  string, // zonaCod
  number, // isCapital
  number, // lat
  number, // lng
  number | null, // alt
  number | null, // tMed
  number | null, // ur
  number | null, // radiação global diária, Wh/(m²·dia)
  number | null, // vento
  number | null, // amp
  number, // stIdx
  number, // distKm
];

const zonasData = zonasDiretrizesRaw as unknown as {
  zonas: Record<string, ZonaBioclimaticaInfo>;
  diretrizes: Record<
    string,
    { conforto_termico?: DiretrizItem[]; estrutural_resiliencia?: DiretrizItem[] }
  >;
};

/**
 * Textos da base que generalizavam demais, conferidos contra a chuva e a amplitude dos
 * municípios de cada subzona. Ficam aqui para sobreviver à regeração de zonasDiretrizes.json.
 */
const TEXTOS_ZONA_CORRIGIDOS: Record<string, Partial<ZonaBioclimaticaInfo>> = {
  "1R": {
    criterio_classificacao:
      "Média anual de bulbo seco (TBSm) abaixo de 18,8 °C e inverno rigoroso: entre as latitudes 27,2° S e 30° S, TBSm abaixo de 17 °C; ao sul de 30° S, TBSm abaixo de 18,5 °C.",
  },
  "1M": {
    criterio_classificacao:
      "Média anual de bulbo seco (TBSm) abaixo de 18,8 °C, fora dos limites de latitude e temperatura da subzona 1R.",
    desafio_inverno:
      "Elevado. Exige envoltória com boa resistência térmica (baixa transmitância U), inércia térmica moderada a alta e captação solar passiva através de aberturas orientadas ao sol de inverno, além de vedação contra infiltração de ar frio noturno.",
  },
  "2R": {
    criterio_classificacao:
      "Média anual de bulbo seco (TBSm) de 18,8 °C até menos de 20,9 °C, ao sul da latitude 24,2° S.",
    desafio_verao:
      "Quente e abafado, sobretudo nas áreas baixas, como Porto Alegre. A umidade alta exige sombreamento eficaz (brises que barrem o sol de verão sem bloquear o sol de inverno) e ventilação cruzada seletiva.",
  },
  "2M": {
    criterio_classificacao:
      "Média anual de bulbo seco (TBSm) de 18,8 °C até menos de 20,9 °C, nas demais latitudes (ao norte de 24,2° S).",
  },
  "3B": {
    resumo_climatico:
      "Clima misto e seco de planalto, com expressiva variação de temperatura entre dia e noite (dias quentes com noites frescas ou frias). No Brasil Central há estação seca marcada; no Paraná, chove o ano todo.",
  },
  "4B": {
    resumo_climatico:
      "Clima levemente quente e seco, típico do interior continental. Apresenta forte radiação solar anual, calor diurno acentuado e variação relevante entre dia e noite. Na maior parte da zona há meses seguidos de ar seco; em parte do Paraná e do Mato Grosso do Sul, chove o ano todo.",
  },
  "5A": {
    resumo_climatico:
      "Clima quente e úmido tropical/equatorial (Intervalo 2 da NBR 15575). Combina temperaturas elevadas e alta umidade relativa média ao longo do ano; a variação entre dia e noite é pequena no litoral e maior no interior.",
    desafio_inverno:
      "Sem exigência de aquecimento. A chuva muda conforme a região: em parte do litoral do Nordeste, junho a agosto é chuvoso; no sul da Amazônia e no Centro-Oeste, é a época mais seca. A drenagem deve ser robusta, com aberturas protegidas da chuva dirigida e materiais resistentes a fungos.",
    amplitude_termica: "Baixa no litoral, maior no interior",
  },
  "6A": {
    desafio_inverno:
      "Sem exigência de aquecimento. Na maior parte da zona, junho a agosto tem menos chuva, e as chuvas intensas vêm no verão e no outono. Elas pedem escoamento superficial rápido e proteção contra umidade ascendente e chuva de vento.",
    amplitude_termica: "Baixa no litoral, maior no interior",
  },
  "6B": {
    resumo_climatico:
      "Clima muito quente e seco (Intervalo 3 da NBR 15575), com média anual acima de 27 °C, radiação solar intensa e umidade média baixa. Reúne o semiárido do Nordeste, com pouca chuva, e áreas de cerrado como as do Tocantins, onde chove mais, mas quase tudo em uma só estação.",
    amplitude_termica: "Moderada a alta diária",
  },
};

export const ZONAS_BIOCLIMATICAS: Record<string, ZonaBioclimaticaInfo> = Object.fromEntries(
  Object.entries(zonasData.zonas).map(([codigo, z]) => [
    codigo,
    { ...z, ...TEXTOS_ZONA_CORRIGIDOS[codigo] },
  ]),
);

export const CODIGOS_ZONA_ORDENADOS = [
  "1R",
  "1M",
  "2R",
  "2M",
  "3A",
  "3B",
  "4A",
  "4B",
  "5A",
  "5B",
  "6A",
  "6B",
] as const;

/** Desvio máximo da Tmédia de um mês em relação à média dos vizinhos válidos (°C). */
const LIMITE_DESVIO_TEMP_MENSAL_C = 4.5;
/** Amplitude diária mínima plausível entre Tmáx e Tmín médias do mês (°C). */
const AMPLITUDE_MINIMA_MENSAL_C = 1.5;
/** UR média mensal abaixo disso não ocorre no Brasil — indica higrômetro com defeito. */
const UR_MINIMA_PLAUSIVEL_PCT = 25;

/** Raio máximo para buscar uma estação vizinha que preencha um mês sem leitura (km). */
const RAIO_ESTACAO_VIZINHA_KM = 200;
/** Meses medidos em comum exigidos para calibrar a diferença entre as duas estações. */
const MIN_MESES_EM_COMUM = 6;
/**
 * Pluviômetro que registra menos que isso da chuva de TODAS as vizinhas próximas está com
 * defeito (entupido ou subnotificando). Ex.: Ibitinga-SP, São Raimundo Nonato-PI e Santa Rita
 * de Cássia-BA medem ~30% das três vizinhas. Regiões de fato mais secas (Arraial do Cabo-RJ,
 * semiárido) ficam acima de 0,5.
 */
const RAZAO_CHUVA_PLUVIOMETRO_FALHO = 0.4;
const RAIO_CHECAGEM_PLUVIOMETRO_KM = 150;

const MAPA_ACENTUACAO_MUNICIPIOS = (() => {
  const mapa = new Map<string, string>();
  const norm = (s: string) =>
    (s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  for (const r of municipiosBrasilRaw as unknown as RawMunicipioTuple[]) {
    const nome = r[1];
    const uf = r[2];
    const k = norm(nome);
    mapa.set(`${k}|${uf}`, nome);
    if (!mapa.has(k)) mapa.set(k, nome);
  }
  return mapa;
})();

const DICIONARIO_ACENTOS_ESTACOES: Record<string, string> = {
  agricola: "Agrícola",
  agua: "Água",
  aguas: "Águas",
  alianca: "Aliança",
  araguacu: "Araguaçu",
  araguaina: "Araguaína",
  automatica: "Automática",
  avare: "Avaré",
  belem: "Belém",
  botanico: "Botânico",
  braganca: "Bragança",
  capao: "Capão",
  cassia: "Cássia",
  chapadao: "Chapadão",
  chui: "Chuí",
  claudio: "Cláudio",
  conceicao: "Conceição",
  confusao: "Confusão",
  dianopolis: "Dianópolis",
  ecologia: "Ecologia",
  ecologica: "Ecológica",
  esperanca: "Esperança",
  estacao: "Estação",
  fe: "Fé",
  felix: "Félix",
  gaucha: "Gaúcha",
  gloria: "Glória",
  goias: "Goiás",
  goncalo: "Gonçalo",
  ibirite: "Ibirité",
  indios: "Índios",
  ipero: "Iperó",
  jardim: "Jardim",
  joao: "João",
  jose: "José",
  leao: "Leão",
  luis: "Luís",
  luiz: "Luiz",
  magalhaes: "Magalhães",
  marianopolis: "Marianópolis",
  marilia: "Marília",
  moca: "Moça",
  monica: "Mônica",
  paraiso: "Paraíso",
  parana: "Paraná",
  piaui: "Piauí",
  pradopolis: "Pradópolis",
  radio: "Rádio",
  redencao: "Redenção",
  ribeirao: "Ribeirão",
  romao: "Romão",
  sao: "São",
  sebastiao: "Sebastião",
  seropedica: "Seropédica",
  sertao: "Sertão",
  sertaozinho: "Sertãozinho",
  simao: "Simão",
  taubate: "Taubaté",
  teresopolis: "Teresópolis",
  tome: "Tomé",
  tres: "Três",
  tupa: "Tupã",
  uniao: "União",
  valenca: "Valença",
  valparaiso: "Valparaíso",
  vicosa: "Viçosa",
  vitoria: "Vitória",
};

/** Restaura acentuação oficial em nomes de estações do cadastro INMET (ex.: "Jardim Botanico" → "Jardim Botânico"). */
export function normalizarNomeEstacaoExibicao(nomeRaw: string, uf?: string): string {
  const idx = nomeRaw.lastIndexOf(" - ");
  const base = idx >= 0 ? nomeRaw.slice(0, idx).trim() : nomeRaw.trim();
  const sufixo = idx >= 0 ? nomeRaw.slice(idx) : "";
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  const chaveBase = norm(base);
  const munExato =
    (uf ? MAPA_ACENTUACAO_MUNICIPIOS.get(`${chaveBase}|${uf}`) : undefined) ??
    MAPA_ACENTUACAO_MUNICIPIOS.get(chaveBase);
  if (munExato) return `${munExato}${sufixo}`;

  const corrigido = base.replace(/[A-Za-zÀ-ÿ]+/g, (palavra) => {
    const nw = norm(palavra);
    if (nw.length <= 2 && nw !== "fe") return palavra;
    const munPalavra = uf ? MAPA_ACENTUACAO_MUNICIPIOS.get(`${nw}|${uf}`) : undefined;
    if (munPalavra && !munPalavra.includes(" ")) return munPalavra;
    return DICIONARIO_ACENTOS_ESTACOES[nw] ?? palavra;
  });
  return `${corrigido}${sufixo}`;
}

const ESTACOES_SANEADAS: EstacaoInmetResumo[] = (estacoesNormaisRaw as unknown as RawEstacao[]).map(
  (e) => ({
    codigoWmo: e.c,
    nome: normalizarNomeEstacaoExibicao(e.n, e.u),
    uf: e.u,
    latitude: e.la,
    longitude: e.lo,
    altitude: e.al,
    chuvaAnualMm: 0,
    chuvaMesesSemDado: 0,
    normal9120: e.nf
      ? {
          codigo: e.nf.c,
          nome: normalizarNomeEstacaoExibicao(e.nf.n, e.u),
          distanciaKm: e.nf.km,
          latitude: e.nf.la,
          longitude: e.nf.lo,
          temperatura: e.nf.v.includes("t"),
          umidade: e.nf.v.includes("u"),
          chuva: e.nf.v.includes("p"),
        }
      : null,
    chuvaGrade: e.gr ? { municipio: e.gr.m, distanciaKm: e.gr.km } : null,
    ventosPorPeriodo: (e.w ?? []).map(([setor, frequenciaPct, velocidadeMediaMs, observacoes]) => ({
      setor,
      frequenciaPct,
      velocidadeMediaMs,
      observacoes,
    })),
    meses: sanearMesesEstacao(e.m),
  }),
);

const PLUVIOMETROS_FALHOS = new Set(
  ESTACOES_SANEADAS.filter((est) => pluviometroFalho(est, ESTACOES_SANEADAS)).map(
    (est) => est.codigoWmo,
  ),
);

export const ESTACOES_INMET: EstacaoInmetResumo[] = ESTACOES_SANEADAS.map((est) => {
  const meses = preencherComEstacaoVizinha(est, ESTACOES_SANEADAS, PLUVIOMETROS_FALHOS);
  return {
    ...est,
    meses,
    // Soma exata dos meses exibidos (1 casa), para a tabela mensal fechar com o total.
    chuvaAnualMm: Math.round(meses.reduce((acc, m) => acc + (m.chuvaMm ?? 0), 0) * 10) / 10,
    chuvaMesesSemDado: meses.filter((m) => m.chuvaMm == null).length,
  };
});

// ---------------------------------------------------------------------------
// Controle de qualidade físico das normais mensais INMET
// (constantes declaradas antes de ESTACOES_INMET, que roda na carga do módulo)
// ---------------------------------------------------------------------------

/**
 * Descarta leituras fisicamente impossíveis (sensor com defeito) e devolve os 12 meses saneados:
 * - temperatura: exige Tmín < Tmédia < Tmáx, amplitude ≥ 1,5 °C e ausência de salto anômalo
 *   (> 4,5 °C) em relação aos meses vizinhos; meses reprovados são interpolados e marcados;
 * - umidade: fora de 25–100% (ou em mês com temperatura reprovada) vira `null`;
 * - ponto de orvalho: acima da Tmédia, ou em mês com temperatura/umidade reprovada, vira `null`.
 */
function sanearMesesEstacao(mesesRaw: RawEstacao["m"]): NormalMensal[] {
  const n = mesesRaw.length;
  const tMed = mesesRaw.map((m) => m[0]);
  const reprovado = mesesRaw.map(
    ([tm, tx, tn]) =>
      tm == null ||
      tx == null ||
      tn == null ||
      !(tn < tm && tm < tx) ||
      tx - tn < AMPLITUDE_MINIMA_MENSAL_C,
  );

  const vizinhoValido = (i: number, passo: 1 | -1): number | null => {
    for (let k = 1; k < n; k++) {
      const j = (((i + passo * k) % n) + n) % n;
      if (!reprovado[j]) return j;
    }
    return null;
  };

  // Remove o mês mais destoante por vez, para um defeito não contaminar os vizinhos bons
  for (;;) {
    let pior: { idx: number; desvio: number } | null = null;
    for (let i = 0; i < n; i++) {
      if (reprovado[i]) continue;
      const a = vizinhoValido(i, -1);
      const b = vizinhoValido(i, 1);
      if (a == null || b == null || a === i || b === i) continue;
      const desvio = Math.abs(
        (tMed[i] as number) - ((tMed[a] as number) + (tMed[b] as number)) / 2,
      );
      if (desvio > LIMITE_DESVIO_TEMP_MENSAL_C && (!pior || desvio > pior.desvio)) {
        pior = { idx: i, desvio };
      }
    }
    if (!pior) break;
    reprovado[pior.idx] = true;
  }

  const interpolar = (i: number, campo: 0 | 1 | 2): number => {
    const a = vizinhoValido(i, -1);
    const b = vizinhoValido(i, 1);
    if (a == null || b == null) return mesesRaw[i][campo] ?? 0;
    const da = (i - a + n) % n;
    const db = (b - i + n) % n;
    const va = mesesRaw[a][campo] as number;
    const vb = mesesRaw[b][campo] as number;
    return Math.round(((va * db + vb * da) / (da + db)) * 10) / 10;
  };

  return mesesRaw.map((m, idx) => {
    const tempRuim = reprovado[idx];
    // Temperatura ausente (sem cobertura) não invalida a umidade; temperatura incoerente
    // indica defeito na estação, e a umidade do mesmo mês também é descartada.
    const tempAusente = m[0] == null || m[1] == null || m[2] == null;
    const ur = m[3];
    const urValida =
      (!tempRuim || tempAusente) && ur != null && ur >= UR_MINIMA_PLAUSIVEL_PCT && ur <= 100
        ? ur
        : null;
    const urDescartada = ur != null && urValida == null;
    const tempMedia = tempRuim ? interpolar(idx, 0) : (m[0] as number);
    const po = m[5];
    const orvalhoValido = !tempRuim && !urDescartada && po != null && po <= tempMedia ? po : null;

    return {
      mes: idx + 1,
      mesCurto: MESES_CURTOS[idx],
      mesNome: MESES_NOMES[idx],
      tempMedia,
      tempMax: tempRuim ? interpolar(idx, 1) : (m[1] as number),
      tempMin: tempRuim ? interpolar(idx, 2) : (m[2] as number),
      umidadePct: urValida,
      chuvaMm: m[4] ?? null,
      pontoOrvalhoMediaC: orvalhoValido,
      pontoOrvalhoAnos: orvalhoValido != null ? (m[6] ?? null) : null,
      temperaturaEstimada: tempRuim,
      fonteTemperaturaEstimada: null,
      chuvaEstimada: false,
      fonteChuvaEstimada: null,
      pluviometroDescartado: false,
    };
  });
}

function arred1(v: number): number {
  return Math.round(v * 10) / 10;
}

/**
 * Preenche meses sem leitura confiável usando a estação vizinha mais próxima que mediu
 * aquele mês (método clássico de preenchimento de falhas em climatologia):
 * - temperatura: valor da vizinha + diferença média entre as duas nos meses medidos em comum;
 * - chuva: valor da vizinha × proporção entre os totais das duas nos meses medidos em comum.
 * Sem vizinha adequada, a temperatura fica com a interpolação entre meses e a chuva fica `null`.
 */
function vizinhasOrdenadas(est: EstacaoInmetResumo, todas: EstacaoInmetResumo[], raioKm: number) {
  return todas
    .filter((o) => o !== est)
    .map((o) => ({
      o,
      d: distanciaHaversineKm(est.latitude, est.longitude, o.latitude, o.longitude),
    }))
    .filter((v) => v.d <= raioKm)
    .sort((a, b) => a.d - b.d);
}

/** Chuva da estação ÷ chuva da vizinha nos meses medidos pelas duas (`null` sem base suficiente). */
function razaoChuva(est: EstacaoInmetResumo, o: EstacaoInmetResumo): number | null {
  const comuns = est.meses
    .map((_, j) => j)
    .filter((j) => est.meses[j].chuvaMm != null && o.meses[j].chuvaMm != null);
  if (comuns.length < MIN_MESES_EM_COMUM) return null;
  const somaEst = comuns.reduce((acc, j) => acc + (est.meses[j].chuvaMm as number), 0);
  const somaViz = comuns.reduce((acc, j) => acc + (o.meses[j].chuvaMm as number), 0);
  return somaViz > 0 ? somaEst / somaViz : null;
}

function pluviometroFalho(est: EstacaoInmetResumo, todas: EstacaoInmetResumo[]): boolean {
  // Chuva da Normal 1991-2020 não vem do pluviômetro automático: não há o que descartar.
  if (est.normal9120?.chuva || est.chuvaGrade) return false;
  const razoes = vizinhasOrdenadas(est, todas, RAIO_CHECAGEM_PLUVIOMETRO_KM)
    .slice(0, 3)
    .map(({ o }) => razaoChuva(est, o))
    .filter((r): r is number => r != null);
  return razoes.length >= 2 && razoes.every((r) => r < RAZAO_CHUVA_PLUVIOMETRO_FALHO);
}

function preencherComEstacaoVizinha(
  est: EstacaoInmetResumo,
  todas: EstacaoInmetResumo[],
  pluviometrosFalhos: Set<string>,
): NormalMensal[] {
  const descartarChuva = pluviometrosFalhos.has(est.codigoWmo);
  const precisaTemp = est.meses.some((m) => m.temperaturaEstimada);
  const precisaChuva = descartarChuva || est.meses.some((m) => m.chuvaMm == null);
  if (!precisaTemp && !precisaChuva) return est.meses;

  const vizinhas = vizinhasOrdenadas(est, todas, RAIO_ESTACAO_VIZINHA_KM);
  const rotulo = (o: EstacaoInmetResumo, d: number) =>
    `${o.codigoWmo} ${o.nome}, ${formatarNumeroBr(d, 0)} km`;

  return est.meses.map((m, i) => {
    const r: NormalMensal = { ...m };

    if (m.temperaturaEstimada) {
      for (const { o, d } of vizinhas) {
        if (o.meses[i].temperaturaEstimada) continue;
        const comuns = est.meses
          .map((_, j) => j)
          .filter((j) => !est.meses[j].temperaturaEstimada && !o.meses[j].temperaturaEstimada);
        if (comuns.length < MIN_MESES_EM_COMUM) continue;
        const desvio = (campo: "tempMedia" | "tempMax" | "tempMin") =>
          comuns.reduce((acc, j) => acc + est.meses[j][campo] - o.meses[j][campo], 0) /
          comuns.length;
        const tm = arred1(o.meses[i].tempMedia + desvio("tempMedia"));
        const tx = arred1(o.meses[i].tempMax + desvio("tempMax"));
        const tn = arred1(o.meses[i].tempMin + desvio("tempMin"));
        if (!(tn < tm && tm < tx)) continue;
        r.tempMedia = tm;
        r.tempMax = tx;
        r.tempMin = tn;
        r.fonteTemperaturaEstimada = rotulo(o, d);
        break;
      }
    }

    if (descartarChuva) {
      // Pluviômetro inteiro descartado: usa a vizinha confiável mais próxima, sem escala
      // (a proporção entre as duas reproduziria o defeito).
      r.chuvaMm = null;
      r.pluviometroDescartado = true;
      for (const { o, d } of vizinhas) {
        const valorVizinha = o.meses[i].chuvaMm;
        if (pluviometrosFalhos.has(o.codigoWmo) || valorVizinha == null) continue;
        r.chuvaMm = valorVizinha;
        r.chuvaEstimada = true;
        r.fonteChuvaEstimada = rotulo(o, d);
        break;
      }
    } else if (m.chuvaMm == null) {
      for (const { o, d } of vizinhas) {
        const valorVizinha = o.meses[i].chuvaMm;
        if (pluviometrosFalhos.has(o.codigoWmo) || valorVizinha == null) continue;
        const razao = razaoChuva(est, o);
        if (razao == null || razao <= 0) continue;
        r.chuvaMm = arred1(valorVizinha * Math.min(3, Math.max(1 / 3, razao)));
        r.chuvaEstimada = true;
        r.fonteChuvaEstimada = rotulo(o, d);
        break;
      }
    }
    return r;
  });
}

/**
 * Notas de rodapé sobre meses estimados ou sem dado, para o climograma e o PDF.
 * Ex.: "* Ago, Set: sem leitura confiável de temperatura; estimada pela estação vizinha A012 Goiás - GO, 95 km."
 */
export function notasDadosEstimados(estacao: EstacaoInmetResumo): string[] {
  const agrupar = (lista: NormalMensal[], fonte: (m: NormalMensal) => string | null) => {
    const grupos = new Map<string | null, string[]>();
    for (const m of lista) {
      const k = fonte(m);
      grupos.set(k, [...(grupos.get(k) ?? []), m.mesCurto]);
    }
    return [...grupos.entries()];
  };
  const notas: string[] = [];
  for (const [fonte, meses] of agrupar(
    estacao.meses.filter((m) => m.temperaturaEstimada),
    (m) => m.fonteTemperaturaEstimada,
  )) {
    notas.push(
      `* ${meses.join(", ")}: sem leitura confiável de temperatura nesta estação; ${
        fonte ? `estimada pela estação vizinha ${fonte}` : "interpolada entre os meses vizinhos"
      }.`,
    );
  }
  const descartado = estacao.meses.some((m) => m.pluviometroDescartado);
  for (const [fonte, meses] of agrupar(
    estacao.meses.filter((m) => m.chuvaEstimada),
    (m) => m.fonteChuvaEstimada,
  )) {
    notas.push(
      descartado
        ? `† O pluviômetro desta estação registra bem menos chuva que todas as vizinhas (defeito provável); chuva ${meses.length === 12 ? "de todos os meses" : `de ${meses.join(", ")}`} tomada da estação vizinha ${fonte}.`
        : `† Chuva de ${meses.join(", ")} estimada pela estação vizinha ${fonte}.`,
    );
  }
  const semChuva = estacao.meses.filter((m) => m.chuvaMm == null).map((m) => m.mesCurto);
  if (semChuva.length > 0) {
    notas.push(`Sem leitura de chuva em ${semChuva.join(", ")}: o total anual é um piso.`);
  }
  return notas;
}

export const MUNICIPIOS_BRASIL: MunicipioClima[] = (
  municipiosBrasilRaw as unknown as RawMunicipioTuple[]
).map((r) => {
  const lat = r[5];
  const lng = r[6];
  const estIdx = r[13];
  const est = ESTACOES_INMET[estIdx];
  const distCalculada = est
    ? Math.round(distanciaHaversineKm(lat, lng, est.latitude, est.longitude) * 10) / 10
    : r[14];
  return {
    slug: r[0],
    nome: r[1],
    uf: r[2],
    zonaCodigo: r[3],
    zonaNumero: Number(r[3].slice(0, 1)) || 1,
    isCapital: r[4] === 1,
    latitude: lat,
    longitude: lng,
    altitude: r[7],
    tempMediaAnual: r[8],
    umidadeMediaAnual: r[9],
    radiacaoDiariaWhM2: r[10],
    ventoMedioMs: r[11],
    amplitudeTermicaC: r[12],
    estacaoIdx: estIdx,
    distanciaEstacaoKm: distCalculada,
  };
});

const MUNICIPIO_POR_SLUG = new Map<string, MunicipioClima>(
  MUNICIPIOS_BRASIL.map((m) => [m.slug, m]),
);

const MUNICIPIO_SEARCH_INDEX = MUNICIPIOS_BRASIL.map((m) => ({
  m,
  nome: normalizarTexto(m.nome),
  norm: normalizarTexto(`${m.nome} ${m.uf} ${NOMES_UFS[m.uf] ?? ""} ${m.zonaCodigo}`),
}));

export function normalizarTexto(s: string): string {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function buscarMunicipioPorSlug(slug: string): MunicipioClima | null {
  return MUNICIPIO_POR_SLUG.get(slug.toLowerCase()) ?? null;
}

const climaPorCidade = climaPorCidadeRaw as unknown as {
  normais: Record<
    string,
    {
      n: string;
      la: number;
      lo: number;
      al: number;
      t: [number, number, number][] | null;
      u: number[] | null;
      p: number[] | null;
    }
  >;
  normalDaCidade: Record<string, string>;
  chuvaVizinha: Record<string, string>;
  /** Na ordem de municipiosBrasil.json. */
  chuva: (number[] | null)[];
};
const INDICE_MUNICIPIO = new Map(MUNICIPIOS_BRASIL.map((m, i) => [m.slug, i]));
/** Até esta distância do imóvel, a estação convencional da cidade vale também para ele. */
const RAIO_NORMAL_DO_IMOVEL_KM = 15;

/**
 * Troca, na estação de referência, o que a própria cidade tem de melhor: a Normal INMET
 * 1991-2020 da estação convencional na cidade e a chuva média do município. Sem isso, a chuva
 * vinha do lugar da estação (São Tomé-RN mostrava 1.691 mm; o município tem média de 542 mm).
 */
function aplicarClimaDaCidade(
  est: EstacaoInmetResumo,
  m: MunicipioClima,
  local: { latitude: number; longitude: number } = m,
): EstacaoInmetResumo {
  const codigo = climaPorCidade.normalDaCidade[m.slug];
  const candidata = codigo ? climaPorCidade.normais[codigo] : undefined;
  const normal =
    candidata &&
    distanciaHaversineKm(local.latitude, local.longitude, candidata.la, candidata.lo) <=
      RAIO_NORMAL_DO_IMOVEL_KM
      ? candidata
      : undefined;
  // Uma só normal por cidade: a que só tem chuva não substitui outra que já traz as temperaturas.
  const usar = normal && (normal.t || !est.normal9120?.temperatura) ? normal : undefined;
  const mesmaNormal = est.normal9120?.codigo === codigo;

  const indice = INDICE_MUNICIPIO.get(m.slug);
  const grade = indice == null ? null : climaPorCidade.chuva[indice];
  const chuva = usar?.p ?? grade;
  if (!usar && !chuva) return est;

  const meses = est.meses.map((mes, i) => {
    const novo = { ...mes };
    if (usar?.t) {
      [novo.tempMedia, novo.tempMax, novo.tempMin] = usar.t[i];
      novo.temperaturaEstimada = false;
      novo.fonteTemperaturaEstimada = null;
      if (novo.pontoOrvalhoMediaC != null && novo.pontoOrvalhoMediaC > novo.tempMedia) {
        novo.pontoOrvalhoMediaC = null;
        novo.pontoOrvalhoAnos = null;
      }
    }
    if (usar?.u) novo.umidadePct = usar.u[i];
    if (chuva) {
      novo.chuvaMm = chuva[i];
      novo.chuvaEstimada = false;
      novo.fonteChuvaEstimada = null;
      novo.pluviometroDescartado = false;
    }
    return novo;
  });

  let normal9120: EstacaoInmetResumo["normal9120"];
  if (usar) {
    normal9120 = {
      codigo,
      nome: normalizarNomeEstacaoExibicao(usar.n, m.uf),
      distanciaKm: arred1(distanciaHaversineKm(est.latitude, est.longitude, usar.la, usar.lo)),
      latitude: usar.la,
      longitude: usar.lo,
      distanciaCidadeKm: arred1(distanciaHaversineKm(m.latitude, m.longitude, usar.la, usar.lo)),
      temperatura: usar.t != null,
      umidade: usar.u != null,
      chuva: usar.p != null,
    };
  } else {
    const nf = est.normal9120;
    normal9120 = nf && (nf.temperatura || nf.umidade) ? { ...nf, chuva: false } : null;
  }

  return {
    ...est,
    altitude: usar?.t && !mesmaNormal ? usar.al : est.altitude,
    meses,
    normal9120,
    chuvaGrade: normal9120?.chuva
      ? null
      : { municipio: climaPorCidade.chuvaVizinha[m.slug] ?? m.nome, distanciaKm: 0 },
    chuvaAnualMm: arred1(meses.reduce((acc, x) => acc + (x.chuvaMm ?? 0), 0)),
    chuvaMesesSemDado: meses.filter((x) => x.chuvaMm == null).length,
  };
}

const cacheEstacaoDoMunicipio = new Map<string, EstacaoInmetResumo>();

/** Estação de referência da cidade, já com a normal e a chuva do próprio município. */
export function obterEstacaoDoMunicipio(m: MunicipioClima): EstacaoInmetResumo {
  let est = cacheEstacaoDoMunicipio.get(m.slug);
  if (!est) {
    est = aplicarClimaDaCidade(ESTACOES_INMET[m.estacaoIdx] ?? ESTACOES_INMET[0], m);
    cacheEstacaoDoMunicipio.set(m.slug, est);
  }
  return est;
}

export function obterZonaDoMunicipio(m: MunicipioClima): ZonaBioclimaticaInfo | null {
  return ZONAS_BIOCLIMATICAS[m.zonaCodigo] ?? null;
}

export interface ExtremosMediosClima {
  /** Mínima média do mês mais frio (°C). */
  minInvernoC: number;
  /** Máxima média do mês mais quente (°C). */
  maxVeraoC: number;
}

/**
 * Extremos médios medidos na estação (os mesmos valores do climograma). Substituem as antigas
 * "temperaturas de projeto" por zona, que não tinham fonte documentada.
 */
export function extremosMediosEstacao(est: EstacaoInmetResumo): ExtremosMediosClima {
  return {
    minInvernoC: Math.min(...est.meses.map((m) => m.tempMin)),
    maxVeraoC: Math.max(...est.meses.map((m) => m.tempMax)),
  };
}

/**
 * Extremos médios na altitude da cidade: os da estação, corrigidos quando ela fica em altitude
 * bem diferente (ex.: Castelo-ES, a 108 m, usa a estação de Venda Nova do Imigrante, a 722 m).
 */
export function extremosMediosDaCidade(
  m: MunicipioClima,
): ExtremosMediosClima & { ajusteAltitudeC: number } {
  const est = obterEstacaoDoMunicipio(m);
  const { minInvernoC, maxVeraoC } = extremosMediosEstacao(est);
  const ajusteAltitudeC = ajusteAltitudeDaEstacao(est.altitude, m.altitude);
  return {
    minInvernoC: arred1(minInvernoC + ajusteAltitudeC),
    maxVeraoC: arred1(maxVeraoC + ajusteAltitudeC),
    ajusteAltitudeC,
  };
}

let cacheReferenciaZona: Map<string, ExtremosMediosClima> | null = null;

/**
 * Referência da zona quando não há cidade/estação: mediana, entre os municípios da subzona,
 * dos extremos médios da estação INMET de cada município.
 */
export function referenciaClimaticaDaZona(zonaCodigo: string): ExtremosMediosClima | null {
  if (!cacheReferenciaZona) {
    const porZona = new Map<string, { min: number[]; max: number[] }>();
    for (const mun of MUNICIPIOS_BRASIL) {
      const ext = extremosMediosEstacao(obterEstacaoDoMunicipio(mun));
      const grupo = porZona.get(mun.zonaCodigo) ?? { min: [], max: [] };
      grupo.min.push(ext.minInvernoC);
      grupo.max.push(ext.maxVeraoC);
      porZona.set(mun.zonaCodigo, grupo);
    }
    const mediana = (v: number[]) => {
      const s = [...v].sort((a, b) => a - b);
      const meio = Math.floor(s.length / 2);
      return s.length % 2 ? s[meio] : (s[meio - 1] + s[meio]) / 2;
    };
    cacheReferenciaZona = new Map(
      [...porZona].map(([codigo, g]) => [
        codigo,
        { minInvernoC: arred1(mediana(g.min)), maxVeraoC: arred1(mediana(g.max)) },
      ]),
    );
  }
  return cacheReferenciaZona.get(zonaCodigo.toUpperCase()) ?? null;
}

/**
 * A NBR 15220-3:2024 define as zonas, mas não traz diretrizes construtivas (elas saíram na
 * consulta pública, segundo o LabEEE/UFSC). A base as creditava à norma.
 */
const FONTE_GUIA_SAUDE =
  "Guia de Referência Técnico para Unidades de Saúde Resilientes a Eventos Extremos (Ministério da Saúde, 2025), por zona bioclimática";
const FONTE_PRATICA = "prática de projeto bioclimático (elaboração Vector-X)";
const UFS_DO_SUL = new Set(["PR", "SC", "RS"]);
/** Granizo e tornado: a base os descreve como riscos da região Sul. */
const DIRETRIZES_SO_DO_SUL = new Set([
  "Proteção contra granizo com telhas metálicas ou cerâmicas reforçadas",
  'Construção de um ambiente seguro ("safe room")',
]);

/**
 * Diretrizes comuns da zona mais as exclusivas da subzona (ex.: "5A" não recebe as da 5B).
 * Com `uf`, tira as que só valem para a região Sul quando a cidade fica fora dela.
 */
export function obterDiretrizesDaSubzona(
  zonaCodigo: string,
  uf?: string,
): {
  conforto: DiretrizItem[];
  resiliencia: DiretrizItem[];
  fontes: string[];
} {
  const codigo = zonaCodigo.trim().toUpperCase();
  const bucket = zonasData.diretrizes[codigo.slice(0, 1)];
  // A 6B inclui o cerrado do Tocantins, que não é semiárido.
  const ajustarTexto = (d: DiretrizItem): DiretrizItem => ({
    ...d,
    fonte: d.fonte?.includes("Ministério da Saúde") ? FONTE_GUIA_SAUDE : FONTE_PRATICA,
    detalhamento:
      d.detalhamento?.replace("do semiárido muito quente", "do clima muito quente") ?? null,
  });
  const foraDoSul = uf != null && !UFS_DO_SUL.has(uf);
  const daSubzona = (d: DiretrizItem) =>
    (d.subzona === "TODAS" || d.subzona === codigo.slice(1)) &&
    !(foraDoSul && DIRETRIZES_SO_DO_SUL.has(d.diretriz));
  const conforto = (bucket?.conforto_termico ?? []).filter(daSubzona).map(ajustarTexto);
  const resiliencia = (bucket?.estrutural_resiliencia ?? []).filter(daSubzona).map(ajustarTexto);
  const fontes = [...new Set([...conforto, ...resiliencia].flatMap((d) => d.fonte ?? []))];
  return { conforto, resiliencia, fontes };
}

export function listarCapitais(): MunicipioClima[] {
  return MUNICIPIOS_BRASIL.filter((m) => m.isCapital);
}

export function buscarMunicipios(opts: {
  termo?: string;
  uf?: string;
  zonaCodigo?: string;
  limite?: number;
}): MunicipioClima[] {
  const termoNorm = normalizarTexto(opts.termo ?? "");
  const ufUpper = (opts.uf ?? "").trim().toUpperCase();
  const zonaUpper = (opts.zonaCodigo ?? "").trim().toUpperCase();
  const limite = opts.limite ?? 36;

  // Primeiro o nome igual, depois os que começam pelo termo, os que têm uma palavra
  // começando por ele e, por fim, os que só o contêm (no nome, no estado ou na zona).
  const grupos: MunicipioClima[][] = [[], [], [], [], []];
  for (const { m, nome, norm } of MUNICIPIO_SEARCH_INDEX) {
    if (ufUpper && m.uf !== ufUpper) continue;
    if (zonaUpper && m.zonaCodigo !== zonaUpper) continue;
    if (termoNorm && !norm.includes(termoNorm)) continue;
    const grupo =
      !termoNorm || nome === termoNorm
        ? 0
        : nome.startsWith(termoNorm)
          ? 1
          : ` ${nome}`.includes(` ${termoNorm}`)
            ? 2
            : nome.includes(termoNorm)
              ? 3
              : 4;
    grupos[grupo].push(m);
  }
  return grupos.flat().slice(0, limite);
}

function maisProximas(
  m: MunicipioClima,
  candidatas: MunicipioClima[],
  limite: number,
): MunicipioClima[] {
  return candidatas
    .map((c) => ({
      c,
      d: distanciaHaversineKm(m.latitude, m.longitude, c.latitude, c.longitude),
    }))
    .sort((a, b) => a.d - b.d)
    .slice(0, limite)
    .map((x) => x.c);
}

/** Municípios do mesmo estado mais próximos em linha reta. */
export function listarVizinhasDoEstado(m: MunicipioClima, limite = 12): MunicipioClima[] {
  return maisProximas(
    m,
    MUNICIPIOS_BRASIL.filter((x) => x.uf === m.uf && x.slug !== m.slug),
    limite,
  );
}

/** Municípios da mesma subzona em outros estados, dos mais próximos aos mais distantes. */
export function listarMesmaZonaOutrosEstados(m: MunicipioClima, limite = 8): MunicipioClima[] {
  return maisProximas(
    m,
    MUNICIPIOS_BRASIL.filter((x) => x.zonaCodigo === m.zonaCodigo && x.uf !== m.uf),
    limite,
  );
}

/** Municípios na ordem dos slugs informados; slugs inexistentes são ignorados. */
export function listarPorSlugs(slugs: readonly string[]): MunicipioClima[] {
  return slugs.flatMap((s) => buscarMunicipioPorSlug(s) ?? []);
}

/** Cor visual da subzona bioclimática (frio azul/índigo → ameno esmeralda → quente âmbar/coral) */
export function corBadgeZona(zonaNumero: number): string {
  if (zonaNumero === 1) return "bg-sky-100 text-sky-900 border-sky-200";
  if (zonaNumero === 2) return "bg-indigo-100 text-indigo-900 border-indigo-200";
  if (zonaNumero === 3) return "bg-[#EBF3EE] text-[#255841] border-[#3A7D5E]/30";
  if (zonaNumero === 4) return "bg-amber-100 text-amber-900 border-amber-200";
  if (zonaNumero === 5) return "bg-orange-100 text-orange-900 border-orange-200";
  return "bg-rose-100 text-rose-900 border-rose-200";
}

/**
 * Avaliação higrotérmica de estresse noturno (condensação a 100% UR + limiar de mofo a 80% UR — ISO 13788:2012)
 * usando as mínimas médias mensais da estação INMET e Rsi = 0,25 m²·K/W (cantos/pontes térmicas).
 * Com `altitudeLocalM`, corrige as mínimas quando a cidade está em altitude bem diferente da
 * estação (ex.: Magé-RJ, a 9 m, usa a estação de Teresópolis, a 981 m).
 */
export function calcularRiscoCondensacao(
  estacao: EstacaoInmetResumo,
  altitudeLocalM?: number | null,
): {
  nivel: "alto" | "moderado" | "baixo";
  mesesCriticos: number;
  mesesRiscoMofo: number;
  mesMaisFrio: NormalMensal;
  tempCantoFrioC: number;
  pontoOrvalhoC: number;
  tempCriticaMofoC: number;
  margemC: number;
  /** °C somados às mínimas da estação pela diferença de altitude (0 = sem ajuste). */
  ajusteAltitudeC: number;
  metodologia: string;
  /** Verdadeiro quando o mês mais frio já é tão quente quanto o quarto do cenário: a parede não esfria. */
  paredeNaoEsfria: boolean;
  titulo: string;
  resumo: string;
} {
  // Cenário de estresse higrotérmico noturno: dormitório fechado no inverno a 20 °C e 72% UR interna
  const tInt = 20.0;
  const urInt = 0.72;
  const urCriticaMofo = 0.8; // ISO 13788:2012 (φ_si,cr = 80% UR superficial para germinação de bolor)
  const a = 17.625;
  const b = 243.04;

  // Ponto de orvalho (100% UR superficial → água líquida) via Magnus-Tetens
  const gammaOrvalho = Math.log(urInt) + (a * tInt) / (b + tInt);
  const pontoOrvalhoC = (b * gammaOrvalho) / (a - gammaOrvalho); // ~14,8 °C

  // Temperatura crítica de mofo (80% UR superficial — ISO 13788:2012)
  const gammaMofo = Math.log(urInt / urCriticaMofo) + (a * tInt) / (b + tInt);
  const tempCriticaMofoC = (b * gammaMofo) / (a - gammaMofo); // ~18,2 °C

  // Compara com a mesma precisão mostrada na tela, para texto e números nunca se contradizerem
  const umaCasa = (v: number) => Math.round(v * 10) / 10;

  // Parede de concreto maciço sem isolamento (U = 3,70 W/m²·K) com Rsi de canto = 0,25 m²·K/W (ISO 13788)
  const rTotalCanto = 1 / 3.7 - 0.13 + 0.25;

  let mesesCriticos = 0;
  let mesesRiscoMofo = 0;

  const ajusteAltitudeC = ajusteAltitudeDaEstacao(estacao.altitude, altitudeLocalM);
  const meses = ajusteAltitudeC
    ? estacao.meses.map((m) => ({ ...m, tempMin: umaCasa(m.tempMin + ajusteAltitudeC) }))
    : estacao.meses;
  let mesMaisFrio = meses[0];

  for (const m of meses) {
    if (m.tempMin < mesMaisFrio.tempMin) mesMaisFrio = m;
    const tCanto = tInt - (0.25 / rTotalCanto) * (tInt - m.tempMin);
    if (tCanto <= pontoOrvalhoC + 0.5) {
      mesesCriticos += 1;
    }
    if (umaCasa(tCanto) < umaCasa(tempCriticaMofoC)) {
      mesesRiscoMofo += 1;
    }
  }

  const tempCantoFrioC = tInt - (0.25 / rTotalCanto) * (tInt - mesMaisFrio.tempMin);
  const margemC = tempCantoFrioC - pontoOrvalhoC;

  // UR externa do mês mais frio. Se a estação não mediu umidade nesse mês, usa a média
  // dos meses medidos (nunca 0%, que subestimaria o risco de bolor).
  const ursMedidas = estacao.meses
    .map((m) => m.umidadePct)
    .filter((u): u is number => u != null && Number.isFinite(u));
  const urMesFrioEstimada = mesMaisFrio.umidadePct == null;
  const urMesFrioPct: number | null =
    mesMaisFrio.umidadePct ??
    (ursMedidas.length > 0 ? ursMedidas.reduce((a, b) => a + b, 0) / ursMedidas.length : null);
  const urMesFrioTexto =
    urMesFrioPct == null
      ? "UR externa sem medição"
      : urMesFrioEstimada
        ? `UR externa ~${formatarNumeroBr(urMesFrioPct, 0)}% (média dos meses medidos)`
        : `UR externa ${formatarNumeroBr(urMesFrioPct, 0)}%`;

  // O nível sai só da temperatura da parede. A umidade externa é outro problema (ar parado,
  // ar-condicionado) e entra como aviso no texto, sem elevar o risco de parede fria.
  const nivel: "alto" | "moderado" | "baixo" =
    mesesCriticos >= 3 || margemC <= -1.0 ? "alto" : mesesRiscoMofo >= 1 ? "moderado" : "baixo";

  const metodologia =
    "Ensaio de estresse noturno (dormitório fechado a 20 °C / 72% UR, parede U = 3,70 W/m²K, Rsi = 0,25 m²K/W) · limiar de bolor a 80% UR superficial (ISO 13788:2012) e condensação líquida a 100% UR (Magnus-Tetens).";

  const g = (v: number) => `${v.toFixed(1).replace(".", ",")} °C`;
  const canto = umaCasa(tempCantoFrioC);
  const orvalho = umaCasa(pontoOrvalhoC);
  const limiteMofo = umaCasa(tempCriticaMofoC);
  const mes = mesMaisFrio.mesNome.toLowerCase();
  const minima = `mínima média ${ajusteAltitudeC ? "estimada " : ""}de ${g(mesMaisFrio.tempMin)}`;
  const paredeNaoEsfria = mesMaisFrio.tempMin >= tInt;
  const condensa = canto < orvalho;
  const mesesTexto = `${mesesRiscoMofo} ${mesesRiscoMofo === 1 ? "mês" : "meses"} do ano`;

  const avisoUmidade =
    (urMesFrioPct ?? 0) >= 75
      ? `A atenção aqui é com a umidade do ar (${urMesFrioTexto}): ar úmido parado mofa armários e cantos sem ventilação, e superfícies resfriadas pelo ar-condicionado podem suar.`
      : "Ventilar todos os dias e ter exaustão em banheiros e cozinhas costuma bastar.";

  const titulo =
    nivel === "alto"
      ? "Parede fria pode suar e mofar no inverno"
      : nivel === "moderado"
        ? "Cantos frios podem mofar no inverno"
        : paredeNaoEsfria
          ? "Aqui a parede não esfria a ponto de mofar"
          : "Parede fria não é o principal risco aqui";

  const resumo =
    nivel === "alto"
      ? `Em ${mes} (${minima}), um canto sem isolante pode cair a cerca de ${g(canto)}, abaixo do limite de bolor (${g(limiteMofo)}) e ${
          condensa
            ? `do ponto de orvalho (${g(orvalho)}), quando o ar deixa água na parede`
            : `praticamente no ponto de orvalho (${g(orvalho)})`
        }. Pede isolamento nos cantos e pontes térmicas, e controle da umidade interna.`
      : nivel === "moderado"
        ? `Em ${mes} (${minima}), um canto sem isolante pode cair a cerca de ${g(canto)}, abaixo do limite de bolor (${g(limiteMofo)})${
            condensa
              ? ` e também do ponto de orvalho (${g(orvalho)})`
              : canto === orvalho
                ? `, no ponto de orvalho (${g(orvalho)})`
                : `, mas acima do ponto de orvalho (${g(orvalho)}): pode mofar mesmo sem a parede suar`
          }. Isso acontece em ${mesesTexto}.`
        : paredeNaoEsfria
          ? `Mesmo em ${mes}, o mês mais frio, a mínima média ${ajusteAltitudeC ? "estimada " : ""}é de ${g(mesMaisFrio.tempMin)}, ${
              umaCasa(mesMaisFrio.tempMin) > tInt ? "mais que os" : "igual aos"
            } 20 °C do quarto neste cenário. O canto da parede fica em ${g(canto)}, acima do limite de bolor (${g(limiteMofo)}) o ano todo. ${avisoUmidade}`
          : `Em ${mes}, o mês mais frio (${minima}), o canto da parede fica em ${g(canto)}, ${
              canto > limiteMofo ? "acima do" : "no"
            } limite de bolor (${g(limiteMofo)}), e não passa dele em nenhum mês. ${avisoUmidade}`;

  return {
    nivel,
    mesesCriticos,
    mesesRiscoMofo,
    mesMaisFrio,
    tempCantoFrioC: Number(tempCantoFrioC.toFixed(1)),
    pontoOrvalhoC: Number(pontoOrvalhoC.toFixed(1)),
    tempCriticaMofoC: Number(tempCriticaMofoC.toFixed(1)),
    margemC: Number(margemC.toFixed(1)),
    ajusteAltitudeC,
    metodologia,
    paredeNaoEsfria,
    titulo,
    resumo,
  };
}

export interface CenarioMofoCalculado {
  mesesRiscoMofo: number;
  mesesCondensacao: number;
  tempCantoFrioC: number;
  pontoOrvalhoC: number;
  tempCriticaMofoC: number;
}

export interface RiscoCondensacaoRelatorio {
  nivel: "alto" | "moderado" | "baixo";
  mesMaisFrio: NormalMensal;
  ajusteAltitudeC: number;
  /** Resultado principal: média mensal das temperaturas externas (conforme lógica de médias mensais). */
  mediaMensal: {
    concreto72: CenarioMofoCalculado;
    blocoCeramico72: CenarioMofoCalculado;
    concreto60: CenarioMofoCalculado;
    blocoCeramico60: CenarioMofoCalculado;
  };
  /** Cenário severo à parte: mínima média mensal (noite fria). */
  noiteFria: {
    concreto72: CenarioMofoCalculado;
    blocoCeramico72: CenarioMofoCalculado;
    concreto60: CenarioMofoCalculado;
  };
}

/**
 * Cálculo simplificado de bolor e condensação para o relatório, usando o limite de 80% UR
 * superficial da ISO 13788:2012.
 * - Base principal: média mensal externa (T_med = (T_min + T_max)/2).
 * - Cenário severo à parte: noite fria (mínima média mensal).
 * - Compara parede de concreto (U = 3,70) e bloco cerâmico (U = 2,40), além de 72% UR vs. 60% UR interna.
 */
export function calcularRiscoCondensacaoRelatorio(
  estacao: EstacaoInmetResumo,
  altitudeLocalM?: number | null,
): RiscoCondensacaoRelatorio {
  const tInt = 20.0;
  const a = 17.625;
  const b = 243.04;
  const umaCasa = (v: number) => Math.round(v * 10) / 10;
  const ajusteAltitudeC = ajusteAltitudeDaEstacao(estacao.altitude, altitudeLocalM);

  const meses = estacao.meses.map((m) => {
    const tMin = umaCasa(m.tempMin + ajusteAltitudeC);
    const tMax = umaCasa(m.tempMax + ajusteAltitudeC);
    const tMed = Number.isFinite(m.tempMedia)
      ? umaCasa(m.tempMedia + ajusteAltitudeC)
      : umaCasa((tMin + tMax) / 2);
    return { ...m, tempMin: tMin, tempMax: tMax, tempMedia: tMed };
  });

  const mesMaisFrio = meses.reduce((acc, m) => (m.tempMedia < acc.tempMedia ? m : acc), meses[0]);

  const avaliar = (uParede: number, urInt: number, usarMinima: boolean): CenarioMofoCalculado => {
    const gammaOrv = Math.log(urInt) + (a * tInt) / (b + tInt);
    const pontoOrvalhoC = (b * gammaOrv) / (a - gammaOrv);
    const gammaMofo = Math.log(urInt / 0.8) + (a * tInt) / (b + tInt);
    const tempCriticaMofoC = (b * gammaMofo) / (a - gammaMofo);
    const rTotalCanto = 1 / uParede - 0.13 + 0.25;

    let mesesRiscoMofo = 0;
    let mesesCondensacao = 0;
    let menorCanto = Infinity;

    for (const m of meses) {
      const tExt = usarMinima ? m.tempMin : m.tempMedia;
      const tCanto = tInt - (0.25 / rTotalCanto) * (tInt - tExt);
      if (tCanto < menorCanto) menorCanto = tCanto;
      if (umaCasa(tCanto) < umaCasa(tempCriticaMofoC)) mesesRiscoMofo += 1;
      if (umaCasa(tCanto) <= umaCasa(pontoOrvalhoC)) mesesCondensacao += 1;
    }

    return {
      mesesRiscoMofo,
      mesesCondensacao,
      tempCantoFrioC: umaCasa(menorCanto),
      pontoOrvalhoC: umaCasa(pontoOrvalhoC),
      tempCriticaMofoC: umaCasa(tempCriticaMofoC),
    };
  };

  const mediaMensal = {
    concreto72: avaliar(3.7, 0.72, false),
    blocoCeramico72: avaliar(2.4, 0.72, false),
    concreto60: avaliar(3.7, 0.6, false),
    blocoCeramico60: avaliar(2.4, 0.6, false),
  };
  const noiteFria = {
    concreto72: avaliar(3.7, 0.72, true),
    blocoCeramico72: avaliar(2.4, 0.72, true),
    concreto60: avaliar(3.7, 0.6, true),
  };

  // Nível recalibrado sobre a média mensal (concreto U=3,70, 72% UR):
  // >= 4 meses ou condensação na média mensal -> alto; 1..3 meses -> moderado; 0 -> baixo.
  const nivel: "alto" | "moderado" | "baixo" =
    mediaMensal.concreto72.mesesCondensacao >= 1 || mediaMensal.concreto72.mesesRiscoMofo >= 4
      ? "alto"
      : mediaMensal.concreto72.mesesRiscoMofo >= 1
        ? "moderado"
        : "baixo";

  return {
    nivel,
    mesMaisFrio,
    ajusteAltitudeC,
    mediaMensal,
    noiteFria,
  };
}

/** Análise sazonal de captação de chuva (cisterna) usando os 12 meses reais da estação INMET */
export function calcularCaptacaoChuva(estacao: EstacaoInmetResumo, areaTelhadoM2: number) {
  const coefEscoamento = 0.8; // telhado cerâmico/metálico padrão NBR 15527
  const eficienciaFiltroDescarte = 0.9; // perdas de filtro e descarte inicial (first flush), alinhado ao Laudo
  const litrosAno = Math.round(
    estacao.chuvaAnualMm * areaTelhadoM2 * coefEscoamento * eficienciaFiltroDescarte,
  );
  const litrosMesMedio = Math.round(litrosAno / 12);

  let mesMaisChuvoso = estacao.meses[0];
  let mesMaisSeco = estacao.meses[0];
  let mesesSecos = 0;

  const medidos = estacao.meses.filter((m) => m.chuvaMm != null);
  if (medidos.length > 0) {
    mesMaisChuvoso = medidos[0];
    mesMaisSeco = medidos[0];
  }
  for (const m of medidos) {
    const mm = m.chuvaMm as number;
    if (mm > (mesMaisChuvoso.chuvaMm ?? -Infinity)) mesMaisChuvoso = m;
    if (mm < (mesMaisSeco.chuvaMm ?? Infinity)) mesMaisSeco = m;
    if (mm < 40) mesesSecos += 1;
  }

  return {
    litrosAno,
    litrosMesMedio,
    mesMaisChuvoso,
    mesMaisSeco,
    mesesSecos,
  };
}

function distanciaHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

/** Localiza a estação INMET (2021–2025) mais próxima de uma coordenada geográfica */
export function encontrarEstacaoMaisProxima(
  lat: number,
  lng: number,
): { estacao: EstacaoInmetResumo; distanciaKm: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || ESTACOES_INMET.length === 0) {
    return null;
  }
  let melhor = ESTACOES_INMET[0];
  let menorDist = Infinity;
  for (const est of ESTACOES_INMET) {
    const d = distanciaHaversineKm(lat, lng, est.latitude, est.longitude);
    if (d < menorDist) {
      menorDist = d;
      melhor = est;
    }
  }
  return { estacao: melhor, distanciaKm: Math.round(menorDist * 10) / 10 };
}

/** Busca município brasileiro normalizado por nome e UF (ex: "Porto Alegre", "RS") */
export function buscarMunicipioPorNomeUf(
  nome?: string | null,
  uf?: string | null,
): MunicipioClima | null {
  const nomeNorm = normalizarTexto(nome ?? "");
  if (!nomeNorm) return null;
  const ufUpper = (uf ?? "").trim().toUpperCase();
  for (const m of MUNICIPIOS_BRASIL) {
    if (ufUpper && m.uf !== ufUpper) continue;
    if (normalizarTexto(m.nome) === nomeNorm) return m;
  }
  return null;
}

/**
 * Resolve a estação INMET de 12 meses e o município correspondente para qualquer
 * endereço analisado (prioriza coordenadas exatas, depois município/UF, depois nome da estação).
 */
export function resolverClimaParaEndereco(params: {
  municipio?: string | null;
  uf?: string | null;
  nomeEstacao?: string | null;
  lat?: number | null;
  lng?: number | null;
}): {
  estacao: EstacaoInmetResumo;
  distanciaKm: number;
  municipioMatch: MunicipioClima | null;
} | null {
  const municipioMatch = buscarMunicipioPorNomeUf(params.municipio, params.uf);

  if (
    typeof params.lat === "number" &&
    typeof params.lng === "number" &&
    Number.isFinite(params.lat) &&
    Number.isFinite(params.lng) &&
    (params.lat !== 0 || params.lng !== 0)
  ) {
    const maisProxima = encontrarEstacaoMaisProxima(params.lat, params.lng);
    if (maisProxima) {
      return {
        estacao: municipioMatch
          ? aplicarClimaDaCidade(maisProxima.estacao, municipioMatch, {
              latitude: params.lat,
              longitude: params.lng,
            })
          : maisProxima.estacao,
        distanciaKm: maisProxima.distanciaKm,
        municipioMatch,
      };
    }
  }

  if (municipioMatch) {
    return {
      estacao: obterEstacaoDoMunicipio(municipioMatch),
      distanciaKm: municipioMatch.distanciaEstacaoKm,
      municipioMatch,
    };
  }

  const nomeEstNorm = normalizarTexto(params.nomeEstacao ?? "");
  if (nomeEstNorm) {
    const porNome = ESTACOES_INMET.find((e) => {
      const en = normalizarTexto(e.nome);
      return en === nomeEstNorm || en.includes(nomeEstNorm) || nomeEstNorm.includes(en);
    });
    if (porNome) {
      return { estacao: porNome, distanciaKm: 0, municipioMatch: null };
    }
  }

  return null;
}

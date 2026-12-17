import zonasDiretrizesRaw from "@/data/clima/zonasDiretrizes.json";
import estacoesNormaisRaw from "@/data/clima/estacoesNormais.json";
import municipiosBrasilRaw from "@/data/clima/municipiosBrasil.json";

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
}

export interface NormalMensal {
  mes: number;
  mesCurto: string;
  mesNome: string;
  tempMedia: number;
  tempMax: number;
  tempMin: number;
  umidadePct: number;
  chuvaMm: number;
  pontoOrvalhoMediaC: number | null;
  pontoOrvalhoAnos: number | null;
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
  chuvaAnualMm: number;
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
  radiacaoMediaWm2: number | null;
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

type RawEstacao = {
  c: string;
  n: string;
  u: string;
  la: number;
  lo: number;
  al: number | null;
  ch: number;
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
  number | null, // radW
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

export const ZONAS_BIOCLIMATICAS: Record<string, ZonaBioclimaticaInfo> = zonasData.zonas;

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

export const ESTACOES_INMET: EstacaoInmetResumo[] = (
  estacoesNormaisRaw as unknown as RawEstacao[]
).map((e) => ({
  codigoWmo: e.c,
  nome: e.n,
  uf: e.u,
  latitude: e.la,
  longitude: e.lo,
  altitude: e.al,
  chuvaAnualMm: e.ch,
  ventosPorPeriodo: (e.w ?? []).map(([setor, frequenciaPct, velocidadeMediaMs, observacoes]) => ({
    setor,
    frequenciaPct,
    velocidadeMediaMs,
    observacoes,
  })),
  meses: e.m.map((m, idx) => ({
    mes: idx + 1,
    mesCurto: MESES_CURTOS[idx],
    mesNome: MESES_NOMES[idx],
    tempMedia: m[0] ?? 0,
    tempMax: m[1] ?? 0,
    tempMin: m[2] ?? 0,
    umidadePct: m[3] ?? 0,
    chuvaMm: m[4] ?? 0,
    pontoOrvalhoMediaC: m[5] ?? null,
    pontoOrvalhoAnos: m[6] ?? null,
  })),
}));

export const MUNICIPIOS_BRASIL: MunicipioClima[] = (
  municipiosBrasilRaw as unknown as RawMunicipioTuple[]
).map((r) => ({
  slug: r[0],
  nome: r[1],
  uf: r[2],
  zonaCodigo: r[3],
  zonaNumero: Number(r[3].slice(0, 1)) || 1,
  isCapital: r[4] === 1,
  latitude: r[5],
  longitude: r[6],
  altitude: r[7],
  tempMediaAnual: r[8],
  umidadeMediaAnual: r[9],
  radiacaoMediaWm2: r[10],
  ventoMedioMs: r[11],
  amplitudeTermicaC: r[12],
  estacaoIdx: r[13],
  distanciaEstacaoKm: r[14],
}));

const MUNICIPIO_POR_SLUG = new Map<string, MunicipioClima>(
  MUNICIPIOS_BRASIL.map((m) => [m.slug, m]),
);

const MUNICIPIO_SEARCH_INDEX = MUNICIPIOS_BRASIL.map((m) => ({
  m,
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

export function obterEstacaoDoMunicipio(m: MunicipioClima): EstacaoInmetResumo {
  return ESTACOES_INMET[m.estacaoIdx] ?? ESTACOES_INMET[0];
}

export function obterZonaDoMunicipio(m: MunicipioClima): ZonaBioclimaticaInfo | null {
  return ZONAS_BIOCLIMATICAS[m.zonaCodigo] ?? null;
}

export function obterDiretrizesDaZona(zonaNumero: number): {
  conforto: DiretrizItem[];
  resiliencia: DiretrizItem[];
} {
  const bucket = zonasData.diretrizes[String(zonaNumero)];
  return {
    conforto: bucket?.conforto_termico ?? [],
    resiliencia: bucket?.estrutural_resiliencia ?? [],
  };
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

  const out: MunicipioClima[] = [];
  for (const entry of MUNICIPIO_SEARCH_INDEX) {
    const m = entry.m;
    if (ufUpper && m.uf !== ufUpper) continue;
    if (zonaUpper && m.zonaCodigo !== zonaUpper) continue;
    if (termoNorm && !entry.norm.includes(termoNorm)) continue;
    out.push(m);
    if (out.length >= limite) break;
  }
  return out;
}

export function listarCidadesDoEstado(
  uf: string,
  excluirSlug: string,
  limite = 12,
): MunicipioClima[] {
  return MUNICIPIOS_BRASIL.filter((m) => m.uf === uf && m.slug !== excluirSlug)
    .sort((a, b) => a.distanciaEstacaoKm - b.distanciaEstacaoKm)
    .slice(0, limite);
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
 */
export function calcularRiscoCondensacao(estacao: EstacaoInmetResumo): {
  nivel: "alto" | "moderado" | "baixo";
  mesesCriticos: number;
  mesesRiscoMofo: number;
  mesMaisFrio: NormalMensal;
  tempCantoFrioC: number;
  pontoOrvalhoC: number;
  tempCriticaMofoC: number;
  margemC: number;
  metodologia: string;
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

  // Parede de concreto maciço sem isolamento (U = 3,70 W/m²·K) com Rsi de canto = 0,25 m²·K/W (ISO 13788)
  const rTotalCanto = 1 / 3.7 - 0.13 + 0.25;

  let mesesCriticos = 0;
  let mesesRiscoMofo = 0;
  let mesMaisFrio = estacao.meses[0];

  for (const m of estacao.meses) {
    if (m.tempMin < mesMaisFrio.tempMin) mesMaisFrio = m;
    const tCanto = tInt - (0.25 / rTotalCanto) * (tInt - m.tempMin);
    if (tCanto <= pontoOrvalhoC + 0.5) {
      mesesCriticos += 1;
    }
    if (tCanto <= tempCriticaMofoC) {
      mesesRiscoMofo += 1;
    }
  }

  const tempCantoFrioC = tInt - (0.25 / rTotalCanto) * (tInt - mesMaisFrio.tempMin);
  const margemC = tempCantoFrioC - pontoOrvalhoC;

  const nivel: "alto" | "moderado" | "baixo" =
    mesesCriticos >= 3 || margemC <= -1.0
      ? "alto"
      : mesesCriticos >= 1 || margemC <= 1.2 || mesMaisFrio.umidadePct >= 82
        ? "moderado"
        : "baixo";

  const metodologia =
    "Ensaio de estresse noturno (dormitório fechado a 20 °C / 72% UR, parede U = 3,70 W/m²K, Rsi = 0,25 m²K/W) · limiar de bolor a 80% UR superficial (ISO 13788:2012) e condensação líquida a 100% UR (Magnus-Tetens).";

  const resumo =
    nivel === "alto"
      ? `Em ${mesMaisFrio.mesNome} (mínima média ${mesMaisFrio.tempMin.toFixed(1).replace(".", ",")} °C), um canto sem isolante pode cair a ~${tempCantoFrioC.toFixed(1).replace(".", ",")} °C — abaixo do limiar de bolor da ISO 13788 (${tempCriticaMofoC.toFixed(1).replace(".", ",")} °C a 80% UR) e do ponto de orvalho (${pontoOrvalhoC.toFixed(1).replace(".", ",")} °C a 100% UR). Exige isolamento térmico em pontes térmicas, atenção à face Sul e controle ativo de umidade.`
      : nivel === "moderado"
        ? `Nos meses mais frios (${mesMaisFrio.mesNome}, mínima média ${mesMaisFrio.tempMin.toFixed(1).replace(".", ",")} °C e UR externa ${Math.round(mesMaisFrio.umidadePct)}%), cantos frios (${tempCantoFrioC.toFixed(1).replace(".", ",")} °C) já cruzam ou tangenciam o limiar de bolor a 80% UR (${tempCriticaMofoC.toFixed(1).replace(".", ",")} °C, ISO 13788) mesmo antes da condensação líquida (${pontoOrvalhoC.toFixed(1).replace(".", ",")} °C).`
        : `Com mínimas amenas (${mesMaisFrio.tempMin.toFixed(1).replace(".", ",")} °C em ${mesMaisFrio.mesNome}), a condensação líquida por parede fria é incomum; o foco preventivo contra bolor (80% UR superficial) deve ser ventilação cruzada para dissipar a umidade elevada do ar (${Math.round(mesMaisFrio.umidadePct)}% UR).`;

  return {
    nivel,
    mesesCriticos,
    mesesRiscoMofo,
    mesMaisFrio,
    tempCantoFrioC: Number(tempCantoFrioC.toFixed(1)),
    pontoOrvalhoC: Number(pontoOrvalhoC.toFixed(1)),
    tempCriticaMofoC: Number(tempCriticaMofoC.toFixed(1)),
    margemC: Number(margemC.toFixed(1)),
    metodologia,
    resumo,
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

  for (const m of estacao.meses) {
    if (m.chuvaMm > mesMaisChuvoso.chuvaMm) mesMaisChuvoso = m;
    if (m.chuvaMm < mesMaisSeco.chuvaMm) mesMaisSeco = m;
    if (m.chuvaMm < 40) mesesSecos += 1;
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
        estacao: maisProxima.estacao,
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

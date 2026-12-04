type Bruto = Record<string, unknown> | null | undefined;

const num = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;

  const limpo = v.trim();
  if (!limpo) return null;

  const match = limpo.match(/-?\d[\d.,]*/);
  if (!match) return null;

  let token = match[0];
  const temPonto = token.includes(".");
  const temVirgula = token.includes(",");

  if (temPonto && temVirgula) {
    token =
      token.lastIndexOf(",") > token.lastIndexOf(".")
        ? token.replace(/\./g, "").replace(",", ".")
        : token.replace(/,/g, "");
  } else if (temVirgula) {
    token = token.replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(token)) {
    token = token.replace(/\./g, "");
  }

  const x = Number(token);
  return Number.isFinite(x) ? x : null;
};

export const formatarNumero = (
  valor: number | string | undefined | null,
  casas: number = 1,
): string => {
  const n = num(valor);
  if (n === null) return "Indisponível";

  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
};

export const formatarMoeda = (valor: number): string =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const PREMISSAS_AGUA = {
  coefEscoamento: 0.8,
  eficienciaFiltroDescarte: 0.9,
  tarifaM3: 8.5,
  moradoresReferencia: 3,
  litrosNaoPotavelPessoaDia: 50,
  areaReferenciaM2: 100,
  chuvaAnualAtipicaMm: 2200,
};

export const PREMISSAS_SOLAR = {
  tarifaKwh: 0.85,
  consumoCasaKwhAno: 3000,
};

const CHAVES_AREA_TELHADO = [
  "areaTelhadoProjecaoM2", "area_telhado_projecao_m2",
  "areaTelhadoM2", "area_telhado_m2",
  "superficieTelhadoM2", "superficie_telhado_m2",
  "telhadoM2", "telhado_m2",
  "areaMeters2", "area_m2",
];

function areaPoligonoXY(poligono: unknown): number | null {
  if (!Array.isArray(poligono) || poligono.length < 3) return null;
  let soma = 0;
  for (let i = 0; i < poligono.length; i++) {
    const atual = poligono[i];
    const prox = poligono[(i + 1) % poligono.length];
    if (!Array.isArray(atual) || !Array.isArray(prox)) return null;
    const x1 = Number(atual[0]);
    const y1 = Number(atual[1]);
    const x2 = Number(prox[0]);
    const y2 = Number(prox[1]);
    if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
    soma += x1 * y2 - x2 * y1;
  }
  const area = Math.abs(soma) / 2;
  return Number.isFinite(area) && area >= 10 ? Math.round(area) : null;
}

export function obterAreaTelhadoReal(
  origem?: Record<string, unknown> | null,
  fallback: number = 100,
): number {
  if (!origem || typeof origem !== "object") return fallback;
  for (const chave of CHAVES_AREA_TELHADO) {
    const v = num(origem[chave]);
    if (v && v > 0) return v;
  }
  return fallback;
}

export function obterAreaTelhadoComOrigem(
  hidrico?: Bruto,
  fotovoltaico?: Bruto,
  sombreamentoReal?: Bruto,
): { areaM2: number; origem: "medida" | "referencia" } {
  const wholeRoofStats =
    fotovoltaico && typeof fotovoltaico === "object"
      ? ((fotovoltaico.wholeRoofStats ??
          (fotovoltaico.solarPotential as Record<string, unknown> | undefined)
            ?.wholeRoofStats) as Bruto)
      : null;

  const segmentoUsado =
    sombreamentoReal && typeof sombreamentoReal === "object"
      ? (sombreamentoReal.segmento_usado as Bruto)
      : null;

  for (const fonte of [hidrico, fotovoltaico, wholeRoofStats, sombreamentoReal, segmentoUsado]) {
    if (!fonte || typeof fonte !== "object") continue;
    for (const chave of CHAVES_AREA_TELHADO) {
      const v = num(fonte[chave]);
      if (v && v > 0) return { areaM2: v, origem: "medida" };
    }
  }

  const mapa =
    sombreamentoReal && typeof sombreamentoReal === "object"
      ? (sombreamentoReal.mapa as Record<string, unknown> | undefined)
      : undefined;
  const areaDsm = areaPoligonoXY(mapa?.poligonoXY);
  if (areaDsm && areaDsm > 0) {
    return { areaM2: areaDsm, origem: "medida" };
  }

  return { areaM2: PREMISSAS_AGUA.areaReferenciaM2, origem: "referencia" };
}

export function calcularEconomiaAgua(
  precipitacaoMmAno: number | string | null | undefined,
  areaTelhadoRefM2: number = 100,
  opcoes?: { moradores?: number; demandaNaoPotavelM3Ano?: number },
) {
  const chuva = num(precipitacaoMmAno);
  const area = num(areaTelhadoRefM2);
  if (!chuva || chuva <= 0 || !area || area <= 0) return null;

  const P = PREMISSAS_AGUA;
  const volumeCaptavelM3Ano =
    (chuva * area * P.coefEscoamento * P.eficienciaFiltroDescarte) / 1000;

  const moradores = opcoes?.moradores ?? P.moradoresReferencia;
  const demandaNaoPotavelM3Ano =
    opcoes?.demandaNaoPotavelM3Ano ??
    (moradores * P.litrosNaoPotavelPessoaDia * 365) / 1000;

  const m3Ano = Math.min(volumeCaptavelM3Ano, demandaNaoPotavelM3Ano);
  const limitadoPelaDemanda = volumeCaptavelM3Ano > demandaNaoPotavelM3Ano;
  const coberturaDemandaPct = Math.round(
    Math.min(volumeCaptavelM3Ano / demandaNaoPotavelM3Ano, 1) * 100,
  );

  return {
    litrosAno: m3Ano * 1000,
    m3Ano,
    volumeCaptavelM3Ano,
    demandaNaoPotavelM3Ano,
    limitadoPelaDemanda,
    coberturaDemandaPct,
    economiaAnualEstimada: m3Ano * P.tarifaM3,
    alertaChuva:
      chuva > P.chuvaAnualAtipicaMm
        ? `Chuva anual de ${formatarNumero(chuva, 0)} mm está acima do esperado para a região; revise a série da estação.`
        : null,
    premissas: [
      `Chuva ${formatarNumero(chuva, 0)} mm/ano`,
      `Telhado ${formatarNumero(area, 0)} m² (projeção horizontal)`,
      `Escoamento ${formatarNumero(P.coefEscoamento, 2)} · filtro/descarte ${formatarNumero(P.eficienciaFiltroDescarte, 2)}`,
      `Demanda não potável ${formatarNumero(demandaNaoPotavelM3Ano, 0)} m³/ano (${moradores} moradores × ${P.litrosNaoPotavelPessoaDia} L/dia)`,
      `Tarifa ${formatarMoeda(P.tarifaM3)}/m³`,
    ],
    textoImpacto: limitadoPelaDemanda
      ? "O telhado capta mais do que a casa usa em descarga, limpeza e rega; o excedente transborda da cisterna."
      : `A captação cobre cerca de ${coberturaDemandaPct}% do uso não potável estimado.`,
  };
}

export function normalizarPotencialFotovoltaico(
  potencial?: Record<string, unknown> | null,
) {
  if (!potencial || typeof potencial !== "object") return null;
  const raw =
    potencial.solarPotential && typeof potencial.solarPotential === "object"
      ? (potencial.solarPotential as Record<string, unknown>)
      : potencial;

  const configs = Array.isArray(raw.solarPanelConfigs)
    ? (raw.solarPanelConfigs as Array<Record<string, unknown>>)
    : [];
  const melhorConfig = configs.length > 0 ? configs[configs.length - 1] : null;

  const geracaoAnualInformada = num(
    raw.geracaoAnualMaximaKwh ??
      raw.geracao_anual_maxima_kwh ??
      raw.geracaoAnualKwh ??
      raw.geracao_anual_kwh,
  );
  const geracaoAnualDc = num(
    raw.yearlyEnergyDcKwh ?? melhorConfig?.yearlyEnergyDcKwh,
  );
  const geracaoAnual = geracaoAnualInformada ?? geracaoAnualDc;
  if (!geracaoAnual || geracaoAnual <= 0) return null;

  const baseInformada = String(
    raw.baseEnergiaKwh ?? raw.base_energia_kwh ?? raw.energyOutputBasis ?? "",
  ).toUpperCase();
  const baseEnergiaKwh = /\b(DC|CC)\b/.test(baseInformada)
    ? "DC"
    : /\bAC\b/.test(baseInformada)
      ? "AC"
      : geracaoAnualDc != null && geracaoAnualInformada == null
        ? "DC"
        : null;

  return {
    maxPaineis:
      num(
        raw.maxPaineis ??
          raw.max_paineis ??
          raw.maxArrayPanelsCount ??
          melhorConfig?.panelsCount,
      ) ?? 0,
    areaDisponivelM2:
      num(
        raw.areaDisponivelM2 ??
          raw.area_disponivel_m2 ??
          raw.maxArrayAreaMeters2,
      ) ?? 0,
    geracaoAnualMaximaKwh: geracaoAnual,
    baseEnergiaKwh,
    geracaoMensalMediaKwh:
      num(raw.geracaoMensalMediaKwh ?? raw.geracao_mensal_media_kwh) ??
      geracaoAnual / 12,
    potenciaInstaladaKwp: num(
      raw.potenciaInstaladaKwp ?? raw.potencia_instalada_kwp,
    ),
    rendimentoEspecificoKwhKwp: num(
      raw.rendimentoEspecificoKwhKwp ?? raw.rendimento_especifico_kwh_kwp,
    ),
    escopo: typeof raw.escopo === "string" ? raw.escopo : null,
    alerta: typeof raw.alerta === "string" ? raw.alerta : null,
  };
}

export function calcularEconomiaSolar(
  geracaoKwhAno: number | string,
  consumoAnualKwh?: number | null,
) {
  const geracao = num(geracaoKwhAno);
  if (!geracao || geracao <= 0) return null;

  const S = PREMISSAS_SOLAR;
  const aproveitada =
    consumoAnualKwh && consumoAnualKwh > 0
      ? Math.min(geracao, consumoAnualKwh)
      : geracao;
  const economiaAnualEstimada = aproveitada * S.tarifaKwh;
  const economiaMensalEstimada = economiaAnualEstimada / 12;
  const casasAbastecidasAno = geracao / S.consumoCasaKwhAno;

  return {
    economiaAnualEstimada,
    economiaMensalEstimada,
    premissas: [
      `Tarifa de referência: ${formatarMoeda(S.tarifaKwh)}/kWh`,
      consumoAnualKwh
        ? `Limitada ao consumo de ${formatarNumero(consumoAnualKwh, 0)} kWh/ano`
        : "Sem consumo informado; projeção considera a geração estimada",
    ],
    textoImpacto: `Geração fotovoltaica estimada de ${formatarNumero(geracao, 0)} kWh/ano, com projeção econômica de ${formatarMoeda(economiaMensalEstimada)}/mês. A economia real depende do consumo, da tarifa e das regras de compensação.`,
  };
}

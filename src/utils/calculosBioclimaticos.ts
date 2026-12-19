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
  fatorDcParaAc: 0.85, // Perdas inversor, cabeamento, temperatura e sujeira (Google Solar entrega DC)
  fatorAproveitamentoLei14300: 0.85, // Desconto médio Fio B / custo de disponibilidade (Lei 14.300)
  consumoCasaKwhAno: 4800, // Referência residencial típica: 400 kWh/mês
  potenciaPainelReferenciaKw: 0.4, // Painel padrão 400 Wp da Google Solar API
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
  const geracaoAnualBruta = geracaoAnualInformada ?? geracaoAnualDc;
  if (!geracaoAnualBruta || geracaoAnualBruta <= 0) return null;

  const baseInformada = String(
    raw.baseEnergiaKwh ?? raw.base_energia_kwh ?? raw.energyOutputBasis ?? "",
  ).toUpperCase();
  const baseOriginal = /\b(DC|CC)\b/.test(baseInformada)
    ? "DC"
    : /\bAC\b/.test(baseInformada)
      ? "AC"
      : geracaoAnualDc != null
        ? "DC"
        : "DC"; // Google Solar API entrega DC por padrão quando não convertido explicitamente para AC

  const fatorConversao = baseOriginal === "AC" ? 1 : PREMISSAS_SOLAR.fatorDcParaAc;
  const geracaoAnualAc = Math.round(geracaoAnualBruta * fatorConversao);

  const maxPaineis =
    num(
      raw.maxPaineis ??
        raw.max_paineis ??
        raw.maxArrayPanelsCount ??
        melhorConfig?.panelsCount,
    ) ?? 0;

  const potenciaInformada = num(
    raw.potenciaInstaladaKwp ?? raw.potencia_instalada_kwp,
  );
  const potenciaInstaladaKwp =
    potenciaInformada ??
    (maxPaineis > 0
      ? Number((maxPaineis * PREMISSAS_SOLAR.potenciaPainelReferenciaKw).toFixed(1))
      : null);

  const rendimentoEspecificoKwhKwp =
    num(raw.rendimentoEspecificoKwhKwp ?? raw.rendimento_especifico_kwh_kwp) ??
    (potenciaInstaladaKwp && potenciaInstaladaKwp > 0
      ? Math.round(geracaoAnualAc / potenciaInstaladaKwp)
      : null);

  const alertas: string[] = [];
  if (typeof raw.alerta === "string" && raw.alerta.trim()) {
    alertas.push(raw.alerta.trim());
  }
  if (
    rendimentoEspecificoKwhKwp != null &&
    (rendimentoEspecificoKwhKwp < 900 || rendimentoEspecificoKwhKwp > 1950)
  ) {
    alertas.push(
      `Rendimento específico estimado (${rendimentoEspecificoKwhKwp} kWh AC/kWp·ano) fora da faixa típica brasileira (1.150–1.750); valide sombreamento e potência dos módulos.`,
    );
  }

  return {
    maxPaineis,
    areaDisponivelM2:
      num(
        raw.areaDisponivelM2 ??
          raw.area_disponivel_m2 ??
          raw.maxArrayAreaMeters2,
      ) ?? 0,
    geracaoAnualMaximaKwh: geracaoAnualAc,
    geracaoAnualBrutaDcKwh: baseOriginal === "DC" ? Math.round(geracaoAnualBruta) : null,
    baseEnergiaKwh: "AC" as const,
    baseOriginalFonte: baseOriginal,
    fatorDcParaAcAplicado: fatorConversao,
    geracaoMensalMediaKwh: geracaoAnualAc / 12,
    potenciaInstaladaKwp,
    rendimentoEspecificoKwhKwp,
    escopo: typeof raw.escopo === "string" ? raw.escopo : "Cobertura total da edificação",
    alerta: alertas.length > 0 ? alertas.join(" ") : null,
  };
}

export function calcularEconomiaSolar(
  geracaoKwhAcAno: number | string,
  consumoAnualKwh?: number | null,
) {
  const geracaoAc = num(geracaoKwhAcAno);
  if (!geracaoAc || geracaoAc <= 0) return null;

  const S = PREMISSAS_SOLAR;
  const consumoRef =
    consumoAnualKwh && consumoAnualKwh > 0
      ? consumoAnualKwh
      : S.consumoCasaKwhAno;
  const limitadoPeloConsumo = geracaoAc > consumoRef;
  const aproveitada = Math.min(geracaoAc, consumoRef);
  const tarifaLiquida = S.tarifaKwh * S.fatorAproveitamentoLei14300;
  const economiaAnualEstimada = aproveitada * tarifaLiquida;
  const economiaMensalEstimada = economiaAnualEstimada / 12;
  const casasAbastecidasAno = geracaoAc / S.consumoCasaKwhAno;

  return {
    economiaAnualEstimada,
    economiaMensalEstimada,
    aproveitadaKwhAno: aproveitada,
    consumoReferenciaKwhAno: consumoRef,
    limitadoPeloConsumo,
    casasAbastecidasAno,
    premissas: [
      `Base líquida AC (PR ${Math.round(S.fatorDcParaAc * 100)}%)`,
      `Tarifa ${formatarMoeda(S.tarifaKwh)}/kWh · aproveitamento ${Math.round(S.fatorAproveitamentoLei14300 * 100)}% (Lei 14.300/Fio B)`,
      limitadoPeloConsumo
        ? `Limitada ao consumo residencial de referência (${formatarNumero(consumoRef / 12, 0)} kWh/mês)`
        : `Atende ~${Math.round((geracaoAc / consumoRef) * 100)}% do consumo de referência (${formatarNumero(consumoRef / 12, 0)} kWh/mês)`,
    ],
    textoImpacto: limitadoPeloConsumo
      ? `A cobertura total comporta até ${formatarNumero(geracaoAc, 0)} kWh AC/ano (~${formatarNumero(casasAbastecidasAno, 1)} residências de ${formatarNumero(consumoRef / 12, 0)} kWh/mês). Para uma unidade residencial típica, a economia realista estimada é de ${formatarMoeda(economiaMensalEstimada)}/mês (já considerando perdas AC e Fio B da Lei 14.300).`
      : `Geração estimada de ${formatarNumero(geracaoAc, 0)} kWh AC/ano (~${formatarNumero(geracaoAc / 12, 0)} kWh/mês), com economia realista estimada de ${formatarMoeda(economiaMensalEstimada)}/mês (já considerando perdas AC e Fio B da Lei 14.300).`,
  };
}

/**
 * Telhado de uso coletivo (condomínio). Nesses casos a economia de energia e de água da
 * cobertura não pertence à unidade analisada e não deve ser prometida ao morador.
 * Sem tipo "Casa" informado, do 3º andar em diante é tratado como unidade em prédio.
 */
export const telhadoEhCompartilhado = (
  tipoImovel: string | null | undefined,
  andar: number | string | null | undefined,
): boolean => {
  if (tipoImovel === "Apartamento") return true;
  if (tipoImovel === "Casa") return false;
  return Number(andar) >= 3;
};

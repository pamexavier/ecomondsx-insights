export type OrientacaoKey = "N" | "S" | "L" | "O";
export type EnvoltoriaKey = "concreto" | "ceramica" | "termica";
export type CorTintaKey = "branca" | "terracota" | "grafite";
export type TipoComodoKey = "sala" | "quarto" | "escritorio" | "banheiro";
export type PosicaoJanelaKey = "centro" | "altas" | "baixas" | "distribuidas";
export type TipoVidroKey = "comum" | "controle" | "insulado" | "lowE";
export type FonteVocKey = "tinta" | "movel" | "limpeza";

export interface ValorReferencia<T = number> {
  valor: T;
  unidade?: string;
  fonte: string;
  status: string;
}

export const TIPOS_COMODO: Record<
  TipoComodoKey,
  {
    nome: string;
    subtitulo: string;
    comprimentoPadraoM: number;
    larguraPadraoM: number;
    peDireitoPadraoM: number;
    percentualVidroPadrao: number;
    quantidadeJanelasPadrao: number;
    posicaoJanelasPadrao: PosicaoJanelaKey;
    ocupantesPadrao: number;
    ganhosInternosPadraoWm2: number;
    renovacoesArPadraoAch: number;
    horasOperacaoPadrao: number;
    notaTecnica: string;
  }
> = {
  sala: {
    nome: "Sala de Estar",
    subtitulo: "Permanência prolongada · convívio",
    comprimentoPadraoM: 4.5,
    larguraPadraoM: 6.0,
    peDireitoPadraoM: 2.8,
    percentualVidroPadrao: 30,
    quantidadeJanelasPadrao: 2,
    posicaoJanelasPadrao: "centro",
    ocupantesPadrao: 3,
    ganhosInternosPadraoWm2: 12,
    renovacoesArPadraoAch: 0.8,
    horasOperacaoPadrao: 8,
    notaTecnica:
      "Referência residencial: aberturas médias/amplas, 3 ocupantes e iluminação/TV (12 W/m²).",
  },
  quarto: {
    nome: "Dormitório",
    subtitulo: "Permanência prolongada · descanso",
    comprimentoPadraoM: 3.2,
    larguraPadraoM: 4.0,
    peDireitoPadraoM: 2.7,
    percentualVidroPadrao: 25,
    quantidadeJanelasPadrao: 1,
    posicaoJanelasPadrao: "centro",
    ocupantesPadrao: 2,
    ganhosInternosPadraoWm2: 8,
    renovacoesArPadraoAch: 0.6,
    horasOperacaoPadrao: 8,
    notaTecnica:
      "Referência residencial: abertura moderada, 2 ocupantes e baixa carga de equipamentos (8 W/m²).",
  },
  escritorio: {
    nome: "Escritório / Studio",
    subtitulo: "Atividade cognitiva · equipamentos",
    comprimentoPadraoM: 3.5,
    larguraPadraoM: 4.5,
    peDireitoPadraoM: 2.8,
    percentualVidroPadrao: 35,
    quantidadeJanelasPadrao: 2,
    posicaoJanelasPadrao: "distribuidas",
    ocupantesPadrao: 2,
    ganhosInternosPadraoWm2: 18,
    renovacoesArPadraoAch: 1.0,
    horasOperacaoPadrao: 9,
    notaTecnica:
      "Referência de trabalho: maior densidade de carga interna por computadores e iluminação (18 W/m²).",
  },
  banheiro: {
    nome: "Banheiro",
    subtitulo: "Permanência transitória · janelas altas",
    comprimentoPadraoM: 2.0,
    larguraPadraoM: 2.6,
    peDireitoPadraoM: 2.6,
    percentualVidroPadrao: 12,
    quantidadeJanelasPadrao: 1,
    posicaoJanelasPadrao: "altas",
    ocupantesPadrao: 1,
    ganhosInternosPadraoWm2: 6,
    renovacoesArPadraoAch: 2.0,
    horasOperacaoPadrao: 2,
    notaTecnica:
      "Referência sanitária: abertura alta reduzida (maxim-ar) e maior taxa de renovação de ar (2,0 ACH).",
  },
};

export const VIDROS: Record<
  TipoVidroKey,
  {
    nome: string;
    u: number;
    fs: number;
    tv: number;
    fonte: string;
    status: string;
  }
> = {
  comum: {
    nome: "Vidro monolítico incolor 6 mm",
    u: 5.7,
    fs: 0.85,
    tv: 0.88,
    fonte: "Vidro float incolor 6 mm · normas EN 410 / EN 673 (Cebrace / Saint-Gobain)",
    status: "validado — ficha técnica EN 410 / EN 673",
  },
  controle: {
    nome: "Vidro laminado de controle solar",
    u: 5.6,
    fs: 0.43,
    tv: 0.47,
    fonte:
      "Cebrace Cool Lite KNT 155 laminado 4+4 · tabela técnica Cebrace, o mesmo do comparador de materiais (sem câmara de ar, U permanece ~5,6 W/m²K)",
    status: "validado — tabela técnica do fabricante",
  },
  insulado: {
    nome: "Vidro duplo insulado incolor",
    u: 2.8,
    fs: 0.75,
    tv: 0.78,
    fonte:
      "Insulado duplo incolor 6+12(ar)+6 mm · EN 410 / EN 673 (câmara de ar reduz U pela metade, mas mantém FS elevado)",
    status: "validado — ficha técnica EN 410 / EN 673",
  },
  lowE: {
    nome: "Vidro duplo insulado Low-E seletivo",
    u: 1.0,
    fs: 0.34,
    tv: 0.61,
    fonte:
      "Saint-Gobain / Cebrace Cool-Lite SKN 165 insulado com gás argônio (com ar: U ≈ 1,4–1,6) · EN 410 / EN 673 · seletividade Tv/FS ≈ 1,80",
    status: "validado — ficha técnica EN 410 / EN 673",
  },
};

export const CONSTANTES_AR = {
  co2ExternoPpm: {
    valor: 420,
    unidade: "ppm",
    fonte: "Concentração atmosférica global média recente (~420+ ppm · NOAA Global Monitoring Laboratory)",
    status: "validado — referência atmosférica",
  } satisfies ValorReferencia,
  geracaoCo2PorPessoaLh: {
    valor: 18,
    unidade: "L/h",
    fonte:
      "Adulto em atividade sedentária ~1,2 met (faixa 10–19 L/h; sono ~11–13 L/h) · Persily & de Jonge (2017), Indoor Air, DOI: 10.1111/ina.12383",
    status: "validado — Persily & de Jonge (2017)",
  } satisfies ValorReferencia,
  /**
   * Nota normativa: a ANVISA RE nº 09/2003 (teto fixo 1.000 ppm) foi revogada pela RDC nº 886/2024.
   * Vigente no Brasil: ABNT NBR 17037:2023 (ΔCO₂ ≤ 700 ppm acima do ar externo → ~1.120 ppm para C_ext = 420 ppm).
   * Referência internacional de bem-estar/cognição: WELL v1 (800 ppm), WELL v2 A06 (900 ppm = 1 ponto, 750 ppm = 2 pontos; IWBI, Letter of Assurance Q3-Q4 2024) e Allen et al. (2016), EHP, DOI: 10.1289/ehp.1510037.
   */
  faixasDidaticasCo2Ppm: {
    valor: { atencao: 800, alerta: 1120 },
    unidade: "ppm",
    fonte:
      "800 ppm: meta do WELL v1 (o WELL v2, item A06, usa 900 e 750 ppm) e cognição (Allen et al., 2016) · 1.120 ppm: limite Δ ≤ 700 ppm acima de 420 ppm externos (ABNT NBR 17037:2023)",
    status: "validado — ABNT NBR 17037:2023 & WELL v1",
  } satisfies ValorReferencia<{ atencao: number; alerta: number }>,
  atalhosAch: [
    { rotulo: "Cenário baixo · 0,6", ach: 0.6 },
    { rotulo: "Exemplo · 2,0", ach: 2.0 },
    { rotulo: "Exemplo · 5,0", ach: 5.0 },
  ],
} as const;

/**
 * Modelo de decaimento de 1ª ordem E(t) = E₀ · e^(-k·t) (EPA Indoor Air Branch — Sparks, Guo, Tichenor / ASTM D5116).
 * Mantido como índice relativo comparativo da fase inicial evaporativa; materiais porosos e painéis de madeira
 * apresentam cauda longa difusiva (modelos duplo-exponenciais podem estender emissões por semanas/meses).
 */
export const FONTES_VOC: Record<
  FonteVocKey,
  {
    nome: string;
    descricao: string;
    kDecaimentoHora: ValorReferencia;
    fatorEmissaoRelativo: ValorReferencia;
  }
> = {
  tinta: {
    nome: "Tinta ou verniz recém-aplicado",
    descricao: "Pico inicial evaporativo mais acentuado durante a secagem, seguido de cauda difusiva lenta.",
    kDecaimentoHora: {
      valor: 0.18,
      unidade: "1/h",
      fonte: "Modelo de 1ª ordem — fase evaporativa inicial (EPA Indoor Air Branch / ASTM D5116)",
      status: "esquemático calibrado — modelo EPA 1ª ordem",
    },
    fatorEmissaoRelativo: {
      valor: 1.0,
      fonte: "Escala relativa normalizada pelo pico da fonte (ACH 0,5 · nível 3 = 100)",
      status: "índice relativo adimensional",
    },
  },
  movel: {
    nome: "Móvel novo (painéis / adesivos)",
    descricao: "Emissão contínua controlada por difusão interna, mais lenta e persistente ao longo de dias ou semanas.",
    kDecaimentoHora: {
      valor: 0.04,
      unidade: "1/h",
      fonte: "Modelo de 1ª ordem — liberação lenta por difusão (EPA / Sparks, Guo & Tichenor)",
      status: "esquemático calibrado — modelo EPA 1ª ordem",
    },
    fatorEmissaoRelativo: {
      valor: 0.65,
      fonte: "Escala relativa proporcional à referência (índice comparativo de diluição)",
      status: "índice relativo adimensional",
    },
  },
  limpeza: {
    nome: "Produtos de limpeza / aerossóis",
    descricao: "Volatilização rápida durante a aplicação com decaimento curto e forte resposta à ventilação.",
    kDecaimentoHora: {
      valor: 0.45,
      unidade: "1/h",
      fonte: "Modelo de 1ª ordem — volatilização rápida de compostos leves (EPA Indoor Air Branch)",
      status: "esquemático calibrado — modelo EPA 1ª ordem",
    },
    fatorEmissaoRelativo: {
      valor: 0.85,
      fonte: "Escala relativa proporcional à referência (índice comparativo de diluição)",
      status: "índice relativo adimensional",
    },
  },
};

export const CONSTANTES_LUZ = {
  anguloCeuPadraoGraus: {
    valor: 90,
    unidade: "graus",
    fonte: "Limite físico máximo de céu visível para abertura vertical desobstruída (Lynes, 1979 / BS 8206-2)",
    status: "validado — Lynes (1979) / BS 8206-2",
  } satisfies ValorReferencia,
  refletanciaMediaInterna: {
    valor: 0.5,
    unidade: "adim.",
    fonte: "Refletância média ponderada típica de interiores claros (BRE / BS 8206-2)",
    status: "validado — BRE / BS 8206-2",
  } satisfies ValorReferencia,
  fatorManutencaoEsquadria: {
    valor: 0.8,
    unidade: "adim.",
    fonte:
      "Fator de correção para manutenção/sujeira e incidência difusa sobre área líquida de vidro (BS 8206-2 / BRE; para vão bruto com caixilho espesso considerar ~0,65–0,70)",
    status: "validado — BS 8206-2 / BRE",
  } satisfies ValorReferencia,
  iluminanciaExternaCeuEncobertoLux: {
    valor: 10000,
    unidade: "lux",
    fonte: "Iluminância externa de referência sob céu encoberto padrão CIE / BRE",
    status: "validado — CIE / BRE",
  } satisfies ValorReferencia,
  multiplicadorProfundidadeLuzUtil: {
    valor: { min: 2.0, max: 2.5 },
    unidade: "× H_verga",
    fonte: "Regra prática geométrica de penetração lateral de luz natural (CIBSE LG10 / IES)",
    status: "validado — CIBSE LG10 / IES",
  } satisfies ValorReferencia<{ min: number; max: number }>,
  faixasDidaticasLuzNaturalLux: {
    valor: { basico: 60, intermediario: 90, elevado: 120 },
    unidade: "lux",
    fonte:
      "ABNT NBR 15575-1 (Anexo E): salas, dormitórios e cozinhas (Mín. 60 / Int. 90 / Sup. 120 lux no centro a 0,75 m; para banheiros/circulação: Int. 30 / Sup. 45 lux)",
    status: "validado — ABNT NBR 15575-1 (Anexo E)",
  } satisfies ValorReferencia<{ basico: number; intermediario: number; elevado: number }>,
  faixasDidaticasTarefaLux: {
    valor: { geral: 300, leituraDetalhe: 500 },
    unidade: "lux",
    fonte:
      "ABNT NBR ISO/CIE 8995-1 (ambientes de trabalho — 300 lux recepção/apoio · 500 lux leitura/escrita/Home Office, UGR ≤ 19, Ra ≥ 80; salas/quartos residenciais operam tipicamente em 100–200 lux geral)",
    status: "validado — ABNT NBR ISO/CIE 8995-1",
  } satisfies ValorReferencia<{ geral: number; leituraDetalhe: number }>,
  circadianoWellL03: {
    valor: { melanopicEdiDiurno: 250, emlDiurno: 275 },
    unidade: "melanopic EDI / EML",
    fonte:
      "WELL Building Standard v2 · Feature L03 (Circadian Lighting Design — meta diurna no plano vertical na altura dos olhos)",
    status: "validado — WELL v2 (L03)",
  } satisfies ValorReferencia<{ melanopicEdiDiurno: number; emlDiurno: number }>,
  fatorUtilizacaoLumens: {
    valor: 0.5,
    unidade: "UF",
    fonte: "Método dos lúmens simplificado (IES / CIE — valor típico intermediário de recinto)",
    status: "referência típica — IES / CIE",
  } satisfies ValorReferencia,
  fatorManutencaoLumens: {
    valor: 0.8,
    unidade: "MF",
    fonte: "Fator de manutenção típico para ambiente interno limpo com luminária LED (CIE 97 / NBR ISO/CIE 8995-1)",
    status: "validado — CIE 97 / NBR 8995-1",
  } satisfies ValorReferencia,
  eficaciaLedPadraoLmW: {
    valor: 100,
    unidade: "lm/W",
    fonte: "Eficácia luminosa nominal típica de luminária LED arquitetural/comercial de bom IRC (Ra ≥ 80–90)",
    status: "referência de mercado — LED Ra ≥ 80",
  } satisfies ValorReferencia,
  parcelaEquipamentosPadraoPorComodoWm2: {
    valor: {
      sala: 6,
      quarto: 2,
      escritorio: 10,
      banheiro: 0,
    },
    unidade: "W/m²",
    fonte:
      "Densidade estimada apenas de equipamentos (sem iluminação), compatível com faixas referenciais de ASHRAE 90.1 / INI-R e INI-C",
    status: "referência típica — ASHRAE / INI",
  } satisfies ValorReferencia<Record<TipoComodoKey, number>>,
} as const;

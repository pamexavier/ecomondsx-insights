import type { ResumoWellnessParecer } from "@/components/laudo/PaginaWellnessInterno";
import { formatarMoeda, formatarNumero } from "@/utils/calculosBioclimaticos";

export type GrupoFachada = "norte" | "leste" | "sul" | "oeste";

/** Grupo de recomendação pelo ângulo, não pelo nome: "nordeste" não contém "norte" nem "leste". */
export function grupoFachada(azimute: number): GrupoFachada {
  const az = ((azimute % 360) + 360) % 360;
  if (az >= 330 || az < 30) return "norte";
  if (az < 150) return "leste";
  if (az <= 210) return "sul";
  return "oeste";
}

export const PERFIL_FACHADA: Record<
  GrupoFachada,
  {
    resumo: [titulo: string, destaque: string, texto: string][];
    perfil: string;
    ideais: string[];
    motivoIdeais: string;
    ressalva: string[];
    motivoRessalva: string;
    evitar: string[];
    motivoEvitar: string;
  }
> = {
  norte: {
    resumo: [
      ["Sol", "Sazonal", "Insolação direta varia ao longo do ano conforme altura solar e entorno."],
      ["Ambientes", "Sala e quartos", "Sala de estar, living, varanda e dormitórios."],
      ["Proteção", "Brise horizontal", "Brise horizontal fixo ou beiral dimensionado."],
    ],
    perfil: "Fachada voltada ao quadrante norte; conferir duração real nos horários calculados.",
    ideais: ["Sala de estar e jantar", "Varanda gourmet ou living", "Dormitórios principais"],
    motivoIdeais: "Permite aproveitar sol de inverno nos ambientes de longa permanência, conforme o entorno.",
    ressalva: ["Home office ou escritório", "Cozinha integrada"],
    motivoRessalva: "Exige controle solar (brise ou cortina tela solar) nos horários de incidência direta sobre telas.",
    evitar: ["Despensa de alimentos", "Adega climatizada na parede externa"],
    motivoEvitar: "O ganho térmico solar nos períodos de insolação direta aumenta a demanda de refrigeração.",
  },
  leste: {
    resumo: [
      ["Sol", "Nascente", "Incidência solar predominante conforme os horários calculados."],
      ["Ambientes", "Quartos", "Dormitórios, suíte master e copa."],
      ["Proteção", "Brise móvel", "Veneziana integrada, cortina tela solar ou brise móvel."],
    ],
    perfil: "Fachada voltada ao quadrante leste; conferir início e fim reais do sol na tabela mensal.",
    ideais: ["Suíte master e quartos", "Quartos infantis", "Copa ou café da manhã"],
    motivoIdeais:
      "Recebe sol direto nos horários calculados, útil para iluminação natural e secagem de ambientes ventilados.",
    ressalva: ["Home office", "Sala de TV"],
    motivoRessalva: "Controlar o ofuscamento direto nos horários em que o sol incide na janela.",
    evitar: ["Ambientes que dependam de sol direto no fim da tarde"],
    motivoEvitar: "A incidência direta se concentra nos horários calculados, sem sol no fim da tarde.",
  },
  oeste: {
    resumo: [
      ["Sol", "Poente", "Incidência solar à tarde, com maior carga térmica nos horários calculados."],
      ["Ambientes", "Serviço", "Áreas de serviço, circulação, banheiros ou sala com brise."],
      ["Proteção", "Brise vertical", "Brise vertical móvel ou vidro de controle solar."],
    ],
    perfil: "Fachada voltada ao quadrante oeste; conferir horários reais de sol direto na tabela mensal.",
    ideais: ["Lavanderia e área de serviço", "Banheiros e closet", "Escadas e circulação"],
    motivoIdeais: "Concentra o ganho de calor nos horários de sol da tarde fora dos dormitórios.",
    ressalva: ["Sala de estar", "Varanda social"],
    motivoRessalva:
      "Viável desde que protegida por brises verticais móveis, árvores ou vidro de controle solar nos horários de sol.",
    evitar: ["Dormitórios sem proteção externa", "Home office colado à janela sem cortina/brise"],
    motivoEvitar: "Sol baixo nos horários calculados aumenta o ganho de calor e o ofuscamento.",
  },
  sul: {
    resumo: [
      ["Sol", "Luz difusa", "Predomínio de luz difusa, com eventual sol direto apenas nos meses calculados."],
      ["Ambientes", "Trabalho", "Home office ou estúdio, cozinha, closet e lavabo."],
      ["Proteção", "Controle térmico", "Boa vedação nas esquadrias e controle de umidade interna."],
    ],
    perfil:
      "Fachada voltada ao quadrante sul; conferir nos meses calculados se há entrada de sol direto no verão.",
    ideais: ["Home office ou estúdio de criação", "Cozinha e área técnica", "Closet, banheiros e lavabo"],
    motivoIdeais:
      "Menor carga térmica ao longo do ano, com luz difusa na maior parte do tempo.",
    ressalva: ["Sala de estar", "Dormitórios"],
    motivoRessalva:
      "Em climas frios (Zonas 1 a 3), exige atenção à perda de calor no inverno e controle da umidade interna.",
    evitar: ["Quartos de bebês ou idosos sem aquecimento ou bom desempenho térmico"],
    motivoEvitar: "Baixo ou nulo ganho de calor solar direto nos meses de inverno.",
  },
};

export interface IntervaloResumoLaudo {
  inicioMin: number;
  fimMin: number;
  inicioTexto: string;
  fimTexto: string;
}

export interface EstacaoResumoLaudo {
  chave: string;
  nome: string;
  duracaoHoras: number;
  intervalos: IntervaloResumoLaudo[];
}

export type PeriodoSol =
  | "dois_periodos"
  | "manha_fim_tarde"
  | "manha_meio_tarde"
  | "manha_comeco_tarde"
  | "manha"
  | "tarde";

export const MANCHETE_PERIODO_SOL: Record<PeriodoSol, string> = {
  dois_periodos: "Sol direto em dois períodos do dia",
  manha_fim_tarde: "Sol direto da manhã ao fim da tarde",
  manha_meio_tarde: "Sol direto da manhã até o meio da tarde",
  manha_comeco_tarde: "Sol direto da manhã ao começo da tarde",
  manha: "Sol direto pela manhã",
  tarde: "Sol direto à tarde",
};

/** Classificação única do período de sol, usada na manchete, no bloco "Sol" e nos textos por cômodo. */
export function classificarPeriodosSol(intervalos: { inicioMin: number; fimMin: number }[]): {
  periodo: PeriodoSol;
  blocos: { inicioMin: number; fimMin: number }[];
} {
  // Agrupa intervalos que se sobrepõem (ou ficam a <= 60 min) sem fundir manhã com fim de tarde
  const ordenados = [...intervalos].sort((a, b) => a.inicioMin - b.inicioMin);
  const blocos: { inicioMin: number; fimMin: number }[] = [];
  for (const iv of ordenados) {
    const ult = blocos[blocos.length - 1];
    if (!ult || iv.inicioMin > ult.fimMin + 60) {
      blocos.push({ inicioMin: iv.inicioMin, fimMin: iv.fimMin });
    } else {
      ult.fimMin = Math.max(ult.fimMin, iv.fimMin);
    }
  }
  const minInicio = blocos[0]?.inicioMin ?? 0;
  const maxFim = blocos[blocos.length - 1]?.fimMin ?? 0;
  // "Dois períodos" só vale com sombra de fato no meio do dia (nenhum bloco entre 12h e 13h)
  const solAoMeioDia = blocos.some((b) => b.inicioMin < 13 * 60 && b.fimMin > 12 * 60);
  const periodo: PeriodoSol =
    blocos.length >= 2 && !solAoMeioDia
      ? "dois_periodos"
      : minInicio >= 11 * 60 + 30 || (minInicio >= 11 * 60 && maxFim >= 15 * 60)
        ? "tarde"
        : maxFim >= 16 * 60 + 30
          ? "manha_fim_tarde"
          : maxFim >= 15 * 60
            ? "manha_meio_tarde"
            : maxFim > 12 * 60 + 15
              ? "manha_comeco_tarde"
              : "manha";
  return { periodo, blocos };
}

/**
 * Gera frases de perfil solar, ressalva e "evitar" diretamente a partir dos intervalos calculados,
 * impedindo que textos prontos contradigam início/fim ou duração real do sol.
 */
export function descreverPerfilSolarPorIntervalos(params: {
  azimute: number;
  estacoes: EstacaoResumoLaudo[];
  /** Intervalos do ano (datas-chave + dia 15 de cada mês). Sem eles, usa só as estações. */
  intervalosAno?: { inicioMin: number; fimMin: number }[];
  mesesSemSol?: number;
  periodoAnualTexto?: string | null;
}): {
  resumoSolTexto: string;
  perfilTexto: string;
  motivoIdeais: string;
  motivoRessalva: string;
  motivoEvitar: string;
} {
  const { estacoes, intervalosAno = [], mesesSemSol = 0, periodoAnualTexto } = params;
  const comSol = estacoes.filter((e) => e.duracaoHoras >= 0.08 && e.intervalos.length > 0);
  if (comSol.length === 0 && intervalosAno.length === 0) {
    return {
      resumoSolTexto: "Sem sol direto calculado nas datas-chave; predomínio de luz difusa.",
      perfilTexto: "Sem incidência direta calculada nas datas-chave; o ambiente recebe luz difusa.",
      motivoIdeais: "Luz difusa estável ao longo do dia, sem ofuscamento por sol direto.",
      motivoRessalva: "Em climas frios, priorizar esquadrias bem vedadas, ventilação e controle de umidade.",
      motivoEvitar: "Sem ganho de calor solar direto ao longo do ano.",
    };
  }

  const todosIvs = [...comSol.flatMap((e) => e.intervalos), ...intervalosAno];
  const fmtHora = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, "0")}h${String(m % 60).padStart(2, "0")}`;

  const { periodo, blocos } = classificarPeriodosSol(todosIvs);
  const textoPeriodos =
    blocos.length === 1
      ? `${fmtHora(blocos[0].inicioMin)} a ${fmtHora(blocos[0].fimMin)}`
      : blocos.map((b) => `${fmtHora(b.inicioMin)}–${fmtHora(b.fimMin)}`).join(" e ");

  const maxFim = blocos[blocos.length - 1].fimMin;
  const temDoisPeriodos = periodo === "dois_periodos";
  const comecaManha = periodo !== "tarde";
  const passaMeioDia = periodo !== "manha";
  const vaiTardeAlta = periodo === "manha_meio_tarde" || periodo === "manha_fim_tarde";
  const ateQuando = periodo === "manha_fim_tarde" ? "ao fim da tarde" : "até o meio da tarde";
  const faixaPeriodo = {
    dois_periodos: "Sol em dois períodos separados do dia",
    manha_fim_tarde: "Sol da manhã ao fim da tarde",
    manha_meio_tarde: "Sol da manhã até o meio da tarde",
    manha_comeco_tarde: "Sol da manhã ao começo da tarde",
    manha: "Sol concentrado no período da manhã",
    tarde: "Sol concentrado no período da tarde",
  }[periodo];

  const inv = estacoes.find((e) => e.chave === "Inverno");
  const ver = estacoes.find((e) => e.chave === "Verao");
  let corteInverno = "";
  if (inv && inv.duracaoHoras >= 0.08 && inv.duracaoHoras < 1.5) {
    corteInverno = ` No inverno, é pouco: cerca de ${formatarNumero(inv.duracaoHoras, 1)} h por dia, até ${inv.intervalos[inv.intervalos.length - 1].fimTexto}.`;
  } else if (inv && inv.intervalos.length >= 2) {
    // Mostra a maior interrupção, não a primeira
    const { ini, fim } = inv.intervalos
      .slice(1)
      .map((iv, k) => ({ ini: inv.intervalos[k], fim: iv }))
      .reduce((m, g) => (g.fim.inicioMin - g.ini.fimMin > m.fim.inicioMin - m.ini.fimMin ? g : m));
    // Falha de poucos minutos está abaixo da precisão do relevo: não vira recado para o cliente
    if (fim.inicioMin - ini.fimMin >= 15) {
      corteInverno = ` No inverno, os obstáculos interrompem o sol entre ${ini.fimTexto} e ${fim.inicioTexto}.`;
    }
  } else if (inv && inv.duracaoHoras < 0.08) {
    corteInverno = " Não há sol direto no inverno.";
  }

  const resumoSolTexto = `${faixaPeriodo} (${textoPeriodos}, conforme a época do ano).${
    mesesSemSol > 0 ? ` ${mesesSemSol} ${mesesSemSol === 1 ? "mês" : "meses"} sem sol direto.` : ""
  }`;

  // Frase voltada ao uso prático de quem vai morar (sem repetir a lista de horas da Pág. 7)
  const perfilTexto = temDoisPeriodos
    ? `Sol direto em dois momentos separados (${textoPeriodos}), com sombra no meio do dia.${corteInverno} Bom para manter ambientes frescos na maior parte do tempo, pedindo persiana ou cortina nos horários de sol.`
    : inv && inv.duracaoHoras < 0.5
      ? `Sol direto concentrado fora do inverno (${textoPeriodos}). Ambientes permanecem mais frescos no calor, mas pedem boa vedação e controle de umidade nos meses frios.`
      : comecaManha && !passaMeioDia
        ? `Sol direto concentrado pela manhã (${textoPeriodos}), sem sol forte à tarde.${corteInverno} Favorece dormitórios e sala, com controle de reflexo em telas nos horários de sol.`
        : comecaManha && !vaiTardeAlta
          ? `Sol direto da manhã ao começo da tarde (${textoPeriodos}), sem sol forte no fim do dia.${corteInverno} Favorece dormitórios e sala, com controle de reflexo em telas nos horários de sol.`
        : comecaManha && vaiTardeAlta
          ? `Sol direto da manhã ${ateQuando} (${textoPeriodos}).${corteInverno} Boa iluminação natural para quartos e sala, exigindo controle de ofuscamento em telas e ventilação nos dias quentes.`
          : `Sol direto concentrado à tarde (${textoPeriodos}), quando o ar já está mais aquecido. Exige proteção solar externa (brise, veneziana ou tela solar) para evitar superaquecimento.${periodoAnualTexto ? "" : ""}`;

  const motivoIdeais =
    ver && inv && inv.duracaoHoras >= 1
      ? `Recebe sol direto ${estacoes.every((e) => e.duracaoHoras >= 1) ? "em todas as estações" : "no verão e no inverno"} (ao longo do ano, ${textoPeriodos}), útil para iluminação natural e secagem de ambientes ventilados.`
      : `Recebe sol direto nos períodos calculados (${textoPeriodos}), com luz difusa fora dessas faixas.`;

  const motivoRessalva = `Controlar ofuscamento em telas e ganho térmico nos horários de sol direto (${textoPeriodos}).`;

  const motivoEvitar =
    inv && inv.duracaoHoras < 0.5
      ? "Sem ganho significativo de sol direto no inverno; evitar ambientes que dependam de aquecimento solar nessa estação."
      : maxFim < 16 * 60
        ? `Sem sol direto após ${fmtHora(maxFim)}; evitar ambientes que dependam de insolação no fim da tarde.`
        : `Exposição solar nos períodos calculados (${textoPeriodos}); evitar áreas sensíveis ao calor sem proteção externa.`;

  return {
    resumoSolTexto,
    perfilTexto,
    motivoIdeais,
    motivoRessalva,
    motivoEvitar,
  };
}

export type MaterialLaudo = {
  categoria: string;
  nome: string;
  especificacao: string;
  beneficio: string;
};

export function montarMateriais(
  dados: any,
  azimute: number,
  opcoes?: {
    temSolVerao?: boolean;
    periodoSolVerao?: "manhãs" | "tardes" | "manhãs e fins de tarde";
    /** Casa ou cobertura: o telhado é do imóvel e entra na lista. */
    comTelhado?: boolean;
    /** Fachada sem sol direto no ano (vizinhos ou orientação): brise não faz sentido. */
    semSolDireto?: boolean;
  },
): MaterialLaudo[] {
  const g: GrupoFachada = opcoes?.semSolDireto ? "sul" : grupoFachada(azimute);
  const sulComSolVerao = g === "sul" && Boolean(opcoes?.temSolVerao);
  const emPeriodoVerao =
    opcoes?.periodoSolVerao === "tardes"
      ? "nas tardes de verão"
      : opcoes?.periodoSolVerao === "manhãs e fins de tarde"
        ? "nas manhãs e fins de tarde de verão"
        : "nas manhãs de verão";
  const padrao: MaterialLaudo[] = [
    {
      categoria: "Parede externa",
      nome:
        dados?.material_recomendado?.nome ||
        (g === "sul" || g === "oeste"
          ? "Alvenaria dupla ou bloco cerâmico com isolamento (EPS)"
          : "Bloco cerâmico vazado (14 a 19 cm) com reboco externo"),
      especificacao:
        dados?.material_recomendado?.transmitancia ||
        // Zonas 1 e 2: mesmo limite usado no comparador de materiais do site
        `Transmitância U ≤ ${/^[12]/.test(String(dados?.zona ?? "")) ? "2,70" : "2,50"} W/(m²·K). Capacidade térmica CT ≥ 130 kJ/(m²·K)`,
      beneficio:
        g === "sul"
          ? "Reduz a perda de calor interno no inverno e evita condensação superficial."
          : "Amortece a onda de calor externo e estabiliza a temperatura interna.",
    },
    ...(opcoes?.comTelhado
      ? [
          {
            categoria: "Cobertura",
            nome: "Telhado claro com forro ou laje e isolamento (manta, lã ou EPS)",
            especificacao: /^[12]/.test(String(dados?.zona ?? ""))
              ? "Transmitância U ≤ 2,30 W/(m²·K)"
              : "Transmitância U ≤ 2,30 W/(m²·K) com telhado claro; U ≤ 1,50 com telhado escuro",
            beneficio:
              "É a parte da casa que mais recebe sol no verão. O isolamento segura o calor e reduz a perda no inverno.",
          },
        ]
      : []),
    {
      categoria: "Vidros e esquadrias",
      nome:
        g === "oeste"
          ? "Vidro laminado de controle solar (FS ≤ 0,45)"
          : g === "sul"
            ? "Esquadria com vedação dupla e vidro laminado ou insulado"
            : "Vidro laminado incolor ou duplo (insulado), conforme necessidade térmica",
      especificacao: "Estanqueidade ao ar e à água, ABNT NBR 10821",
      beneficio:
        g === "oeste"
          ? "Ajuda a barrar parte do calor solar da tarde mantendo a transparência."
          : "Vidro laminado pode melhorar segurança, bloqueio UV e atenuação de ruído. Para reduzir perda de calor e condensação no inverno, avaliar vidro duplo (insulado) e esquadria com boa vedação.",
    },
    {
      categoria: "Proteção solar externa",
      nome:
        g === "norte"
          ? "Brise horizontal fixo ou beiral dimensionado"
          : sulComSolVerao
            ? "Cortina tela solar, veneziana ou brise móvel"
            : g === "sul"
              ? "Peitoril claro reflexivo e cortina translúcida interna"
              : "Brise vertical móvel ou veneziana externa regulável",
      especificacao: opcoes?.semSolDireto
        ? "Sem sol direto calculado: brise não é necessário"
        : `Ajustado para o azimute ${Math.round(azimute)}°`,
      beneficio:
        g === "norte"
          ? "Barra o sol alto de verão e permite a entrada do sol baixo de inverno."
          : sulComSolVerao
            ? `Controla o sol direto e o ofuscamento ${emPeriodoVerao} sem escurecer o cômodo no resto do ano.`
            : g === "sul"
              ? "Reforça e distribui a luz difusa sem criar reflexo."
              : "Controla o sol baixo do nascente ou do poente sem escurecer o cômodo.",
    },
  ];
  const recebidos = Array.isArray(dados?.cards_materiais) ? dados.cards_materiais.slice(0, 3) : [];
  if (!recebidos.length) return padrao;
  return recebidos.map((m: any, i: number) => {
    const baseBeneficio = String(m.justificativa || m.descricao || m.beneficio || padrao[i].beneficio);
    const beneficioCorrigido = /garante\s+isolamento\s+termoac[uú]stico/i.test(baseBeneficio)
      ? padrao[1].beneficio
      : baseBeneficio.replace(/\bgarante\b/gi, "favorece").replace(/\bgarantir\b/gi, "favorecer");
    return {
      categoria: m.tipo || m.categoria || padrao[i].categoria,
      nome: m.nome || m.titulo || padrao[i].nome,
      especificacao: m.transmitancia || m.especificacao || padrao[i].especificacao,
      beneficio: beneficioCorrigido,
    };
  });
}

export type RiscoUmidade = {
  ajusteAltitudeC: number;
  nivel: "alto" | "moderado" | "baixo";
  /** Meses em que o canto fica abaixo do limite de bolor. */
  mesesRiscoMofo: number;
  paredeNaoEsfria: boolean;
  mesMaisFrio: { mesNome: string; tempMin: number };
  tempCantoFrioC: number;
  pontoOrvalhoC: number;
  tempCriticaMofoC: number;
  resumo: string;
};

export const MEDIDAS_UMIDADE: Record<RiscoUmidade["nivel"], string[]> = {
  alto: [
    "Na visita: observar manchas de bolor em cantos de teto, atrás de armários e ao redor de esquadrias, e verificar se há ventilação cruzada e exaustor nos banheiros.",
    "Morando: manter a umidade interna perto de 60% UR (ventilar após banho e sono, usar exaustor e, em semanas úmidas, desumidificador) e afastar armários de paredes externas frias.",
    "Em obra ou projeto: prever revestimento interno isolante (drywall com lã mineral ou EPS) em cantos frios e vigas/pilares, esquadrias bem vedadas e, se o ambiente ficar fechado, renovação mecânica de ar (ERV).",
  ],
  moderado: [
    "Na visita: conferir vedação das esquadrias contra chuva dirigida e existência de ventilação/exaustão em banheiros e quartos.",
    "Morando: priorizar ventilação cruzada diária e exaustor após o banho para manter a umidade interna abaixo de 60–65% UR.",
    "Em obra ou projeto: tratar cantos de fachadas sombreadas com argamassa térmica ou parede de menor U.",
  ],
  baixo: [
    "Na visita: conferir se há abertura para ventilação natural e exaustão em banheiros e cozinhas.",
    "Morando: manter ventilação diária e exaustor ligado durante e após o banho para dissipar vapor.",
    "Em obra ou projeto: usar tintas permeáveis ao vapor em áreas úmidas.",
  ],
};

export type AcaoLaudo = { titulo: string; detalhe: string; base: string };

export function montarPlanoAcao(p: {
  azimute: number;
  rotuloFachada: string;
  zona: string;
  percentualInsolacao?: number | null;
  risco: RiscoUmidade | null;
  desafioInverno?: string | null;
  desafioVerao?: string | null;
  potencialFotovoltaico?: any;
  telhadoCompartilhado: boolean;
  economiaSolar?: any;
  economiaAgua?: any;
  wellness?: ResumoWellnessParecer | null;
  semSolDireto?: boolean;
}): AcaoLaudo[] {
  const insolacao =
    typeof p.percentualInsolacao === "number" && Number.isFinite(p.percentualInsolacao)
      ? `, insolação direta de ${Math.round(p.percentualInsolacao)}%`
      : "";
  const n1 = (v: number) => formatarNumero(v, 1);

  const porFachada: Record<GrupoFachada, [string, string]> = p.telhadoCompartilhado
    ? {
        oeste: [
          "Controle solar externo ou em esquadria contra o sol da tarde",
          "Na visita: checar se há persiana externa ou espaço para tela solar. Morando: priorizar cortina tela solar/blackout antes do sol bater. Em obra: avaliar vidro de controle solar ou brise permitido pelo condomínio.",
        ],
        norte: [
          "Controle de ofuscamento e calor nos horários de sol direto",
          "Na visita: observar se há sacada ou aba superior sombreando a janela no verão. Morando: combinar cortina tela solar com ventilação cruzada. Em obra: prever brise ou vidro seletivo se houver superaquecimento.",
        ],
        sul: [
          "Vedação das esquadrias e controle de umidade no inverno",
          "Na visita: checar vedação das janelas contra vento frio e sinais de bolor nos cantos. Morando: ventilar diariamente, usar exaustor e controlar a umidade interna. Em obra: avaliar vidro duplo ou revestimento isolante interno em paredes frias.",
        ],
        leste: [
          "Controle de ofuscamento nos horários de sol e ventilação cruzada",
          "Na visita: checar se há persiana integrada ou cortina adequada para telas e dormitórios. Morando: usar tela solar ou persiana nos horários de sol direto e abrir para ventilar. Em obra: prever brise móvel ou esquadria com veneziana.",
        ],
      }
    : {
        oeste: [
          "Proteção solar externa contra o sol da tarde",
          "Na visita/projeto: priorizar brise externo vertical ou móvel, vegetação ou vidro de controle solar (fator solar reduzido), sem depender apenas de cortina interna.",
        ],
        norte: [
          "Sombreamento de verão que preserve o sol de inverno",
          "Em projeto/obra: especificar beiral, sacada ou brise horizontal fixo para barrar o sol alto do verão sem bloquear o sol baixo no inverno.",
        ],
        sul: [
          "Desempenho térmico das paredes e esquadrias estanques",
          "Na visita: conferir vedação e umidade. Em obra/projeto: adotar fechamento de menor transmitância térmica (U), tratar pontes térmicas em vigas e pilares e priorizar boa entrada de luz difusa.",
        ],
        leste: [
          "Controle de ofuscamento nos horários de sol e ventilação cruzada",
          "Morando: controlar o reflexo com persiana ou tela solar nos horários de sol direto. Em projeto/obra: prever veneziana integrada ou brise móvel mantendo a ventilação natural.",
        ],
      };
  const [t1, d1] = porFachada[p.semSolDireto ? "sul" : grupoFachada(p.azimute)];
  const acoes: AcaoLaudo[] = [
    { titulo: t1, detalhe: d1, base: `Fachada ${p.rotuloFachada}${insolacao}` },
  ];

  if (p.risco) {
    const r = p.risco;
    const mes = r.mesMaisFrio.mesNome.toLowerCase();
    const base = "Cálculo simplificado (limite de 80% da ISO 13788) · risco conforme a parede e a umidade";
    if (r.nivel === "alto") {
      acoes.push({
        titulo: "Prevenção contra bolor e condensação",
        detalhe: `Em ${mes}, a parede de concreto sem isolante (U = 3,70) a 72% UR interna fica abaixo do limite de bolor (${n1(r.tempCriticaMofoC)} °C). Morando: manter a umidade perto de 60% UR (ventilação diária, exaustor em banheiros/cozinha e desumidificador em dias úmidos) e afastar armários de paredes externas. Em obra: avaliar isolamento interno nos cantos frios e, se o quarto ficar fechado, renovação mecânica (ERV).`,
        base,
      });
    } else if (r.nivel === "moderado") {
      acoes.push({
        titulo: "Prevenção de umidade no inverno",
        detalhe: `Em ${mes}, cantos frios sem isolante ficam abaixo do limite de bolor (${n1(r.tempCriticaMofoC)} °C) quando a umidade interna sobe para 72% UR. Morando: priorizar ventilação cruzada e exaustor após o banho para manter a umidade perto de 60% UR. Em obra: melhorar a vedação das esquadrias e tratar cantos sombreados.`,
        base,
      });
    } else {
      acoes.push({
        titulo: "Ventilação diária e exaustão em áreas úmidas",
        detalhe: `${r.paredeNaoEsfria ? `A parede não esfria o bastante para mofar nem em ${mes}` : "Baixo risco de bolor por parede fria"}. Morando: manter ventilação natural e exaustor em banheiros e cozinhas para evitar acúmulo de vapor.`,
        base,
      });
    }
  } else {
    acoes.push({
      titulo: "Controle de umidade e conforto higrotérmico",
      detalhe:
        p.desafioInverno ||
        p.desafioVerao ||
        "Priorizar ventilação cruzada e exaustão em áreas molhadas para manter a umidade interna controlada.",
      base: `Zona ${p.zona}, limite de 80% da ISO 13788`,
    });
  }

  const kwp = p.potencialFotovoltaico?.potenciaInstaladaKwp;
  const reaisSolar = p.economiaSolar?.economiaAnualEstimada;
  const m3 = p.economiaAgua?.m3Ano;
  const reaisAgua = p.economiaAgua?.economiaAnualEstimada;
  if (p.telhadoCompartilhado) {
    // Em apartamento/telhado compartilhado, não incluir prioridade de energia/água da cobertura na capa nem no plano de ação.
  } else if (kwp && reaisSolar && m3) {
    acoes.push({
      titulo: "Energia solar e reserva de chuva na cobertura",
      detalhe: `A cobertura comporta até ${n1(kwp)} kWp (economia residencial estimada de ~${formatarMoeda(Math.round(reaisSolar / 10) * 10)} por ano, já em base AC e Lei 14.300) e ${formatarNumero(m3, 0)} m³ por ano de água da chuva (${reaisAgua ? `~${formatarMoeda(Math.round(reaisAgua / 5) * 5)} por ano` : "uso não potável"}). Prever infraestrutura seca (eletrodutos e cisterna) desde o projeto.`,
      base: "Google Solar (AC) e ABNT NBR 15527",
    });
  } else if (kwp && reaisSolar) {
    acoes.push({
      titulo: "Infraestrutura preparada para energia solar",
      detalhe: `Potencial mapeado de até ${n1(kwp)} kWp na cobertura, com economia estimada de ~${formatarMoeda(Math.round(reaisSolar / 10) * 10)} por ano (base AC e Lei 14.300). Deixar prumada e quadro elétrico preparados evita quebra futura.`,
      base: "Potencial fotovoltaico AC e Lei 14.300",
    });
  } else if (m3) {
    acoes.push({
      titulo: "Água da chuva para usos não potáveis",
      detalhe: `Volume aproveitável estimado em ${formatarNumero(m3, 0)} m³ por ano (${reaisAgua ? `~${formatarMoeda(Math.round(reaisAgua / 5) * 5)} por ano` : "descarga, limpeza e rega"}). Dimensionar reservatório inferior com filtro de descarte inicial (first flush).`,
      base: "ABNT NBR 15527",
    });
  } else {
    acoes.push({
      titulo: "Aproveitamento passivo e eficiência",
      detalhe:
        "Adotar cobertura de baixa absortância solar (cores claras ou refletivas) e dimensionar o ar-condicionado com base nas temperaturas de projeto da subzona.",
      base: "Eficiência energética e hídrica",
    });
  }

  if (p.wellness) {
    acoes.push({
      titulo: p.wellness.tituloAcao,
      detalhe: p.wellness.detalheAcao,
      base: p.wellness.normaAcao,
    });
  }
  return acoes;
}

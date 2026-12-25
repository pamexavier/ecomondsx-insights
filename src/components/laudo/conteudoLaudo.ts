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
      ["Sol", "Sazonal", "Mais longo no outono, inverno e primavera; mais alto no verão."],
      ["Ambientes", "Sala e quartos", "Sala de estar, living, varanda gourmet e dormitórios."],
      ["Proteção", "Brise horizontal", "Brise horizontal fixo e alvenaria com isolamento leve."],
    ],
    perfil: "Fachada de insolação privilegiada no inverno e sol alto no verão.",
    ideais: ["Sala de estar e jantar", "Varanda gourmet ou living", "Dormitórios principais"],
    motivoIdeais: "Recebe sol de inverno que aquece e ajuda a secar os ambientes de longa permanência.",
    ressalva: ["Home office ou escritório", "Cozinha integrada"],
    motivoRessalva: "Exige brise horizontal ou cortina tela solar para evitar reflexo em monitores.",
    evitar: ["Despensa de alimentos", "Adega climatizada na parede externa"],
    motivoEvitar: "O ganho térmico contínuo exige maior consumo de refrigeração.",
  },
  leste: {
    resumo: [
      ["Sol", "Manhã", "Sol ameno e saudável no período da manhã."],
      ["Ambientes", "Quartos", "Dormitórios, suíte master, copa e home office."],
      ["Proteção", "Brise móvel", "Veneziana integrada ou brise móvel, com vidro laminado."],
    ],
    perfil: "Fachada com sol ameno de manhã e sombra fresca à tarde.",
    ideais: ["Suíte master e quartos", "Quartos infantis", "Copa ou café da manhã"],
    motivoIdeais:
      "O sol matinal ajuda a regular o ciclo circadiano, reduz a umidade interna e o risco de mofo e mantém o quarto fresco à noite.",
    ressalva: ["Home office", "Sala de TV"],
    motivoRessalva: "Controlar o ofuscamento direto nas primeiras horas da manhã (6h às 9h).",
    evitar: ["Ambientes que dependam de calor no fim da tarde no inverno"],
    motivoEvitar: "A fachada perde radiação direta após o meio-dia.",
  },
  oeste: {
    resumo: [
      ["Sol", "Tarde", "Sol intenso à tarde, com alto ganho de calor."],
      ["Ambientes", "Serviço", "Áreas de serviço, circulação, banheiros ou sala com brise."],
      ["Proteção", "Brise vertical", "Brise vertical, parede com EPS e vidro de controle solar."],
    ],
    perfil: "Fachada com sol intenso à tarde, que acumula calor no fim do dia.",
    ideais: ["Lavanderia e área de serviço", "Banheiros e closet", "Escadas e circulação"],
    motivoIdeais: "O calor da tarde seca roupas e áreas úmidas rapidamente e protege os quartos.",
    ressalva: ["Sala de estar", "Varanda social"],
    motivoRessalva:
      "Viável desde que protegida por brises verticais móveis, árvores ou vidro de controle solar.",
    evitar: ["Dormitórios sem ar-condicionado", "Home office colado à janela"],
    motivoEvitar: "Forte carga térmica entre 14h e 18h no verão e ofuscamento pelo sol baixo.",
  },
  sul: {
    resumo: [
      ["Sol", "Luz difusa", "Luz natural estável, com pouco sol direto no inverno."],
      ["Ambientes", "Trabalho", "Home office ou estúdio sem reflexo, cozinha, closet e lavabo."],
      ["Proteção", "Isolamento", "Parede de baixa transmitância (EPS ou bloco celular) e esquadria estanque."],
    ],
    perfil:
      "Iluminação natural difusa ao longo do dia, com pouca ou nenhuma radiação direta no inverno.",
    ideais: ["Home office ou estúdio de criação", "Cozinha e área técnica", "Closet, banheiros e lavabo"],
    motivoIdeais:
      "Luz uniforme o dia inteiro, sem ofuscamento em telas e sem superaquecimento no verão.",
    ressalva: ["Sala de estar", "Dormitórios"],
    motivoRessalva:
      "Em climas frios (Zonas 1 a 3), exige parede com melhor isolamento térmico e ventilação higiênica.",
    evitar: ["Quartos de bebês ou idosos sem calefação ou parede isolada"],
    motivoEvitar: "Baixo ganho de calor solar passivo durante os meses de inverno.",
  },
};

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
  },
): MaterialLaudo[] {
  const g = grupoFachada(azimute);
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
        "Transmitância U ≤ 2,50 W/(m²·K). Capacidade térmica CT ≥ 130 kJ/(m²·K)",
      beneficio:
        g === "sul"
          ? "Reduz a perda de calor interno no inverno e evita condensação superficial."
          : "Amortece a onda de calor externo e estabiliza a temperatura interna.",
    },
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
      especificacao: `Ajustado para o azimute ${Math.round(azimute)}°`,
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
    "Evitar armários embutidos colados a paredes externas frias sem câmara ventilada.",
    "Adotar revestimento interno isolante (drywall com lã mineral ou EPS) em pontes térmicas de vigas e pilares.",
    "Prever renovação de ar mecânica (ERV) ou ventilação higiênica diária em dormitórios.",
    "Dar atenção à face sul e controlar ativamente a umidade.",
  ],
  moderado: [
    "Priorizar ventilação cruzada após banho e sono para manter a umidade interna abaixo de 65% UR.",
    "Tratar cantos de fachadas sombreadas (sul, sudeste e sudoeste) com argamassa térmica ou parede de menor U.",
    "Especificar esquadrias com boa estanqueidade e evitar frestas com infiltração de chuva dirigida.",
  ],
  baixo: [
    "Manter ventilação natural permanente para dissipar a umidade do ar externo.",
    "Prever exaustão dedicada em banheiros, lavanderias e cozinhas para evitar acúmulo de vapor.",
    "Especificar tintas minerais ou acrílicas com permeabilidade ao vapor e aditivo antimofo.",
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
}): AcaoLaudo[] {
  const insolacao =
    typeof p.percentualInsolacao === "number" && Number.isFinite(p.percentualInsolacao)
      ? `, insolação direta de ${Math.round(p.percentualInsolacao)}%`
      : "";
  const n1 = (v: number) => formatarNumero(v, 1);

  const porFachada: Record<GrupoFachada, [string, string]> = {
    oeste: [
      "Proteção solar externa contra o sol da tarde",
      "A orientação recebe radiação de baixo ângulo à tarde, quando o ar já está aquecido. Priorizar brise externo vertical ou móvel, ou vidro espectro-seletivo (fator solar reduzido), sem depender apenas de cortina interna.",
    ],
    norte: [
      "Sombreamento de verão que preserve o sol de inverno",
      "Fachada com ótimo potencial solar no inverno. Especificar beiral, sacada ou brise horizontal fixo para barrar o sol alto do verão sem bloquear o sol baixo desejável no inverno.",
    ],
    sul: [
      "Isolamento das paredes e esquadrias estanques",
      "Com pouca insolação direta no inverno, paredes voltadas ao sul tendem a ficar mais frias. Adotar fechamento de menor transmitância térmica (U), evitar pontes térmicas em vigas e pilares e priorizar a luz difusa.",
    ],
    leste: [
      "Controle de ofuscamento matinal e ventilação cruzada",
      "Sol da manhã saudável e mais ameno. Prever veneziana integrada, tela solar ou brise móvel para conforto visual em dormitórios e home office, sem abrir mão da ventilação natural.",
    ],
  };
  const [t1, d1] = porFachada[grupoFachada(p.azimute)];
  const acoes: AcaoLaudo[] = [
    { titulo: t1, detalhe: d1, base: `Fachada ${p.rotuloFachada}${insolacao}` },
  ];

  if (p.risco) {
    const r = p.risco;
    const mes = r.mesMaisFrio.mesNome.toLowerCase();
    const base = `ISO 13788:2012, risco ${r.nivel}, ${r.mesesRiscoMofo} de 12 meses com risco de bolor`;
    if (r.nivel === "alto") {
      acoes.push({
        titulo: "Prevenção contra bolor e condensação",
        detalhe: `Em ${mes}, a parede sem isolante pode atingir ${n1(r.tempCantoFrioC)} °C, abaixo do limiar de mofo da ISO 13788 (${n1(r.tempCriticaMofoC)} °C a 80% UR) e ${r.tempCantoFrioC < r.pontoOrvalhoC ? "do" : "perto do"} ponto de orvalho (${n1(r.pontoOrvalhoC)} °C). Recomenda-se isolamento interno em cantos frios, afastamento da marcenaria de paredes externas e renovação de ar (ERV ou ventilação diária).`,
        base,
      });
    } else if (r.nivel === "moderado") {
      acoes.push({
        titulo: "Prevenção de umidade no inverno",
        detalhe: `Em ${mes}, a superfície estimada sem isolante chega a ${n1(r.tempCantoFrioC)} °C, abaixo do limiar de mofo (${n1(r.tempCriticaMofoC)} °C a 80% UR; orvalho a ${n1(r.pontoOrvalhoC)} °C). Tratar cantos sombreados, priorizar ventilação cruzada após o banho e esquadrias com boa vedação.`,
        base,
      });
    } else {
      acoes.push({
        titulo: "Ventilação permanente",
        detalhe: `${r.paredeNaoEsfria ? `A parede não esfria o bastante para mofar nem em ${mes}` : "Baixo risco de bolor por parede fria"} (canto a ${n1(r.tempCantoFrioC)} °C, com limite de bolor de ${n1(r.tempCriticaMofoC)} °C). Focar em ventilação natural cruzada e exaustão dedicada em banheiros e cozinhas para manter a UR abaixo de 80% nas superfícies.`,
        base,
      });
    }
  } else {
    acoes.push({
      titulo: "Controle de umidade e conforto higrotérmico",
      detalhe:
        p.desafioInverno ||
        p.desafioVerao ||
        "Priorizar ventilação cruzada e exaustão em áreas molhadas para manter a umidade interna em faixa saudável.",
      base: `Zona ${p.zona}, ISO 13788`,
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

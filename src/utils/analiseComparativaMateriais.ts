import { jsPDF } from "jspdf";
import {
  buscarMunicipioPorNomeUf,
  calcularRiscoCondensacao,
  obterEstacaoDoMunicipio,
  referenciaClimaticaDaZona,
  type EstacaoInmetResumo,
  type MunicipioClima,
} from "@/lib/climaBrasil";
import { PICO_SOL_FACHADA_MARCO } from "@/data/solFachadaMarco";
import type { Material } from "@/components/SeletorMateriais";

export type MunicipioSelecionado = {
  id: string | number;
  nome: string;
  uf: string;
  zona: number;
  subzona: string;
};

export type MetricaConfig = {
  key: string;
  label: string;
  labelCurto: string;
  unit: string;
  melhor: "menor" | "maior";
  dicaHumana: string;
  seloVencedor: string;
};

export const METRICAS_COMPARADOR: readonly MetricaConfig[] = [
  {
    key: "u_w_m2k",
    label: "Transmitância térmica (U)",
    labelCurto: "Isolamento térmico",
    unit: "W/m²K",
    melhor: "menor",
    dicaHumana: "Menor valor = barra mais calor no verão e frio no inverno",
    seloVencedor: "Mais isolamento térmico",
  },
  {
    key: "fs_fator_solar",
    label: "Fator solar (FS)",
    labelCurto: "Proteção solar no vidro",
    unit: "",
    melhor: "menor",
    dicaHumana: "Menor valor = deixa menos calor do sol entrar",
    seloVencedor: "Bloqueia mais calor",
  },
  {
    key: "ct_kj_m2k",
    label: "Capacidade térmica (CT)",
    labelCurto: "Inércia térmica",
    unit: "kJ/m²K",
    melhor: "maior",
    dicaHumana: "Maior valor = estabiliza melhor a temperatura ao longo do dia",
    seloVencedor: "Maior inércia térmica",
  },
  {
    key: "tl_luz_visivel_pct",
    label: "Luz visível (TL)",
    labelCurto: "Entrada de luz natural",
    unit: "%",
    melhor: "maior",
    dicaHumana: "Maior valor = ambiente mais iluminado naturalmente",
    seloVencedor: "Mais luz natural",
  },
  {
    key: "rw_acustico_db",
    label: "Desempenho acústico (Rw)",
    labelCurto: "Isolamento acústico",
    unit: "dB",
    melhor: "maior",
    dicaHumana: "Maior valor = mais silêncio interno contra ruídos externos",
    seloVencedor: "Mais silêncio",
  },
] as const;

export type ItemPlacar = MetricaConfig & {
  valA: number;
  valB: number;
  pctA: number;
  pctB: number;
  vencedor: "A" | "B" | "empate";
  vantagemTexto: string;
};

export type CardImpactoFisico = {
  id: string;
  titulo: string;
  subtitulo: string;
  valorA: string;
  valorB: string;
  destaque: string;
  explicacao: string;
  vencedor: "A" | "B" | "empate";
};

export type ItemConformidade = {
  criterio: string;
  referencia: string;
  statusA: "Atende" | "Atenção" | "Crítico" | "N/A";
  statusB: "Atende" | "Atenção" | "Crítico" | "N/A";
  nota: string;
};

export type ZonaBioclimaticaInfo = {
  codigo?: string;
  nome?: string;
  intervalo_nbr15575?: number;
  norma_referencia?: string;
  temp_projeto_inverno_c?: number | string | null;
  temp_projeto_verao_c?: number | string | null;
  desafio_inverno?: string | null;
  desafio_verao?: string | null;
  amplitude_termica?: string | null;
  resumo_climatico?: string | null;
};

export type ReferenciaNormativaLimpa = {
  normas: string;
  origemEnsaio: string;
};

export function formatarReferenciasNormativas(material: Material): ReferenciaNormativaLimpa {
  const normaBase = textoCampo(material, "norma_referencia");
  const fabricante = textoCampo(material, "fabricante");
  const linha = textoCampo(material, "linha_modelo");
  const cat = detectarCategoria(material);

  const listaNormas: string[] = [];
  const adicionarNorma = (n: string) => {
    const limpo = n.trim();
    if (!limpo) return;
    if (!listaNormas.some((x) => x.toLowerCase().includes(limpo.toLowerCase()))) {
      listaNormas.push(limpo);
    }
  };

  if (normaBase) {
    const formatada = /^nbr\s/i.test(normaBase) ? `ABNT ${normaBase}` : normaBase;
    adicionarNorma(formatada);
  }
  if (cat === "Paredes" || cat === "Coberturas") {
    adicionarNorma("ABNT NBR 15220-2:2022");
  }
  adicionarNorma("ABNT NBR 15220-3:2024");
  adicionarNorma("ABNT NBR 15575");

  const fonteDoc = textoCampo(material, "fonte_documento");
  const pagina = textoCampo(material, "pagina_ou_tabela");
  let origemEnsaio = "Fonte não informada no cadastro";
  if (fabricante && fabricante.toLowerCase() !== "genérico" && fabricante.toLowerCase() !== "generico") {
    origemEnsaio = linha
      ? `Ficha técnica ${fabricante} · ${linha}`
      : `Ficha técnica ${fabricante}`;
  } else if (/RI 10-2022/.test(fonteDoc)) {
    origemEnsaio = `Cálculo LabEEE/UFSC (RI 10-2022)${linha ? ` · ${linha}` : ""}`;
  } else if (fonteDoc) {
    origemEnsaio = fonteDoc;
  }
  if (pagina) origemEnsaio += ` · ${pagina}`;

  return {
    normas: listaNormas.join(" · "),
    origemEnsaio,
  };
}

export type DossieComparativoCompleto = {
  categoria: "Paredes" | "Coberturas" | "Vidros" | "Outro";
  scoreA: number;
  scoreB: number;
  vencedorGeral: "A" | "B" | "empate";
  tituloVeredito: string;
  resumoExecutivo: string;
  placar: ItemPlacar[];
  impactosFisicos: CardImpactoFisico[];
  conformidade: ItemConformidade[];
  quandoEscolherA: string[];
  quandoEscolherB: string[];
  /** O que vale para os dois e, por isso, não ajuda a escolher. */
  emComum: string[];
  /** Preenchido quando nenhum critério tem vencedor. */
  avisoEmpate: string | null;
  /** Preenchido quando algum dos dois é parede só para divisória interna. */
  avisoParedeInterna: string | null;
  /** Preenchido quando o vencedor passa do limite de U da norma na zona da cidade. */
  avisoNorma: string | null;
  checklistObra: string[];
  zonaResumo: {
    codigo: string;
    nome: string;
    amplitudeTermica: string;
    desafioVerao: string;
    desafioInverno: string;
    normaReferencia: string;
  } | null;
  climaInmet: {
    estacaoNome: string;
    distanciaKm: number;
    tempMaxVerao: number;
    tempMinInverno: number;
    umidadeMediaPct: number | null;
    chuvaAnualMm: number;
    riscoMofoNivel: string;
    /** °C somados às temperaturas da estação pela diferença de altitude (0 = sem ajuste). */
    ajusteAltitudeC: number;
  } | null;
};

export function textoCampo(material: Material, ...keys: string[]): string {
  for (const key of keys) {
    const value = material[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

export function numeroCampo(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(",", "."));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function nomeMaterial(material: Material): string {
  return textoCampo(material, "nome_simples", "nome_material") || "Material sem nome";
}

export function formatarNumeroBr(val: number, maxDec = 2): string {
  return val.toLocaleString("pt-BR", { maximumFractionDigits: maxDec });
}

export function formatarMetrica(value: unknown, unit: string): string {
  const num = numeroCampo(value);
  if (num === null) return "N/D na fonte";
  return `${formatarNumeroBr(num, 2)}${unit ? ` ${unit}` : ""}`;
}

export function naoSeAplica(material: Material, key: string): boolean {
  const cat = textoCampo(material, "categoria", "grupo").toLowerCase();
  const envoltoriaOpaca = /parede|cobertura|telhado/.test(cat);
  const vidro = /vidro|esquadria/.test(cat);
  return (
    (envoltoriaOpaca && (key === "fs_fator_solar" || key === "tl_luz_visivel_pct")) ||
    (vidro && key === "ct_kj_m2k")
  );
}

function detectarCategoria(a: Material): "Paredes" | "Coberturas" | "Vidros" | "Outro" {
  const cat = textoCampo(a, "categoria", "grupo").toLowerCase();
  if (/vidro|esquadria/.test(cat)) return "Vidros";
  if (/cobertura|telha/.test(cat)) return "Coberturas";
  if (/parede|alvenaria|drywall/.test(cat)) return "Paredes";
  return "Outro";
}

/**
 * Chapa de gesso nas duas faces: sistema de divisória interna, que não pode ficar exposto à
 * chuva. As contas de sol e os limites da NBR 15575 para parede externa não valem para ele.
 */
export function paredeSoInterna(material: Material): boolean {
  if (detectarCategoria(material) !== "Paredes") return false;
  const camadas = textoCampo(material, "composicao_exata").split("+").map((c) => c.trim());
  const chapaDeGesso = /^(chapa|placa)( de)? gesso/i;
  return (
    camadas.length > 1 &&
    chapaDeGesso.test(camadas[0]) &&
    chapaDeGesso.test(camadas[camadas.length - 1])
  );
}

/** A nota é calculada em relação ao melhor valor da dupla, não a uma escala fixa. */
export const EXPLICACAO_NOTA =
  "A nota compara só estes dois materiais. Se você trocar um deles, a nota do outro pode mudar. Com a cidade escolhida, a diferença entre eles pesa mais onde o frio ou o calor é mais forte. O que for melhor em tudo fica com 10 em qualquer cidade.";

// Extremos de referência: medianas INMET da subzona mais fria (1R) e da mais quente (6B)
const TEMP_CONFORTO_INVERNO_C = 20;
const TEMP_CONFORTO_VERAO_C = 24;

/**
 * Quanto o clima exige da envoltória, de 0 a 1, comparado à zona mais fria e à mais quente
 * do país. Critério de pontuação do Vector-X, não é exigência de norma.
 */
export function exigenciaDoClima(tempMinInverno: number, tempMaxVerao: number): number {
  const maisFria = referenciaClimaticaDaZona("1R")?.minInvernoC ?? 8.1;
  const maisQuente = referenciaClimaticaDaZona("6B")?.maxVeraoC ?? 37.4;
  const fracao = (valor: number, maximo: number) => Math.min(1, Math.max(0, valor / maximo));
  const frio = fracao(
    TEMP_CONFORTO_INVERNO_C - tempMinInverno,
    TEMP_CONFORTO_INVERNO_C - maisFria,
  );
  const calor = fracao(tempMaxVerao - TEMP_CONFORTO_VERAO_C, maisQuente - TEMP_CONFORTO_VERAO_C);
  return Math.max(frio, calor);
}

/** Diferença relativa até a qual dois valores são tratados como iguais (critério do Vector-X). */
const MARGEM_EMPATE = 0.05;

export const AVISO_FAIXA_CUSTO =
  "Indicação geral, sem tabela de preços como fonte. Peça orçamento na sua cidade.";
/** Abaixo disto (kJ/m²K) a inércia é irrelevante na prática (critério do Vector-X, não da norma). */
const CT_MUITO_BAIXA = 50;

export function empateTecnico(va: number, vb: number): boolean {
  const maior = Math.max(Math.abs(va), Math.abs(vb));
  return maior === 0 || Math.abs(va - vb) / maior <= MARGEM_EMPATE + 1e-9;
}

function inerciaMuitoBaixaNosDois(key: string, va: number, vb: number): boolean {
  return key === "ct_kj_m2k" && va < CT_MUITO_BAIXA && vb < CT_MUITO_BAIXA;
}

/**
 * O "onde brilha" foi escrito para o material isolado. No duelo, só serve como motivo de
 * escolha se o material vence em algum dos critérios que o texto elogia.
 */
function elogioValeNoDuelo(texto: string, lado: "A" | "B", placar: ItemPlacar[]): boolean {
  // Compara com um terceiro material, que não está no duelo
  if (/(melhor|mais \S+) que /i.test(texto)) return false;
  // Só repete o critério de inércia, que já aparece com o número
  if (/^(boa |alta )?capacidade térmica( alta)?$/i.test(texto.trim())) return false;
  const criterios: Array<[RegExp, string]> = [
    [/isola|transmit|desempenho térmico/i, "u_w_m2k"],
    [/inércia|capacidade térmica/i, "ct_kj_m2k"],
    [/controle solar|bloqueio/i, "fs_fator_solar"],
    [/luz/i, "tl_luz_visivel_pct"],
  ];
  const citados = criterios.filter(([re]) => re.test(texto)).map(([, key]) => key);
  if (citados.length === 0) return true;
  return placar.some((i) => citados.includes(i.key) && i.vencedor === lado);
}

export function calcularPlacar(a: Material, b: Material): ItemPlacar[] {
  return METRICAS_COMPARADOR.filter((m) => !naoSeAplica(a, m.key) && !naoSeAplica(b, m.key))
    .map((m) => {
      const valA = numeroCampo(a[m.key]);
      const valB = numeroCampo(b[m.key]);
      if (valA === null || valB === null) return null;

      let vencedor: "A" | "B" | "empate" = "empate";
      const muitoBaixaNosDois = inerciaMuitoBaixaNosDois(m.key, valA, valB);
      if (!empateTecnico(valA, valB) && !muitoBaixaNosDois) {
        vencedor = m.melhor === "menor" ? (valA < valB ? "A" : "B") : valA > valB ? "A" : "B";
      }

      const maxVal = Math.max(valA, valB, 0.0001);
      const pctA = Math.max(10, Math.round((valA / maxVal) * 100));
      const pctB = Math.max(10, Math.round((valB / maxVal) * 100));

      let vantagemTexto = muitoBaixaNosDois ? "Muito baixa nos dois" : "Empate técnico";
      if (vencedor !== "empate") {
        const menor = Math.min(valA, valB);
        const maior = Math.max(valA, valB);
        if (m.key === "rw_acustico_db") {
          const diff = Math.round((maior - menor) * 10) / 10;
          vantagemTexto = `+${formatarNumeroBr(diff, 1)} dB de silêncio`;
        } else if (m.key === "tl_luz_visivel_pct") {
          const diff = Math.round(maior - menor);
          vantagemTexto = `+${diff} p.p. de luz natural`;
        } else if (menor > 0 && maior / menor >= 1.25) {
          const ratio = formatarNumeroBr(maior / menor, 1);
          vantagemTexto =
            m.melhor === "menor"
              ? `${ratio}× melhor bloqueio térmico`
              : `${ratio}× maior capacidade térmica`;
        } else {
          vantagemTexto = m.seloVencedor;
        }
      }

      return { ...m, valA, valB, pctA, pctB, vencedor, vantagemTexto };
    })
    .filter((item): item is ItemPlacar => item !== null);
}

function resolverClimaInmet(cidade: MunicipioSelecionado | null): {
  municipioClima: MunicipioClima;
  estacao: EstacaoInmetResumo;
  tempMaxVerao: number;
  tempMinInverno: number;
  riscoMofoNivel: string;
  ajusteAltitudeC: number;
} | null {
  if (!cidade) return null;
  const mun = buscarMunicipioPorNomeUf(cidade.nome, cidade.uf);
  if (!mun) return null;
  const estacao = obterEstacaoDoMunicipio(mun);
  const meses = estacao.meses ?? [];
  if (meses.length === 0) return null;
  const riscoMofo = calcularRiscoCondensacao(estacao, mun.altitude);
  const { ajusteAltitudeC } = riscoMofo;
  const tempMaxVerao = Math.max(...meses.map((m) => m.tempMax)) + ajusteAltitudeC;
  const tempMinInverno = riscoMofo.mesMaisFrio.tempMin;
  return {
    municipioClima: mun,
    estacao,
    tempMaxVerao,
    tempMinInverno,
    riscoMofoNivel: riscoMofo.nivel,
    ajusteAltitudeC,
  };
}

/**
 * Temperatura da face interna no inverno. A ISO 13788 usa Rsi = 0,25 m²K/W em superfícies
 * opacas (avaliação de mofo) e 0,13 em vidros. O U cadastrado embute outro Rsi (0,13 em
 * paredes, 0,17 em coberturas), por isso a resistência total é refeita antes da conta.
 */
export function temperaturaSuperficialInverno(
  u: number,
  categoria: string,
  tInt: number,
  tExt: number,
): number {
  const rsiCadastro = categoria === "Coberturas" ? 0.17 : 0.13;
  const rsi = categoria === "Vidros" ? 0.13 : 0.25;
  const rTotal = 1 / u - rsiCadastro + rsi;
  return tInt - (rsi / rTotal) * (tInt - tExt);
}

export type StatusConformidade = ItemConformidade["statusA"];

/** Limites de U e CT da NBR 15575-4/-5 para as zonas da NBR 15220-3:2024. */
export function avaliarUParede(u: number, zona: number): StatusConformidade {
  if (zona <= 2) return u <= 2.7 ? "Atende" : "Crítico";
  return u <= 2.5 ? "Atende" : u <= 3.7 ? "Atenção" : "Crítico";
}

export function avaliarCtParede(ct: number, zona: number): StatusConformidade {
  if (zona >= 5) return "N/A";
  return ct >= 130 ? "Atende" : "Atenção";
}

export function avaliarUCobertura(u: number, zona: number): StatusConformidade {
  if (zona <= 2) return u <= 2.3 ? "Atende" : "Crítico";
  return u <= 1.5 ? "Atende" : u <= 2.3 ? "Atenção" : "Crítico";
}

export function gerarDossieComparativo(
  a: Material,
  b: Material,
  cidade: MunicipioSelecionado | null,
  orientacao: string,
  diretrizes: Array<Record<string, unknown>>,
  zonaInfo: ZonaBioclimaticaInfo | null = null,
): DossieComparativoCompleto {
  const categoria = detectarCategoria(a);
  const placar = calcularPlacar(a, b);
  const clima = resolverClimaInmet(cidade);

  const nomeA = nomeMaterial(a);
  const nomeB = nomeMaterial(b);
  const internaA = paredeSoInterna(a);
  const internaB = paredeSoInterna(b);
  const temParedeInterna = internaA || internaB;

  const uA = numeroCampo(a.u_w_m2k);
  const uB = numeroCampo(b.u_w_m2k);
  const ctA = numeroCampo(a.ct_kj_m2k);
  const ctB = numeroCampo(b.ct_kj_m2k);
  const fsA = numeroCampo(a.fs_fator_solar);
  const fsB = numeroCampo(b.fs_fator_solar);
  const tlA = numeroCampo(a.tl_luz_visivel_pct);
  const tlB = numeroCampo(b.tl_luz_visivel_pct);
  const rwA = numeroCampo(a.rw_acustico_db);
  const rwB = numeroCampo(b.rw_acustico_db);

  // Características da Zona Bioclimática escolhida (NBR 15220-3:2024)
  const zonaNum = cidade?.zona ?? 3;
  const subzona = (cidade?.subzona ?? "").toUpperCase();
  const codigoZona = cidade ? `${cidade.zona}${subzona}` : "";
  const ehZonaFria = zonaNum <= 2;
  const ehInvernoRigoroso = subzona === "R" || zonaNum === 1;
  const ehSubzonaUmida = subzona === "A";
  const ehSubzonaSeca = subzona === "B";
  const ehZonaQuenteUmida = zonaNum >= 4 && ehSubzonaUmida;
  const ehZonaMuitoQuente = zonaNum >= 5;

  // Sem estação da cidade: mediana INMET dos municípios da subzona (as antigas
  // "temperaturas de projeto" por zona não tinham fonte documentada).
  const refZona = codigoZona ? referenciaClimaticaDaZona(codigoZona) : null;
  const tempProjVerao = refZona?.maxVeraoC ?? null;
  const tempProjInverno = refZona?.minInvernoC ?? null;

  // ── 1. Simulação Física Real (Impacto no Dia a Dia) ──
  const impactosFisicos: CardImpactoFisico[] = [];
  const tempExtVerao = clima
    ? clima.tempMaxVerao
    : tempProjVerao !== null
      ? tempProjVerao
      : 34;
  const tempExtInverno = clima
    ? clima.tempMinInverno
    : tempProjInverno !== null
      ? tempProjInverno
      : 10;

  if (categoria === "Vidros" && fsA !== null && fsB !== null) {
    // Pico de sol na fachada em céu limpo de março (o mesmo do simulador educativo), 4 m² de janela típica.
    const areaJanela = 4;
    const radIncidente =
      PICO_SOL_FACHADA_MARCO[
        orientacao === "Sul" ? "S" : orientacao === "Oeste" ? "O" : orientacao === "Leste" ? "L" : "N"
      ].wm2;
    const wattsA = Math.round(fsA * radIncidente * areaJanela);
    const wattsB = Math.round(fsB * radIncidente * areaJanela);
    const btuDiff = Math.round(Math.abs(wattsA - wattsB) * 3.412);
    const venc = empateTecnico(wattsA, wattsB) ? "empate" : wattsA < wattsB ? "A" : "B";
    const reducaoPct =
      Math.max(wattsA, wattsB) > 0
        ? Math.round((Math.abs(wattsA - wattsB) / Math.max(wattsA, wattsB)) * 100)
        : 0;

    impactosFisicos.push({
      id: "carga-solar-vidro",
      titulo: `Calor entrando por uma janela de ${areaJanela} m²`,
      subtitulo: `Cenário de pico solar (${radIncidente} W/m²${orientacao ? ` · Fachada ${orientacao}` : ""})`,
      valorA: `${formatarNumeroBr(wattsA, 0)} W`,
      valorB: `${formatarNumeroBr(wattsB, 0)} W`,
      destaque:
        venc === "empate"
          ? "Carga solar equivalente"
          : `Vence ${venc} · -${reducaoPct}% de calor (~${formatarNumeroBr(btuDiff, 0)} BTU/h a menos no AC)`,
      explicacao:
        "Quanto menos Watts solares atravessam o vidro, menor o esforço do ar-condicionado nos horários de pico. O sol usado aqui é um valor arredondado de céu limpo: muda com o mês e a cidade.",
      vencedor: venc,
    });

    if (tlA !== null && tlB !== null && fsA > 0 && fsB > 0) {
      const lsgA = (tlA / 100) / fsA;
      const lsgB = (tlB / 100) / fsB;
      const vencLsg = Math.abs(lsgA - lsgB) < 0.05 ? "empate" : lsgA > lsgB ? "A" : "B";
      impactosFisicos.push({
        id: "seletividade-lsg",
        titulo: "Índice de Seletividade (Luz vs Calor · LSG)",
        subtitulo: "Transmissão luminosa ÷ fator solar",
        valorA: `${formatarNumeroBr(lsgA, 2)}`,
        valorB: `${formatarNumeroBr(lsgB, 2)}`,
        destaque:
          vencLsg === "empate"
            ? "Eficiência luminosa equivalente"
            : `Vence ${vencLsg} · Entrega mais luz natural por unidade de calor`,
        explicacao:
          "Vidros com LSG alto deixam o ambiente claro e agradável sem transformá-lo em estufa.",
        vencedor: vencLsg,
      });
    }
  } else if (!temParedeInterna && uA !== null && uB !== null) {
    // Envoltória opaca (Parede 20 m² ou Cobertura 40 m²): temperatura sol-ar no verão
    const areaRef = categoria === "Coberturas" ? 40 : 20;
    const tempSolAr =
      categoria === "Coberturas"
        ? tempExtVerao + 18
        : orientacao === "Oeste"
          ? tempExtVerao + 12
          : tempExtVerao + 8;
    const deltaT = Math.max(1, tempSolAr - 24);
    const wattsA = Math.round(uA * deltaT * areaRef);
    const wattsB = Math.round(uB * deltaT * areaRef);
    const btuDiff = Math.round(Math.abs(wattsA - wattsB) * 3.412);
    const venc = empateTecnico(wattsA, wattsB) ? "empate" : wattsA < wattsB ? "A" : "B";
    const reducaoPct =
      Math.max(wattsA, wattsB) > 0
        ? Math.round((Math.abs(wattsA - wattsB) / Math.max(wattsA, wattsB)) * 100)
        : 0;

    impactosFisicos.push({
      id: "fluxo-calor-verao",
      titulo: `Calor atravessando ${areaRef} m² de ${categoria === "Coberturas" ? "telhado" : "parede"} no pico`,
      subtitulo: `Estimativa física q = U × ΔT (T_ext ≈ ${formatarNumeroBr(tempExtVerao, 1)} °C + sol)`,
      valorA: `${formatarNumeroBr(wattsA, 0)} W`,
      valorB: `${formatarNumeroBr(wattsB, 0)} W`,
      destaque:
        venc === "empate"
          ? "Fluxo térmico equivalente"
          : `Vence ${venc} · -${reducaoPct}% de calor (~${formatarNumeroBr(btuDiff, 0)} BTU/h economizados)`,
      explicacao:
        "Simulação do ganho térmico por condução no horário mais quente. Reduzir essa carga diminui diretamente a conta de energia.",
      vencedor: venc,
    });
  }

  // Temperatura superficial interna no inverno / risco de mofo (ISO 13788) — adaptado à Zona
  if (!temParedeInterna && uA !== null && uB !== null) {
    if (tempExtInverno >= 18) {
      // Sem frio na cidade não há o que testar no inverno; simulamos diferencial térmico com ar-condicionado (T_int 23 °C vs T_ext projeto)
      const tIntAc = 23;
      // Rsi da NBR 15220-2:2022, Tabela 7: fluxo descendente 0,17 (cobertura) e horizontal 0,13
      const rsi = categoria === "Coberturas" ? 0.17 : 0.13;
      const tsiA = tIntAc + rsi * uA * Math.max(4, tempExtVerao - tIntAc);
      const tsiB = tIntAc + rsi * uB * Math.max(4, tempExtVerao - tIntAc);
      const diffTsi = Math.abs(tsiA - tsiB);
      const vencSuperf = diffTsi < 0.2 ? "empate" : tsiA < tsiB ? "A" : "B";
      impactosFisicos.push({
        id: "temperatura-superficie-calor",
        titulo: `Temperatura da face interna no calor (Zona ${codigoZona})`,
        subtitulo: `Ambiente climatizado (23 °C) vs exterior (${formatarNumeroBr(tempExtVerao, 1)} °C) · Sem inverno frio na cidade`,
        valorA: `${formatarNumeroBr(tsiA, 1)} °C`,
        valorB: `${formatarNumeroBr(tsiB, 1)} °C`,
        destaque:
          vencSuperf === "empate"
            ? "Radiação interna equivalente"
            : `Vence ${vencSuperf} · Superfície interna -${formatarNumeroBr(diffTsi, 1)} °C mais fresca`,
        explicacao: ehSubzonaUmida
          ? "Na subzona quente e úmida, manter a face interna fresca sem reter calor noturno reduz abafamento e evita fungos por alta umidade."
          : "Na subzona quente e seca, reduzir a temperatura radiante interna diminui a sensação de calor mesmo com ar-condicionado ligado.",
        vencedor: vencSuperf,
      });
    } else {
      const tInt = 20;
      const tExtSim = tempExtInverno;
      const tsiA = temperaturaSuperficialInverno(uA, categoria, tInt, tExtSim);
      const tsiB = temperaturaSuperficialInverno(uB, categoria, tInt, tExtSim);
      const diffTsi = Math.abs(tsiA - tsiB);
      const vencInverno = diffTsi < 0.2 ? "empate" : tsiA > tsiB ? "A" : "B";

      impactosFisicos.push({
        id: "parede-fria-mofo",
        titulo: `Temperatura interna da superfície no inverno (ISO 13788${codigoZona ? ` · Zona ${codigoZona}` : ""})`,
        subtitulo: `T_int = 20 °C · T_ext mínima = ${formatarNumeroBr(tExtSim, 1)} °C${clima ? ` (${clima.estacao.nome}${clima.ajusteAltitudeC ? ", ajustada à altitude" : ""})` : refZona ? ` (mediana INMET Zona ${codigoZona})` : " (referência genérica)"}`,
        valorA: `${formatarNumeroBr(tsiA, 1)} °C`,
        valorB: `${formatarNumeroBr(tsiB, 1)} °C`,
        destaque:
          vencInverno === "empate"
            ? "Proteção contra condensação equivalente"
            : `Vence ${vencInverno} · Superfície +${formatarNumeroBr(diffTsi, 1)} °C mais quente (menor risco de mofo)`,
        explicacao: ehInvernoRigoroso || (zonaNum === 3 && ehSubzonaUmida)
          ? `Na Zona ${codigoZona || "fria/úmida"}, a condensação em superfícies frias é crítica: manter a face interna mais quente afasta o ponto de orvalho e evita mofo.`
          : "Quanto mais quente fica a face interna no inverno, mais longe ela fica do ponto de orvalho — evitando condensação e mofo.",
        vencedor: vencInverno,
      });
    }
  }

  // Conforto acústico traduzido em percepção humana
  if (rwA !== null && rwB !== null) {
    const diffDb = Math.abs(rwA - rwB);
    const vencRw = diffDb < 0.5 ? "empate" : rwA > rwB ? "A" : "B";
    const reducaoEnergiaPct = Math.round((1 - Math.pow(10, -diffDb / 10)) * 100);
    impactosFisicos.push({
      id: "acustica-real",
      titulo: "Atenuação real de ruído externo (Acústica)",
      subtitulo: "Escala logarítmica: cada +3 dB corta metade da energia sonora",
      valorA: `${formatarNumeroBr(rwA, 0)} dB`,
      valorB: `${formatarNumeroBr(rwB, 0)} dB`,
      destaque:
        vencRw === "empate"
          ? "Isolamento acústico equivalente"
          : `Vence ${vencRw} · +${formatarNumeroBr(diffDb, 0)} dB (~${reducaoEnergiaPct}% menos energia sonora)`,
      explicacao:
        diffDb >= 8
          ? "Diferença altamente perceptível ao ouvido humano — reduz quase pela metade a sensação de ruído da rua."
          : diffDb >= 3
            ? "Diferença claramente perceptível no dia a dia em quartos, home offices e ruas movimentadas."
            : "Diferença sutil ao ouvido humano; a vedação das esquadrias e frestas pesa mais.",
      vencedor: vencRw,
    });
  }

  // ── 2. Quadro de Conformidade Normativa parametrizado pela Zona (ABNT NBR 15220-3:2024 / NBR 15575) ──
  const conformidade: ItemConformidade[] = [];
  const labelZona = codigoZona ? `Zona ${codigoZona}` : "NBR 15220-3:2024";

  // Sem cidade escolhida não há zona, então não há limite a verificar.
  const fonteLimites =
    "edição de 2021, com as zonas de 2024 conforme o projeto da Emenda 1; confira o texto final na ABNT";

  if (cidade && categoria === "Paredes" && !(internaA && internaB)) {
    const seExterna = (interna: boolean, status: StatusConformidade) =>
      interna ? "N/A" : status;
    if (uA !== null && uB !== null) {
      conformidade.push({
        criterio: `Transmitância térmica de parede externa (U) · ${labelZona}`,
        referencia: ehZonaFria
          ? `≤ 2,7 W/m²K (NBR 15575-4, ${fonteLimites})`
          : `≤ 3,7 W/m²K com absortância até 0,6; ≤ 2,5 acima disso (NBR 15575-4, ${fonteLimites})`,
        statusA: seExterna(internaA, avaliarUParede(uA, zonaNum)),
        statusB: seExterna(internaB, avaliarUParede(uB, zonaNum)),
        nota: ehZonaFria
          ? "Acima do limite, a norma pede avaliação por simulação computacional."
          : "\"Atenção\" = só atende com pintura externa clara (absortância até 0,6).",
      });
    }
    if (ctA !== null && ctB !== null) {
      conformidade.push({
        criterio: `Capacidade térmica de parede externa (CT) · ${labelZona}`,
        referencia:
          zonaNum >= 5
            ? `Sem exigência nas zonas 5 e 6 (NBR 15575-4, ${fonteLimites})`
            : `≥ 130 kJ/m²K nas zonas 1 a 4 (NBR 15575-4, ${fonteLimites})`,
        statusA: seExterna(internaA, avaliarCtParede(ctA, zonaNum)),
        statusB: seExterna(internaB, avaliarCtParede(ctB, zonaNum)),
        nota:
          zonaNum >= 5
            ? "O critério não se aplica a esta zona."
            : "Abaixo de 130, a parede externa precisa ser avaliada por simulação computacional.",
      });
    }
  } else if (cidade && categoria === "Coberturas" && uA !== null && uB !== null) {
    conformidade.push({
      criterio: `Transmitância térmica de cobertura (U) · ${labelZona}`,
      referencia: ehZonaFria
        ? `≤ 2,3 W/m²K (NBR 15575-5, ${fonteLimites})`
        : `≤ 2,3 W/m²K com absortância até ${ehZonaMuitoQuente ? "0,4" : "0,6"}; ≤ 1,5 acima disso (NBR 15575-5, ${fonteLimites})`,
      statusA: avaliarUCobertura(uA, zonaNum),
      statusB: avaliarUCobertura(uB, zonaNum),
      nota: ehZonaFria
        ? "Acima do limite, a norma pede avaliação por simulação computacional."
        : ehZonaMuitoQuente
          ? "\"Atenção\" = só atende com telhado claro. Ático ventilado pode ampliar o limite (fator FT), não considerado aqui."
          : "\"Atenção\" = só atende com telhado claro (absortância até 0,6).",
    });
  }

  // Face externa metálica precisa de emitância comprovada nas zonas 3 a 6 (Tabela 13 da Parte 4 e Tabela 5 da Parte 5).
  const faceMetalica = (m: Material) =>
    /telha (met[aá]lica|de a[cç]o|a[cç]o)|chapa met[aá]lica/i.test(textoCampo(m, "composicao_exata"));
  if (
    cidade &&
    zonaNum >= 3 &&
    categoria !== "Vidros" &&
    (faceMetalica(a) || faceMetalica(b))
  ) {
    conformidade.push({
      criterio: `Emitância da face metálica externa · ${labelZona}`,
      referencia: "> 0,7 nas zonas 3 a 6, comprovada por ensaio (NBR 15575)",
      statusA: faceMetalica(a) ? "Atenção" : "N/A",
      statusB: faceMetalica(b) ? "Atenção" : "N/A",
      nota: "Peça ao fabricante o relatório de ensaio da emitância; sem ele, o limite de U não basta.",
    });
  }

  // ── 3. Score Ponderado de Adequação (0 a 10) adaptado à Zona + Subzona ──
  let ptsA = 0;
  let ptsB = 0;
  let pesoTotal = 0;

  const pesoU = ehZonaFria || ehZonaMuitoQuente || orientacao === "Oeste" ? 4.2 : 3.2;
  const pesoFS =
    categoria === "Vidros"
      ? orientacao === "Oeste" || zonaNum >= 4
        ? 4.4
        : ehZonaFria && orientacao === "Norte"
          ? 2.0
          : 3.0
      : 0;
  // Em subzonas quentes e úmidas (4A, 5A, 6A), inércia pesada não é prioridade; em frias (1,2) e secas (B), inércia vale mais
  const pesoCT =
    categoria === "Paredes"
      ? ehSubzonaSeca || ehZonaFria
        ? 2.4
        : ehZonaQuenteUmida
          ? 0.4
          : 1.4
      : 0.6;
  const pesoTL = categoria === "Vidros" ? 1.8 : 0;
  const pesoRw = rwA !== null && rwB !== null ? 2.5 : 0;

  const pontuarMenorMelhor = (va: number | null, vb: number | null, peso: number) => {
    if (va === null || vb === null || peso <= 0) return;
    pesoTotal += peso;
    if (empateTecnico(va, vb)) {
      ptsA += peso;
      ptsB += peso;
      return;
    }
    const min = Math.min(va, vb);
    ptsA += peso * Math.min(1, min / Math.max(va, 0.01));
    ptsB += peso * Math.min(1, min / Math.max(vb, 0.01));
  };

  const pontuarMaiorMelhor = (
    va: number | null,
    vb: number | null,
    peso: number,
    equivalentes = false,
  ) => {
    if (va === null || vb === null || peso <= 0) return;
    pesoTotal += peso;
    if (equivalentes || empateTecnico(va, vb)) {
      ptsA += peso;
      ptsB += peso;
      return;
    }
    const max = Math.max(va, vb, 0.01);
    ptsA += peso * (va / max);
    ptsB += peso * (vb / max);
  };

  pontuarMenorMelhor(uA, uB, pesoU);
  pontuarMenorMelhor(fsA, fsB, pesoFS);
  pontuarMaiorMelhor(
    ctA,
    ctB,
    pesoCT,
    ctA !== null && ctB !== null && inerciaMuitoBaixaNosDois("ct_kj_m2k", ctA, ctB),
  );
  pontuarMaiorMelhor(tlA, tlB, pesoTL);
  pontuarMaiorMelhor(rwA, rwB, pesoRw);

  // Só pesos por zona não bastam: com um critério dominante (telhados), a nota ficava igual em
  // todo o país. Os pontos perdidos crescem com a exigência do clima da cidade, na mesma
  // proporção para os dois materiais, então o ajuste não inverte o vencedor.
  const tempMinCidade = clima?.tempMinInverno ?? tempProjInverno;
  const tempMaxCidade = clima?.tempMaxVerao ?? tempProjVerao;
  const exigencia =
    tempMinCidade !== null && tempMaxCidade !== null
      ? exigenciaDoClima(tempMinCidade, tempMaxCidade)
      : 1;
  const notaFinal = (pts: number) =>
    pesoTotal > 0 ? Math.round((1 - (1 - pts / pesoTotal) * exigencia) * 100) / 10 : 7.5;
  const scoreA = notaFinal(ptsA);
  const scoreB = notaFinal(ptsB);
  // Divisória interna e parede de fachada não disputam o mesmo lugar na obra
  const usosDiferentes = internaA !== internaB;
  const vencedorGeral: "A" | "B" | "empate" =
    usosDiferentes || Math.abs(scoreA - scoreB) < 0.3 ? "empate" : scoreA > scoreB ? "A" : "B";

  const venceA = placar.some((i) => i.vencedor === "A");
  const venceB = placar.some((i) => i.vencedor === "B");
  const tudoEmpatado = placar.length > 0 && !venceA && !venceB;
  const leituraEmpate = tudoEmpatado
    ? "praticamente empatam em todos os critérios com dado na fonte. A nota compara um com o outro; não é uma nota absoluta"
    : venceA && venceB
      ? "apresentam desempenho equilibrado, cada um vencendo em critérios distintos"
      : "ficam muito próximos, com diferença pequena no total";

  const nomeVencedor = vencedorGeral === "A" ? nomeA : nomeB;
  const nomeInterna = internaA ? nomeA : nomeB;
  const nomeExterna = internaA ? nomeB : nomeA;
  const avisoParedeInterna = !temParedeInterna
    ? null
    : usosDiferentes
      ? `${nomeInterna} tem gesso dos dois lados: é parede para dentro de casa e não pode ser usada como fachada. Por isso não mostramos aqui o calor do sol nem o risco de mofo.`
      : "Os dois têm gesso dos dois lados: são paredes para dentro de casa e não podem ser usados como fachada. Por isso não mostramos aqui o calor do sol, o risco de mofo nem os limites para parede externa.";
  // A nota só compara os dois: o melhor do par ainda pode passar do limite da norma.
  const statusVencedor = (i: ItemConformidade) =>
    vencedorGeral === "A" ? i.statusA : vencedorGeral === "B" ? i.statusB : "N/A";
  const vencedorForaDaNorma = conformidade.some((i) => statusVencedor(i) === "Crítico");
  const tituloVeredito = usosDiferentes
    ? `Para fachada, só serve: ${nomeExterna}`
    : vencedorGeral === "empate"
      ? "Empate técnico — escolha conforme prioridade de obra e orçamento"
      : vencedorForaDaNorma
        ? `${nomeVencedor} tem a melhor nota, mas passa do limite da norma`
        : `${nomeVencedor} entrega melhor desempenho técnico para este cenário`;

  const contextoLocal = cidade
    ? `${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona}${clima ? ` · T_máx ${formatarNumeroBr(clima.tempMaxVerao, 1)} °C / T_mín ${formatarNumeroBr(clima.tempMinInverno, 1)} °C INMET${clima.ajusteAltitudeC ? " ajustado à altitude" : ""}` : ""})`
    : "cenário bioclimático brasileiro padrão (selecione uma cidade para personalizar)";

  const avisoNorma = vencedorForaDaNorma
    ? `${nomeVencedor} passa do limite de transmitância térmica (U) da NBR 15575 para a ${labelZona}. Antes de escolher, acrescente isolamento ou peça a avaliação por simulação.`
    : null;

  const resumoExecutivo = usosDiferentes
    ? `${nomeInterna} é parede interna, então não há vencedor geral. As notas (${formatarNumeroBr(scoreA, 1)} para A e ${formatarNumeroBr(scoreB, 1)} para B) comparam só os números de isolamento e inércia.`
    : vencedorGeral === "empate"
      ? `Avaliando ${contextoLocal}${orientacao ? ` na fachada ${orientacao}` : ""}, ${nomeA} (${formatarNumeroBr(scoreA, 1)}/10) e ${nomeB} (${formatarNumeroBr(scoreB, 1)}/10) ${leituraEmpate}.`
      : `Para ${contextoLocal}${orientacao ? ` na fachada ${orientacao}` : ""}, ${nomeVencedor} atingiu ${formatarNumeroBr(Math.max(scoreA, scoreB), 1)}/10 contra ${formatarNumeroBr(Math.min(scoreA, scoreB), 1)}/10 do concorrente, pelos critérios de pontuação do Vector-X, que não substituem a verificação de norma.`;

  // ── 4. Quando escolher A vs Quando escolher B ──
  const quandoEscolherA: string[] = [];
  const quandoEscolherB: string[] = [];
  for (const item of placar) {
    if (item.vencedor === "empate") continue;
    const [ganha, perde] =
      item.vencedor === "A" ? [item.valA, item.valB] : [item.valB, item.valA];
    // Sem múltiplo que chame atenção, mostra os números em vez de repetir o nome do critério
    const vantagem =
      item.vantagemTexto === item.seloVencedor
        ? `${Math.max(ganha, perde) / Math.min(ganha, perde) < 1.1 ? "um pouco melhor" : "melhor"} (${formatarNumeroBr(ganha)} contra ${formatarNumeroBr(perde)}${item.unit ? ` ${item.unit}` : ""})`
        : item.vantagemTexto;
    (item.vencedor === "A" ? quandoEscolherA : quandoEscolherB).push(
      `${item.labelCurto}: ${vantagem}`,
    );
  }
  const emComum: string[] = [];
  for (const item of placar) {
    if (item.vencedor !== "empate") continue;
    const unidade = item.unit ? ` ${item.unit}` : "";
    const valores =
      item.valA === item.valB
        ? `${formatarNumeroBr(item.valA)}${unidade}`
        : `${formatarNumeroBr(item.valA)} e ${formatarNumeroBr(item.valB)}${unidade}`;
    const leitura = inerciaMuitoBaixaNosDois(item.key, item.valA, item.valB)
      ? "muito baixa nos dois"
      : item.valA === item.valB
        ? "igual nos dois"
        : "praticamente igual";
    emComum.push(`${item.labelCurto}: ${leitura} (${valores})`);
  }

  const brilhaA = textoCampo(a, "onde_brilha");
  const brilhaB = textoCampo(b, "onde_brilha");
  if (brilhaA && brilhaA === brilhaB) {
    // Elogio de isolamento, inércia ou luz já aparece com os números na linha do critério
    if (elogioValeNoDuelo(brilhaA, "A", [])) emComum.push(brilhaA);
  } else {
    if (brilhaA && elogioValeNoDuelo(brilhaA, "A", placar)) quandoEscolherA.push(brilhaA);
    if (brilhaB && elogioValeNoDuelo(brilhaB, "B", placar)) quandoEscolherB.push(brilhaB);
  }
  const custoA = textoCampo(a, "faixa_custo");
  const custoB = textoCampo(b, "faixa_custo");
  if (custoA && custoA === custoB) {
    emComum.push(`Faixa de custo: ${custoA} (indicação geral, sem fonte de preços)`);
  } else {
    if (custoA) quandoEscolherA.push(`Faixa de custo: ${custoA} (indicação geral, sem fonte de preços)`);
    if (custoB) quandoEscolherB.push(`Faixa de custo: ${custoB} (indicação geral, sem fonte de preços)`);
  }

  const usoInterno = "Paredes dentro de casa, como a divisória entre dois cômodos";
  if (internaA && internaB) emComum.push(usoInterno);
  else if (internaA) quandoEscolherA.unshift(usoInterno);
  else if (internaB) quandoEscolherB.unshift(usoInterno);

  const outrosCriterios =
    categoria === "Coberturas"
      ? "peso, inclinação do telhado, manutenção e preço"
      : categoria === "Vidros"
        ? "cor, segurança, disponibilidade e preço"
        : "espessura, peso, mão de obra e preço";
  const avisoEmpate = tudoEmpatado
    ? `No desempenho, os dois praticamente empatam. Decida por ${outrosCriterios}.`
    : null;
  if (!tudoEmpatado) {
    const semVantagem = `Não vence em nenhum critério medido aqui. Só compensa por outros motivos: ${outrosCriterios}.`;
    if (quandoEscolherA.length === 0) quandoEscolherA.push(semVantagem);
    if (quandoEscolherB.length === 0) quandoEscolherB.push(semVantagem);
  }

  // ── 5. Checklist Prático de Execução em Obra ──
  const checklistObra: string[] = [];
  if (categoria === "Paredes") {
    checklistObra.push(
      "Use cores claras na face externa (absortância α ≤ 0,5) em fachadas ensolaradas para reduzir o aquecimento da parede pelo sol.",
    );
    checklistObra.push(
      "Em paredes de drywall ou leves, garanta banda acústica perimetral, vedação de tomadas opostas e preenchimento contínuo da lã mineral sem frestas.",
    );
    checklistObra.push(
      "Em regiões frias/úmidas (Zonas 1 e 2), trate pontes térmicas em pilares e vigas de concreto aparente para evitar condensação localizada (mofo).",
    );
  } else if (categoria === "Coberturas") {
    checklistObra.push(
      "Combine a cobertura escolhida com ventilação permanente no ático (entrada no beiral + exaustão na cumeeira) para dissipar o bolsão de ar quente.",
    );
    checklistObra.push(
      "Prefira acabamento superior claro ou de alta refletância solar — reduz drasticamente a carga térmica antes mesmo de atingir o isolante.",
    );
    checklistObra.push(
      "Verifique fixação, vedação contra chuva dirigida e compatibilidade acústica para chuva forte em telhas metálicas/sanduíche.",
    );
  } else if (categoria === "Vidros") {
    checklistObra.push(
      "O vidro sozinho não faz milagre: especifique esquadria com boa vedação (borrachas EPDM / classe acústica compatível) para não perder dB pelas frestas.",
    );
    checklistObra.push(
      "Para vidros duplos/insulados, confirme previamente com o serralheiro a espessura total do canal do perfil (ex.: 26 mm para 6+16+4).",
    );
    checklistObra.push(
      "Em fachadas Oeste ou Noroeste, combine o vidro seletivo com sombreamento externo (brise ou persiana) — bloqueia o calor antes de tocar o vidro.",
    );
  }
  if (orientacao === "Oeste") {
    checklistObra.push(
      "Atenção especial à Fachada Oeste: priorize sombreamento vertical/móvel para barrar o sol baixo das 15h às 18h.",
    );
  } else if (orientacao === "Sul" && zonaNum <= 2) {
    checklistObra.push(
      "Fachada Sul em zona fria: evite encostar armários fechados diretamente na parede externa sem ventilação traseira para prevenir mofo.",
    );
  }
  for (const g of diretrizes.slice(0, 3)) {
    const txt = textoCampo(g as Material, "diretriz", "nome");
    if (txt) checklistObra.push(`Diretriz para a Zona ${codigoZona}: ${txt}`);
  }

  return {
    categoria,
    scoreA,
    scoreB,
    vencedorGeral,
    tituloVeredito,
    resumoExecutivo,
    placar,
    impactosFisicos,
    conformidade,
    quandoEscolherA,
    quandoEscolherB,
    emComum,
    avisoEmpate,
    avisoParedeInterna,
    avisoNorma,
    checklistObra,
    zonaResumo: zonaInfo
      ? {
          codigo: zonaInfo.codigo || codigoZona,
          nome: zonaInfo.nome || "",
          amplitudeTermica: zonaInfo.amplitude_termica || "",
          desafioVerao: zonaInfo.desafio_verao || "",
          desafioInverno: zonaInfo.desafio_inverno || "",
          normaReferencia: zonaInfo.norma_referencia || "ABNT NBR 15220-3:2024",
        }
      : null,
    climaInmet: clima
      ? {
          estacaoNome: `${clima.estacao.nome} (${clima.estacao.uf})`,
          distanciaKm: Math.round(clima.municipioClima.distanciaEstacaoKm),
          tempMaxVerao: clima.tempMaxVerao,
          tempMinInverno: clima.tempMinInverno,
          umidadeMediaPct: clima.municipioClima.umidadeMediaAnual,
          chuvaAnualMm: Math.round(clima.estacao.chuvaAnualMm),
          riscoMofoNivel: clima.riscoMofoNivel,
          ajusteAltitudeC: clima.ajusteAltitudeC,
        }
      : null,
  };
}

function escreverParagrafo(
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  fontSize = 8.5,
): number {
  pdf.setFontSize(fontSize);
  const lines = pdf.splitTextToSize(text || "N/D na fonte", width) as string[];
  pdf.text(lines, x, y);
  return y + lines.length * (fontSize * 0.43) + 2;
}

export function exportarDossiePdfAvancado(
  a: Material,
  b: Material,
  dossie: DossieComparativoCompleto,
  cidade: MunicipioSelecionado | null,
  orientacao: string,
) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  // A Helvetica embutida no jsPDF não tem estes sinais e imprime lixo no lugar deles.
  const paraPdf = (t: string) =>
    t.replace(/≤ ?/g, "até ").replace(/≥ ?/g, "mínimo ").replace(/✓ ?/g, "- ").replace(/ΔT/g, "dT").replace(/≈/g, "~").replace(/[−–—]/g, "-");
  const textoOriginal = pdf.text.bind(pdf);
  pdf.text = ((t: string | string[], ...resto: unknown[]) =>
    (textoOriginal as (...args: unknown[]) => unknown)(
      Array.isArray(t) ? t.map(paraPdf) : paraPdf(t),
      ...resto,
    )) as typeof pdf.text;
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;

  const green: [number, number, number] = [27, 67, 50];
  const sage: [number, number, number] = [116, 156, 130];
  const terracotta: [number, number, number] = [200, 109, 81];
  const ink: [number, number, number] = [24, 34, 31];
  const muted: [number, number, number] = [88, 104, 96];

  let y = 0;
  let paginaAtual = 1;
  let secao = 0;

  const desenharRodape = () => {
    pdf.setDrawColor(220, 229, 221);
    pdf.line(margin, 285, pageW - margin, 285);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(...muted);
    pdf.text("Vector-X by EcomindsX · Dossiê Técnico Comparativo (ABNT NBR 15220-3:2024)", margin, 290);
    pdf.text(`Página ${paginaAtual}`, pageW - margin - 14, 290);
  };

  const novaPagina = () => {
    desenharRodape();
    pdf.addPage();
    paginaAtual += 1;
    pdf.setFillColor(...green);
    pdf.rect(0, 0, pageW, 12, "F");
    pdf.setTextColor(216, 230, 220);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.5);
    pdf.text(`VECTOR-X · ${nomeMaterial(a)} vs ${nomeMaterial(b)}`.slice(0, 95), margin, 7.8);
    y = 20;
  };

  const garantirEspaco = (altura: number) => {
    if (y + altura > 278) novaPagina();
  };

  // ── PÁGINA 1: CAPA EXECUTIVA + VEREDITO + SIMULAÇÃO FÍSICA ──
  pdf.setFillColor(...green);
  pdf.rect(0, 0, pageW, 44, "F");
  pdf.setTextColor(186, 218, 198);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("ECOMINDSX  |  VECTOR-X  ·  DOSSIÊ TÉCNICO COMPARATIVO DE MATERIAIS", margin, 11);
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(15.5);
  const titulo = `${nomeMaterial(a)}  vs  ${nomeMaterial(b)}`;
  for (let corpo = 15.5; corpo > 7 && pdf.getTextWidth(titulo) > contentW; ) {
    corpo -= 0.5;
    pdf.setFontSize(corpo);
  }
  pdf.text(titulo, margin, 22);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.2);
  const subHeader = [
    cidade ? `${cidade.nome}/${cidade.uf} · Zona ${cidade.zona}${cidade.subzona} (NBR 15220-3:2024)` : "Análise comparativa normativa",
    orientacao ? `Fachada ${orientacao}` : null,
    `Emitido em ${new Date().toLocaleDateString("pt-BR")}`,
  ]
    .filter(Boolean)
    .join("   |   ");
  pdf.text(subHeader, margin, 32);
  if (dossie.climaInmet) {
    pdf.setTextColor(216, 230, 220);
    pdf.setFontSize(dossie.climaInmet.ajusteAltitudeC ? 6.8 : 7.5);
    pdf.text(
      `Estação INMET: ${dossie.climaInmet.estacaoNome} (${dossie.climaInmet.distanciaKm} km) · T_máx ${formatarNumeroBr(dossie.climaInmet.tempMaxVerao, 1)} °C · T_mín ${formatarNumeroBr(dossie.climaInmet.tempMinInverno, 1)} °C${dossie.climaInmet.ajusteAltitudeC ? " (ajustadas à altitude)" : ""} · Chuva ${dossie.climaInmet.chuvaAnualMm} mm/ano`,
      margin,
      39,
    );
  }
  y = 52;

  // Cartão de Veredito + Notas 0-10
  pdf.setFillColor(237, 244, 238);
  pdf.roundedRect(margin, y, contentW, 38, 3, 3, "F");
  pdf.setTextColor(...green);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.8);
  pdf.text("VEREDITO EXECUTIVO & NOTA DE ADEQUAÇÃO AO CENÁRIO", margin + 5, y + 6.5);

  pdf.setTextColor(...ink);
  pdf.setFontSize(10.5);
  escreverParagrafo(pdf, dossie.tituloVeredito, margin + 5, y + 12.5, contentW - 60, 10.5);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(...muted);
  escreverParagrafo(pdf, dossie.resumoExecutivo, margin + 5, y + 22, contentW - 60, 8);

  // Caixas de Nota A e Nota B à direita
  const boxX = pageW - margin - 52;
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(boxX, y + 5, 23, 28, 2.5, 2.5, "F");
  pdf.roundedRect(boxX + 26, y + 5, 23, 28, 2.5, 2.5, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.setTextColor(...muted);
  pdf.text("MAT. A", boxX + 5.5, y + 11);
  pdf.text("MAT. B", boxX + 31.5, y + 11);
  pdf.setFontSize(15);
  pdf.setTextColor(...(dossie.vencedorGeral === "A" ? green : ink));
  pdf.text(formatarNumeroBr(dossie.scoreA, 1), boxX + 5, y + 22);
  pdf.setTextColor(...(dossie.vencedorGeral === "B" ? green : ink));
  pdf.text(formatarNumeroBr(dossie.scoreB, 1), boxX + 31, y + 22);
  pdf.setFontSize(6.5);
  pdf.setTextColor(...muted);
  pdf.text("/ 10", boxX + 8.5, y + 28);
  pdf.text("/ 10", boxX + 34.5, y + 28);

  y += 43;
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(...muted);
  y = escreverParagrafo(pdf, EXPLICACAO_NOTA, margin, y, contentW, 7.5);
  for (const aviso of [dossie.avisoParedeInterna, dossie.avisoNorma]) {
    if (!aviso) continue;
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...terracotta);
    y = escreverParagrafo(pdf, aviso, margin, y + 1, contentW, 8.5);
  }
  y += 5;

  // Seção 1: Simulação Física Real (Impacto no Dia a Dia)
  if (dossie.impactosFisicos.length > 0) {
    pdf.setTextColor(...green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text(`${++secao}. Simulação Física no Dia a Dia (Impacto Estimado)`, margin, y);
    y += 6;

    for (const card of dossie.impactosFisicos) {
      garantirEspaco(28);
      pdf.setFillColor(250, 251, 249);
      pdf.setDrawColor(220, 229, 221);
      pdf.roundedRect(margin, y, contentW, 25, 2.5, 2.5, "FD");
      pdf.setTextColor(...green);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.8);
      pdf.text(card.titulo, margin + 4, y + 5.5);
      pdf.setTextColor(...muted);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7);
      pdf.text(card.subtitulo, margin + 4, y + 9.8);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.5);
      pdf.setTextColor(...ink);
      pdf.text(`A: ${card.valorA}`, margin + 4, y + 15.2);
      pdf.text(`B: ${card.valorB}`, margin + 42, y + 15.2);
      pdf.setTextColor(...(card.vencedor === "empate" ? muted : green));
      pdf.text(card.destaque.slice(0, 62), margin + 80, y + 15.2);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.2);
      pdf.setTextColor(...muted);
      escreverParagrafo(pdf, card.explicacao, margin + 4, y + 20, contentW - 8, 7.2);
      y += 28;
    }
    y += 2;
  }

  // Seção 2: Placar Técnico com Barras Visuais
  if (dossie.placar.length > 0) {
    garantirEspaco(28);
    pdf.setTextColor(...green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text(`${++secao}. Placar Técnico Lado a Lado`, margin, y);
    y += 6;

    for (const item of dossie.placar) {
      garantirEspaco(20);
      pdf.setTextColor(...ink);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.5);
      pdf.text(`${item.labelCurto} — ${item.label}`, margin, y);
      pdf.setTextColor(...green);
      pdf.setFontSize(7.8);
      const badge = item.vencedor === "empate" ? item.vantagemTexto : `Vence ${item.vencedor}: ${item.vantagemTexto}`;
      pdf.text(badge, pageW - margin - pdf.getTextWidth(badge), y);
      y += 3.5;

      // Barra A
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.5);
      pdf.setTextColor(...green);
      pdf.text("A", margin, y + 3);
      pdf.setFillColor(232, 238, 233);
      pdf.roundedRect(margin + 6, y, 128, 3.5, 1.5, 1.5, "F");
      pdf.setFillColor(...(item.vencedor === "A" ? green : sage));
      pdf.roundedRect(margin + 6, y, Math.max(8, (128 * item.pctA) / 100), 3.5, 1.5, 1.5, "F");
      pdf.setTextColor(...ink);
      pdf.text(formatarMetrica(item.valA, item.unit), margin + 138, y + 3);
      y += 5.2;

      // Barra B
      pdf.setTextColor(...sage);
      pdf.text("B", margin, y + 3);
      pdf.setFillColor(232, 238, 233);
      pdf.roundedRect(margin + 6, y, 128, 3.5, 1.5, 1.5, "F");
      pdf.setFillColor(...(item.vencedor === "B" ? green : sage));
      pdf.roundedRect(margin + 6, y, Math.max(8, (128 * item.pctB) / 100), 3.5, 1.5, 1.5, "F");
      pdf.setTextColor(...ink);
      pdf.text(formatarMetrica(item.valB, item.unit), margin + 138, y + 3);
      y += 7;
    }
    y += 2;
  }

  // Seção 3: Conformidade Normativa (NBR 15220 / NBR 15575)
  if (dossie.conformidade.length > 0) {
    garantirEspaco(28);
    pdf.setTextColor(...green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text(`${++secao}. Verificação pela NBR 15575 (zonas da NBR 15220-3:2024)`, margin, y);
    y += 6;

    pdf.setFillColor(245, 246, 242);
    pdf.rect(margin, y, contentW, 7.5, "F");
    pdf.setTextColor(...green);
    pdf.setFontSize(7.5);
    pdf.text("CRITÉRIO & REFERÊNCIA", margin + 3, y + 5);
    pdf.text("MAT. A", margin + 126, y + 5);
    pdf.text("MAT. B", margin + 154, y + 5);
    y += 10;

    for (const row of dossie.conformidade) {
      garantirEspaco(14);
      pdf.setTextColor(...ink);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.text(row.criterio, margin + 3, y);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...(row.statusA === "Atende" ? green : terracotta));
      pdf.text(row.statusA, margin + 126, y);
      pdf.setTextColor(...(row.statusB === "Atende" ? green : terracotta));
      pdf.text(row.statusB, margin + 154, y);
      y += 3.8;
      pdf.setTextColor(...muted);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7);
      y = escreverParagrafo(pdf, `${row.referencia} · ${row.nota}`, margin + 3, y, contentW - 6, 7);
      pdf.setDrawColor(230, 236, 231);
      pdf.line(margin, y, pageW - margin, y);
      y += 4;
    }
    y += 2;
  }

  // Seção 4: Quando escolher A vs B + Checklist de Obra
  garantirEspaco(34);
  pdf.setTextColor(...green);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text(`${++secao}. Guia de Decisão & Recomendações de Obra`, margin, y);
  y += 6;

  pdf.setFontSize(8.5);
  if (dossie.avisoEmpate) {
    garantirEspaco(12);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...ink);
    y = escreverParagrafo(pdf, dossie.avisoEmpate, margin, y, contentW, 8.5) + 2;
  }
  const blocosDecisao: Array<[string, string[]]> = [
    [`Quando faz mais sentido escolher A (${nomeMaterial(a)}):`, dossie.quandoEscolherA],
    [`Quando faz mais sentido escolher B (${nomeMaterial(b)}):`, dossie.quandoEscolherB],
    ["Em comum (não ajuda a escolher):", dossie.emComum],
  ];
  for (const [titulo, itens] of blocosDecisao) {
    if (itens.length === 0) continue;
    garantirEspaco(14);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...green);
    pdf.text(titulo, margin, y);
    y += 4.5;
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...ink);
    for (const p of itens) {
      garantirEspaco(9);
      y = escreverParagrafo(pdf, `• ${p}`, margin + 2, y, contentW - 4, 8);
    }
    y += 2;
  }
  y += 1;

  garantirEspaco(16);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(...green);
  pdf.text("Checklist prático de especificação e execução em obra:", margin, y);
  y += 4.5;
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(...ink);
  for (const item of dossie.checklistObra) {
    garantirEspaco(9);
    y = escreverParagrafo(pdf, `✓ ${item}`, margin + 2, y, contentW - 4, 8);
  }
  y += 4;

  // Seção 5: Fichas Técnicas Completas
  garantirEspaco(26);
  pdf.setTextColor(...green);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text(`${++secao}. Fichas Técnicas, Fontes e Rastreabilidade`, margin, y);
  y += 7;

  [a, b].forEach((material, index) => {
    garantirEspaco(34);
    pdf.setFillColor(248, 246, 241);
    pdf.roundedRect(margin, y - 4, contentW, 9.5, 2, 2, "F");
    pdf.setTextColor(...green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.5);
    pdf.text(`Material ${index === 0 ? "A" : "B"} · ${nomeMaterial(material)}`, margin + 3, y + 2.2);
    y += 9;

    const refLimpa = formatarReferenciasNormativas(material);
    const sections: Array<[string, string]> = [
      ["Composição exata", textoCampo(material, "composicao_exata") || "N/D na fonte"],
      ["Onde brilha", textoCampo(material, "onde_brilha") || "N/D na fonte"],
      ["Onde pega / pontos de atenção", textoCampo(material, "onde_pega") || "N/D na fonte"],
      [
        "Faixa de custo",
        textoCampo(material, "faixa_custo")
          ? `${textoCampo(material, "faixa_custo")}. ${AVISO_FAIXA_CUSTO}`
          : "N/D na fonte",
      ],
      ["Normas técnicas de referência", refLimpa.normas],
      ["Origem dos dados técnicos", refLimpa.origemEnsaio],
    ];

    for (const [label, value] of sections) {
      garantirEspaco(12);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.5);
      pdf.setTextColor(...green);
      pdf.text(label, margin + 2, y);
      y += 3.5;
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...ink);
      y = escreverParagrafo(pdf, value, margin + 2, y, contentW - 4, 7.8);
    }
    y += 3;
  });

  garantirEspaco(14);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  pdf.setTextColor(...muted);
  escreverParagrafo(
    pdf,
    "Nota técnica: estudo orientativo gerado com base na ABNT NBR 15220-3:2024, NBR 15575, ISO 13788, séries climatológicas do INMET e fichas técnicas. Limites da NBR 15575: edição de 2021, com as zonas de 2024 conforme o projeto da Emenda 1; confira o texto final na ABNT antes de usar em documento técnico. Recomenda-se compatibilização pelo responsável técnico em projeto executivo.",
    margin,
    y,
    contentW,
    7,
  );
  desenharRodape();

  pdf.save("dossie-tecnico-comparativo-vectorx.pdf");
}

import { jsPDF } from "jspdf";
import {
  buscarMunicipioPorNomeUf,
  calcularRiscoCondensacao,
  formatarDistanciaComAlvo,
  obterEstacaoDoMunicipio,
  referenciaClimaticaDaZona,
  type EstacaoInmetResumo,
  type MunicipioClima,
} from "@/lib/climaBrasil";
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
  if (cat === "Vidros") {
    adicionarNorma("ISO 10456");
  }

  let origemEnsaio = "Base técnica normativa auditada (ABNT NBR 15220-2:2022)";
  if (fabricante && fabricante.toLowerCase() !== "genérico" && fabricante.toLowerCase() !== "generico") {
    origemEnsaio = linha
      ? `Ficha técnica oficial ${fabricante} · ${linha}`
      : `Ficha técnica oficial ${fabricante}`;
  } else if (linha) {
    origemEnsaio = `Catálogo de componentes ABNT (${linha})`;
  }

  return {
    normas: listaNormas.join(" · "),
    origemEnsaio,
  };
}

export type UsoParede = "externa" | "interna" | "nao-parede";

export type DetalheNotaCriterio = {
  criterio: string;
  regra: "Menor é melhor" | "Maior é melhor";
  peso: number;
  valorA: string;
  valorB: string;
  pontosA: number;
  pontosB: number;
  ativo: boolean;
};

export type DossieComparativoCompleto = {
  categoria: "Paredes" | "Coberturas" | "Vidros" | "Outro";
  usoA: UsoParede;
  usoB: UsoParede;
  avisoUsoParede: string | null;
  temParedeInterna: boolean;
  metodologiaNota: {
    formula: string;
    contextoPesos: string;
    pesoTotal: number;
    criterios: DetalheNotaCriterio[];
  };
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
    distanciaRotulo: string;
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
 * Classifica uma parede como vedação interna (divisória a seco / chapas de gesso nas duas faces)
 * ou vedação externa (fachada: alvenaria, concreto, placa cimentícia, ou sistemas de uso externo e interno).
 */
export function classificarUsoParede(material: Material): UsoParede {
  if (detectarCategoria(material) !== "Paredes") return "nao-parede";
  const aplicacao = textoCampo(material, "aplicacao").toLowerCase();
  const sub = textoCampo(material, "subcategoria").toLowerCase();
  const nome = nomeMaterial(material).toLowerCase();
  const comp = textoCampo(material, "composicao_exata").toLowerCase();
  const temExterna = /\bexternas?\b|\bfachadas?\b/.test(aplicacao);
  const temInterna = /\binternas?\b|divis[oó]ria/.test(aplicacao);
  // Sistemas de uso externo e interno (ex.: "Vedações Verticais Externas e Internas") podem atuar em fachada.
  if (temInterna && !temExterna) return "interna";
  if (
    (/\bdrywall\b/.test(sub) || /\bdrywall\b/.test(nome)) &&
    !/ciment[ií]cia/.test(nome) &&
    !/ciment[ií]cia/.test(comp)
  ) {
    return "interna";
  }
  return "externa";
}

export function rotuloUsoMaterial(material: Material): string | null {
  const uso = classificarUsoParede(material);
  if (uso === "interna") return "Vedação interna (divisória)";
  if (uso === "externa") {
    const aplicacao = textoCampo(material, "aplicacao").toLowerCase();
    if (/\bexternas?\b/.test(aplicacao) && /\binternas?\b/.test(aplicacao)) {
      return "Vedação externa e interna";
    }
    return "Vedação externa (fachada)";
  }
  return null;
}

/** Remove alegações de desempenho acústico quando `rw_acustico_db` não está documentado na fonte. */
export function sanearTextoSemRw(texto: string, material: Material): string {
  if (!texto) return texto;
  if (numeroCampo(material.rw_acustico_db) !== null) return texto;
  return texto
    .replace(/\s+e\s+ac[uú]stic[oa]s?/gi, "")
    .replace(/\btermoac[uú]stic([oa]s?)\b/gi, "térmic$1")
    .replace(/,\s*ac[uú]stic[oa]s?/gi, "");
}

export function calcularPlacar(a: Material, b: Material): ItemPlacar[] {
  return METRICAS_COMPARADOR.filter((m) => !naoSeAplica(a, m.key) && !naoSeAplica(b, m.key))
    .map((m) => {
      const valA = numeroCampo(a[m.key]);
      const valB = numeroCampo(b[m.key]);
      if (valA === null || valB === null) return null;

      let vencedor: "A" | "B" | "empate" = "empate";
      if (Math.abs(valA - valB) > 0.001) {
        vencedor = m.melhor === "menor" ? (valA < valB ? "A" : "B") : valA > valB ? "A" : "B";
      }

      const maxVal = Math.max(valA, valB, 0.0001);
      const pctA = Math.max(10, Math.round((valA / maxVal) * 100));
      const pctB = Math.max(10, Math.round((valB / maxVal) * 100));

      let vantagemTexto = "Empate técnico";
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

export function gerarDossieComparativo(
  a: Material,
  b: Material,
  cidade: MunicipioSelecionado | null,
  orientacao: string,
  diretrizes: Array<Record<string, unknown>>,
  zonaInfo: ZonaBioclimaticaInfo | null = null,
): DossieComparativoCompleto {
  const categoria = detectarCategoria(a);
  const usoA = classificarUsoParede(a);
  const usoB = classificarUsoParede(b);
  const temParedeInterna = usoA === "interna" || usoB === "interna";
  const misturaInternaExterna =
    (usoA === "interna" && usoB === "externa") || (usoA === "externa" && usoB === "interna");
  const avisoUsoParede = misturaInternaExterna
    ? `Atenção de aplicação: ${usoA === "interna" ? nomeMaterial(a) : nomeMaterial(b)} é sistema de vedação interna (divisória seca em chapas de gesso, não exposta à chuva e ao sol de fachada), enquanto ${usoA === "externa" ? nomeMaterial(a) : nomeMaterial(b)} é vedação externa de fachada. Por isso, o cálculo de radiação solar direta na fachada não é aplicado a esta comparação.`
    : temParedeInterna
      ? "Ambos os sistemas selecionados são vedações internas (divisórias entre ambientes): não recebem sol direto nem intempéries de fachada, portanto o cálculo de sol na fachada não se aplica."
      : null;
  const placar = calcularPlacar(a, b);
  const clima = resolverClimaInmet(cidade);

  const nomeA = nomeMaterial(a);
  const nomeB = nomeMaterial(b);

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
    ? Math.max(28, clima.tempMaxVerao)
    : tempProjVerao !== null
      ? tempProjVerao
      : 34;
  const tempExtInverno = clima
    ? clima.tempMinInverno
    : tempProjInverno !== null
      ? tempProjInverno
      : 10;

  if (categoria === "Vidros" && fsA !== null && fsB !== null) {
    // Radiação incidente em fachada ensolarada: 600 W/m² (4 m² de janela típica)
    const areaJanela = 4;
    const radIncidente = orientacao === "Sul" ? 200 : orientacao === "Oeste" ? 680 : 560;
    const wattsA = Math.round(fsA * radIncidente * areaJanela);
    const wattsB = Math.round(fsB * radIncidente * areaJanela);
    const btuDiff = Math.round(Math.abs(wattsA - wattsB) * 3.412);
    const venc = wattsA === wattsB ? "empate" : wattsA < wattsB ? "A" : "B";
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
        "Quanto menos Watts solares atravessam o vidro, menor o esforço do ar-condicionado nos horários de pico.",
      vencedor: venc,
    });

    if (tlA !== null && tlB !== null && fsA > 0 && fsB > 0) {
      const lsgA = (tlA / 100) / fsA;
      const lsgB = (tlB / 100) / fsB;
      const vencLsg = Math.abs(lsgA - lsgB) < 0.05 ? "empate" : lsgA > lsgB ? "A" : "B";
      impactosFisicos.push({
        id: "seletividade-lsg",
        titulo: "Índice de Seletividade (Luz vs Calor · LSG)",
        subtitulo: "Padrão internacional LEED / WELL (ideal > 1,50)",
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
  } else if (uA !== null && uB !== null && !temParedeInterna) {
    // Envoltória opaca externa (Parede de fachada 20 m² ou Cobertura 40 m²): temperatura sol-ar no verão
    const areaRef = categoria === "Coberturas" ? 40 : 20;
    const tempSolAr =
      categoria === "Coberturas"
        ? tempExtVerao + 18
        : orientacao === "Oeste"
          ? tempExtVerao + 12
          : tempExtVerao + 8;
    const deltaT = Math.max(8, tempSolAr - 24);
    const wattsA = Math.round(uA * deltaT * areaRef);
    const wattsB = Math.round(uB * deltaT * areaRef);
    const btuDiff = Math.round(Math.abs(wattsA - wattsB) * 3.412);
    const venc = wattsA === wattsB ? "empate" : wattsA < wattsB ? "A" : "B";
    const reducaoPct =
      Math.max(wattsA, wattsB) > 0
        ? Math.round((Math.abs(wattsA - wattsB) / Math.max(wattsA, wattsB)) * 100)
        : 0;

    impactosFisicos.push({
      id: "fluxo-calor-verao",
      titulo: `Calor atravessando ${areaRef} m² de ${categoria === "Coberturas" ? "telhado" : "parede externa"} no pico`,
      subtitulo: `Estimativa física q = U × ΔT (T_ext ≈ ${formatarNumeroBr(tempExtVerao, 1)} °C + sol na envoltória)`,
      valorA: `${formatarNumeroBr(wattsA, 0)} W`,
      valorB: `${formatarNumeroBr(wattsB, 0)} W`,
      destaque:
        venc === "empate"
          ? "Fluxo térmico equivalente"
          : `Vence ${venc} · -${reducaoPct}% de calor (~${formatarNumeroBr(btuDiff, 0)} BTU/h economizados)`,
      explicacao:
        "Simulação do ganho térmico por condução no horário mais quente com face externa exposta ao sol. Reduzir essa carga diminui a demanda de climatização.",
      vencedor: venc,
    });
  } else if (uA !== null && uB !== null && temParedeInterna) {
    // Em parede interna não há incidência de sol na fachada: compara apenas troca térmica entre ambientes (ΔT interno sem sol-ar)
    const areaRef = 15;
    const deltaTInterno = 6; // ex.: ambiente climatizado a 23 °C vizinho a área não climatizada a 29 °C
    const wattsA = Math.round(uA * deltaTInterno * areaRef);
    const wattsB = Math.round(uB * deltaTInterno * areaRef);
    const venc = wattsA === wattsB ? "empate" : wattsA < wattsB ? "A" : "B";
    const reducaoPct =
      Math.max(wattsA, wattsB) > 0
        ? Math.round((Math.abs(wattsA - wattsB) / Math.max(wattsA, wattsB)) * 100)
        : 0;
    impactosFisicos.push({
      id: "troca-termica-divisoria",
      titulo: `Troca de calor entre ambientes internos (${areaRef} m², sem sol direto)`,
      subtitulo: `Condução pura q = U × ΔT (ΔT = ${deltaTInterno} °C entre cômodo climatizado e ambiente vizinho)`,
      valorA: `${formatarNumeroBr(wattsA, 0)} W`,
      valorB: `${formatarNumeroBr(wattsB, 0)} W`,
      destaque:
        venc === "empate"
          ? "Isolamento entre cômodos equivalente"
          : `Vence ${venc} · -${reducaoPct}% de troca térmica entre ambientes`,
      explicacao:
        "Como há parede interna na comparação, o cálculo de sol na fachada não é aplicado; avalia-se apenas a condução térmica entre ambientes adjacentes.",
      vencedor: venc,
    });
  }

  // Temperatura superficial interna no inverno / risco de mofo (ISO 13788) — apenas para envoltória externa
  if (uA !== null && uB !== null && !temParedeInterna) {
    if (ehZonaMuitoQuente && tempExtInverno >= 18) {
      // Em zonas 5 e 6 o inverno frio é inexistente; simulamos diferencial térmico com ar-condicionado (T_int 23 °C vs T_ext projeto)
      const tIntAc = 23;
      const rsi = 0.13;
      const tsiA = tIntAc + rsi * uA * Math.max(4, tempExtVerao - tIntAc);
      const tsiB = tIntAc + rsi * uB * Math.max(4, tempExtVerao - tIntAc);
      const diffTsi = Math.abs(tsiA - tsiB);
      const vencSuperf = diffTsi < 0.2 ? "empate" : tsiA < tsiB ? "A" : "B";
      impactosFisicos.push({
        id: "temperatura-superficie-calor",
        titulo: `Temperatura da face interna no calor (Zona ${codigoZona})`,
        subtitulo: `Ambiente climatizado (23 °C) vs exterior (${formatarNumeroBr(tempExtVerao, 1)} °C) · Sem inverno rigoroso na zona`,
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
      const rsi = 0.13;
      const tExtSim = Math.min(17, tempExtInverno);
      const tsiA = tInt - rsi * uA * (tInt - tExtSim);
      const tsiB = tInt - rsi * uB * (tInt - tExtSim);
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

  if (categoria === "Paredes" && uA !== null && uB !== null && !temParedeInterna) {
    const limiteU = 2.5;
    const limiteUClaro = ehZonaFria ? 2.5 : 3.7;
    const evalU = (u: number): "Atende" | "Atenção" | "Crítico" =>
      u <= limiteU ? "Atende" : u <= limiteUClaro ? "Atenção" : "Crítico";
    conformidade.push({
      criterio: `Transmitância térmica de parede (U) · ${labelZona}`,
      referencia: ehZonaFria
        ? "≤ 2,5 W/m²K (ABNT NBR 15575-4 / NBR 15220-3:2024 para zonas frias)"
        : "≤ 2,5 W/m²K (geral) ou ≤ 3,7 W/m²K com pintura clara α ≤ 0,6 (NBR 15575-4)",
      statusA: evalU(uA),
      statusB: evalU(uB),
      nota: ehZonaFria
        ? `Na ${labelZona}, o isolamento térmico contínuo (U ≤ 2,5) é essencial para conter perdas de calor e condensação no inverno.`
        : `Na ${labelZona}, paredes acima de 2,5 W/m²K exigem fachada clara (α ≤ 0,6) ou isolamento adicional para cumprir a NBR 15575.`,
    });
    if (ctA !== null && ctB !== null) {
      if (ehZonaQuenteUmida || (zonaNum === 3 && ehSubzonaUmida)) {
        // Subzona A úmida (3A, 4A, 5A, 6A): paredes leves evitam reter calor noturno
        const evalCTUmida = (ct: number): "Atende" | "Atenção" => (ct <= 180 ? "Atende" : "Atenção");
        conformidade.push({
          criterio: `Capacidade térmica / Inércia (CT) · ${labelZona} (Úmida)`,
          referencia: "Parede leve / baixa retenção noturna (ABNT NBR 15220-3:2024)",
          statusA: evalCTUmida(ctA),
          statusB: evalCTUmida(ctB),
          nota: `Na ${labelZona} (clima úmido de baixa amplitude), sistemas leves dissipam calor mais rápido à noite; paredes pesadas tendem a irradiar calor acumulado.`,
        });
      } else {
        // Zonas frias (1, 2) e subzonas secas (3B, 4B, 5B, 6B): alta inércia valorizada
        const evalCTInercia = (ct: number): "Atende" | "Atenção" => (ct >= 130 ? "Atende" : "Atenção");
        conformidade.push({
          criterio: `Capacidade térmica / Inércia (CT) · ${labelZona}`,
          referencia: "≥ 130 kJ/m²K (ABNT NBR 15575-4 / NBR 15220-3:2024)",
          statusA: evalCTInercia(ctA),
          statusB: evalCTInercia(ctB),
          nota: ehSubzonaSeca
            ? `Na ${labelZona} (alta amplitude térmica diária), inércia ≥ 130 kJ/m²K gera atraso térmico e suaviza os picos de calor da tarde.`
            : `Na ${labelZona} (inverno frio), inércia ≥ 130 kJ/m²K ajuda a reter calor interno; sistemas leves compensam com U bem baixo.`,
        });
      }
    }
  } else if (categoria === "Coberturas" && uA !== null && uB !== null) {
    const limiteUIdeal = ehZonaMuitoQuente ? 1.0 : 1.5;
    const limiteUMax = ehZonaFria ? 2.3 : ehZonaMuitoQuente ? 1.5 : 2.3;
    const evalUCob = (u: number): "Atende" | "Atenção" | "Crítico" =>
      u <= limiteUIdeal ? "Atende" : u <= limiteUMax ? "Atenção" : "Crítico";
    conformidade.push({
      criterio: `Transmitância térmica de cobertura (U) · ${labelZona}`,
      referencia: ehZonaMuitoQuente
        ? "≤ 1,0 W/m²K (alto desempenho) · ≤ 1,5 W/m²K (NBR 15575-5 / NBR 15220-3:2024)"
        : "≤ 1,5 W/m²K (recomendado) · ≤ 2,3 W/m²K (limite NBR 15575-5)",
      statusA: evalUCob(uA),
      statusB: evalUCob(uB),
      nota: ehZonaMuitoQuente
        ? `Na ${labelZona}, a cobertura recebe radiação intensa o ano todo — exige isolamento robusto (U baixo) e alta refletância solar.`
        : `Na ${labelZona}, a cobertura influencia tanto o ganho solar no verão quanto a perda de calor nas noites frias.`,
    });
  } else if (categoria === "Vidros" && uA !== null && uB !== null) {
    const limiteUVidro = ehZonaFria ? 2.8 : 4.2;
    const evalUVidro = (u: number): "Atende" | "Atenção" => (u <= limiteUVidro ? "Atende" : "Atenção");
    conformidade.push({
      criterio: `Isolamento térmico do vidro (U) · ${labelZona}`,
      referencia: ehZonaFria
        ? "≤ 2,8 W/m²K — vidro duplo/insulado recomendado (ABNT NBR 15220-3:2024)"
        : "≤ 4,2 W/m²K (ideal ≤ 2,8 W/m²K com vidro duplo Low-E)",
      statusA: evalUVidro(uA),
      statusB: evalUVidro(uB),
      nota: ehZonaFria
        ? `Na ${labelZona}, vidros duplos (U ≤ 2,8) reduzem pela metade a perda de calor e evitam condensação na face interna do vidro.`
        : "Vidros monolíticos têm U ~5,6 W/m²K; vidros duplos Low-E cortam a troca térmica por condução pela metade.",
    });
    if (fsA !== null && fsB !== null) {
      const limiteFS =
        orientacao === "Oeste" || zonaNum >= 6
          ? 0.38
          : zonaNum >= 4
            ? 0.42
            : ehZonaFria && orientacao === "Norte"
              ? 0.65
              : 0.52;
      const evalFS = (fs: number): "Atende" | "Atenção" => (fs <= limiteFS ? "Atende" : "Atenção");
      conformidade.push({
        criterio: `Controle de ganho solar (Fator Solar) · ${labelZona}`,
        referencia: `≤ ${formatarNumeroBr(limiteFS, 2)} para ${labelZona}${orientacao ? ` · Fachada ${orientacao}` : ""}`,
        statusA: evalFS(fsA),
        statusB: evalFS(fsB),
        nota:
          ehZonaFria && orientacao === "Norte"
            ? `Na ${labelZona} (fachada Norte), um FS moderado permite aquecimento solar passivo no inverno, desde que haja beiral/brise para o verão.`
            : `Para ${labelZona}${orientacao ? ` (fachada ${orientacao})` : ""}, FS acima de ${formatarNumeroBr(limiteFS, 2)} pede sombreamento externo complementar.`,
      });
    }
  }

  if (rwA !== null && rwB !== null) {
    const limiteRw = categoria === "Vidros" ? 35 : 40;
    const evalRw = (rw: number): "Atende" | "Atenção" => (rw >= limiteRw ? "Atende" : "Atenção");
    conformidade.push({
      criterio: "Desempenho acústico (Rw)",
      referencia: `≥ ${limiteRw} dB (referência de conforto ABNT NBR 15575)`,
      statusA: evalRw(rwA),
      statusB: evalRw(rwB),
      nota: "Considere sempre o conjunto completo (vedação de esquadrias, encontros e frestas).",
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

  const criteriosNota: DetalheNotaCriterio[] = [];

  const pontuarMenorMelhor = (
    nomeCriterio: string,
    unidade: string,
    va: number | null,
    vb: number | null,
    peso: number,
  ) => {
    if (peso <= 0) return;
    if (va === null || vb === null) {
      criteriosNota.push({
        criterio: nomeCriterio,
        regra: "Menor é melhor",
        peso,
        valorA: formatarMetrica(va, unidade),
        valorB: formatarMetrica(vb, unidade),
        pontosA: 0,
        pontosB: 0,
        ativo: false,
      });
      return;
    }
    pesoTotal += peso;
    const min = Math.min(va, vb);
    const pA = peso * Math.min(1, min / Math.max(va, 0.01));
    const pB = peso * Math.min(1, min / Math.max(vb, 0.01));
    ptsA += pA;
    ptsB += pB;
    criteriosNota.push({
      criterio: nomeCriterio,
      regra: "Menor é melhor",
      peso,
      valorA: formatarMetrica(va, unidade),
      valorB: formatarMetrica(vb, unidade),
      pontosA: Math.round(pA * 100) / 100,
      pontosB: Math.round(pB * 100) / 100,
      ativo: true,
    });
  };

  const pontuarMaiorMelhor = (
    nomeCriterio: string,
    unidade: string,
    va: number | null,
    vb: number | null,
    peso: number,
  ) => {
    if (peso <= 0) return;
    if (va === null || vb === null) {
      criteriosNota.push({
        criterio: nomeCriterio,
        regra: "Maior é melhor",
        peso,
        valorA: formatarMetrica(va, unidade),
        valorB: formatarMetrica(vb, unidade),
        pontosA: 0,
        pontosB: 0,
        ativo: false,
      });
      return;
    }
    pesoTotal += peso;
    const max = Math.max(va, vb, 0.01);
    const pA = peso * (va / max);
    const pB = peso * (vb / max);
    ptsA += pA;
    ptsB += pB;
    criteriosNota.push({
      criterio: nomeCriterio,
      regra: "Maior é melhor",
      peso,
      valorA: formatarMetrica(va, unidade),
      valorB: formatarMetrica(vb, unidade),
      pontosA: Math.round(pA * 100) / 100,
      pontosB: Math.round(pB * 100) / 100,
      ativo: true,
    });
  };

  const orientacaoEfetiva = temParedeInterna ? "" : orientacao;
  const pesoUEfetivo =
    ehZonaFria || ehZonaMuitoQuente || orientacaoEfetiva === "Oeste" ? 4.2 : 3.2;

  pontuarMenorMelhor("Transmitância térmica (U)", "W/m²K", uA, uB, pesoUEfetivo);
  pontuarMenorMelhor("Fator solar (FS)", "", fsA, fsB, pesoFS);
  pontuarMaiorMelhor("Capacidade térmica (CT)", "kJ/m²K", ctA, ctB, pesoCT);
  pontuarMaiorMelhor("Luz visível (TL)", "%", tlA, tlB, pesoTL);
  pontuarMaiorMelhor(
    "Desempenho acústico (Rw)",
    "dB",
    rwA,
    rwB,
    categoria === "Vidros" || categoria === "Paredes" || categoria === "Coberturas" ? 2.5 : pesoRw,
  );

  const scoreA = pesoTotal > 0 ? Math.round((ptsA / pesoTotal) * 100) / 10 : 7.5;
  const scoreB = pesoTotal > 0 ? Math.round((ptsB / pesoTotal) * 100) / 10 : 7.5;
  const vencedorGeral: "A" | "B" | "empate" =
    Math.abs(scoreA - scoreB) < 0.3 ? "empate" : scoreA > scoreB ? "A" : "B";

  const nomeVencedor = vencedorGeral === "A" ? nomeA : nomeB;
  const tituloVeredito =
    vencedorGeral === "empate"
      ? "Empate técnico — escolha conforme prioridade de obra e orçamento"
      : `${nomeVencedor} entrega melhor desempenho técnico para este cenário`;

  const contextoLocal = cidade
    ? `${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona}${clima ? ` · T_máx ${formatarNumeroBr(clima.tempMaxVerao, 1)} °C / T_mín ${formatarNumeroBr(clima.tempMinInverno, 1)} °C INMET${clima.ajusteAltitudeC ? " ajustado à altitude" : ""}` : ""})`
    : "cenário bioclimático brasileiro padrão (selecione uma cidade para personalizar)";

  const temRwComparado = rwA !== null && rwB !== null;
  const sufixoFachadaTexto = orientacaoEfetiva ? ` na fachada ${orientacaoEfetiva}` : "";
  const resumoExecutivo =
    vencedorGeral === "empate"
      ? `Avaliando ${contextoLocal}${sufixoFachadaTexto}, ${nomeA} (${formatarNumeroBr(scoreA, 1)}/10) e ${nomeB} (${formatarNumeroBr(scoreB, 1)}/10) apresentam desempenho equilibrado, cada um vencendo em critérios distintos.`
      : `Para ${contextoLocal}${sufixoFachadaTexto}, ${nomeVencedor} atingiu ${formatarNumeroBr(Math.max(scoreA, scoreB), 1)}/10 contra ${formatarNumeroBr(Math.min(scoreA, scoreB), 1)}/10 do concorrente, destacando-se nos indicadores de ${temRwComparado ? "conforto térmico e acústico" : "desempenho térmico"} avaliados.`;

  // ── 4. Quando escolher A vs Quando escolher B ──
  const quandoEscolherA: string[] = [];
  const quandoEscolherB: string[] = [];
  for (const item of placar) {
    if (item.vencedor === "A") quandoEscolherA.push(`${item.labelCurto}: ${item.vantagemTexto}`);
    if (item.vencedor === "B") quandoEscolherB.push(`${item.labelCurto}: ${item.vantagemTexto}`);
  }
  const brilhaA = sanearTextoSemRw(textoCampo(a, "onde_brilha"), a);
  const brilhaB = sanearTextoSemRw(textoCampo(b, "onde_brilha"), b);
  if (brilhaA) quandoEscolherA.push(brilhaA);
  if (brilhaB) quandoEscolherB.push(brilhaB);
  const custoA = textoCampo(a, "faixa_custo");
  const custoB = textoCampo(b, "faixa_custo");
  if (custoA) quandoEscolherA.push(`Faixa de custo: ${custoA}`);
  if (custoB) quandoEscolherB.push(`Faixa de custo: ${custoB}`);

  // ── 5. Checklist Prático de Execução em Obra ──
  const checklistObra: string[] = [];
  if (categoria === "Paredes") {
    checklistObra.push(
      "Use cores claras na face externa (absortância α ≤ 0,5) em fachadas ensolaradas para reduzir em até 10 °C a temperatura superficial da parede.",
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
    if (txt) checklistObra.push(`Diretriz oficial ABNT NBR 15220-3:2024 (Zona ${codigoZona}): ${txt}`);
  }

  return {
    categoria,
    usoA,
    usoB,
    avisoUsoParede,
    temParedeInterna,
    metodologiaNota: {
      formula:
        "Nota relativa comparativa (0 a 10): em cada critério com dado válido nos dois materiais, o melhor recebe 100% do peso e o outro recebe pontuação proporcional à razão entre os valores (menor/valor para U e FS; valor/maior para CT, TL e Rw). Critérios sem dado na fonte (N/D) não entram na soma de pesos. Empate técnico quando |Nota A − Nota B| < 0,3.",
      contextoPesos: codigoZona
        ? `Pesos calibrados para Zona ${codigoZona}${orientacaoEfetiva ? ` · Fachada ${orientacaoEfetiva}` : ""}`
        : `Pesos calibrados para Zona 3 (padrão)${orientacaoEfetiva ? ` · Fachada ${orientacaoEfetiva}` : ""}`,
      pesoTotal: Math.round(pesoTotal * 100) / 100,
      criterios: criteriosNota,
    },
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
          estacaoNome: `${clima.estacao.nome} (${clima.estacao.codigoWmo})`,
          distanciaKm: Math.round(clima.municipioClima.distanciaEstacaoKm * 10) / 10,
          distanciaRotulo: formatarDistanciaComAlvo(
            clima.municipioClima.distanciaEstacaoKm,
            "cidade",
          ),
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
  pdf.text(`${nomeMaterial(a)}  vs  ${nomeMaterial(b)}`.slice(0, 76), margin, 22);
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
      `Estação INMET: ${dossie.climaInmet.estacaoNome} (${dossie.climaInmet.distanciaRotulo}) · T_máx ${formatarNumeroBr(dossie.climaInmet.tempMaxVerao, 1)} °C · T_mín ${formatarNumeroBr(dossie.climaInmet.tempMinInverno, 1)} °C${dossie.climaInmet.ajusteAltitudeC ? " (ajustadas à altitude)" : ""} · Chuva ${dossie.climaInmet.chuvaAnualMm} mm/ano`,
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

  y += 45;

  // Seção 1: Simulação Física Real (Impacto no Dia a Dia)
  if (dossie.impactosFisicos.length > 0) {
    pdf.setTextColor(...green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text("1. Simulação Física no Dia a Dia (Impacto Estimado)", margin, y);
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
    pdf.text("2. Placar Técnico Lado a Lado", margin, y);
    y += 6;

    for (const item of dossie.placar) {
      garantirEspaco(20);
      pdf.setTextColor(...ink);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.5);
      pdf.text(`${item.labelCurto} — ${item.label}`, margin, y);
      pdf.setTextColor(...green);
      pdf.setFontSize(7.8);
      const badge = item.vencedor === "empate" ? "Empate" : `Vence ${item.vencedor}: ${item.vantagemTexto}`;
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
    pdf.text("3. Quadro de Conformidade Normativa (NBR 15220 / NBR 15575)", margin, y);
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
  pdf.text("4. Guia de Decisão & Recomendações de Obra", margin, y);
  y += 6;

  pdf.setFontSize(8.5);
  pdf.setTextColor(...green);
  pdf.text(`Quando faz mais sentido escolher A (${nomeMaterial(a)}):`, margin, y);
  y += 4.5;
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(...ink);
  for (const p of dossie.quandoEscolherA.slice(0, 4)) {
    garantirEspaco(9);
    y = escreverParagrafo(pdf, `• ${p}`, margin + 2, y, contentW - 4, 8);
  }
  y += 2;

  garantirEspaco(14);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(...green);
  pdf.text(`Quando faz mais sentido escolher B (${nomeMaterial(b)}):`, margin, y);
  y += 4.5;
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(...ink);
  for (const p of dossie.quandoEscolherB.slice(0, 4)) {
    garantirEspaco(9);
    y = escreverParagrafo(pdf, `• ${p}`, margin + 2, y, contentW - 4, 8);
  }
  y += 3;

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
  pdf.text("5. Fichas Técnicas, Fontes e Rastreabilidade", margin, y);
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
      [
        "Onde brilha",
        sanearTextoSemRw(textoCampo(material, "onde_brilha"), material) || "N/D na fonte",
      ],
      ["Onde pega / pontos de atenção", textoCampo(material, "onde_pega") || "N/D na fonte"],
      ["Faixa de custo", textoCampo(material, "faixa_custo") || "N/D na fonte"],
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
    "Nota técnica: estudo orientativo gerado com base na ABNT NBR 15220-3:2024, ISO 13788, séries climatológicas oficiais do INMET e fichas técnicas auditadas. Recomenda-se compatibilização pelo responsável técnico em projeto executivo.",
    margin,
    y,
    contentW,
    7,
  );
  desenharRodape();

  pdf.save("dossie-tecnico-comparativo-vectorx.pdf");
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { jsPDF } from "jspdf";
import {
  ArrowDown,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  CircleAlert,
  Compass,
  FileDown,
  FileText,
  KeyRound,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MapPin,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SeletorMateriais, type Material } from "@/components/SeletorMateriais";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";

type Municipio = { id: string | number; nome: string; uf: string; zona: number; subzona: string };
type Zona = Record<string, unknown>;
type Diretriz = Record<string, unknown>;

type MetricaConfig = {
  key: string;
  label: string;
  labelCurto: string;
  unit: string;
  melhor: "menor" | "maior";
  dicaHumana: string;
  seloVencedor: string;
};

const STORAGE_KEY_ACESSO = "vectorx_codigo_acesso_v1";

const METRICAS: readonly MetricaConfig[] = [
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

type DueloPreset = {
  id: string;
  categoria: string;
  titulo: string;
  destaque: string;
  matchA: RegExp;
  matchB: RegExp;
};

const DUELOS_POPULARES: readonly DueloPreset[] = [
  {
    id: "alvenaria-vs-drywall-la",
    categoria: "Paredes",
    titulo: "Bloco cerâmico vs Drywall com lã de vidro",
    destaque: "Isolamento térmico e acústico lado a lado",
    matchA: /bloco cer[aâ]mico/i,
    matchB: /drywall.*l[aã]/i,
  },
  {
    id: "ceramica-vs-sanduiche",
    categoria: "Coberturas",
    titulo: "Telha cerâmica vs Telha sanduíche PUR",
    destaque: "Qual barra mais calor entrando pelo telhado?",
    matchA: /telha cer[aâ]mica/i,
    matchB: /sandu[ií]che/i,
  },
  {
    id: "controle-solar-vs-duplo-lowe",
    categoria: "Vidros",
    titulo: "Vidro controle solar vs Duplo Low-E",
    destaque: "Equilíbrio entre calor, luz natural e silêncio",
    matchA: /monol[ií]tico.*0,42/i,
    matchB: /duplo low-e.*0,37/i,
  },
  {
    id: "alvenaria-vs-concreto",
    categoria: "Paredes",
    titulo: "Bloco cerâmico vs Concreto maciço 10 cm",
    destaque: "Inércia térmica vs ganho de calor na fachada",
    matchA: /bloco cer[aâ]mico/i,
    matchB: /concreto maci[cç]o/i,
  },
];

// Somente metadados públicos do catálogo (nunca trafega os dados técnicos pagos no navegador sem código)
const CAMPOS_CATALOGO_PUBLICO =
  "id, categoria, nome_simples, nome_material, fabricante, linha_modelo, status_revisao";

function texto(material: Material, ...keys: string[]): string {
  for (const key of keys) {
    const value = material[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function numeroMetrica(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(",", "."));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function nomeMaterial(material: Material): string {
  return texto(material, "nome_simples", "nome_material") || "Material sem nome";
}

function naoSeAplica(material: Material, key: string): boolean {
  const categoria = texto(material, "categoria", "grupo").toLowerCase();
  const envoltoriaOpaca = /parede|cobertura|telhado/.test(categoria);
  const vidro = /vidro|esquadria/.test(categoria);
  return (
    (envoltoriaOpaca && (key === "fs_fator_solar" || key === "tl_luz_visivel_pct")) ||
    (vidro && key === "ct_kj_m2k")
  );
}

function formatarMetrica(value: unknown, unit: string): string {
  const num = numeroMetrica(value);
  if (num === null) return "N/D na fonte";
  return `${num.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
}

type ItemPlacar = MetricaConfig & {
  valA: number;
  valB: number;
  pctA: number;
  pctB: number;
  vencedor: "A" | "B" | "empate";
  vantagemTexto: string;
};

function calcularPlacar(a: Material, b: Material): ItemPlacar[] {
  return METRICAS.filter((m) => !naoSeAplica(a, m.key) && !naoSeAplica(b, m.key))
    .map((m) => {
      const valA = numeroMetrica(a[m.key]);
      const valB = numeroMetrica(b[m.key]);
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
          vantagemTexto = `+${diff.toLocaleString("pt-BR")} dB de silêncio`;
        } else if (m.key === "tl_luz_visivel_pct") {
          const diff = Math.round(maior - menor);
          vantagemTexto = `+${diff} p.p. de luz natural`;
        } else if (menor > 0 && maior / menor >= 1.25) {
          const ratio = (maior / menor).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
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

function gerarParecerClimatico(
  a: Material,
  b: Material,
  placar: ItemPlacar[],
  cidade: Municipio | null,
  orientacao: string,
  diretrizes: Diretriz[],
) {
  const nomeA = nomeMaterial(a);
  const nomeB = nomeMaterial(b);
  const itemU = placar.find((p) => p.key === "u_w_m2k");
  const itemCT = placar.find((p) => p.key === "ct_kj_m2k");
  const itemFS = placar.find((p) => p.key === "fs_fator_solar");
  const itemRw = placar.find((p) => p.key === "rw_acustico_db");

  const vencedorU = itemU && itemU.vencedor !== "empate" ? (itemU.vencedor === "A" ? nomeA : nomeB) : null;
  const vencedorFS = itemFS && itemFS.vencedor !== "empate" ? (itemFS.vencedor === "A" ? nomeA : nomeB) : null;
  const vencedorCT = itemCT && itemCT.vencedor !== "empate" ? (itemCT.vencedor === "A" ? nomeA : nomeB) : null;
  const vencedorRw = itemRw && itemRw.vencedor !== "empate" ? (itemRw.vencedor === "A" ? nomeA : nomeB) : null;

  const pontos: string[] = [];
  let recomendacaoPrincipal = vencedorU
    ? `${vencedorU} entrega o maior isolamento térmico (${itemU?.vantagemTexto}).`
    : "Os dois materiais têm desempenho térmico próximo — a escolha depende do clima, fachada e acústica.";

  if (cidade) {
    if (cidade.zona <= 2) {
      pontos.push(
        `Em ${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona} — clima frio no inverno), manter a superfície interna aquecida reduz perda de calor e risco de condensação/mofo.`,
      );
      if (vencedorU) {
        recomendacaoPrincipal = `Para ${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona}), ${vencedorU} leva vantagem no isolamento térmico contra o frio e parede fria (${itemU?.vantagemTexto}).`;
      }
      if (vencedorCT && vencedorCT !== vencedorU) {
        pontos.push(
          `Por outro lado, ${vencedorCT} oferece maior inércia térmica — interessante se o ambiente receber sol direto de inverno para armazenar calor.`,
        );
      }
    } else if (cidade.zona >= 5) {
      pontos.push(
        `Em ${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona} — calor predominante), a prioridade absoluta é barrar o ganho de calor solar e evitar superaquecimento.`,
      );
      if (vencedorFS) {
        recomendacaoPrincipal = `Para ${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona}), ${vencedorFS} reduz melhor a entrada de calor solar direto (${itemFS?.vantagemTexto}).`;
      } else if (vencedorU) {
        recomendacaoPrincipal = `Para ${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona}), ${vencedorU} barra mais calor entrando pela envoltória (${itemU?.vantagemTexto}).`;
      }
    } else {
      pontos.push(
        `Em ${cidade.nome}/${cidade.uf} (Zona ${cidade.zona}${cidade.subzona} — clima intermediário com verões quentes e noites amenas), o equilíbrio entre barrar calor de pico e manter conforto noturno é decisivo.`,
      );
    }
  } else {
    pontos.push(
      "Selecione a cidade da obra abaixo para cruzar automaticamente este duelo com a Zona Bioclimática (NBR 15220-3:2024).",
    );
  }

  if (orientacao === "Oeste") {
    pontos.push(
      "Fachada Oeste recebe sol baixo e intenso à tarde: priorize o menor U / menor Fator Solar e combine com sombreamento externo (brise ou veneziana).",
    );
  } else if (orientacao === "Norte") {
    pontos.push(
      "Fachada Norte recebe sol mais alto no verão e benéfico no inverno: fácil de sombrear com beiral ou brise horizontal.",
    );
  } else if (orientacao === "Leste") {
    pontos.push(
      "Fachada Leste recebe sol ameno da manhã: o ganho térmico é menor que na Oeste, permitindo priorizar luz natural e ventilação.",
    );
  } else if (orientacao === "Sul") {
    pontos.push(
      "Fachada Sul recebe pouca insolação direta: em regiões frias/úmidas exige atenção redobrada ao isolamento térmico (menor U) para evitar mofo.",
    );
  }

  if (vencedorRw) {
    pontos.push(`Em conforto acústico, ${vencedorRw} leva vantagem (${itemRw?.vantagemTexto}).`);
  }

  for (const g of diretrizes.slice(0, 2)) {
    const txt = texto(g as Material, "diretriz", "nome");
    if (txt) pontos.push(`Diretriz NBR 15220: ${txt}`);
  }

  return { recomendacaoPrincipal, pontos };
}

function adicionarTextoPdf(
  pdf: jsPDF,
  value: string,
  x: number,
  y: number,
  width: number,
  fontSize = 8.5,
) {
  pdf.setFontSize(fontSize);
  const lines = pdf.splitTextToSize(value || "N/D na fonte", width) as string[];
  pdf.text(lines, x, y);
  return y + lines.length * (fontSize * 0.43) + 2;
}

function exportarDossiePdfCompleto(
  a: Material,
  b: Material,
  placar: ItemPlacar[],
  cidade: Municipio | null,
  orientacao: string,
  parecer: { recomendacaoPrincipal: string; pontos: string[] },
) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;
  const green: [number, number, number] = [27, 67, 50];
  const sage: [number, number, number] = [116, 156, 130];
  const ink: [number, number, number] = [30, 42, 36];
  const muted: [number, number, number] = [92, 108, 98];

  let y = 0;
  const novaPagina = () => {
    pdf.addPage();
    y = 18;
  };
  const garantirEspaco = (altura: number) => {
    if (y + altura > 276) novaPagina();
  };

  // Cabeçalho Editorial
  pdf.setFillColor(...green);
  pdf.rect(0, 0, pageW, 42, "F");
  pdf.setTextColor(216, 230, 220);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.5);
  pdf.text("ECOMINDSX  |  VECTOR-X  ·  DOSSIÊ COMPARATIVO DE MATERIAIS", margin, 12);
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(16);
  pdf.text(`${nomeMaterial(a)}  vs  ${nomeMaterial(b)}`.slice(0, 74), margin, 23);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  const subtitulo = [
    cidade ? `${cidade.nome}/${cidade.uf} · Zona ${cidade.zona}${cidade.subzona} (NBR 15220-3:2024)` : "Comparativo técnico normativo",
    orientacao ? `Fachada ${orientacao}` : null,
    `Emitido em ${new Date().toLocaleDateString("pt-BR")}`,
  ]
    .filter(Boolean)
    .join("   |   ");
  pdf.text(subtitulo, margin, 33);
  y = 50;

  // Bloco 1: Parecer Climático & Recomendação
  pdf.setFillColor(237, 244, 238);
  pdf.roundedRect(margin, y, contentW, 24, 3, 3, "F");
  pdf.setTextColor(...green);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("PARECER TÉCNICO ORIENTATIVO", margin + 4, y + 6);
  pdf.setTextColor(...ink);
  pdf.setFont("helvetica", "bold");
  adicionarTextoPdf(pdf, parecer.recomendacaoPrincipal, margin + 4, y + 11.5, contentW - 8, 9);
  y += 29;

  for (const ponto of parecer.pontos) {
    garantirEspaco(10);
    pdf.setTextColor(...ink);
    pdf.setFont("helvetica", "normal");
    y = adicionarTextoPdf(pdf, `• ${ponto}`, margin + 2, y, contentW - 4, 8.2);
  }
  y += 4;

  // Bloco 2: Placar Técnico Lado a Lado
  if (placar.length > 0) {
    garantirEspaco(24);
    pdf.setTextColor(...green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text("1. Placar Técnico Comparativo", margin, y);
    y += 6;

    // Cabeçalho da tabela
    pdf.setFillColor(245, 246, 242);
    pdf.rect(margin, y, contentW, 8, "F");
    pdf.setTextColor(...green);
    pdf.setFontSize(7.5);
    pdf.text("INDICADOR", margin + 3, y + 5.2);
    pdf.text("MATERIAL A", margin + 68, y + 5.2);
    pdf.text("MATERIAL B", margin + 102, y + 5.2);
    pdf.text("DESTAQUE", margin + 136, y + 5.2);
    y += 10;

    for (const item of placar) {
      garantirEspaco(12);
      pdf.setTextColor(...ink);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.text(item.labelCurto, margin + 3, y);
      pdf.setFont("helvetica", "normal");
      pdf.text(formatarMetrica(item.valA, item.unit), margin + 68, y);
      pdf.text(formatarMetrica(item.valB, item.unit), margin + 102, y);
      pdf.setTextColor(...green);
      pdf.setFont("helvetica", "bold");
      const resumoVenc =
        item.vencedor === "empate" ? "Empate" : `${item.vencedor}: ${item.vantagemTexto}`;
      pdf.text(resumoVenc.slice(0, 32), margin + 136, y);
      y += 4;
      pdf.setTextColor(...muted);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(6.8);
      pdf.text(item.dicaHumana, margin + 3, y);
      y += 3;
      pdf.setDrawColor(224, 232, 226);
      pdf.line(margin, y, pageW - margin, y);
      y += 5;
    }
    y += 3;
  }

  // Bloco 3: Fichas Técnicas Detalhadas
  garantirEspaco(22);
  pdf.setTextColor(...green);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text("2. Fichas Técnicas, Pontos de Atenção e Fontes", margin, y);
  y += 7;

  [a, b].forEach((material, index) => {
    garantirEspaco(32);
    pdf.setFillColor(248, 246, 241);
    pdf.roundedRect(margin, y - 4, contentW, 10, 2, 2, "F");
    pdf.setTextColor(...green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text(`Material ${index === 0 ? "A" : "B"} · ${nomeMaterial(material)}`, margin + 3, y + 2.5);
    y += 10;

    const fabricante = [texto(material, "fabricante"), texto(material, "linha_modelo")]
      .filter(Boolean)
      .join(" · ");
    if (fabricante) {
      pdf.setTextColor(...muted);
      pdf.setFont("helvetica", "normal");
      y = adicionarTextoPdf(pdf, fabricante, margin + 2, y, contentW - 4, 8);
    }

    const sections: Array<[string, string]> = [
      ["Composição exata", texto(material, "composicao_exata") || "N/D na fonte"],
      ["Onde brilha", texto(material, "onde_brilha") || "N/D na fonte"],
      ["Onde pega / pontos de atenção", texto(material, "onde_pega") || "N/D na fonte"],
      ["Faixa de custo", texto(material, "faixa_custo") || "N/D na fonte"],
      ["Normas / Referência", texto(material, "norma_referencia") || "N/D na fonte"],
      [
        "Fonte documental",
        [texto(material, "fonte_documento"), texto(material, "pagina_ou_tabela")]
          .filter(Boolean)
          .join(" · ") || "N/D na fonte",
      ],
    ];

    for (const [label, value] of sections) {
      garantirEspaco(14);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.5);
      pdf.setTextColor(...green);
      pdf.text(label, margin + 2, y);
      y += 3.8;
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...ink);
      y = adicionarTextoPdf(pdf, value, margin + 2, y, contentW - 4, 8);
    }
    pdf.setDrawColor(...sage);
    pdf.line(margin, y, pageW - margin, y);
    y += 7;
  });

  garantirEspaco(14);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.2);
  pdf.setTextColor(...muted);
  y = adicionarTextoPdf(
    pdf,
    "Nota técnica: estudo orientativo baseado na ABNT NBR 15220-3:2024 e nas fichas técnicas cadastradas. Recomenda-se compatibilização em projeto executivo.",
    margin,
    y,
    contentW,
    7.2,
  );
  pdf.setTextColor(...green);
  pdf.setFont("helvetica", "bold");
  pdf.text("Vector-X by EcomindsX · vector.ecomindsx.com.br", margin, y + 2);

  pdf.save("dossie-comparativo-materiais-vectorx.pdf");
}

function ComparadorMateriaisPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedA, setSelectedA] = useState("");
  const [selectedB, setSelectedB] = useState("");
  const [linkCopiado, setLinkCopiado] = useState(false);

  // Estado de desbloqueio por Código de Acesso (mesmo código do Vector-X / Master)
  const [mostrarInputCodigo, setMostrarInputCodigo] = useState(false);
  const [codigoInput, setCodigoInput] = useState("");
  const [codigoAtivo, setCodigoAtivo] = useState("");
  const [clienteAutorizado, setClienteAutorizado] = useState("");
  const [validandoCodigo, setValidandoCodigo] = useState(false);
  const [erroCodigo, setErroCodigo] = useState("");
  const [detalhesDesbloqueados, setDetalhesDesbloqueados] = useState<{
    a: Material;
    b: Material;
  } | null>(null);

  const [cityQuery, setCityQuery] = useState("");
  const [cities, setCities] = useState<Municipio[]>([]);
  const [selectedCity, setSelectedCity] = useState<Municipio | null>(null);
  const [cityLoading, setCityLoading] = useState(false);
  const [zone, setZone] = useState<Zona | null>(null);
  const [guidelines, setGuidelines] = useState<Diretriz[]>([]);
  const [climateError, setClimateError] = useState("");
  const [form, setForm] = useState({
    nome: "",
    contato: "",
    orientacao: "",
    cep: "",
    logradouro: "",
    bairro: "",
    consentimento: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const cityRequestRef = useRef(0);

  // Carrega catálogo público e detecta ?acesso= ou código já salvo no navegador
  useEffect(() => {
    let active = true;

    const params = new URLSearchParams(window.location.search);
    const codigoUrl = params.get("acesso")?.trim() || "";
    if (codigoUrl) {
      params.delete("acesso");
      const q = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
    }
    let codigoSalvo = "";
    try {
      codigoSalvo = window.localStorage.getItem(STORAGE_KEY_ACESSO) || "";
    } catch {
      // ignore
    }
    const candidatoCodigo = (codigoUrl || codigoSalvo).trim().toUpperCase();
    if (candidatoCodigo) {
      setCodigoAtivo(candidatoCodigo);
    }

    supabase
      .schema("normas")
      .from("materiais_construtivos")
      .select(CAMPOS_CATALOGO_PUBLICO)
      .eq("status_revisao", "validado")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setLoadError("Não foi possível carregar os materiais agora. Tente novamente em instantes.");
        } else {
          const lista = ((data ?? []) as Material[]).sort((x, y) =>
            nomeMaterial(x).localeCompare(nomeMaterial(y), "pt-BR"),
          );
          setMaterials(lista);

          const urlA = params.get("a")?.trim() || "";
          const urlB = params.get("b")?.trim() || "";
          const existeA = lista.some((m) => String(m.id) === urlA);
          const existeB = lista.some((m) => String(m.id) === urlB);

          if (existeA && existeB && urlA !== urlB) {
            setSelectedA(urlA);
            setSelectedB(urlB);
          } else {
            let aplicouPreset = false;
            for (const duelo of DUELOS_POPULARES) {
              const mA = lista.find((m) => duelo.matchA.test(nomeMaterial(m)));
              const mB = lista.find((m) => duelo.matchB.test(nomeMaterial(m)));
              if (mA && mB && String(mA.id) !== String(mB.id)) {
                setSelectedA(String(mA.id));
                setSelectedB(String(mB.id));
                aplicouPreset = true;
                break;
              }
            }
            if (!aplicouPreset && lista.length >= 2) {
              const primeiraCat = texto(lista[0], "categoria");
              const mesmaCat = lista.filter((m) => texto(m, "categoria") === primeiraCat);
              if (mesmaCat.length >= 2) {
                setSelectedA(String(mesmaCat[0].id));
                setSelectedB(String(mesmaCat[1].id));
              }
            }
          }
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Quando há um código ativo + 2 materiais selecionados, busca os dados completos no endpoint seguro
  const buscarDetalhesComCodigo = async (
    codigo: string,
    idA: string,
    idB: string,
    silencioso = false,
  ) => {
    if (!codigo || !idA || !idB || idA === idB) return false;
    setValidandoCodigo(true);
    if (!silencioso) setErroCodigo("");
    try {
      const resp = await fetch("/api/comparativo-materiais", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vectorx-codigo": codigo,
        },
        body: JSON.stringify({ codigo, materialAId: idA, materialBId: idB }),
      });
      const data = (await resp.json()) as {
        autorizado?: boolean;
        cliente?: string;
        materialA?: Material;
        materialB?: Material;
        erro?: string;
      };
      if (resp.ok && data.autorizado && data.materialA && data.materialB) {
        setDetalhesDesbloqueados({ a: data.materialA, b: data.materialB });
        setClienteAutorizado(data.cliente || "Acesso autorizado");
        setCodigoAtivo(codigo);
        setMostrarInputCodigo(false);
        setErroCodigo("");
        try {
          window.localStorage.setItem(STORAGE_KEY_ACESSO, codigo);
        } catch {
          // ignore
        }
        return true;
      }
      setDetalhesDesbloqueados(null);
      if (!silencioso) {
        setErroCodigo(data.erro || "Código não reconhecido. Confira e tente novamente.");
      } else {
        // Se código salvo expirou/inválido, limpa silenciosamente
        setCodigoAtivo("");
        setClienteAutorizado("");
      }
      return false;
    } catch {
      if (!silencioso) {
        setErroCodigo("Falha de conexão ao validar código. Tente novamente.");
      }
      return false;
    } finally {
      setValidandoCodigo(false);
    }
  };

  useEffect(() => {
    if (!codigoAtivo || !selectedA || !selectedB || selectedA === selectedB) {
      setDetalhesDesbloqueados(null);
      return;
    }
    void buscarDetalhesComCodigo(codigoAtivo, selectedA, selectedB, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoAtivo, selectedA, selectedB]);

  useEffect(() => {
    if (!selectedA || !selectedB) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("a", selectedA);
      url.searchParams.set("b", selectedB);
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore
    }
  }, [selectedA, selectedB]);

  useEffect(() => {
    const query = cityQuery.trim();
    if (query.length < 2 || selectedCity) {
      setCities([]);
      return;
    }
    const requestId = ++cityRequestRef.current;
    const timer = window.setTimeout(async () => {
      setCityLoading(true);
      const { data, error } = await supabase.schema("normas").rpc("buscar_municipios", {
        termo: query,
      });
      if (requestId === cityRequestRef.current) {
        setCities(error ? [] : ((data ?? []) as Municipio[]));
        setCityLoading(false);
        if (error) setSubmitError("Não foi possível buscar a cidade. Use o CEP ou tente novamente.");
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [cityQuery, selectedCity]);

  useEffect(() => {
    const cep = form.cep.replace(/\D/g, "");
    if (cep.length !== 8) return;
    const controller = new AbortController();
    let active = true;

    (async () => {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("CEP indisponível");
        const endereco = await response.json();
        if (!active || endereco.erro) throw new Error("CEP não encontrado");

        setForm((atual) => ({
          ...atual,
          logradouro: endereco.logradouro || "",
          bairro: endereco.bairro || "",
        }));

        const { data } = await supabase.schema("normas").rpc("buscar_municipios", {
          termo: endereco.localidade,
        });
        const municipio = ((data ?? []) as Municipio[]).find(
          (item) => item.uf?.toUpperCase() === String(endereco.uf).toUpperCase(),
        );
        if (municipio) {
          setSelectedCity(municipio);
          setCityQuery("");
          setCities([]);
          cityRequestRef.current += 1;
        } else {
          setSubmitError(
            "CEP encontrado, mas o município não foi localizado na base. Use a busca manual.",
          );
        }
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
        setSubmitError("Não foi possível consultar o CEP. Use a busca manual por cidade.");
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [form.cep]);

  useEffect(() => {
    let active = true;
    if (!selectedCity) {
      setZone(null);
      setGuidelines([]);
      setClimateError("");
      return;
    }
    (async () => {
      const [zoneResult, guidelinesResult] = await Promise.all([
        supabase
          .schema("normas")
          .from("zonas_bioclimaticas")
          .select("*")
          .eq("zona", selectedCity.zona)
          .eq("subzona", selectedCity.subzona)
          .limit(1),
        supabase
          .schema("normas")
          .from("diretrizes_bioclimaticas")
          .select("*")
          .eq("zona", selectedCity.zona)
          .eq("subzona", selectedCity.subzona)
          .limit(3),
      ]);
      if (!active) return;
      if (zoneResult.error || guidelinesResult.error) {
        setZone(null);
        setGuidelines([]);
        setClimateError("Não foi possível carregar os dados climáticos da cidade. Tente novamente.");
        return;
      }
      setClimateError("");
      setZone(((zoneResult.data ?? [])[0] ?? null) as Zona | null);
      setGuidelines((guidelinesResult.data ?? []) as Diretriz[]);
    })();
    return () => {
      active = false;
    };
  }, [selectedCity]);

  const materialA = useMemo(
    () => materials.find((m) => String(m.id) === selectedA) ?? null,
    [materials, selectedA],
  );
  const materialB = useMemo(
    () => materials.find((m) => String(m.id) === selectedB) ?? null,
    [materials, selectedB],
  );
  const materiaisDisponiveis = materials.length > 0;

  const duelosResolvidos = useMemo(() => {
    return DUELOS_POPULARES.map((duelo) => {
      const mA = materials.find((m) => duelo.matchA.test(nomeMaterial(m)));
      const mB = materials.find((m) => duelo.matchB.test(nomeMaterial(m)));
      if (!mA || !mB || String(mA.id) === String(mB.id)) return null;
      return {
        ...duelo,
        idA: String(mA.id),
        idB: String(mB.id),
      };
    }).filter((item): item is DueloPreset & { idA: string; idB: string } => item !== null);
  }, [materials]);

  const placarDesbloqueado = useMemo(() => {
    if (!detalhesDesbloqueados) return [];
    return calcularPlacar(detalhesDesbloqueados.a, detalhesDesbloqueados.b);
  }, [detalhesDesbloqueados]);

  const parecerClimatico = useMemo(() => {
    if (!detalhesDesbloqueados) return null;
    return gerarParecerClimatico(
      detalhesDesbloqueados.a,
      detalhesDesbloqueados.b,
      placarDesbloqueado,
      selectedCity,
      form.orientacao,
      guidelines,
    );
  }, [detalhesDesbloqueados, placarDesbloqueado, selectedCity, form.orientacao, guidelines]);

  const mensagemWhatsApp = useMemo(() => {
    if (!materialA || !materialB) {
      return "Olá! Quero contratar um Comparativo Técnico de Materiais (R$ 9,90 - lançamento) no Vector-X.";
    }
    const cidadeTxt = selectedCity
      ? ` para ${selectedCity.nome}/${selectedCity.uf} (Zona ${selectedCity.zona}${selectedCity.subzona})`
      : "";
    const fachadaTxt = form.orientacao ? ` — fachada ${form.orientacao}` : "";
    return `Olá! Quero contratar o Comparativo Técnico de Materiais (R$ 9,90 - preço de lançamento): "${nomeMaterial(materialA)}" vs "${nomeMaterial(materialB)}"${cidadeTxt}${fachadaTxt}.`;
  }, [materialA, materialB, selectedCity, form.orientacao]);

  const copiarLinkComparacao = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopiado(true);
      window.setTimeout(() => setLinkCopiado(false), 2500);
    } catch {
      // ignore
    }
  };

  const rolarParaPedido = () => {
    document.getElementById("solicitar-comparativo")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleDesbloquearCodigo = async (e: FormEvent) => {
    e.preventDefault();
    const limpo = codigoInput.trim().toUpperCase().replace(/\s+/g, "");
    if (!limpo) {
      setErroCodigo("Digite seu código de acesso.");
      return;
    }
    await buscarDetalhesComCodigo(limpo, selectedA, selectedB, false);
  };

  const handleSairCodigo = () => {
    setCodigoAtivo("");
    setClienteAutorizado("");
    setDetalhesDesbloqueados(null);
    setCodigoInput("");
    try {
      window.localStorage.removeItem(STORAGE_KEY_ACESSO);
    } catch {
      // ignore
    }
  };

  const enviarSolicitacao = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!materialA || !materialB || !selectedCity || !form.consentimento) return;
    setSubmitting(true);
    setSubmitError("");
    const endereco = [form.logradouro, form.bairro, `${selectedCity.nome}/${selectedCity.uf}`]
      .map((parte) => parte.trim())
      .filter(Boolean)
      .join(", ");
    const { error } = await supabase
      .schema("normas")
      .from("solicitacoes_cruzamento_climatico")
      .insert({
        nome: form.nome.trim(),
        contato: form.contato.trim(),
        municipio_id: selectedCity.id,
        cidade_nome: selectedCity.nome,
        uf: selectedCity.uf,
        zona: selectedCity.zona,
        subzona: selectedCity.subzona,
        material_a_id: String(materialA.id),
        material_a_nome: nomeMaterial(materialA),
        material_b_id: String(materialB.id),
        material_b_nome: nomeMaterial(materialB),
        orientacao_fachada: form.orientacao || null,
        cep: form.cep.replace(/\D/g, "") || null,
        endereco: endereco || null,
        consentimento_em: new Date().toISOString(),
        valor: 9.9,
      });
    setSubmitting(false);
    if (error) {
      setSubmitError("Não foi possível registrar a solicitação. Confira a conexão e tente novamente.");
    } else {
      setSubmitted(true);
    }
  };

  const categoriaAtual = materialA ? texto(materialA, "categoria").toLowerCase() : "";
  const ehVidro = /vidro|esquadria/.test(categoriaAtual);

  const criteriosPreview = ehVidro
    ? [
        { label: "Isolamento térmico (U)", dica: "Menor = barra mais calor/frio", wA: "78%", wB: "34%" },
        { label: "Proteção solar (Fator Solar)", dica: "Menor = menos calor entrando", wA: "66%", wB: "42%" },
        { label: "Entrada de luz natural (TL)", dica: "Maior = ambiente mais claro", wA: "54%", wB: "74%" },
        { label: "Isolamento acústico (Rw)", dica: "Maior = mais silêncio interno", wA: "62%", wB: "86%" },
      ]
    : [
        { label: "Isolamento térmico (U)", dica: "Menor = barra mais calor/frio", wA: "74%", wB: "28%" },
        { label: "Inércia térmica (CT)", dica: "Maior = estabiliza a temperatura", wA: "82%", wB: "46%" },
        { label: "Isolamento acústico (Rw)", dica: "Maior = mais silêncio interno", wA: "70%", wB: "84%" },
        { label: "Aderência à Zona Bioclimática", dica: "Cruzamento NBR 15220-3:2024", wA: "58%", wB: "90%" },
      ];

  return (
    <main className="material-page min-h-screen px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <style>{`.material-page,.material-page *{box-sizing:border-box}.material-page{--mp-green:#1b4332;--mp-green-2:#256a4a;--mp-sage:#749c82;--mp-pale:#d8e6dc;--mp-cream:#f8f6f1;--mp-ink:#26342c;--mp-muted:#68756d;--mp-line:#dce5dd;color:var(--mp-ink);background:var(--mp-cream);width:100%;max-width:100%;overflow-x:clip}.material-page *{min-width:0}.material-page p,.material-page span,.material-page h1,.material-page h2,.material-page h3,.material-page li,.material-page label,.material-page button{overflow-wrap:anywhere;word-break:break-word;white-space:normal}.material-page button:focus-visible,.material-page input:focus-visible,.material-page select:focus-visible{outline:3px solid #749c82;outline-offset:2px}@media(max-width:380px){.material-page{padding-left:12px;padding-right:12px}.material-page .material-page-panel{padding:16px}}`}</style>
      <div className="mx-auto max-w-6xl">
        {/* Barra discreta quando o usuário está com código de acesso ativo */}
        {detalhesDesbloqueados && clienteAutorizado && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#14261E] px-4 py-2.5 text-xs text-white">
            <div className="flex items-center gap-2">
              <span className="inline-block size-2 rounded-full bg-[#4ADE80]" />
              <span className="font-semibold">{clienteAutorizado}</span>
              <span className="text-emerald-200">· Dossiê completo desbloqueado</span>
            </div>
            <button
              type="button"
              onClick={handleSairCodigo}
              className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-white/10 cursor-pointer"
            >
              <LogOut size={12} />
              Sair do código
            </button>
          </div>
        )}

        <header className="grid gap-8 border-b border-[#dce5dd] pb-9 md:grid-cols-[1.05fr_.95fr] md:items-end">
          <div>
            <div className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white px-3 py-1.5 text-xs font-semibold text-[#1b4332]">
              <Leaf size={14} className="shrink-0" /> Dossiê Técnico Comparativo · NBR 15220-3:2024
            </div>
            <h1 className="font-display text-3xl leading-tight text-[#1b4332] sm:text-5xl">
              Compare materiais.
              <br />
              <span className="italic text-[#749c82]">Decida com critério.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#526157]">
              Escolha dois materiais abaixo e solicite o dossiê comparativo completo em PDF — com
              placar térmico e acústico, parecer para a sua cidade e fachada, faixa de custo, pontos
              de atenção e normas/ISOs.
            </p>
          </div>
          <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6 shadow-2xs">
            <p className="text-sm font-semibold text-[#1b4332]">Escolha dois materiais para comparar</p>
            {loadError ? (
              <div className="mt-4 flex gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-800">
                <CircleAlert size={18} className="shrink-0" />
                {loadError}
              </div>
            ) : loading ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Carregando materiais">
                <div className="h-12 animate-pulse rounded-xl bg-[#edf1eb]" />
                <div className="h-12 animate-pulse rounded-xl bg-[#edf1eb]" />
              </div>
            ) : !materiaisDisponiveis ? (
              <p className="mt-4 rounded-xl bg-[#f5f4ef] p-4 text-sm text-[#68756d]">
                Ainda não há materiais validados disponíveis para comparação.
              </p>
            ) : (
              <SeletorMateriais
                materials={materials}
                selectedA={selectedA}
                selectedB={selectedB}
                onChange={(a, b) => {
                  setSelectedA(a);
                  setSelectedB(b);
                }}
              />
            )}
            <p className="mt-3 flex items-center gap-2 text-xs text-[#68756d]">
              <ShieldCheck size={14} className="shrink-0 text-[#256a4a]" /> Base técnica auditada (
              {materials.length} soluções validadas com fontes normativas).
            </p>
          </div>
        </header>

        {/* Comparações populares em 1 clique */}
        {duelosResolvidos.length > 0 && (
          <section className="pt-7" aria-label="Comparações populares">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#526157]">
                Comparações mais procuradas
              </p>
              <span className="text-xs text-[#68756d]">Clique para selecionar o duelo</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {duelosResolvidos.map((duelo) => {
                const ativo =
                  (selectedA === duelo.idA && selectedB === duelo.idB) ||
                  (selectedA === duelo.idB && selectedB === duelo.idA);
                return (
                  <button
                    key={duelo.id}
                    type="button"
                    onClick={() => {
                      setSelectedA(duelo.idA);
                      setSelectedB(duelo.idB);
                    }}
                    className={`group rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      ativo
                        ? "border-[#1b4332] bg-[#edf4ee] shadow-2xs"
                        : "border-[#dce5dd] bg-white hover:border-[#749c82] hover:bg-[#fafbf9]"
                    }`}
                  >
                    <span className="inline-block rounded-full bg-[#f8f6f1] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#256a4a]">
                      {duelo.categoria}
                    </span>
                    <p className="mt-1.5 text-sm font-bold leading-snug text-[#1b4332]">
                      {duelo.titulo}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#526157]">{duelo.destaque}</p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Área do Duelo: Desbloqueada (com código) OU Teaser + Paywall R$ 9,90 (público) */}
        {materialA && materialB && (
          <section className="py-9" aria-label="Comparativo de materiais">
            <div className="mb-5 flex min-w-0 flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#749c82]">
                  {detalhesDesbloqueados
                    ? "Dossiê técnico liberado"
                    : "Duelo selecionado · Dossiê exclusivo"}
                </p>
                <h2 className="mt-1 font-display text-3xl text-[#1b4332]">
                  {nomeMaterial(materialA)}{" "}
                  <span className="italic text-[#749c82]">vs</span> {nomeMaterial(materialB)}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copiarLinkComparacao}
                  className="inline-flex w-fit items-center justify-center gap-2 rounded-full border border-[#dce5dd] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b4332] transition hover:border-[#256a4a] cursor-pointer"
                >
                  {linkCopiado ? (
                    <>
                      <Check size={15} className="text-[#256a4a]" />
                      Link copiado!
                    </>
                  ) : (
                    <>
                      <Share2 size={15} />
                      Compartilhar duelo
                    </>
                  )}
                </button>
                {detalhesDesbloqueados && parecerClimatico && (
                  <button
                    type="button"
                    onClick={() =>
                      exportarDossiePdfCompleto(
                        detalhesDesbloqueados.a,
                        detalhesDesbloqueados.b,
                        placarDesbloqueado,
                        selectedCity,
                        form.orientacao,
                        parecerClimatico,
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1b4332] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#256a4a] cursor-pointer sm:text-sm"
                  >
                    <FileDown size={16} />
                    Baixar Dossiê Completo (PDF A4)
                  </button>
                )}
              </div>
            </div>

            {detalhesDesbloqueados && parecerClimatico ? (
              <div className="space-y-6">
                {/* 1. Parecer Climático & Recomendação */}
                <div className="rounded-2xl border border-[#1b4332]/20 bg-[#edf4ee] p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1b4332]">
                      <Compass size={15} />
                      Parecer Técnico &amp; Cruzamento Climático
                    </span>
                    <span className="text-xs font-medium text-[#526157]">
                      {selectedCity
                        ? `${selectedCity.nome}/${selectedCity.uf} · Zona ${selectedCity.zona}${selectedCity.subzona}${form.orientacao ? ` · Fachada ${form.orientacao}` : ""}`
                        : "Selecione a cidade abaixo para personalizar o parecer"}
                    </span>
                  </div>
                  <p className="mt-2.5 text-base font-bold leading-snug text-[#1b4332]">
                    {parecerClimatico.recomendacaoPrincipal}
                  </p>
                  <ul className="mt-3 space-y-1.5 text-sm text-[#35473F]">
                    {parecerClimatico.pontos.map((p) => (
                      <li key={p} className="flex items-start gap-2">
                        <Check size={15} className="mt-1 shrink-0 text-[#256a4a]" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 2. Placar Técnico Visual */}
                {placarDesbloqueado.length > 0 && (
                  <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8eee8] pb-3.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex size-7 items-center justify-center rounded-lg bg-[#edf4ee] text-[#1b4332]">
                          <Trophy size={15} />
                        </span>
                        <h3 className="text-sm font-bold text-[#1b4332]">
                          Placar técnico: quem vence em cada critério
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#526157]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-[#1b4332]" />
                          A: {nomeMaterial(detalhesDesbloqueados.a)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-[#749c82]" />
                          B: {nomeMaterial(detalhesDesbloqueados.b)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      {placarDesbloqueado.map((item) => (
                        <div
                          key={item.key}
                          className="rounded-xl border border-[#e8eee8] bg-[#fafbf9] p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-[#1b4332]">{item.labelCurto}</p>
                              <p className="text-[11px] text-[#68756d]">{item.dicaHumana}</p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                item.vencedor === "empate"
                                  ? "bg-[#edf1eb] text-[#526157]"
                                  : "bg-[#edf4ee] text-[#1b4332]"
                              }`}
                            >
                              {item.vencedor === "empate"
                                ? "Empate técnico"
                                : `Vence ${item.vencedor} · ${item.vantagemTexto}`}
                            </span>
                          </div>

                          <div className="mt-3 space-y-2 text-xs">
                            <div className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-2">
                              <span className="font-bold text-[#1b4332]">A</span>
                              <div className="h-2.5 overflow-hidden rounded-full bg-[#e6ece7]">
                                <div
                                  className={`h-full rounded-full ${
                                    item.vencedor === "A" ? "bg-[#1b4332]" : "bg-[#1b4332]/45"
                                  }`}
                                  style={{ width: `${item.pctA}%` }}
                                />
                              </div>
                              <span className="font-mono font-semibold text-[#26342c]">
                                {formatarMetrica(item.valA, item.unit)}
                              </span>
                            </div>
                            <div className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-2">
                              <span className="font-bold text-[#4e7a5f]">B</span>
                              <div className="h-2.5 overflow-hidden rounded-full bg-[#e6ece7]">
                                <div
                                  className={`h-full rounded-full ${
                                    item.vencedor === "B" ? "bg-[#256a4a]" : "bg-[#749c82]/55"
                                  }`}
                                  style={{ width: `${item.pctB}%` }}
                                />
                              </div>
                              <span className="font-mono font-semibold text-[#26342c]">
                                {formatarMetrica(item.valB, item.unit)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Fichas Técnicas Completas */}
                <div className="grid gap-4 lg:grid-cols-2">
                  {[detalhesDesbloqueados.a, detalhesDesbloqueados.b].map((material, index) => (
                    <article
                      key={String(material.id)}
                      className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-7"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#749c82]">
                            Material {index === 0 ? "A" : "B"} · {texto(material, "categoria")}
                          </p>
                          <h3 className="mt-1 text-xl font-bold text-[#1b4332]">
                            {nomeMaterial(material)}
                          </h3>
                          <p className="mt-1 text-sm text-[#68756d]">
                            {[texto(material, "fabricante"), texto(material, "linha_modelo")]
                              .filter(Boolean)
                              .join(" · ") || "Referência normativa auditada"}
                          </p>
                        </div>
                        <span className="rounded-full bg-[#edf4ee] px-3 py-1 text-xs font-semibold text-[#256a4a]">
                          Validado
                        </span>
                      </div>
                      <div className="mt-5 rounded-xl bg-[#f8f6f1] p-4">
                        <p className="text-xs font-bold text-[#1b4332]">Composição exata</p>
                        <p className="mt-2 text-sm leading-6">
                          {texto(material, "composicao_exata") || "N/D na fonte"}
                        </p>
                      </div>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {METRICAS.filter((m) => !naoSeAplica(material, m.key)).map((m) => (
                          <div key={m.key} className="rounded-xl border border-[#e8eee8] px-3 py-3">
                            <p className="text-xs text-[#68756d]">{m.label}</p>
                            <p className="mt-1 text-sm font-semibold">
                              {formatarMetrica(material[m.key], m.unit)}
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl bg-[#edf4ee] p-4">
                          <p className="text-xs font-bold text-[#1b4332]">Onde brilha</p>
                          <p className="mt-2 text-sm leading-6">
                            {texto(material, "onde_brilha") || "N/D na fonte"}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#f8f6f1] p-4">
                          <p className="text-xs font-bold text-[#526157]">Onde pega / atenção</p>
                          <p className="mt-2 text-sm leading-6">
                            {texto(material, "onde_pega") || "N/D na fonte"}
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 rounded-xl border border-[#e8eee8] px-4 py-3 text-sm">
                        <strong>Faixa de custo:</strong> {texto(material, "faixa_custo") || "N/D na fonte"}
                      </p>
                      <details className="mt-4 rounded-xl border border-[#dce5dd] p-4">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[#1b4332]">
                          Ver normas, fontes e rastreabilidade <ChevronDown size={16} />
                        </summary>
                        <div className="mt-4 grid gap-3 text-sm text-[#526157]">
                          <p>
                            <strong>Fonte:</strong>{" "}
                            {texto(material, "fonte_documento") || "N/D na fonte"}
                            {texto(material, "pagina_ou_tabela")
                              ? ` · ${texto(material, "pagina_ou_tabela")}`
                              : ""}
                          </p>
                          <p>
                            <strong>Normas:</strong>{" "}
                            {texto(material, "norma_referencia") || "N/D na fonte"}
                          </p>
                          <p>
                            <strong>Código:</strong>{" "}
                            {texto(material, "codigo_material") || String(material.id)}
                          </p>
                        </div>
                      </details>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Cards de identificação dos 2 materiais (sem dados técnicos pagos) */}
                <div className="mb-6 grid gap-4 sm:grid-cols-2">
                  {[materialA, materialB].map((material, index) => (
                    <div
                      key={String(material.id)}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[#dce5dd] bg-white p-5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#749c82]">
                          Material {index === 0 ? "A" : "B"} · {texto(material, "categoria")}
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-[#1b4332]">
                          {nomeMaterial(material)}
                        </h3>
                        <p className="mt-1 text-xs text-[#68756d]">
                          {[texto(material, "fabricante"), texto(material, "linha_modelo")]
                            .filter(Boolean)
                            .join(" · ") || "Referência normativa auditada"}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#edf4ee] px-3 py-1 text-xs font-semibold text-[#256a4a]">
                        Validado
                      </span>
                    </div>
                  ))}
                </div>

                {/* Paywall visual com prévia desfocada do placar + dossiê */}
                <div className="relative overflow-hidden rounded-3xl border border-[#dce5dd] bg-white p-5 sm:p-8 shadow-2xs">
                  <div
                    className="pointer-events-none select-none blur-[5px] opacity-65"
                    aria-hidden="true"
                  >
                    <div className="flex items-center gap-2 border-b border-[#e8eee8] pb-3">
                      <Trophy size={16} className="text-[#1b4332]" />
                      <p className="text-sm font-bold text-[#1b4332]">
                        Placar técnico completo: Material A vs Material B
                      </p>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      {criteriosPreview.map((item) => (
                        <div
                          key={item.label}
                          className="rounded-xl border border-[#e8eee8] bg-[#fafbf9] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#1b4332]">{item.label}</p>
                            <span className="rounded-full bg-[#edf4ee] px-2.5 py-0.5 text-[11px] font-semibold text-[#1b4332]">
                              Vencedor calculado
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#68756d]">{item.dica}</p>
                          <div className="mt-3 space-y-2">
                            <div className="h-2.5 overflow-hidden rounded-full bg-[#e6ece7]">
                              <div className="h-full rounded-full bg-[#1b4332]" style={{ width: item.wA }} />
                            </div>
                            <div className="h-2.5 overflow-hidden rounded-full bg-[#e6ece7]">
                              <div className="h-full rounded-full bg-[#749c82]" style={{ width: item.wB }} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 grid gap-4 md:grid-cols-3">
                      {[
                        "Parecer climático + Fachada",
                        "Onde cada material brilha",
                        "Onde pega + Faixa de custo & Normas",
                      ].map((titulo) => (
                        <div key={titulo} className="rounded-xl bg-[#f8f6f1] p-4">
                          <p className="text-xs font-bold text-[#1b4332]">{titulo}</p>
                          <div className="mt-2.5 h-2.5 w-4/5 rounded bg-[#d8e6dc]" />
                          <div className="mt-2 h-2.5 w-full rounded bg-[#e7eee8]" />
                          <div className="mt-2 h-2.5 w-2/3 rounded bg-[#e7eee8]" />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Cartão central de desbloqueio comercial (R$ 9,90 lançamento) */}
                  <div className="absolute inset-0 flex items-center justify-center bg-[#f8f6f1]/75 p-4 backdrop-blur-[2px]">
                    <div className="w-full max-w-xl rounded-2xl border border-[#1b4332]/20 bg-white p-6 text-center shadow-xl sm:p-8">
                      <span className="mx-auto inline-flex size-11 items-center justify-center rounded-2xl bg-[#edf4ee] text-[#1b4332]">
                        <LockKeyhole size={20} />
                      </span>
                      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#C86D51]">
                        Preço de Lançamento · Dossiê PDF A4
                      </p>
                      <h3 className="mt-1.5 font-display text-2xl font-medium text-[#1b4332] sm:text-3xl">
                        De <span className="line-through opacity-55">R$ 19,90</span> por{" "}
                        <span className="font-bold text-[#256a4a]">R$ 9,90</span>
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#526157]">
                        Receba o placar térmico e acústico, parecer para a sua cidade e fachada,
                        composição exata, faixa de custo, pontos de atenção e normas/ISOs em PDF A4.
                      </p>

                      <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                        <button
                          type="button"
                          onClick={rolarParaPedido}
                          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1b4332] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#256a4a] cursor-pointer"
                        >
                          <FileText size={16} />
                          <span>Solicitar dossiê (R$ 9,90)</span>
                        </button>
                        <a
                          href={buildWhatsAppUrl(mensagemWhatsApp)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 rounded-full border border-[#25D366]/40 bg-[#EBFBF1] px-5 py-3 text-sm font-semibold text-[#156936] transition hover:bg-[#DCF6E6]"
                        >
                          <WhatsAppIcon className="size-4 text-[#1FA855]" />
                          <span>Pedir via WhatsApp</span>
                        </a>
                      </div>

                      {/* Desbloqueio discreto por Código de Acesso (para clientes com código ou teste interno) */}
                      <div className="mt-4 border-t border-[#e8eee8] pt-3.5">
                        {!mostrarInputCodigo ? (
                          <button
                            type="button"
                            onClick={() => setMostrarInputCodigo(true)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#256a4a] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                          >
                            <KeyRound size={13} />
                            Já tem código de acesso? Desbloquear na hora
                          </button>
                        ) : (
                          <form
                            onSubmit={handleDesbloquearCodigo}
                            className="mx-auto mt-1 flex max-w-sm flex-col gap-2 sm:flex-row"
                          >
                            <input
                              type="text"
                              value={codigoInput}
                              onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                              placeholder="Digite seu código"
                              autoComplete="off"
                              className="flex-1 rounded-xl border border-[#c6d3c9] bg-[#fafbf8] px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#18221f]"
                            />
                            <button
                              type="submit"
                              disabled={validandoCodigo}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1b4332] px-4 py-2 text-xs font-semibold text-white hover:bg-[#256a4a] disabled:opacity-60 cursor-pointer"
                            >
                              {validandoCodigo ? (
                                <LoaderCircle size={14} className="animate-spin" />
                              ) : (
                                "Liberar"
                              )}
                            </button>
                          </form>
                        )}
                        {erroCodigo && (
                          <p className="mt-2 text-xs font-medium text-[#8C3122]">{erroCodigo}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        <section
          id="solicitar-comparativo"
          className="scroll-mt-20 overflow-hidden rounded-[1.75rem] border border-[#dce5dd] bg-[#edf3ed] text-[#26342c]"
        >
          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1fr_.85fr] lg:p-10">
            <div className="flex flex-col justify-between gap-6">
              <div>
                <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#256a4a]">
                  <Sparkles size={14} className="shrink-0" />
                  Dossiê Comparativo + Cruzamento Climático
                </span>
                <h2 className="mt-5 max-w-xl font-display text-3xl leading-tight text-[#1b4332] sm:text-4xl">
                  Qual desses dois funciona melhor no clima da sua obra?
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-6 text-[#526157]">
                  Informe a cidade (ou CEP) e a orientação da fachada para receber o dossiê completo
                  em PDF — com parecer climático para a sua região e pronto para decisão ou
                  apresentação ao cliente.
                </p>
                <p className="mt-3 rounded-xl bg-white/85 px-4 py-2.5 text-sm font-bold text-[#1b4332]">
                  Preço de lançamento:{" "}
                  <span className="line-through font-normal text-[#68756d]">R$ 19,90</span>{" "}
                  <span className="text-[#256a4a]">R$ 9,90</span>{" "}
                  <span className="font-normal text-xs text-[#526157]">(via PIX na confirmação)</span>
                </p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {[
                    "Placar térmico, solar e acústico (U, CT, FS, TL, Rw)",
                    "Parecer orientativo para a cidade e fachada escolhidas",
                    "Onde cada solução brilha, onde pega e faixa de custo",
                    "Dossiê PDF A4 com normas/ISOs e diretrizes NBR 15220",
                  ].map((x) => (
                    <p key={x} className="flex items-start gap-2 text-sm text-[#405047]">
                      <Check size={15} className="mt-1 shrink-0 text-[#4e8060]" />
                      <span>{x}</span>
                    </p>
                  ))}
                </div>
              </div>

              {/* Ponte imediata para o produto principal (Diagnóstico Solar 3D) */}
              <div className="flex flex-col gap-3 rounded-2xl border border-[#1b4332]/15 bg-white/90 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold text-[#1b4332]">
                    Quer também a simulação solar 3D do endereço?
                  </p>
                  <p className="mt-0.5 text-xs text-[#526157]">
                    O Diagnóstico Solar 3D cruza seu endereço, sombra dos prédios vizinhos, clima
                    INMET e recomendação de materiais em um laudo A4 completo.
                  </p>
                </div>
                <Link
                  to="/wellness-analise-solar"
                  search={{ obraId: undefined, acesso: undefined }}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1b4332] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#256a4a]"
                >
                  <Building2 size={14} />
                  <span>Ver Estudo Solar 3D</span>
                </Link>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 text-[#26342c] sm:p-6">
              {submitted ? (
                <div className="flex min-h-64 flex-col items-center justify-center text-center">
                  <span className="flex size-12 items-center justify-center rounded-full bg-[#edf4ee] text-[#256a4a]">
                    <Check />
                  </span>
                  <h3 className="mt-4 text-xl font-bold text-[#1b4332]">
                    Pedido registrado com sucesso!
                  </h3>
                  <p className="mt-2 text-sm text-[#68756d]">
                    Recebemos os dois materiais e a localização da sua obra. Se quiser agilizar o
                    PIX de lançamento (R$ 9,90) e receber o PDF mais rápido, fale agora no WhatsApp:
                  </p>
                  <a
                    href={buildWhatsAppUrl(mensagemWhatsApp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1EBE5D]"
                  >
                    <WhatsAppIcon className="size-4" />
                    <span>Finalizar via WhatsApp</span>
                  </a>
                </div>
              ) : (
                <form onSubmit={enviarSolicitacao} className="grid gap-3">
                  <h3 className="text-lg font-bold text-[#1b4332]">
                    {detalhesDesbloqueados
                      ? "Personalize a cidade e fachada do Dossiê"
                      : "Solicite seu comparativo (R$ 9,90)"}
                  </h3>
                  <p className="text-sm text-[#68756d]">
                    {materialA && materialB
                      ? `Selecionados: ${nomeMaterial(materialA)} vs ${nomeMaterial(materialB)}`
                      : "Escolha os dois materiais acima para vincular ao pedido."}
                  </p>
                  <label className="text-xs font-semibold">
                    Nome
                    <input
                      required
                      value={form.nome}
                      onChange={(e) => setForm({ ...form, nome: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-sm"
                      autoComplete="name"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    WhatsApp ou e-mail
                    <input
                      required
                      value={form.contato}
                      onChange={(e) => setForm({ ...form, contato: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-sm"
                      autoComplete="email"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    CEP (opcional)
                    <input
                      value={form.cep}
                      onChange={(e) =>
                        setForm({ ...form, cep: e.target.value.replace(/\D/g, "").slice(0, 8) })
                      }
                      placeholder="00000-000"
                      inputMode="numeric"
                      maxLength={9}
                      className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-sm"
                      autoComplete="postal-code"
                    />
                  </label>
                  {form.logradouro && (
                    <div className="grid gap-2 rounded-xl bg-[#f8f6f1] p-3 text-xs text-[#526157]">
                      <p>
                        <strong>Logradouro:</strong> {form.logradouro}
                      </p>
                      <p>
                        <strong>Bairro:</strong> {form.bairro || "Não informado"}
                      </p>
                    </div>
                  )}
                  <label className="text-xs font-semibold">
                    Cidade/UF da obra
                    <div className="relative mt-1.5">
                      <Search
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#68756d]"
                      />
                      <input
                        required
                        value={selectedCity ? `${selectedCity.nome}/${selectedCity.uf}` : cityQuery}
                        onChange={(e) => {
                          setSelectedCity(null);
                          setCityQuery(e.target.value);
                        }}
                        placeholder="Digite o nome da cidade"
                        className="w-full rounded-xl border border-[#dce5dd] py-3 pl-9 pr-3 text-sm"
                        autoComplete="off"
                      />
                    </div>
                  </label>
                  {cityLoading && <p className="text-xs text-[#68756d]">Buscando municípios…</p>}
                  {cities.length > 0 && (
                    <div className="-mt-2 max-h-44 overflow-auto rounded-xl border border-[#dce5dd] bg-white">
                      {cities.map((city) => (
                        <button
                          type="button"
                          key={String(city.id)}
                          onClick={() => {
                            setSelectedCity(city);
                            setCityQuery("");
                            setCities([]);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-[#edf4ee]"
                        >
                          <span>
                            {city.nome}/{city.uf}
                          </span>
                          <span className="shrink-0 rounded-full bg-[#edf4ee] px-2 py-1 text-xs text-[#1b4332]">
                            Zona {city.zona}
                            {city.subzona}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedCity && (
                    <div className="rounded-xl bg-[#edf4ee] p-3 text-sm">
                      <p className="flex items-center gap-2 font-semibold text-[#1b4332]">
                        <MapPin size={15} />
                        Zona {selectedCity.zona}
                        {selectedCity.subzona} · {selectedCity.nome}/{selectedCity.uf}
                      </p>
                      {zone && (
                        <p className="mt-1 text-xs text-[#526157]">
                          {texto(zone as Material, "nome", "descricao", "resumo_climatico")}
                        </p>
                      )}
                      {guidelines.length > 0 && (
                        <ul className="mt-2 list-disc pl-5 text-xs text-[#526157]">
                          {guidelines.slice(0, 2).map((g, i) => (
                            <li key={String(g.id ?? i)}>{texto(g as Material, "diretriz", "nome")}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  {climateError && (
                    <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                      {climateError}
                    </p>
                  )}
                  <label className="text-xs font-semibold">
                    Orientação principal da fachada{" "}
                    <span className="font-normal text-[#68756d]">(opcional)</span>
                    <select
                      value={form.orientacao}
                      onChange={(e) => setForm({ ...form, orientacao: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#dce5dd] bg-white px-3 py-3 text-sm"
                    >
                      <option value="">Ainda não sei</option>
                      {["Norte", "Sul", "Leste", "Oeste"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-start gap-2 rounded-xl border border-[#dce5dd] p-3 text-xs leading-5 text-[#526157]">
                    <input
                      required
                      type="checkbox"
                      checked={form.consentimento}
                      onChange={(e) => setForm({ ...form, consentimento: e.target.checked })}
                      className="mt-0.5 size-4 shrink-0 accent-[#256a4a]"
                    />
                    <span>
                      Autorizo o uso do meu contato e endereço para atendimento do comparativo. Leia
                      a{" "}
                      <Link
                        to="/privacidade"
                        target="_blank"
                        className="font-semibold text-[#256a4a] underline"
                      >
                        política de privacidade
                      </Link>
                      .
                    </span>
                  </label>
                  {submitError && (
                    <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                      {submitError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={!materialA || !materialB || !selectedCity || !form.consentimento || submitting}
                    className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#256a4a] px-5 py-3.5 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? <LoaderCircle size={17} className="animate-spin" /> : null}
                    {submitting ? "Enviando pedido…" : "Solicitar comparativo (R$ 9,90)"}
                    <ArrowRight size={16} />
                  </button>
                  {(!materialA || !materialB) && (
                    <p className="text-xs text-[#68756d]">
                      Escolha os materiais no comparador acima para continuar.
                    </p>
                  )}
                  <p className="text-xs leading-5 text-[#68756d]">
                    Nada é cobrado automaticamente aqui. Enviamos o PIX (R$ 9,90) e o PDF pelo seu
                    contato.
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="mx-auto mt-7 flex w-fit items-center gap-2 text-sm font-semibold text-[#256a4a]"
        >
          <ArrowDown size={15} className="rotate-180" />
          Voltar ao comparador
        </a>
      </div>
    </main>
  );
}

export const Route = createFileRoute("/comparador-materiais")({
  head: () => ({
    meta: [
      { title: "Comparador de Materiais Construtivos | Vector-X" },
      {
        name: "description",
        content:
          "Solicite o dossiê comparativo técnico de paredes, vidros e coberturas com placar térmico, acústico e cruzamento climático NBR 15220 em PDF.",
      },
    ],
  }),
  component: ComparadorMateriaisPage,
});

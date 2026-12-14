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
  FileDown,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SeletorMateriais, type Material } from "@/components/SeletorMateriais";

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

const metricas: readonly MetricaConfig[] = [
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
    destaque: "Isolamento térmico 3,6× melhor no drywall com lã",
    matchA: /bloco cer[aâ]mico/i,
    matchB: /drywall.*l[aã]/i,
  },
  {
    id: "ceramica-vs-sanduiche",
    categoria: "Coberturas",
    titulo: "Telha cerâmica vs Telha sanduíche PUR",
    destaque: "3,6× menos calor entrando pela cobertura",
    matchA: /telha cer[aâ]mica/i,
    matchB: /sandu[ií]che/i,
  },
  {
    id: "controle-solar-vs-duplo-lowe",
    categoria: "Vidros",
    titulo: "Vidro controle solar vs Duplo Low-E",
    destaque: "Mais luz natural + até 8 dB extras de silêncio",
    matchA: /monol[ií]tico.*0,42/i,
    matchB: /duplo low-e.*0,37/i,
  },
  {
    id: "alvenaria-vs-concreto",
    categoria: "Paredes",
    titulo: "Bloco cerâmico vs Concreto maciço 10 cm",
    destaque: "Inércia alta vs ganho de calor rápido",
    matchA: /bloco cer[aâ]mico/i,
    matchB: /concreto maci[cç]o/i,
  },
];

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
  return texto(material, "nome_simples", "nome_material", "nome_amigavel", "nome") || "Material sem nome";
}

function naoSeAplica(material: Material, key: string): boolean {
  const categoria = texto(material, "categoria_material", "categoria", "tipo").toLowerCase();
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

function adicionarTexto(pdf: jsPDF, value: string, x: number, y: number, width: number, fontSize = 8) {
  pdf.setFontSize(fontSize);
  const lines = pdf.splitTextToSize(value || "N/D na fonte", width) as string[];
  pdf.text(lines, x, y);
  return y + lines.length * (fontSize * 0.42) + 2;
}

function exportarPdf(a: Material, b: Material) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;
  const colors = {
    green: [27, 67, 50] as [number, number, number],
    sage: [216, 230, 220] as [number, number, number],
    ink: [37, 48, 42] as [number, number, number],
  };
  let y = 0;
  const novaPagina = () => {
    pdf.addPage();
    y = 20;
  };
  const garantirEspaco = (altura: number) => {
    if (y + altura > 280) novaPagina();
  };

  const desenharCabecalho = () => {
    pdf.setFillColor(...colors.green);
    pdf.rect(0, 0, pageW, 34, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text("ECOMINDSX  |  VECTOR-X", margin, 11);
    pdf.setFontSize(17);
    pdf.text("Comparativo técnico de materiais", margin, 21);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(`Gerado em ${new Date().toLocaleDateString("pt-BR")}`, margin, 28);
    y = 42;
  };

  desenharCabecalho();

  [a, b].forEach((material, index) => {
    garantirEspaco(28);
    pdf.setTextColor(...colors.ink);
    pdf.setDrawColor(...colors.sage);
    pdf.setFillColor(248, 246, 241);
    pdf.setTextColor(...colors.green);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    y = adicionarTexto(
      pdf,
      `Material ${index === 0 ? "A" : "B"} · ${nomeMaterial(material)}`,
      margin,
      y,
      contentW,
      11,
    );
    pdf.setTextColor(...colors.ink);
    pdf.setFont("helvetica", "normal");
    const fabricante = [texto(material, "fabricante"), texto(material, "linha_modelo", "linha")]
      .filter(Boolean)
      .join(" · ");
    if (fabricante) y = adicionarTexto(pdf, fabricante, margin, y, contentW, 7.5);
    const sections: Array<[string, string]> = [
      ["Composição", texto(material, "composicao_exata") || "N/D na fonte"],
      ...metricas
        .filter((m) => !naoSeAplica(material, m.key))
        .map((m) => [m.label, formatarMetrica(material[m.key], m.unit)] as [string, string]),
      ["Faixa de custo", texto(material, "faixa_custo") || "N/D na fonte"],
      ["Onde brilha", texto(material, "onde_brilha") || "N/D na fonte"],
      ["Atenção", texto(material, "onde_pega") || "N/D na fonte"],
      [
        "Normas / ISOs",
        texto(material, "isos", "iso", "normas", "normas_referencia", "normas_iso") || "N/D na fonte",
      ],
      [
        "Fonte",
        [texto(material, "fonte_documento"), texto(material, "pagina_ou_tabela")]
          .filter(Boolean)
          .join(" · ") || "N/D na fonte",
      ],
    ];
    sections.forEach(([label, value]) => {
      garantirEspaco(18);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7);
      pdf.setTextColor(...colors.green);
      pdf.text(label, margin, y);
      y += 3.5;
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...colors.ink);
      y = adicionarTexto(pdf, value, margin, y, contentW, 7.2);
    });
    pdf.setDrawColor(...colors.sage);
    pdf.line(margin, y, pageW - margin, y);
    y += 7;
  });
  garantirEspaco(12);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  pdf.setTextColor(...colors.ink);
  pdf.text("Dados e referências conforme fontes cadastradas para cada material.", margin, y);
  y += 5;
  pdf.setTextColor(...colors.green);
  pdf.text("Cruzamento climático e Estudo Solar 3D: vector.ecomindsx.com.br", margin, y);
  pdf.save("comparativo-materiais-vector.pdf");
}

function ComparadorMateriaisPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedA, setSelectedA] = useState("");
  const [selectedB, setSelectedB] = useState("");
  const [linkCopiado, setLinkCopiado] = useState(false);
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

  useEffect(() => {
    let active = true;
    supabase
      .schema("normas")
      .from("materiais_construtivos")
      .select("*")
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

          // 1. Verifica se veio ?a=ID&b=ID na URL compartilhada
          const params = new URLSearchParams(window.location.search);
          const urlA = params.get("a")?.trim() || "";
          const urlB = params.get("b")?.trim() || "";
          const existeA = lista.some((m) => String(m.id) === urlA);
          const existeB = lista.some((m) => String(m.id) === urlB);

          if (existeA && existeB && urlA !== urlB) {
            setSelectedA(urlA);
            setSelectedB(urlB);
          } else {
            // 2. Pré-seleciona o primeiro duelo popular para o visitante já ver valor imediato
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

  // Mantém a URL sincronizada com a comparação atual para facilitar compartilhamento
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
          setSubmitError("CEP encontrado, mas o município não foi localizado na base. Use a busca manual.");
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

  // Placar comparativo em linguagem simples (só inclui métricas válidas em ambos os materiais)
  const placarMetricas = useMemo(() => {
    if (!materialA || !materialB) return [];
    return metricas
      .filter((m) => !naoSeAplica(materialA, m.key) && !naoSeAplica(materialB, m.key))
      .map((m) => {
        const valA = numeroMetrica(materialA[m.key]);
        const valB = numeroMetrica(materialB[m.key]);
        if (valA === null || valB === null) return null;

        let vencedor: "A" | "B" | "empate" = "empate";
        if (Math.abs(valA - valB) > 0.001) {
          if (m.melhor === "menor") {
            vencedor = valA < valB ? "A" : "B";
          } else {
            vencedor = valA > valB ? "A" : "B";
          }
        }

        const maxVal = Math.max(valA, valB, 0.0001);
        const pctA = Math.max(8, Math.round((valA / maxVal) * 100));
        const pctB = Math.max(8, Math.round((valB / maxVal) * 100));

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

        return {
          ...m,
          valA,
          valB,
          pctA,
          pctB,
          vencedor,
          vantagemTexto,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [materialA, materialB]);

  const copiarLinkComparacao = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopiado(true);
      window.setTimeout(() => setLinkCopiado(false), 2500);
    } catch {
      // fallback silencioso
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
      });
    setSubmitting(false);
    if (error) setSubmitError("Não foi possível registrar a solicitação. Confira a conexão e tente novamente.");
    else setSubmitted(true);
  };

  return (
    <main className="material-page min-h-screen px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <style>{`.material-page,.material-page *{box-sizing:border-box}.material-page{--mp-green:#1b4332;--mp-green-2:#256a4a;--mp-sage:#749c82;--mp-pale:#d8e6dc;--mp-cream:#f8f6f1;--mp-ink:#26342c;--mp-muted:#68756d;--mp-line:#dce5dd;color:var(--mp-ink);background:var(--mp-cream);width:100%;max-width:100%;overflow-x:clip}.material-page *{min-width:0}.material-page p,.material-page span,.material-page h1,.material-page h2,.material-page h3,.material-page li,.material-page label,.material-page button{overflow-wrap:anywhere;word-break:break-word;white-space:normal}.material-page button:focus-visible,.material-page input:focus-visible,.material-page select:focus-visible{outline:3px solid #749c82;outline-offset:2px}@media(max-width:380px){.material-page{padding-left:12px;padding-right:12px}.material-page .material-page-panel{padding:16px}.material-page .material-pdf-button{width:100%}}`}</style>
      <div className="mx-auto max-w-6xl">
        <header className="grid gap-8 border-b border-[#dce5dd] pb-9 md:grid-cols-[1.05fr_.95fr] md:items-end">
          <div>
            <div className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white px-3 py-1.5 text-xs font-semibold text-[#1b4332]">
              <Leaf size={14} className="shrink-0" /> Construção eficiente, com dados rastreáveis (NBR 15220)
            </div>
            <h1 className="font-display text-3xl leading-tight text-[#1b4332] sm:text-5xl">
              Compare materiais.
              <br />
              <span className="italic text-[#749c82]">Decida com critério.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#526157]">
              Veja na hora quem isola mais calor, oferece mais silêncio e onde cada solução brilha —
              com exportação gratuita em PDF e fontes normativas auditáveis.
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
              <ShieldCheck size={14} className="shrink-0 text-[#256a4a]" /> Somente registros validados na
              base técnica ({materials.length} soluções auditadas).
            </p>
          </div>
        </header>

        {/* Comparações populares em 1 clique */}
        {duelosResolvidos.length > 0 && (
          <section className="pt-7" aria-label="Comparações populares">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#526157]">
                Comparações populares em 1 clique
              </p>
              <span className="text-xs text-[#68756d]">Clique para testar na hora</span>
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
                    <p className="mt-1.5 text-sm font-bold leading-snug text-[#1b4332]">{duelo.titulo}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#526157]">{duelo.destaque}</p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {materialA && materialB && (
          <section className="py-9" aria-label="Comparativo de materiais">
            <div className="mb-5 flex min-w-0 flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#749c82]">
                  Leitura comparativa
                </p>
                <h2 className="mt-1 font-display text-3xl text-[#1b4332]">O que muda entre eles</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copiarLinkComparacao}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#dce5dd] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b4332] transition hover:border-[#256a4a] cursor-pointer"
                >
                  {linkCopiado ? (
                    <>
                      <Check size={15} className="text-[#256a4a]" />
                      Link copiado!
                    </>
                  ) : (
                    <>
                      <Share2 size={15} />
                      Compartilhar comparação
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => exportarPdf(materialA, materialB)}
                  className="material-pdf-button inline-flex min-w-0 items-center justify-center gap-2 rounded-full bg-[#1b4332] px-4 py-2.5 text-center text-xs font-semibold text-white transition hover:bg-[#256a4a] cursor-pointer sm:w-auto sm:px-5 sm:text-sm"
                >
                  <FileDown size={16} className="shrink-0" />
                  Exportar PDF (Gratuito)
                </button>
              </div>
            </div>

            {/* Placar visual em linguagem humana */}
            {placarMetricas.length > 0 && (
              <div className="mb-6 rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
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
                      A: {nomeMaterial(materialA)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full bg-[#749c82]" />
                      B: {nomeMaterial(materialB)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {placarMetricas.map((item) => (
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
                              className={`h-full rounded-full transition-all ${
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
                              className={`h-full rounded-full transition-all ${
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

            <div className="grid gap-4 lg:grid-cols-2">
              {[materialA, materialB].map((material, index) => (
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
                        {[texto(material, "fabricante"), texto(material, "linha_modelo", "linha")]
                          .filter(Boolean)
                          .join(" · ") || "Referência normativa validada"}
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
                    {metricas
                      .filter((m) => !naoSeAplica(material, m.key))
                      .map((m) => (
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
                      Ver parâmetros técnicos, normas e ISOs <ChevronDown size={16} />
                    </summary>
                    <div className="mt-4 grid gap-3 text-sm">
                      <div>
                        <strong>Fonte do material</strong>
                        <p className="mt-1 text-[#526157]">
                          {texto(material, "fonte_documento") || "N/D na fonte"}
                          {texto(material, "pagina_ou_tabela")
                            ? ` · ${texto(material, "pagina_ou_tabela")}`
                            : ""}
                        </p>
                      </div>
                      <p className="text-[#526157]">
                        <strong>Normas / ISOs:</strong>{" "}
                        {texto(material, "isos", "iso", "normas", "normas_referencia", "normas_iso") ||
                          "N/D na fonte"}
                      </p>
                      {metricas
                        .filter((m) => naoSeAplica(material, m.key))
                        .map((m) => (
                          <p key={m.key} className="text-[#68756d]">
                            {m.label}: Não se aplica
                          </p>
                        ))}
                      <p className="text-[#526157]">
                        Código de rastreio: {texto(material, "codigo_rastreabilidade") || String(material.id)}
                      </p>
                    </div>
                  </details>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-[1.75rem] border border-[#dce5dd] bg-[#edf3ed] text-[#26342c]">
          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1fr_.85fr] lg:p-10">
            <div className="flex flex-col justify-between gap-6">
              <div>
                <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#256a4a]">
                  <Sparkles size={14} className="shrink-0" />
                  Análise técnica personalizada · Lista de espera
                </span>
                <h2 className="mt-5 max-w-xl font-display text-3xl leading-tight text-[#1b4332] sm:text-4xl">
                  Qual desses dois funciona melhor no clima da sua obra?
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-6 text-[#526157]">
                  Entre na lista de espera para receber o cruzamento dos materiais com a zona
                  bioclimática oficial da cidade, orientação de fachada e relatório orientativo em PDF.
                </p>
                <p className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-[#256a4a]">
                  R$ 19,90 no lançamento
                </p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {[
                    "Zona bioclimática da cidade",
                    "Leitura técnica da localização",
                    "Orientação Norte, Sul, Leste e Oeste",
                    "Relatório orientativo em PDF",
                  ].map((x) => (
                    <p key={x} className="flex items-center gap-2 text-sm text-[#405047]">
                      <Check size={15} className="shrink-0 text-[#4e8060]" />
                      {x}
                    </p>
                  ))}
                </div>
                <div className="relative mt-7 overflow-hidden rounded-2xl border border-[#dce5dd] bg-white/80 p-5">
                  <div className="pointer-events-none select-none blur-[3px]" aria-hidden="true">
                    <p className="text-xs text-[#68756d]">PRÉVIA DO RELATÓRIO ORIENTATIVO</p>
                    <div className="mt-3 h-3 w-3/5 rounded bg-[#d8e6dc]" />
                    <div className="mt-3 h-2 rounded bg-[#e7eee8]" />
                    <div className="mt-2 h-2 w-4/5 rounded bg-[#e7eee8]" />
                    <div className="mt-2 h-2 w-2/3 rounded bg-[#e7eee8]" />
                  </div>
                  <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-2 bg-white/45 px-4 text-center text-sm font-semibold text-[#1b4332]">
                    <LockKeyhole size={16} />
                    Resultado personalizado após análise
                  </div>
                </div>
              </div>

              {/* Ponte imediata para o produto principal já ativo (Diagnóstico Solar 3D) */}
              <div className="rounded-2xl border border-[#1b4332]/15 bg-white/90 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold text-[#1b4332]">
                    Precisa decidir agora para um endereço real?
                  </p>
                  <p className="mt-0.5 text-xs text-[#526157]">
                    O Diagnóstico Solar 3D já cruza seu endereço, sombra vizinha, clima INMET e
                    recomendação de materiais hoje.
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
                    Você está na lista de espera
                  </h3>
                  <p className="mt-2 text-sm text-[#68756d]">
                    Avisaremos você antes do lançamento. Nada foi cobrado.
                  </p>
                </div>
              ) : (
                <form onSubmit={enviarSolicitacao} className="grid gap-3">
                  <h3 className="text-lg font-bold text-[#1b4332]">Solicite seu cruzamento</h3>
                  <p className="text-sm text-[#68756d]">
                    Seus materiais já ficam vinculados ao pedido.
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
                      Autorizo o uso do meu contato e endereço para informar sobre o lançamento. Leia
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
                    {submitting ? "Enviando…" : "Me avise quando lançar"}
                    <ArrowRight size={16} />
                  </button>
                  {(!materialA || !materialB) && (
                    <p className="text-xs text-[#68756d]">
                      Escolha os materiais no comparador acima para continuar.
                    </p>
                  )}
                  <p className="text-xs leading-5 text-[#68756d]">
                    Nada é cobrado agora. Você será avisado antes do lançamento.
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
          "Compare lado a lado isolamento térmico, acústica, fator solar e fontes normativas de paredes, vidros e coberturas com exportação gratuita em PDF.",
      },
    ],
  }),
  component: ComparadorMateriaisPage,
});

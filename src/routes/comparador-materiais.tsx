import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  Building2,
  Check,
  CircleAlert,
  FileText,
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
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";

type Municipio = { id: string | number; nome: string; uf: string; zona: number; subzona: string };
type Zona = Record<string, unknown>;
type Diretriz = Record<string, unknown>;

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

// Somente metadados públicos do catálogo (nunca trafega os dados técnicos pagos no navegador)
const CAMPOS_CATALOGO_PUBLICO =
  "id, categoria, nome_simples, nome_material, nome_amigavel, nome, fabricante, linha_modelo, linha, status_revisao";

function texto(material: Material, ...keys: string[]): string {
  for (const key of keys) {
    const value = material[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function nomeMaterial(material: Material): string {
  return (
    texto(material, "nome_simples", "nome_material", "nome_amigavel", "nome") ||
    "Material sem nome"
  );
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

          const params = new URLSearchParams(window.location.search);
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

  const mensagemWhatsApp = useMemo(() => {
    if (!materialA || !materialB) {
      return "Olá! Quero contratar um Comparativo Técnico de Materiais (R$ 19,90) no Vector-X.";
    }
    const cidadeTxt = selectedCity
      ? ` para ${selectedCity.nome}/${selectedCity.uf} (Zona ${selectedCity.zona}${selectedCity.subzona})`
      : "";
    const fachadaTxt = form.orientacao ? ` — fachada ${form.orientacao}` : "";
    return `Olá! Quero contratar o Comparativo Técnico de Materiais (R$ 19,90): "${nomeMaterial(materialA)}" vs "${nomeMaterial(materialB)}"${cidadeTxt}${fachadaTxt}.`;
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
              placar térmico e acústico, onde cada um brilha ou falha, faixa de custo, normas e
              cruzamento com o clima da sua cidade.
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

        {/* Prévia bloqueada (Teaser + Paywall R$ 19,90 — nenhum dado técnico pago é enviado ao navegador) */}
        {materialA && materialB && (
          <section className="py-9" aria-label="Prévia do comparativo de materiais">
            <div className="mb-5 flex min-w-0 flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#749c82]">
                  Duelo selecionado · Dossiê exclusivo
                </p>
                <h2 className="mt-1 font-display text-3xl text-[#1b4332]">
                  {nomeMaterial(materialA)}{" "}
                  <span className="italic text-[#749c82]">vs</span> {nomeMaterial(materialB)}
                </h2>
              </div>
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
            </div>

            {/* Cards de identificação dos 2 materiais (sem expor os números técnicos pagos) */}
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
                      {[texto(material, "fabricante"), texto(material, "linha_modelo", "linha")]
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
              {/* Fundo ilustrativo desfocado (apenas placeholders visuais, zero dado real no DOM) */}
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
                  {["Composição exata & Normas/ISOs", "Onde cada material brilha", "Onde pega / pontos de atenção"].map(
                    (titulo) => (
                      <div key={titulo} className="rounded-xl bg-[#f8f6f1] p-4">
                        <p className="text-xs font-bold text-[#1b4332]">{titulo}</p>
                        <div className="mt-2.5 h-2.5 w-4/5 rounded bg-[#d8e6dc]" />
                        <div className="mt-2 h-2.5 w-full rounded bg-[#e7eee8]" />
                        <div className="mt-2 h-2.5 w-2/3 rounded bg-[#e7eee8]" />
                      </div>
                    ),
                  )}
                </div>
              </div>

              {/* Cartão central de desbloqueio comercial */}
              <div className="absolute inset-0 flex items-center justify-center bg-[#f8f6f1]/72 p-4 backdrop-blur-[2px]">
                <div className="w-full max-w-xl rounded-2xl border border-[#1b4332]/20 bg-white p-6 text-center shadow-xl sm:p-8">
                  <span className="mx-auto inline-flex size-11 items-center justify-center rounded-2xl bg-[#edf4ee] text-[#1b4332]">
                    <LockKeyhole size={20} />
                  </span>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#256a4a]">
                    Comparativo Técnico Completo · PDF A4
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-medium text-[#1b4332] sm:text-3xl">
                    Desbloqueie o resultado completo por R$ 19,90
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#526157]">
                    Receba o placar térmico e acústico, composição exata, faixa de custo, pontos de
                    atenção, normas/ISOs e o cruzamento com a zona bioclimática da sua obra em PDF.
                  </p>

                  <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={rolarParaPedido}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1b4332] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#256a4a] cursor-pointer"
                    >
                      <FileText size={16} />
                      <span>Solicitar comparativo (R$ 19,90)</span>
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
                </div>
              </div>
            </div>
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
                  Informe a cidade (ou CEP) e a orientação da fachada para solicitar o comparativo
                  completo dos dois materiais selecionados — entregue em PDF pronto para decisão ou
                  apresentação ao cliente.
                </p>
                <p className="mt-3 rounded-xl bg-white/80 px-4 py-2.5 text-sm font-bold text-[#1b4332]">
                  Valor único por comparativo: <span className="text-[#256a4a]">R$ 19,90</span>{" "}
                  <span className="font-normal text-xs text-[#526157]">(via PIX na confirmação)</span>
                </p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {[
                    "Placar térmico, solar e acústico (U, CT, FS, TL, Rw)",
                    "Composição exata, faixa de custo e normas/ISOs",
                    "Onde cada solução brilha e onde exige atenção",
                    "Cruzamento com a Zona Bioclimática da cidade em PDF",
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
                    pagamento via PIX (R$ 19,90) e receber o PDF mais rápido, fale agora no WhatsApp:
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
                    Solicite seu comparativo (R$ 19,90)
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
                    {submitting ? "Enviando pedido…" : "Solicitar comparativo (R$ 19,90)"}
                    <ArrowRight size={16} />
                  </button>
                  {(!materialA || !materialB) && (
                    <p className="text-xs text-[#68756d]">
                      Escolha os materiais no comparador acima para continuar.
                    </p>
                  )}
                  <p className="text-xs leading-5 text-[#68756d]">
                    Nada é cobrado automaticamente aqui. Enviamos o PIX (R$ 19,90) e o PDF pelo seu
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

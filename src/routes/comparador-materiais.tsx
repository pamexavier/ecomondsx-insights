import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  CircleAlert,
  ClipboardCheck,
  Compass,
  FileDown,
  FileText,
  Flame,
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
import {
  classificarUsoParede,
  exportarDossiePdfAvancado,
  formatarMetrica,
  formatarNumeroBr,
  formatarReferenciasNormativas,
  gerarDossieComparativo,
  METRICAS_COMPARADOR,
  naoSeAplica,
  nomeMaterial,
  rotuloUsoMaterial,
  sanearTextoSemRw,
  textoCampo,
  type MunicipioSelecionado,
  type ZonaBioclimaticaInfo,
} from "@/utils/analiseComparativaMateriais";

type Zona = Record<string, unknown>;
type Diretriz = Record<string, unknown>;

const STORAGE_KEY_ACESSO = "vectorx_codigo_acesso_v1";

type DueloPreset = {
  id: string;
  categoria: string;
  titulo: string;
  destaque: string;
  matchA: RegExp;
  matchB: RegExp;
};

const DUELOS_SUGERIDOS: readonly DueloPreset[] = [
  {
    id: "alvenaria-14-vs-parede-dupla-la-rocha",
    categoria: "Paredes",
    titulo: "Alvenaria de bloco cerâmico 14 cm vs Parede dupla + lã de rocha 40 mm",
    destaque: "Duas vedações externas de fachada: alvenaria tradicional vs parede dupla isolada",
    matchA: /^alvenaria de bloco cer[aâ]mico 14 cm,\s*rebocada$/i,
    matchB: /^parede dupla cer[aâ]mica \+ l[aã] de rocha 40 mm$/i,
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
    destaque: "Equilíbrio entre controle de calor e entrada de luz natural",
    matchA: /controle solar laminado 4\+4 \(fs 0,43\)/i,
    matchB: /duplo low-e.*0,37/i,
  },
  {
    id: "alvenaria-vs-concreto",
    categoria: "Paredes",
    titulo: "Alvenaria de bloco cerâmico 14 cm vs Concreto maciço 10 cm",
    destaque: "Inércia térmica vs transmitância na fachada externa",
    matchA: /^alvenaria de bloco cer[aâ]mico 14 cm,\s*rebocada$/i,
    matchB: /concreto maci[cç]o/i,
  },
];

// Somente metadados públicos do catálogo (nunca trafega os dados técnicos pagos no navegador sem código)
const CAMPOS_CATALOGO_PUBLICO =
  "id, categoria, subcategoria, aplicacao, nome_simples, nome_material, fabricante, linha_modelo, status_revisao";

function ComparadorMateriaisPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedA, setSelectedA] = useState("");
  const [selectedB, setSelectedB] = useState("");
  const [linkCopiado, setLinkCopiado] = useState(false);

  // Estado de desbloqueio por Código de Acesso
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
  const [cities, setCities] = useState<MunicipioSelecionado[]>([]);
  const [selectedCity, setSelectedCity] = useState<MunicipioSelecionado | null>(null);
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

    const params = new URLSearchParams(window.location.search);
    const codigoUrl = params.get("acesso")?.trim() || "";
    if (codigoUrl) {
      params.delete("acesso");
      const q = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`,
      );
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
            for (const duelo of DUELOS_SUGERIDOS) {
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
              const primeiraCat = textoCampo(lista[0], "categoria");
              const mesmaCat = lista.filter((m) => textoCampo(m, "categoria") === primeiraCat);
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
        setCities(error ? [] : ((data ?? []) as MunicipioSelecionado[]));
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
        const municipio = ((data ?? []) as MunicipioSelecionado[]).find(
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
          .in("subzona", [selectedCity.subzona, "TODAS"])
          .eq("categoria", "conforto_termico")
          .limit(5),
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
    return DUELOS_SUGERIDOS.map((duelo) => {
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

  const dossieCompleto = useMemo(() => {
    if (!detalhesDesbloqueados) return null;
    return gerarDossieComparativo(
      detalhesDesbloqueados.a,
      detalhesDesbloqueados.b,
      selectedCity,
      form.orientacao,
      guidelines,
      zone as ZonaBioclimaticaInfo | null,
    );
  }, [detalhesDesbloqueados, selectedCity, form.orientacao, guidelines, zone]);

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
    try {
      const resp = await fetch("/api/solicitar-comparativo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; erro?: string };
      if (!resp.ok || !data.ok) {
        setSubmitError(
          data.erro ||
            "Não foi possível registrar a solicitação. Confira a conexão e tente novamente.",
        );
      } else {
        setSubmitted(true);
      }
    } catch {
      setSubmitError("Falha de conexão ao registrar o pedido. Tente novamente ou fale pelo WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  };

  const usoParedeA = useMemo(() => (materialA ? classificarUsoParede(materialA) : "nao-parede"), [materialA]);
  const usoParedeB = useMemo(() => (materialB ? classificarUsoParede(materialB) : "nao-parede"), [materialB]);
  const envolveParedeInterna = usoParedeA === "interna" || usoParedeB === "interna";
  const misturaParedeInternaExterna =
    (usoParedeA === "interna" && usoParedeB === "externa") ||
    (usoParedeA === "externa" && usoParedeB === "interna");
  const avisoSelecaoParede = useMemo(() => {
    if (!materialA || !materialB) return null;
    if (misturaParedeInternaExterna) {
      const matInt = usoParedeA === "interna" ? nomeMaterial(materialA) : nomeMaterial(materialB);
      const matExt = usoParedeA === "externa" ? nomeMaterial(materialA) : nomeMaterial(materialB);
      return `Comparação entre sistemas de usos diferentes: "${matInt}" é vedação interna (divisória seca entre cômodos, não dimensionada para chuva e sol de fachada), enquanto "${matExt}" é vedação externa de fachada. O cálculo de incidência solar na fachada fica desativado neste duelo.`;
    }
    if (envolveParedeInterna) {
      return "Os sistemas selecionados são vedações internas (divisórias entre ambientes): o cálculo de sol na fachada não se aplica.";
    }
    return null;
  }, [materialA, materialB, misturaParedeInternaExterna, envolveParedeInterna, usoParedeA]);
  const categoriaAtual = materialA ? textoCampo(materialA, "categoria").toLowerCase() : "";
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

  const badgeStatusNorma = (status: "Atende" | "Atenção" | "Crítico" | "N/A") => {
    if (status === "Atende") return "bg-[#edf4ee] text-[#1b4332]";
    if (status === "Crítico") return "bg-red-100 text-red-900";
    return "bg-amber-100 text-amber-900";
  };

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
              <span className="text-emerald-200">· Dossiê técnico completo desbloqueado</span>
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
              {detalhesDesbloqueados
                ? "Selecione dois materiais, informe a cidade e a fachada da obra para simular em tempo real (Watts/BTU, risco de mofo ISO 13788, conformidade NBR e checklist de obra) e exportar o dossiê em PDF A4."
                : "Escolha dois materiais abaixo e solicite o dossiê comparativo completo em PDF A4 — com nota de adequação 0–10, simulação física em Watts/BTU, risco de mofo (ISO 13788), conformidade NBR, checklist de obra e cruzamento com a estação INMET da sua cidade."}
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
            {!loading && materiaisDisponiveis && (
              <p className="mt-3 flex items-center gap-2 text-xs text-[#68756d]">
                <ShieldCheck size={14} className="shrink-0 text-[#256a4a]" /> Base técnica com{" "}
                {materials.length} soluções validadas com fontes normativas.
              </p>
            )}
          </div>
        </header>

        {/* Comparações sugeridas em 1 clique */}
        {duelosResolvidos.length > 0 && (
          <section className="pt-7" aria-label="Comparações sugeridas">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#526157]">
                Comparações sugeridas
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

        {/* Área do Duelo: Dossiê Avançado (com código) OU Teaser + Paywall R$ 9,90 (público) */}
        {materialA && materialB && (
          <section className="py-9" aria-label="Comparativo de materiais">
            <div className="mb-5 flex min-w-0 flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#749c82]">
                  {detalhesDesbloqueados
                    ? "Dossiê técnico completo · Modo consultivo"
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
                {detalhesDesbloqueados && dossieCompleto && (
                  <button
                    type="button"
                    onClick={() =>
                      exportarDossiePdfAvancado(
                        detalhesDesbloqueados.a,
                        detalhesDesbloqueados.b,
                        dossieCompleto,
                        selectedCity,
                        form.orientacao,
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

            {avisoSelecaoParede && (
              <div
                role="note"
                className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-950"
              >
                <CircleAlert size={16} className="mt-0.5 shrink-0 text-amber-700" />
                <span>{avisoSelecaoParede}</span>
              </div>
            )}

            {/* Explicação transparente da nota de 0 a 10 (acessível antes e depois do desbloqueio) */}
            <details
              id="como-calculamos-a-nota"
              className="mb-6 rounded-2xl border border-[#dce5dd] bg-white px-4 py-3 text-xs text-[#526157]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-[#1b4332]">
                <span>Como calculamos a nota de 0 a 10? (critérios e pesos do código)</span>
                <ChevronDown size={15} className="shrink-0 text-[#256a4a]" />
              </summary>
              <div className="mt-3 space-y-2.5 border-t border-[#e8eee8] pt-3 leading-relaxed">
                <p>
                  A nota de <strong>0 a 10</strong> é um índice <strong>comparativo ponderado</strong>{" "}
                  entre os dois materiais escolhidos, calibrado pela{" "}
                  <strong>Zona Bioclimática (ABNT NBR 15220-3:2024)</strong> e pela{" "}
                  <strong>orientação da fachada</strong> (quando aplicável a vedações externas):
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    <strong>Transmitância térmica (U — menor é melhor):</strong> peso{" "}
                    <strong>4,2</strong> em zonas frias (Zonas 1 e 2), muito quentes (Zonas 5 e 6)
                    ou fachada Oeste; peso <strong>3,2</strong> nos demais cenários.
                  </li>
                  <li>
                    <strong>Capacidade térmica / Inércia (CT — maior é melhor):</strong> em paredes,
                    peso <strong>2,4</strong> em zonas frias ou secas (subzona B),{" "}
                    <strong>0,4</strong> em zonas quentes e úmidas (4A, 5A, 6A) e{" "}
                    <strong>1,4</strong> nos demais casos; em coberturas, peso <strong>0,6</strong>.
                  </li>
                  <li>
                    <strong>Fator solar (FS — menor é melhor, apenas vidros):</strong> peso{" "}
                    <strong>4,4</strong> em fachada Oeste ou Zonas 4 a 6; peso <strong>2,0</strong>{" "}
                    em fachada Norte de zonas frias (ganho solar passivo); peso <strong>3,0</strong>{" "}
                    nos demais casos.
                  </li>
                  <li>
                    <strong>Transmissão de luz visível (TL — maior é melhor, apenas vidros):</strong>{" "}
                    peso <strong>1,8</strong>.
                  </li>
                  <li>
                    <strong>Isolamento acústico (Rw — maior é melhor):</strong> peso{" "}
                    <strong>2,5</strong> quando ambos os materiais possuem ensaio acústico
                    documentado na fonte (quando Rw está como <em>N/D na fonte</em>, o peso é zero e
                    não altera a nota).
                  </li>
                </ul>
                <p>
                  <strong>Fórmula no código:</strong> em cada critério ativo, o melhor valor entre A
                  e B recebe <code>100%</code> do peso e o outro recebe{" "}
                  <code>peso × (menor / valor)</code> (para U e FS) ou{" "}
                  <code>peso × (valor / maior)</code> (para CT, TL e Rw). A nota final é{" "}
                  <code>10 × (soma dos pontos ÷ soma dos pesos ativos)</code>, considerando empate
                  técnico quando a diferença é menor que <code>0,3</code>.
                </p>
              </div>
            </details>

            {detalhesDesbloqueados && dossieCompleto ? (
              <div className="space-y-6">
                {/* Seletor rápido de Cidade + Fachada no topo do dossiê desbloqueado */}
                <div className="rounded-2xl border border-[#dce5dd] bg-white p-4 sm:p-5">
                  <div className="grid gap-3 md:grid-cols-[1.3fr_.7fr]">
                    <div className="relative">
                      <label className="block text-xs font-semibold text-[#1b4332]">
                        Cidade/UF da obra (cruza com INMET + NBR 15220-3:2024 em tempo real)
                        <div className="relative mt-1.5">
                          <Search
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#68756d]"
                          />
                          <input
                            value={selectedCity ? `${selectedCity.nome}/${selectedCity.uf}` : cityQuery}
                            onChange={(e) => {
                              setSelectedCity(null);
                              setCityQuery(e.target.value);
                            }}
                            placeholder="Digite uma cidade (ex.: Porto Alegre, São Paulo, Recife...)"
                            className="w-full rounded-xl border border-[#dce5dd] bg-[#fafbf9] py-2.5 pl-9 pr-3 text-sm"
                            autoComplete="off"
                          />
                        </div>
                      </label>
                      {cities.length > 0 && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-auto rounded-xl border border-[#dce5dd] bg-white shadow-lg">
                          {cities.map((city) => (
                            <button
                              type="button"
                              key={String(city.id)}
                              onClick={() => {
                                setSelectedCity(city);
                                setCityQuery("");
                                setCities([]);
                              }}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-[#edf4ee] cursor-pointer"
                            >
                              <span>
                                {city.nome}/{city.uf}
                              </span>
                              <span className="shrink-0 rounded-full bg-[#edf4ee] px-2 py-0.5 text-xs font-semibold text-[#1b4332]">
                                Zona {city.zona}
                                {city.subzona}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {!envolveParedeInterna ? (
                      <label className="block text-xs font-semibold text-[#1b4332]">
                        Orientação da fachada
                        <select
                          value={form.orientacao}
                          onChange={(e) => setForm({ ...form, orientacao: e.target.value })}
                          className="mt-1.5 w-full rounded-xl border border-[#dce5dd] bg-[#fafbf9] px-3 py-2.5 text-sm"
                        >
                          <option value="">Geral (todas as fachadas)</option>
                          {["Norte", "Sul", "Leste", "Oeste"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <div className="rounded-xl border border-[#dce5dd] bg-[#fafbf9] px-3 py-2.5 text-xs text-[#526157]">
                        <span className="block font-semibold text-[#1b4332]">
                          Orientação da fachada
                        </span>
                        <span className="mt-1 block">
                          Não aplicável (comparação inclui vedação interna, sem sol direto de
                          fachada).
                        </span>
                      </div>
                    )}
                  </div>
                  {dossieCompleto.climaInmet && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#e8eee8] pt-3 text-xs text-[#526157]">
                      <span className="font-semibold text-[#1b4332]">
                        Estação INMET: {dossieCompleto.climaInmet.estacaoNome} (
                        {dossieCompleto.climaInmet.distanciaRotulo})
                      </span>
                      <span>
                        Verão: <strong>{formatarNumeroBr(dossieCompleto.climaInmet.tempMaxVerao, 1)} °C</strong>
                      </span>
                      <span>
                        Inverno: <strong>{formatarNumeroBr(dossieCompleto.climaInmet.tempMinInverno, 1)} °C</strong>
                      </span>
                      <span>
                        Chuva: <strong>{dossieCompleto.climaInmet.chuvaAnualMm} mm/ano</strong>
                      </span>
                      <span>
                        Risco de mofo: <strong className="uppercase">{dossieCompleto.climaInmet.riscoMofoNivel}</strong>
                      </span>
                      {dossieCompleto.climaInmet.ajusteAltitudeC !== 0 && (
                        <span className="basis-full">
                          A estação fica em outra altitude: as temperaturas foram ajustadas em{" "}
                          {dossieCompleto.climaInmet.ajusteAltitudeC > 0 ? "+" : "−"}
                          {formatarNumeroBr(Math.abs(dossieCompleto.climaInmet.ajusteAltitudeC), 1)} °C
                          para a cidade.
                        </span>
                      )}
                    </div>
                  )}
                  {dossieCompleto.zonaResumo && (
                    <div className="mt-3 grid gap-2.5 border-t border-[#e8eee8] pt-3 text-xs text-[#526157] md:grid-cols-2">
                      <div className="rounded-xl bg-[#f8f6f1] p-3">
                        <p className="font-bold text-[#1b4332]">
                          Zona {dossieCompleto.zonaResumo.codigo} · {dossieCompleto.zonaResumo.nome} ({dossieCompleto.zonaResumo.normaReferencia})
                        </p>
                        {dossieCompleto.zonaResumo.desafioVerao && (
                          <p className="mt-1 leading-relaxed">
                            <strong>Verão:</strong> {dossieCompleto.zonaResumo.desafioVerao}
                          </p>
                        )}
                      </div>
                      <div className="rounded-xl bg-[#f8f6f1] p-3">
                        <p className="font-bold text-[#1b4332]">
                          Perfil de Inverno &amp; Amplitude ({dossieCompleto.zonaResumo.amplitudeTermica || "NBR 15220-3:2024"})
                        </p>
                        {dossieCompleto.zonaResumo.desafioInverno && (
                          <p className="mt-1 leading-relaxed">
                            <strong>Inverno:</strong> {dossieCompleto.zonaResumo.desafioInverno}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 1. Veredito Executivo + Notas 0 a 10 */}
                <div className="rounded-3xl border border-[#1b4332]/20 bg-[#edf4ee] p-6 sm:p-7">
                  <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1b4332]">
                        <Compass size={15} />
                        Veredito Executivo &amp; Adequação ao Cenário
                      </span>
                      <h3 className="mt-2 font-display text-2xl font-medium text-[#1b4332] sm:text-3xl">
                        {dossieCompleto.tituloVeredito}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#35473F]">
                        {dossieCompleto.resumoExecutivo}
                      </p>
                      <a
                        href="#como-calculamos-a-nota"
                        onClick={(e) => {
                          const el = document.getElementById(
                            "como-calculamos-a-nota",
                          ) as HTMLDetailsElement | null;
                          if (el) {
                            e.preventDefault();
                            el.open = true;
                            el.scrollIntoView({ behavior: "smooth", block: "center" });
                          }
                        }}
                        className="mt-2.5 inline-block text-xs font-semibold text-[#1b4332] underline underline-offset-4 hover:text-[#256a4a]"
                      >
                        Como calculamos a nota ({dossieCompleto.metodologiaNota.contextoPesos})
                      </a>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:min-w-[260px]">
                      {[
                        {
                          sigla: "Material A",
                          nome: nomeMaterial(detalhesDesbloqueados.a),
                          score: dossieCompleto.scoreA,
                          vence: dossieCompleto.vencedorGeral === "A",
                        },
                        {
                          sigla: "Material B",
                          nome: nomeMaterial(detalhesDesbloqueados.b),
                          score: dossieCompleto.scoreB,
                          vence: dossieCompleto.vencedorGeral === "B",
                        },
                      ].map((box) => (
                        <div
                          key={box.sigla}
                          className={`rounded-2xl border p-4 text-center ${
                            box.vence
                              ? "border-[#1b4332] bg-[#1b4332] text-white shadow-sm"
                              : "border-[#dce5dd] bg-white text-[#1b4332]"
                          }`}
                        >
                          <p
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              box.vence ? "text-emerald-200" : "text-[#749c82]"
                            }`}
                          >
                            {box.sigla}
                          </p>
                          <p className="mt-1 font-display text-4xl font-bold leading-none">
                            {formatarNumeroBr(box.score, 1)}
                          </p>
                          <p
                            className={`mt-1 text-[11px] ${
                              box.vence ? "text-emerald-100" : "text-[#68756d]"
                            }`}
                          >
                            de 10 pts
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 2. Simulação Física Real no Dia a Dia */}
                {dossieCompleto.impactosFisicos.length > 0 && (
                  <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-2 border-b border-[#e8eee8] pb-3.5">
                      <span className="inline-flex size-7 items-center justify-center rounded-lg bg-[#FBF2EF] text-[#C86D51]">
                        <Flame size={15} />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-[#1b4332]">
                          Simulação Física no Dia a Dia (Impacto Real Estimado)
                        </h3>
                        <p className="text-xs text-[#68756d]">
                          Tradução dos índices normativos em calor (Watts / BTU/h), parede fria (ISO
                          13788) e percepção acústica
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      {dossieCompleto.impactosFisicos.map((card) => (
                        <div
                          key={card.id}
                          className="rounded-2xl border border-[#e8eee8] bg-[#fafbf9] p-4 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-bold text-[#1b4332]">{card.titulo}</p>
                            <p className="mt-0.5 text-xs text-[#68756d]">{card.subtitulo}</p>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div
                              className={`rounded-xl border px-3 py-2.5 ${
                                card.vencedor === "A"
                                  ? "border-[#1b4332] bg-[#edf4ee]"
                                  : "border-[#e8eee8] bg-white"
                              }`}
                            >
                              <p className="text-[11px] font-semibold text-[#749c82]">Material A</p>
                              <p className="mt-0.5 font-mono text-lg font-bold text-[#1b4332]">
                                {card.valorA}
                              </p>
                            </div>
                            <div
                              className={`rounded-xl border px-3 py-2.5 ${
                                card.vencedor === "B"
                                  ? "border-[#1b4332] bg-[#edf4ee]"
                                  : "border-[#e8eee8] bg-white"
                              }`}
                            >
                              <p className="text-[11px] font-semibold text-[#749c82]">Material B</p>
                              <p className="mt-0.5 font-mono text-lg font-bold text-[#1b4332]">
                                {card.valorB}
                              </p>
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#256a4a]">{card.destaque}</p>
                            <p className="mt-1 text-xs leading-relaxed text-[#526157]">
                              {card.explicacao}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Placar Técnico Visual */}
                {dossieCompleto.placar.length > 0 && (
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
                      {dossieCompleto.placar.map((item) => (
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

                {/* 4. Quadro de Conformidade Normativa (ABNT NBR 15220 / NBR 15575) */}
                {dossieCompleto.conformidade.length > 0 && (
                  <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
                    <h3 className="text-sm font-bold text-[#1b4332]">
                      Quadro de Conformidade Normativa (ABNT NBR 15220-3 / NBR 15575)
                    </h3>
                    <div className="mt-4 divide-y divide-[#e8eee8]">
                      {dossieCompleto.conformidade.map((row) => (
                        <div
                          key={row.criterio}
                          className="grid gap-3 py-3.5 sm:grid-cols-[1fr_auto_auto] sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#1b4332]">{row.criterio}</p>
                            <p className="text-xs text-[#68756d]">
                              Referência: {row.referencia} · {row.nota}
                            </p>
                          </div>
                          <span
                            className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ${badgeStatusNorma(row.statusA)}`}
                          >
                            A: {row.statusA}
                          </span>
                          <span
                            className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ${badgeStatusNorma(row.statusB)}`}
                          >
                            B: {row.statusB}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Quando escolher A vs B + Checklist de Execução em Obra */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
                    <h3 className="text-sm font-bold text-[#1b4332]">
                      Quando faz mais sentido escolher A vs B
                    </h3>
                    <div className="mt-4 space-y-4">
                      <div className="rounded-xl bg-[#edf4ee] p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#1b4332]">
                          Escolha A · {nomeMaterial(detalhesDesbloqueados.a)}
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#35473F]">
                          {dossieCompleto.quandoEscolherA.slice(0, 4).map((txt) => (
                            <li key={txt} className="flex items-start gap-2">
                              <Check size={14} className="mt-0.5 shrink-0 text-[#256a4a]" />
                              <span>{txt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-[#f8f6f1] p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#1b4332]">
                          Escolha B · {nomeMaterial(detalhesDesbloqueados.b)}
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#35473F]">
                          {dossieCompleto.quandoEscolherB.slice(0, 4).map((txt) => (
                            <li key={txt} className="flex items-start gap-2">
                              <Check size={14} className="mt-0.5 shrink-0 text-[#256a4a]" />
                              <span>{txt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex size-7 items-center justify-center rounded-lg bg-[#edf4ee] text-[#1b4332]">
                        <ClipboardCheck size={15} />
                      </span>
                      <h3 className="text-sm font-bold text-[#1b4332]">
                        Checklist prático de especificação e obra
                      </h3>
                    </div>
                    <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#35473F]">
                      {dossieCompleto.checklistObra.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 rounded-xl bg-[#fafbf9] p-3 border border-[#e8eee8]"
                        >
                          <Check size={15} className="mt-1 shrink-0 text-[#256a4a]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 6. Fichas Técnicas Completas */}
                <div className="grid gap-4 lg:grid-cols-2">
                  {[detalhesDesbloqueados.a, detalhesDesbloqueados.b].map((material, index) => (
                    <article
                      key={String(material.id)}
                      className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-7"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#749c82]">
                            Material {index === 0 ? "A" : "B"} · {textoCampo(material, "categoria")}
                            {rotuloUsoMaterial(material) ? ` · ${rotuloUsoMaterial(material)}` : ""}
                          </p>
                          <h3 className="mt-1 text-xl font-bold text-[#1b4332]">
                            {nomeMaterial(material)}
                          </h3>
                          <p className="mt-1 text-sm text-[#68756d]">
                            {[textoCampo(material, "fabricante"), textoCampo(material, "linha_modelo")]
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
                          {textoCampo(material, "composicao_exata") || "N/D na fonte"}
                        </p>
                      </div>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {METRICAS_COMPARADOR.filter((m) => !naoSeAplica(material, m.key)).map((m) => (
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
                            {sanearTextoSemRw(textoCampo(material, "onde_brilha"), material) ||
                              "N/D na fonte"}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#f8f6f1] p-4">
                          <p className="text-xs font-bold text-[#526157]">Onde pega / atenção</p>
                          <p className="mt-2 text-sm leading-6">
                            {textoCampo(material, "onde_pega") || "N/D na fonte"}
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 rounded-xl border border-[#e8eee8] px-4 py-3 text-sm">
                        <strong>Faixa de custo:</strong>{" "}
                        {textoCampo(material, "faixa_custo") || "N/D na fonte"}
                      </p>
                      <details className="mt-4 rounded-xl border border-[#dce5dd] p-4">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[#1b4332]">
                          Ver normas técnicas e rastreabilidade <ChevronDown size={16} />
                        </summary>
                        {(() => {
                          const ref = formatarReferenciasNormativas(material);
                          return (
                            <div className="mt-4 grid gap-3 text-sm text-[#526157]">
                              <p>
                                <strong>Normas técnicas:</strong> {ref.normas}
                              </p>
                              <p>
                                <strong>Origem dos ensaios:</strong> {ref.origemEnsaio}
                              </p>
                              <p>
                                <strong>Código no acervo:</strong>{" "}
                                {textoCampo(material, "codigo_material") || String(material.id)}
                              </p>
                            </div>
                          );
                        })()}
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
                          Material {index === 0 ? "A" : "B"} · {textoCampo(material, "categoria")}
                          {rotuloUsoMaterial(material) ? ` · ${rotuloUsoMaterial(material)}` : ""}
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-[#1b4332]">
                          {nomeMaterial(material)}
                        </h3>
                        <p className="mt-1 text-xs text-[#68756d]">
                          {[textoCampo(material, "fabricante"), textoCampo(material, "linha_modelo")]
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
                        Dossiê Completo: Notas 0–10, Simulação Física (Watts/BTU) &amp; Placar Técnico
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
                        "Simulação em Watts/BTU & Mofo ISO 13788",
                        "Conformidade NBR 15220 & NBR 15575",
                        "Checklist de Obra + Fichas Técnicas",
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
                        Preço de Lançamento · Dossiê PDF A4 Multipágina
                      </p>
                      <h3 className="mt-1.5 font-display text-2xl font-medium text-[#1b4332] sm:text-3xl">
                        De <span className="line-through opacity-55">R$ 19,90</span> por{" "}
                        <span className="font-bold text-[#256a4a]">R$ 9,90</span>
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#526157]">
                        Veredito com notas 0–10, simulação real em Watts/BTU, risco de mofo (ISO
                        13788), conforto acústico, quadro NBR 15220/15575 e checklist de obra em PDF.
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

                      {/* Desbloqueio discreto por Código de Acesso */}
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

        {detalhesDesbloqueados && dossieCompleto ? (
          <section className="rounded-[1.75rem] border border-[#dce5dd] bg-[#edf3ed] p-6 sm:p-8 text-[#26342c]">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#256a4a]">
                  Próximo passo do projeto
                </p>
                <h2 className="mt-1 font-display text-2xl text-[#1b4332] sm:text-3xl">
                  Quer cruzar esses materiais com a sombra real 3D do endereço?
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#526157]">
                  O Diagnóstico Solar 3D analisa o terreno exato, a sombra dos prédios vizinhos, a
                  estação INMET e a incidência hora a hora em cada fachada.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    exportarDossiePdfAvancado(
                      detalhesDesbloqueados.a,
                      detalhesDesbloqueados.b,
                      dossieCompleto,
                      selectedCity,
                      form.orientacao,
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#1b4332]/25 bg-white px-5 py-3 text-xs font-semibold text-[#1b4332] transition hover:border-[#1b4332] cursor-pointer sm:text-sm"
                >
                  <FileDown size={16} />
                  <span>Baixar Dossiê PDF A4</span>
                </button>
                <Link
                  to="/wellness-analise-solar"
                  search={{ obraId: undefined, acesso: undefined }}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#1b4332] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#256a4a] sm:text-sm"
                >
                  <Building2 size={15} />
                  <span>Abrir Estudo Solar 3D</span>
                </Link>
              </div>
            </div>
          </section>
        ) : (
        <section
          id="solicitar-comparativo"
          className="scroll-mt-20 overflow-hidden rounded-[1.75rem] border border-[#dce5dd] bg-[#edf3ed] text-[#26342c]"
        >
          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1fr_.85fr] lg:p-10">
            <div className="flex flex-col justify-between gap-6">
              <div>
                <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#256a4a]">
                  <Sparkles size={14} className="shrink-0" />
                  Dossiê Comparativo + Cruzamento INMET &amp; NBR 15220
                </span>
                <h2 className="mt-5 max-w-xl font-display text-3xl leading-tight text-[#1b4332] sm:text-4xl">
                  Qual desses dois funciona melhor no clima da sua obra?
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-6 text-[#526157]">
                  Informe a cidade (ou CEP) e a orientação da fachada para receber o dossiê completo
                  em PDF A4 — com simulação física em Watts/BTU, risco de mofo no inverno, quadro
                  normativo e checklist de obra.
                </p>
                <p className="mt-3 rounded-xl bg-white/85 px-4 py-2.5 text-sm font-bold text-[#1b4332]">
                  Preço de lançamento:{" "}
                  <span className="line-through font-normal text-[#68756d]">R$ 19,90</span>{" "}
                  <span className="text-[#256a4a]">R$ 9,90</span>{" "}
                  <span className="font-normal text-xs text-[#526157]">(via PIX na confirmação)</span>
                </p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {[
                    "Veredito executivo com notas 0–10 para sua cidade",
                    "Simulação física: calor (Watts/BTU), mofo e acústica",
                    "Quadro de conformidade ABNT NBR 15220 e NBR 15575",
                    "Checklist de execução em obra + fichas técnicas em PDF",
                  ].map((x) => (
                    <p key={x} className="flex items-start gap-2 text-sm text-[#405047]">
                      <Check size={15} className="mt-1 shrink-0 text-[#4e8060]" />
                      <span>{x}</span>
                    </p>
                  ))}
                </div>
              </div>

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
                    Solicite seu comparativo (R$ 9,90)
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
                          {textoCampo(zone as Material, "nome", "descricao", "resumo_climatico")}
                        </p>
                      )}
                      {guidelines.length > 0 && (
                        <ul className="mt-2 list-disc pl-5 text-xs text-[#526157]">
                          {guidelines.slice(0, 2).map((g, i) => (
                            <li key={String(g.id ?? i)}>
                              {textoCampo(g as Material, "diretriz", "nome")}
                            </li>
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
                  {!envolveParedeInterna && (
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
                  )}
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
        )}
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
          "Solicite o dossiê comparativo técnico de paredes, vidros e coberturas com notas 0–10, simulação física em Watts/BTU, risco de mofo ISO 13788 e PDF A4.",
      },
    ],
  }),
  component: ComparadorMateriaisPage,
});

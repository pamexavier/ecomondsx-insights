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
  Flame,
  Leaf,
  LoaderCircle,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SeletorMateriais, type Material } from "@/components/SeletorMateriais";
import { erroNoContato, formatarTelefone } from "@/lib/contato";
import { buildWhatsAppUrl, WhatsAppIcon } from "@/components/FloatingContact";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AVISO_FAIXA_CUSTO,
  EXPLICACAO_NOTA,
  exportarDossiePdfAvancado,
  formatarMetrica,
  formatarNumeroBr,
  formatarReferenciasNormativas,
  gerarDossieComparativo,
  METRICAS_COMPARADOR,
  naoSeAplica,
  nomeMaterial,
  textoCampo,
  type MunicipioSelecionado,
  type ZonaBioclimaticaInfo,
} from "@/utils/analiseComparativaMateriais";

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
    id: "alvenaria-vs-cimenticia-la",
    categoria: "Paredes",
    titulo: "Bloco cerâmico vs Placa cimentícia com lã de rocha",
    destaque: "Isolamento e inércia térmica lado a lado",
    matchA: /bloco cer[aâ]mico/i,
    matchB: /placa ciment[ií]cia.*l[aã] de rocha/i,
  },
  {
    id: "ceramica-vs-sanduiche",
    categoria: "Coberturas",
    titulo: "Telha cerâmica vs Telha sanduíche PUR",
    destaque: "Qual barra mais calor entrando pelo telhado?",
    matchA: /telha cer[aâ]mica/i,
    matchB: /sandu[ií]che PUR/i,
  },
  {
    id: "controle-solar-vs-duplo-lowe",
    categoria: "Vidros",
    titulo: "Vidro controle solar vs Duplo Low-E",
    destaque: "Equilíbrio entre calor e luz natural",
    matchA: /laminado.*0,43/i,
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

const CAMPOS_CATALOGO_PUBLICO =
  "id, codigo_material, categoria, subcategoria, nome_simples, nome_material, fabricante, linha_modelo, composicao_exata, espessura_mm, u_w_m2k, ct_kj_m2k, fs_fator_solar, tl_luz_visivel_pct, rw_acustico_db, faixa_custo, onde_brilha, onde_pega, norma_referencia, fonte_documento, pagina_ou_tabela, status_revisao";

function ComparadorMateriaisPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedA, setSelectedA] = useState("");
  const [selectedB, setSelectedB] = useState("");
  const [linkCopiado, setLinkCopiado] = useState(false);

  const [cityQuery, setCityQuery] = useState("");
  const [cities, setCities] = useState<MunicipioSelecionado[]>([]);
  const [selectedCity, setSelectedCity] = useState<MunicipioSelecionado | null>(null);
  const [cityLoading, setCityLoading] = useState(false);
  const [zone, setZone] = useState<Zona | null>(null);
  const [guidelines, setGuidelines] = useState<Diretriz[]>([]);
  const [climateError, setClimateError] = useState("");
  const [form, setForm] = useState({
    nome: "",
    email: "",
    aceitaWhatsapp: false,
    whatsapp: "",
    orientacao: "",
    consentimento: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [janelaPdf, setJanelaPdf] = useState(false);
  const cityRequestRef = useRef(0);

  useEffect(() => {
    let active = true;

    const params = new URLSearchParams(window.location.search);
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
        if (error) setSubmitError("Não foi possível buscar a cidade. Tente novamente.");
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [cityQuery, selectedCity]);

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
  const detalhes = useMemo(
    () => (materialA && materialB ? { a: materialA, b: materialB } : null),
    [materialA, materialB],
  );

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

  const dossieCompleto = useMemo(() => {
    if (!detalhes) return null;
    return gerarDossieComparativo(
      detalhes.a,
      detalhes.b,
      selectedCity,
      form.orientacao,
      guidelines,
      zone as ZonaBioclimaticaInfo | null,
    );
  }, [detalhes, selectedCity, form.orientacao, guidelines, zone]);

  const copiarLinkComparacao = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopiado(true);
      window.setTimeout(() => setLinkCopiado(false), 2500);
    } catch {
      // ignore
    }
  };

  const exportarPdf = () => {
    if (!detalhes || !dossieCompleto) return;
    exportarDossiePdfAvancado(
      detalhes.a,
      detalhes.b,
      dossieCompleto,
      selectedCity,
      form.orientacao,
    );
  };

  // O contato é pedido uma vez por visita; depois disso o PDF sai direto.
  const baixarPdf = () => {
    if (submitted) exportarPdf();
    else {
      setSubmitError("");
      setJanelaPdf(true);
    }
  };

  const enviarSolicitacao = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!materialA || !materialB || !form.consentimento) return;
    if (!selectedCity) {
      setSubmitError("Escolha a cidade na lista que aparece ao digitar.");
      return;
    }
    const erroContato = erroNoContato(form);
    if (erroContato) {
      setSubmitError(erroContato);
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const resp = await fetch("/api/solicitar-comparativo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: form.nome.trim(),
          email: form.email.trim(),
          aceitaWhatsapp: form.aceitaWhatsapp,
          whatsapp: form.aceitaWhatsapp ? form.whatsapp : "",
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
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; erro?: string };
      if ((!resp.ok || !data.ok) && resp.status < 500) {
        setSubmitError(data.erro || "Confira os dados e tente novamente.");
      } else {
        // Falha nossa ao gravar o contato não impede a pessoa de receber o PDF.
        setSubmitted(true);
        exportarPdf();
      }
    } catch {
      setSubmitError("Falha de conexão. Confira sua internet e tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const badgeStatusNorma = (status: "Atende" | "Atenção" | "Crítico" | "N/A") => {
    if (status === "Atende") return "bg-[#edf4ee] text-[#1b4332]";
    if (status === "Crítico") return "bg-red-100 text-red-900";
    return "bg-amber-100 text-amber-900";
  };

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
              <span className="italic text-[#4F7A5E]">Decida com critério.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#526157]">
              Escolha dois materiais e a cidade da obra. A comparação completa aparece na hora, de
              graça: nota de 0 a 10 entre os dois, calor estimado em Watts/BTU, risco de mofo (ISO 13788),
              verificação pela NBR 15575 e checklist de obra.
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
              <div className="mt-4 grid gap-3 sm:grid-cols-2" role="status" aria-label="Carregando materiais">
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
              <ShieldCheck size={14} className="shrink-0 text-[#256a4a]" /> Base técnica com fonte
              {materials.length > 0
                ? ` (${materials.length} soluções com documento de origem).`
                : ": cada solução traz o documento de origem."}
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

        {/* Comparação completa, aberta ao público */}
        {materialA && materialB && (
          <section className="py-9" aria-label="Comparativo de materiais">
            <div className="mb-5 flex min-w-0 flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#749c82]">
                  Comparação completa · gratuita
                </p>
                <h2 className="mt-1 font-display text-3xl text-[#1b4332]">
                  {nomeMaterial(materialA)}{" "}
                  <span className="italic text-[#4F7A5E]">vs</span> {nomeMaterial(materialB)}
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
                {detalhes && dossieCompleto && (
                  <button
                    type="button"
                    onClick={baixarPdf}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1b4332] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#256a4a] cursor-pointer sm:text-sm"
                  >
                    <FileDown size={16} />
                    Baixar Dossiê Completo (PDF A4)
                  </button>
                )}
              </div>
            </div>

            {detalhes && dossieCompleto ? (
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
                  </div>
                  {climateError && (
                    <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                      {climateError}
                    </p>
                  )}
                  {dossieCompleto.climaInmet && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#e8eee8] pt-3 text-xs text-[#526157]">
                      <span className="font-semibold text-[#1b4332]">
                        Estação INMET: {dossieCompleto.climaInmet.estacaoNome} (
                        {dossieCompleto.climaInmet.distanciaKm} km)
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
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:min-w-[260px]">
                      {[
                        {
                          sigla: "Material A",
                          nome: nomeMaterial(detalhes.a),
                          score: dossieCompleto.scoreA,
                          vence: dossieCompleto.vencedorGeral === "A",
                        },
                        {
                          sigla: "Material B",
                          nome: nomeMaterial(detalhes.b),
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
                  <p className="mt-4 text-xs text-[#526157]">{EXPLICACAO_NOTA}</p>
                </div>
                {dossieCompleto.avisoParedeInterna && (
                  <p
                    role="note"
                    className="flex gap-2 rounded-2xl border border-[#C86D51]/40 bg-[#FBF2EF] p-4 text-sm leading-relaxed text-[#7a3b28]"
                  >
                    <CircleAlert size={18} className="mt-0.5 shrink-0" />
                    <span>{dossieCompleto.avisoParedeInterna}</span>
                  </p>
                )}
                {dossieCompleto.avisoNorma && (
                  <p
                    role="note"
                    className="flex gap-2 rounded-2xl border border-[#C86D51]/40 bg-[#FBF2EF] p-4 text-sm leading-relaxed text-[#7a3b28]"
                  >
                    <CircleAlert size={18} className="mt-0.5 shrink-0" />
                    <span>{dossieCompleto.avisoNorma}</span>
                  </p>
                )}

                {/* 2. Simulação Física Real no Dia a Dia */}
                {dossieCompleto.impactosFisicos.length > 0 && (
                  <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-2 border-b border-[#e8eee8] pb-3.5">
                      <span className="inline-flex size-7 items-center justify-center rounded-lg bg-[#FBF2EF] text-[#A14A30]">
                        <Flame size={15} />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-[#1b4332]">
                          Simulação Física no Dia a Dia (Impacto Estimado)
                        </h3>
                        <p className="text-xs text-[#68756d]">
                          Tradução dos índices normativos em calor (Watts / BTU/h), superfície fria (ISO
                          13788)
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
                          A: {nomeMaterial(detalhes.a)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-[#749c82]" />
                          B: {nomeMaterial(detalhes.b)}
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
                                ? item.vantagemTexto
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
                      Verificação pela NBR 15575 (zonas da NBR 15220-3:2024)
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
                      {dossieCompleto.avisoEmpate && (
                        <p className="rounded-xl bg-[#edf4ee] p-4 text-sm font-semibold leading-relaxed text-[#1b4332]">
                          {dossieCompleto.avisoEmpate}
                        </p>
                      )}
                      {[
                        {
                          titulo: `Escolha A · ${nomeMaterial(detalhes.a)}`,
                          itens: dossieCompleto.quandoEscolherA,
                          fundo: "bg-[#edf4ee]",
                        },
                        {
                          titulo: `Escolha B · ${nomeMaterial(detalhes.b)}`,
                          itens: dossieCompleto.quandoEscolherB,
                          fundo: "bg-[#f8f6f1]",
                        },
                      ]
                        .filter((bloco) => bloco.itens.length > 0)
                        .map((bloco) => (
                          <div key={bloco.titulo} className={`rounded-xl p-4 ${bloco.fundo}`}>
                            <p className="text-xs font-bold uppercase tracking-wide text-[#1b4332]">
                              {bloco.titulo}
                            </p>
                            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#35473F]">
                              {bloco.itens.map((txt) => (
                                <li key={txt} className="flex items-start gap-2">
                                  <Check size={14} className="mt-0.5 shrink-0 text-[#256a4a]" />
                                  <span>{txt}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      {dossieCompleto.emComum.length > 0 && (
                        <div className="rounded-xl border border-[#e8eee8] p-4">
                          <p className="text-xs font-bold uppercase tracking-wide text-[#526157]">
                            Em comum
                          </p>
                          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#526157]">
                            {dossieCompleto.emComum.map((txt) => (
                              <li key={txt}>{txt}</li>
                            ))}
                          </ul>
                        </div>
                      )}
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
                  {[detalhes.a, detalhes.b].map((material, index) => (
                    <article
                      key={String(material.id)}
                      className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-7"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#749c82]">
                            Material {index === 0 ? "A" : "B"} · {textoCampo(material, "categoria")}
                          </p>
                          <h3 className="mt-1 text-xl font-bold text-[#1b4332]">
                            {nomeMaterial(material)}
                          </h3>
                          <p className="mt-1 text-sm text-[#68756d]">
                            {[textoCampo(material, "fabricante"), textoCampo(material, "linha_modelo")]
                              .filter(Boolean)
                              .join(" · ") || "Fonte não informada"}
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
                            {textoCampo(material, "onde_brilha") || "N/D na fonte"}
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
                        {textoCampo(material, "faixa_custo") && (
                          <span className="mt-1 block text-xs text-[#526157]">
                            {AVISO_FAIXA_CUSTO}
                          </span>
                        )}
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
                                <strong>Origem dos dados:</strong> {ref.origemEnsaio}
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
            ) : null}
            {dossieCompleto && (
              <div className="pointer-events-none sticky bottom-4 z-30 mt-5 flex pr-16 sm:justify-center sm:pr-0">
                <button
                  type="button"
                  onClick={baixarPdf}
                  className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#1b4332] px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#256a4a] cursor-pointer"
                >
                  <FileDown size={17} />
                  Baixar PDF gratuito
                </button>
              </div>
            )}
          </section>
        )}

        {detalhes && dossieCompleto ? (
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
                  onClick={baixarPdf}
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
                  <span>Pedir Estudo Solar 3D</span>
                </Link>
              </div>
            </div>
          </section>
        ) : null}
        <section
          id="solicitar-comparativo"
          className="mt-6 scroll-mt-20 overflow-hidden rounded-[1.75rem] border border-[#dce5dd] bg-[#edf3ed] text-[#26342c]"
        >
          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1fr_.85fr] lg:p-10">
            <div className="flex flex-col justify-between gap-6">
              <div>
                <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#256a4a]">
                  <Sparkles size={14} className="shrink-0" />
                  PDF gratuito da comparação
                </span>
                <h2 className="mt-5 max-w-xl font-display text-3xl leading-tight text-[#1b4332] sm:text-4xl">
                  Leve a comparação em PDF para a sua obra.
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-6 text-[#526157]">
                  Tudo o que está na tela, em um PDF A4 com as fontes de cada dado. É gratuito: pedimos
                  só o seu nome, e-mail e cidade.
                </p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {[
                    "Veredito executivo com notas 0–10 para sua cidade",
                    "Simulação física: calor (Watts/BTU) e mofo",
                    "Verificação pela NBR 15575, com a zona da sua cidade",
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
                    O Estudo Solar 3D cruza seu endereço, sombra dos prédios vizinhos, clima
                    INMET e recomendação de materiais em um relatório em PDF.
                  </p>
                </div>
                <Link
                  to="/wellness-analise-solar"
                  search={{ obraId: undefined, acesso: undefined }}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1b4332] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#256a4a]"
                >
                  <Building2 size={14} />
                  <span>Pedir Estudo Solar 3D</span>
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-center gap-3 rounded-2xl bg-white p-5 text-[#26342c] sm:p-6">
              <p className="text-lg font-bold text-[#1b4332]">Baixar o PDF gratuito</p>
              <p className="text-sm text-[#68756d]">
                {materialA && materialB
                  ? `${nomeMaterial(materialA)} vs ${nomeMaterial(materialB)}`
                  : "Escolha os dois materiais no comparador acima."}
              </p>
              <button
                type="button"
                onClick={baixarPdf}
                disabled={!dossieCompleto}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#256a4a] px-5 py-3.5 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FileDown size={17} />
                Baixar PDF gratuito
              </button>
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
        <Dialog open={janelaPdf} onOpenChange={setJanelaPdf}>
          <DialogContent className="block max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-2xl border-[#dce5dd] bg-white p-5 text-[#26342c] sm:p-6">
              {submitted ? (
                <div className="flex min-h-64 flex-col items-center justify-center text-center">
                  <span className="flex size-12 items-center justify-center rounded-full bg-[#edf4ee] text-[#256a4a]">
                    <Check />
                  </span>
                  <DialogTitle className="mt-4 text-xl font-bold text-[#1b4332]">Seu PDF está pronto!</DialogTitle>
                  <p className="mt-2 text-sm text-[#68756d]">
                    O download começou. Se trocar os materiais ou a cidade, é só baixar de novo.
                  </p>
                  <button
                    type="button"
                    onClick={exportarPdf}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#1b4332] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#256a4a] cursor-pointer"
                  >
                    <FileDown size={16} />
                    <span>Baixar PDF</span>
                  </button>
                  <a
                    href={buildWhatsAppUrl("Olá! Usei o Comparador de Materiais do Vector-X e quero tirar uma dúvida.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#156936]"
                  >
                    <WhatsAppIcon className="size-4" />
                    <span>Tirar uma dúvida no WhatsApp</span>
                  </a>
                </div>
              ) : (
                <form onSubmit={enviarSolicitacao} className="grid gap-3">
                  <DialogTitle className="pr-8 text-lg font-bold text-[#1b4332]">Baixar o PDF gratuito</DialogTitle>
                  <DialogDescription className="text-sm text-[#68756d]">
                    {materialA && materialB
                      ? `${nomeMaterial(materialA)} vs ${nomeMaterial(materialB)}`
                      : "Escolha os dois materiais no comparador."}
                  </DialogDescription>
                  <label className="text-xs font-semibold">
                    Nome
                    <input
                      required
                      value={form.nome}
                      onChange={(e) => setForm({ ...form, nome: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-base sm:text-sm"
                      autoComplete="name"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    E-mail
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-base sm:text-sm"
                      autoComplete="email"
                    />
                  </label>
                  <div>
                    <label className="flex items-center gap-2 text-xs text-[#526157]">
                      <input
                        type="checkbox"
                        checked={form.aceitaWhatsapp}
                        onChange={(e) => setForm({ ...form, aceitaWhatsapp: e.target.checked })}
                        className="size-4 shrink-0 accent-[#256a4a]"
                      />
                      Pode me chamar no WhatsApp (opcional)
                    </label>
                    {form.aceitaWhatsapp && (
                      <input
                        required
                        type="tel"
                        inputMode="tel"
                        aria-label="WhatsApp com DDD"
                        value={form.whatsapp}
                        onChange={(e) =>
                          setForm({ ...form, whatsapp: formatarTelefone(e.target.value) })
                        }
                        placeholder="(51) 99999-9999"
                        className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-base sm:text-sm"
                        autoComplete="tel-national"
                      />
                    )}
                  </div>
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
                        className="w-full rounded-xl border border-[#dce5dd] py-3 pl-9 pr-3 text-base sm:text-sm"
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
                  <label className="flex items-start gap-2 rounded-xl border border-[#dce5dd] p-3 text-xs leading-5 text-[#526157]">
                    <input
                      required
                      type="checkbox"
                      checked={form.consentimento}
                      onChange={(e) => setForm({ ...form, consentimento: e.target.checked })}
                      className="mt-0.5 size-4 shrink-0 accent-[#256a4a]"
                    />
                    <span>
                      Autorizo a EcomindsX a guardar meu contato e falar comigo por e-mail
                      sobre este comparativo. Leia a{" "}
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
                    disabled={!form.consentimento || submitting}
                    className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#256a4a] px-5 py-3.5 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? <LoaderCircle size={17} className="animate-spin" /> : null}
                    {submitting ? "Preparando o PDF…" : "Baixar PDF gratuito"}
                    <ArrowRight size={16} />
                  </button>
                </form>
              )}
          </DialogContent>
        </Dialog>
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
          "Compare de graça paredes, vidros e coberturas no clima da sua cidade: nota de 0 a 10, calor em Watts/BTU, risco de mofo e verificação pela NBR 15575.",
      },
      { property: "og:url", content: "https://vector.ecomindsx.com.br/comparador-materiais" },
      { property: "og:title", content: "Comparador de Materiais Construtivos | Vector-X" },
      {
        property: "og:description",
        content:
          "Compare de graça paredes, vidros e coberturas no clima da sua cidade, com nota de 0 a 10.",
      },
    ],
    links: [
      { rel: "canonical", href: "https://vector.ecomindsx.com.br/comparador-materiais" },
    ],
  }),
  component: ComparadorMateriaisPage,
});

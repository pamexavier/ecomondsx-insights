import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { jsPDF } from "jspdf";
import {
  ArrowDown, ArrowRight, Check, ChevronDown, CircleAlert, FileDown, Leaf,
  LoaderCircle, LockKeyhole, MapPin, Search, ShieldCheck, Sparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SeletorMateriais, type Material } from "@/components/SeletorMateriais";

type Municipio = { id: string | number; nome: string; uf: string; zona: number; subzona: string };
type Zona = Record<string, unknown>;
type Diretriz = Record<string, unknown>;

const metricas = [
  { key: "u_w_m2k", label: "Transmitância térmica", unit: "W/m²K" },
  { key: "ct_kj_m2k", label: "Capacidade térmica", unit: "kJ/m²K" },
  { key: "fs_fator_solar", label: "Fator solar", unit: "" },
  { key: "tl_luz_visivel_pct", label: "Luz visível", unit: "%" },
  { key: "rw_acustico_db", label: "Desempenho acústico", unit: "dB" },
] as const;

function texto(material: Material, ...keys: string[]): string {
  for (const key of keys) {
    const value = material[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function nomeMaterial(material: Material): string {
  return texto(material, "nome_simples", "nome_material", "nome_amigavel", "nome") || "Material sem nome";
}

function naoSeAplica(material: Material, key: string): boolean {
  const categoria = texto(material, "categoria_material", "categoria", "tipo").toLowerCase();
  const envoltoriaOpaca = /parede|cobertura|telhado/.test(categoria);
  const vidro = /vidro|esquadria/.test(categoria);
  return (envoltoriaOpaca && (key === "fs_fator_solar" || key === "tl_luz_visivel_pct")) ||
    (vidro && key === "ct_kj_m2k");
}

function formatarMetrica(value: unknown, unit: string): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/D na fonte";
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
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
  const gap = 6;
  const colW = (pageW - margin * 2 - gap) / 2;
  const colors = { green: [27, 67, 50] as [number, number, number], sage: [216, 230, 220] as [number, number, number], ink: [37, 48, 42] as [number, number, number] };
  pdf.setFillColor(...colors.green);
  pdf.rect(0, 0, pageW, 34, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(9);
  pdf.text("ECOMINDSX  |  VECTOR", margin, 11);
  pdf.setFontSize(17); pdf.text("Comparativo de materiais", margin, 21);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8);
  pdf.text(`Gerado em ${new Date().toLocaleDateString("pt-BR")}`, margin, 28);
  pdf.setTextColor(...colors.ink);

  const cards = [a, b];
  const columns = [margin, margin + colW + gap];
  const columnBottoms: number[] = [];
  cards.forEach((material, index) => {
    const x = columns[index];
    let y = 42;
    pdf.setFillColor(248, 246, 241); pdf.setDrawColor(220, 230, 222);
    pdf.roundedRect(x, y, colW, 214, 2, 2, "FD");
    y += 9;
    pdf.setTextColor(...colors.green); pdf.setFont("helvetica", "bold"); pdf.setFontSize(11);
    y = adicionarTexto(pdf, nomeMaterial(material), x + 5, y, colW - 10, 10);
    pdf.setTextColor(...colors.ink); pdf.setFont("helvetica", "normal");
    const fabricante = [texto(material, "fabricante"), texto(material, "linha_modelo", "linha")].filter(Boolean).join(" · ");
    if (fabricante) y = adicionarTexto(pdf, fabricante, x + 5, y, colW - 10, 7.5);
    y += 1;
    const sections: Array<[string, string]> = [
      ["Composição", texto(material, "composicao_exata") || "N/D na fonte"],
      ...metricas.filter((m) => !naoSeAplica(material, m.key)).map((m) => [m.label, formatarMetrica(material[m.key], m.unit)] as [string, string]),
      ["Faixa de custo", texto(material, "faixa_custo") || "N/D na fonte"],
      ["Onde brilha", texto(material, "onde_brilha") || "N/D na fonte"],
      ["Atenção", texto(material, "onde_pega") || "N/D na fonte"],
      ["Fonte", [texto(material, "fonte_documento"), texto(material, "pagina_ou_tabela")].filter(Boolean).join(" · ") || "N/D na fonte"],
    ];
    sections.forEach(([label, value]) => {
      pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...colors.green);
      pdf.text(label, x + 5, y); y += 3.5;
      pdf.setFont("helvetica", "normal"); pdf.setTextColor(...colors.ink);
      y = adicionarTexto(pdf, value, x + 5, y, colW - 10, 7.2);
    });
    columnBottoms.push(y);
  });
  const refY = Math.max(...columnBottoms) + 5;
  pdf.setDrawColor(...colors.sage); pdf.line(margin, refY, pageW - margin, refY);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(7); pdf.setTextColor(...colors.ink);
  pdf.text("Dados e referências conforme fontes cadastradas para cada material.", margin, refY + 5);
  pdf.setTextColor(...colors.green); pdf.text("Cruzamento climático: vector.ecomindsx.com.br", margin, refY + 10);
  pdf.save("comparativo-materiais-vector.pdf");
}

function ComparadorMateriaisPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedA, setSelectedA] = useState("");
  const [selectedB, setSelectedB] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [cities, setCities] = useState<Municipio[]>([]);
  const [selectedCity, setSelectedCity] = useState<Municipio | null>(null);
  const [cityLoading, setCityLoading] = useState(false);
  const [zone, setZone] = useState<Zona | null>(null);
  const [guidelines, setGuidelines] = useState<Diretriz[]>([]);
  const [form, setForm] = useState({ nome: "", contato: "", orientacao: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.schema("normas").from("materiais_construtivos").select("*").eq("status_revisao", "validado")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setLoadError("Não foi possível carregar os materiais agora. Tente novamente em instantes.");
        else setMaterials(((data ?? []) as Material[]).sort((x, y) => nomeMaterial(x).localeCompare(nomeMaterial(y), "pt-BR")));
        setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const query = cityQuery.trim();
    if (query.length < 2 || selectedCity) { setCities([]); return; }
    const timer = window.setTimeout(async () => {
      setCityLoading(true);
      const { data } = await supabase.schema("normas").from("municipios")
        .select("id,nome,uf,zona,subzona").ilike("nome", `%${query}%`).limit(8);
      setCities((data ?? []) as Municipio[]); setCityLoading(false);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [cityQuery, selectedCity]);

  useEffect(() => {
    let active = true;
    if (!selectedCity) { setZone(null); setGuidelines([]); return; }
    (async () => {
      const [zoneResult, guidelinesResult] = await Promise.all([
        supabase.schema("normas").from("zonas_bioclimaticas").select("*").eq("zona", selectedCity.zona).eq("subzona", selectedCity.subzona).limit(1),
        supabase.schema("normas").from("diretrizes_bioclimaticas").select("*").eq("zona", selectedCity.zona).limit(3),
      ]);
      if (!active) return;
      setZone(((zoneResult.data ?? [])[0] ?? null) as Zona | null);
      setGuidelines((guidelinesResult.data ?? []) as Diretriz[]);
    })();
    return () => { active = false; };
  }, [selectedCity]);

  const materialA = useMemo(() => materials.find((m) => String(m.id) === selectedA) ?? null, [materials, selectedA]);
  const materialB = useMemo(() => materials.find((m) => String(m.id) === selectedB) ?? null, [materials, selectedB]);
  const materiaisDisponiveis = materials.length > 0;
  const cruzamentoEmBreve = true;

  const enviarSolicitacao = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cruzamentoEmBreve || !materialA || !materialB || !selectedCity) return;
    setSubmitting(true); setSubmitError("");
    const { error } = await supabase.schema("normas").from("solicitacoes_cruzamento_climatico").insert({
      nome: form.nome.trim(), contato: form.contato.trim(), municipio_id: selectedCity.id,
      cidade_nome: selectedCity.nome, uf: selectedCity.uf, zona: selectedCity.zona, subzona: selectedCity.subzona,
      material_a_id: String(materialA.id), material_a_nome: nomeMaterial(materialA),
      material_b_id: String(materialB.id), material_b_nome: nomeMaterial(materialB), orientacao_fachada: form.orientacao || null,
    });
    setSubmitting(false);
    if (error) setSubmitError("Não foi possível registrar a solicitação. Confira a conexão e tente novamente.");
    else setSubmitted(true);
  };

  return (
    <main className="material-page min-h-screen px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <style>{`.material-page,.material-page *{box-sizing:border-box}.material-page{--mp-green:#1b4332;--mp-green-2:#256a4a;--mp-sage:#749c82;--mp-pale:#d8e6dc;--mp-cream:#f8f6f1;--mp-ink:#26342c;--mp-muted:#68756d;--mp-line:#dce5dd;color:var(--mp-ink);background:var(--mp-cream);width:100%;max-width:100%;overflow-x:clip}.material-page *{min-width:0}.material-page p,.material-page span,.material-page h1,.material-page h2,.material-page h3,.material-page li,.material-page label,.material-page button{overflow-wrap:anywhere;word-break:break-word;white-space:normal}.material-page button:focus-visible,.material-page input:focus-visible,.material-page select:focus-visible{outline:3px solid #749c82;outline-offset:2px}@media(max-width:380px){.material-page{padding-left:12px;padding-right:12px}.material-page .material-page-panel{padding:16px}.material-page .material-pdf-button{width:100%}}`}</style>
      <div className="mx-auto max-w-6xl">
        <header className="grid gap-8 border-b border-[#dce5dd] pb-9 md:grid-cols-[1.1fr_.9fr] md:items-end">
          <div>
          <div className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white px-3 py-1.5 text-xs font-semibold text-[#1b4332]"><Leaf size={14} className="shrink-0"/> Construção eficiente, com dados rastreáveis</div>
            <h1 className="font-display text-3xl leading-tight text-[#1b4332] sm:text-5xl">Compare materiais.<br/><span className="italic text-[#749c82]">Decida com critério.</span></h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#526157]">Veja composição, desempenho e referências de cada solução para escolher com mais clareza.</p>
          </div>
          <div className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-6">
            <p className="text-sm font-semibold text-[#1b4332]">Escolha dois materiais para comparar</p>
            {loadError ? <div className="mt-4 flex gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-800"><CircleAlert size={18} className="shrink-0"/>{loadError}</div> : loading ? <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Carregando materiais"><div className="h-12 animate-pulse rounded-xl bg-[#edf1eb]"/><div className="h-12 animate-pulse rounded-xl bg-[#edf1eb]"/></div> : !materiaisDisponiveis ? <p className="mt-4 rounded-xl bg-[#f5f4ef] p-4 text-sm text-[#68756d]">Ainda não há materiais validados disponíveis para comparação.</p> : <SeletorMateriais materials={materials} selectedA={selectedA} selectedB={selectedB} onChange={(a, b) => { setSelectedA(a); setSelectedB(b); }} />}
            <p className="mt-3 flex items-center gap-2 text-xs text-[#68756d]"><ShieldCheck size={14}/> Somente registros validados na base de materiais.</p>
          </div>
        </header>

        {materialA && materialB && <section className="py-9" aria-label="Comparativo de materiais">
          <div className="mb-4 flex min-w-0 flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#749c82]">Leitura comparativa</p><h2 className="mt-1 font-display text-3xl text-[#1b4332]">O que muda entre eles</h2></div><button onClick={()=>exportarPdf(materialA,materialB)} className="material-pdf-button inline-flex min-w-0 items-center justify-center gap-2 rounded-full bg-[#1b4332] px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#256a4a] sm:w-auto sm:px-5"><FileDown size={17} className="shrink-0"/>Exportar Comparativo em PDF (Gratuito)</button></div>
          <div className="grid gap-4 lg:grid-cols-2">{[materialA,materialB].map((material,index)=><article key={String(material.id)} className="rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-7">
            <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-[#749c82]">Material {index===0?"A":"B"} · {texto(material,"categoria")}</p><h3 className="mt-1 text-xl font-bold text-[#1b4332]">{nomeMaterial(material)}</h3><p className="mt-1 text-sm text-[#68756d]">{[texto(material,"fabricante"),texto(material,"linha_modelo","linha")].filter(Boolean).join(" · ")||"Fabricante ou linha não informado na fonte"}</p></div><span className="rounded-full bg-[#edf4ee] px-3 py-1 text-xs font-semibold text-[#256a4a]">Validado</span></div>
            <div className="mt-5 rounded-xl bg-[#f8f6f1] p-4"><p className="text-xs font-bold text-[#1b4332]">Composição exata</p><p className="mt-2 text-sm leading-6">{texto(material,"composicao_exata")||"N/D na fonte"}</p></div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">{metricas.filter(m=>!naoSeAplica(material,m.key)).map(m=><div key={m.key} className="rounded-xl border border-[#e8eee8] px-3 py-3"><p className="text-xs text-[#68756d]">{m.label}</p><p className="mt-1 text-sm font-semibold">{formatarMetrica(material[m.key],m.unit)}</p></div>)}</div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-[#edf4ee] p-4"><p className="text-xs font-bold text-[#1b4332]">Onde brilha</p><p className="mt-2 text-sm leading-6">{texto(material,"onde_brilha")||"N/D na fonte"}</p></div><div className="rounded-xl bg-[#f8f6f1] p-4"><p className="text-xs font-bold text-[#526157]">Onde pega / atenção</p><p className="mt-2 text-sm leading-6">{texto(material,"onde_pega")||"N/D na fonte"}</p></div></div>
            <p className="mt-3 rounded-xl border border-[#e8eee8] px-4 py-3 text-sm"><strong>Faixa de custo:</strong> {texto(material,"faixa_custo")||"N/D na fonte"}</p>
            <details className="mt-4 rounded-xl border border-[#dce5dd] p-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[#1b4332]">Ver parâmetros técnicos e normas <ChevronDown size={16}/></summary><div className="mt-4 grid gap-3 text-sm"><div><strong>Fonte do material</strong><p className="mt-1 text-[#526157]">{texto(material,"fonte_documento")||"N/D na fonte"}{texto(material,"pagina_ou_tabela")?` · ${texto(material,"pagina_ou_tabela")}`:""}</p></div>{metricas.filter(m=>naoSeAplica(material,m.key)).map(m=><p key={m.key} className="text-[#68756d]">{m.label}: Não se aplica</p>)}<p className="text-[#526157]">Código de rastreio: {texto(material,"codigo_rastreabilidade")||String(material.id)}</p></div></details>
          </article>)}</div>
        </section>}

        <section className="overflow-hidden rounded-[1.75rem] border border-[#dce5dd] bg-[#edf3ed] text-[#26342c]">
          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1fr_.85fr] lg:p-10">
            <div><span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#d8e6dc] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#256a4a]"><Sparkles size={14} className="shrink-0"/>Análise técnica personalizada · Serviço pago</span><h2 className="mt-5 max-w-xl font-display text-3xl leading-tight text-[#1b4332] sm:text-4xl">Qual desses dois funciona melhor no clima da sua obra?</h2><p className="mt-4 max-w-2xl text-sm leading-6 text-[#526157]">Solicite o cruzamento dos materiais com a zona bioclimática oficial da cidade, incluindo leitura de superaquecimento, mofo e condensação, orientação de fachada e laudo comparativo em PDF.</p><div className="mt-6 grid gap-2 sm:grid-cols-2">{["Zona bioclimática da cidade","Leitura de risco higrotérmico","Orientação Norte, Sul, Leste e Oeste","Laudo PDF sem marca d’água"].map(x=><p key={x} className="flex items-center gap-2 text-sm text-[#405047]"><Check size={15} className="shrink-0 text-[#4e8060]"/>{x}</p>)}</div>
              <div className="relative mt-7 overflow-hidden rounded-2xl border border-[#dce5dd] bg-white/80 p-5"><div className="pointer-events-none select-none blur-[3px]" aria-hidden="true"><p className="text-xs text-[#68756d]">PRÉVIA DO LAUDO</p><div className="mt-3 h-3 w-3/5 rounded bg-[#d8e6dc]"/><div className="mt-3 h-2 rounded bg-[#e7eee8]"/><div className="mt-2 h-2 w-4/5 rounded bg-[#e7eee8]"/><div className="mt-2 h-2 w-2/3 rounded bg-[#e7eee8]"/></div><div className="absolute inset-0 flex flex-wrap items-center justify-center gap-2 bg-white/45 px-4 text-center text-sm font-semibold text-[#1b4332]"><LockKeyhole size={16}/>Resultado personalizado após análise</div></div>
            </div>
            <div className="rounded-2xl bg-white p-5 text-[#26342c] sm:p-6">
              {submitted ? <div className="flex min-h-64 flex-col items-center justify-center text-center"><span className="flex size-12 items-center justify-center rounded-full bg-[#edf4ee] text-[#256a4a]"><Check/></span><h3 className="mt-4 text-xl font-bold text-[#1b4332]">Solicitação recebida</h3><p className="mt-2 text-sm text-[#68756d]">Nossa equipe entrará em contato para explicar os próximos passos.</p></div> : <form onSubmit={enviarSolicitacao} className="grid gap-3">
                <h3 className="text-lg font-bold text-[#1b4332]">Solicite seu cruzamento</h3><p className="text-sm text-[#68756d]">Seus materiais já ficam vinculados ao pedido.</p>
                <label className="text-xs font-semibold">Nome<input required value={form.nome} onChange={e=>setForm({...form,nome:e.target.value})} className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-sm" autoComplete="name"/></label>
                <label className="text-xs font-semibold">WhatsApp ou e-mail<input required value={form.contato} onChange={e=>setForm({...form,contato:e.target.value})} className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-3 text-sm" autoComplete="email"/></label>
                <label className="text-xs font-semibold">Cidade/UF da obra<div className="relative mt-1.5"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#68756d]"/><input required value={selectedCity?`${selectedCity.nome}/${selectedCity.uf}`:cityQuery} onChange={e=>{setSelectedCity(null);setCityQuery(e.target.value)}} placeholder="Digite o nome da cidade" className="w-full rounded-xl border border-[#dce5dd] py-3 pl-9 pr-3 text-sm" autoComplete="off"/></div></label>
                {cityLoading&&<p className="text-xs text-[#68756d]">Buscando municípios…</p>}
                {cities.length>0&&<div className="-mt-2 max-h-44 overflow-auto rounded-xl border border-[#dce5dd] bg-white">{cities.map(city=><button type="button" key={String(city.id)} onClick={()=>{setSelectedCity(city);setCityQuery("");setCities([])}} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-[#edf4ee]"><span>{city.nome}/{city.uf}</span><span className="shrink-0 rounded-full bg-[#edf4ee] px-2 py-1 text-xs text-[#1b4332]">Zona {city.zona}{city.subzona}</span></button>)}</div>}
                {selectedCity&&<div className="rounded-xl bg-[#edf4ee] p-3 text-sm"><p className="flex items-center gap-2 font-semibold text-[#1b4332]"><MapPin size={15}/>Zona {selectedCity.zona}{selectedCity.subzona} · {selectedCity.nome}/{selectedCity.uf}</p>{zone&&<p className="mt-1 text-xs text-[#526157]">{texto(zone as Material,"nome","descricao","resumo_climatico")}</p>}{guidelines.length>0&&<ul className="mt-2 list-disc pl-5 text-xs text-[#526157]">{guidelines.slice(0,2).map((g,i)=><li key={String(g.id??i)}>{texto(g as Material,"diretriz","nome")}</li>)}</ul>}</div>}
                <label className="text-xs font-semibold">Orientação principal da fachada <span className="font-normal text-[#68756d]">(opcional)</span><select value={form.orientacao} onChange={e=>setForm({...form,orientacao:e.target.value})} className="mt-1.5 w-full rounded-xl border border-[#dce5dd] bg-white px-3 py-3 text-sm"><option value="">Ainda não sei</option>{["Norte","Sul","Leste","Oeste"].map(x=><option key={x}>{x}</option>)}</select></label>
                {submitError&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{submitError}</p>}
                <button type="submit" disabled={cruzamentoEmBreve||!materialA||!materialB||!selectedCity||submitting} className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#256a4a] px-5 py-3.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting?<LoaderCircle size={17} className="animate-spin"/>:null}{cruzamentoEmBreve?"EM BREVE":submitting?"Enviando…":"Solicitar análise técnica"}{!cruzamentoEmBreve&&<ArrowRight size={16}/>}</button>
                {(!materialA||!materialB)&&<p className="text-xs text-[#68756d]">Escolha os materiais no comparador acima para continuar.</p>}
                <p className="text-xs leading-5 text-[#68756d]">O cruzamento dos materiais com a localização estará disponível em breve.</p>
              </form>}
            </div>
          </div>
        </section>
        <a href="#topo" onClick={e=>{e.preventDefault();window.scrollTo({top:0,behavior:"smooth"})}} className="mx-auto mt-7 flex w-fit items-center gap-2 text-sm font-semibold text-[#256a4a]"><ArrowDown size={15} className="rotate-180"/>Voltar ao comparador</a>
      </div>
    </main>
  );
}

export const Route = createFileRoute("/comparador-materiais")({
  head: () => ({ meta: [{ title: "Comparador de Materiais Construtivos | Vector-X" }, { name: "description", content: "Compare composição, desempenho e fontes técnicas de materiais construtivos validados." }] }),
  component: ComparadorMateriaisPage,
});

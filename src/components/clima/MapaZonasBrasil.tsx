import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Compass, MapPin } from "lucide-react";
import { BrazilMapSvg } from "@/components/BrazilZonesMap";
import { buscarMunicipioPorNomeUf, formatarNumeroBr, MUNICIPIOS_BRASIL } from "@/lib/climaBrasil";

/** Contagem de municípios por subzona, calculada da própria base (nunca digitada à mão). */
const MUNICIPIOS_POR_ZONA: Record<string, number> = MUNICIPIOS_BRASIL.reduce<
  Record<string, number>
>((acc, m) => {
  acc[m.zonaCodigo] = (acc[m.zonaCodigo] ?? 0) + 1;
  return acc;
}, {});

export type ZoneKey =
  | "1R"
  | "1M"
  | "2R"
  | "2M"
  | "3A"
  | "3B"
  | "4A"
  | "4B"
  | "5A"
  | "5B"
  | "6A"
  | "6B";

type MapView = { scale: number; x: number; y: number };

const ZONE_ORDER: ZoneKey[] = [
  "1R",
  "1M",
  "2R",
  "2M",
  "3A",
  "3B",
  "4A",
  "4B",
  "5A",
  "5B",
  "6A",
  "6B",
];

const ZONE_DOT: Record<ZoneKey, string> = {
  "1R": "#1D4ED8",
  "1M": "#4A89F3",
  "2R": "#0EA5E9",
  "2M": "#34C3F9",
  "3A": "#14B8A6",
  "3B": "#249A57",
  "4A": "#84CC16",
  "4B": "#EAB308",
  "5A": "#F59E0B",
  "5B": "#F97316",
  "6A": "#EF4444",
  "6B": "#B91C1C",
};

const MAP_FULL: MapView = { scale: 1, x: 50, y: 50 };

const STATES: {
  uf: string;
  name: string;
  capital: string;
  zone: ZoneKey;
  x: number;
  y: number;
}[] = [
  { uf: "AM", name: "Amazonas", capital: "Manaus", zone: "6A", x: 25, y: 24 },
  { uf: "RR", name: "Roraima", capital: "Boa Vista", zone: "6A", x: 32, y: 9 },
  { uf: "PA", name: "Pará", capital: "Belém", zone: "6A", x: 53, y: 24 },
  { uf: "AP", name: "Amapá", capital: "Macapá", zone: "6A", x: 57, y: 10 },
  { uf: "AC", name: "Acre", capital: "Rio Branco", zone: "5A", x: 14, y: 36 },
  { uf: "RO", name: "Rondônia", capital: "Porto Velho", zone: "5A", x: 30, y: 39 },
  { uf: "MT", name: "Mato Grosso", capital: "Cuiabá", zone: "5B", x: 46, y: 47 },
  { uf: "TO", name: "Tocantins", capital: "Palmas", zone: "6B", x: 63, y: 40 },
  { uf: "MA", name: "Maranhão", capital: "São Luís", zone: "6A", x: 70, y: 24 },
  { uf: "PI", name: "Piauí", capital: "Teresina", zone: "6A", x: 76, y: 31 },
  { uf: "CE", name: "Ceará", capital: "Fortaleza", zone: "6A", x: 85, y: 25 },
  { uf: "RN", name: "Rio Grande do Norte", capital: "Natal", zone: "5A", x: 92, y: 28 },
  { uf: "PB", name: "Paraíba", capital: "João Pessoa", zone: "5A", x: 92, y: 33 },
  { uf: "PE", name: "Pernambuco", capital: "Recife", zone: "5A", x: 87, y: 37 },
  { uf: "AL", name: "Alagoas", capital: "Maceió", zone: "5A", x: 91, y: 41 },
  { uf: "SE", name: "Sergipe", capital: "Aracaju", zone: "5A", x: 87, y: 45 },
  { uf: "BA", name: "Bahia", capital: "Salvador", zone: "5A", x: 78, y: 47 },
  { uf: "DF", name: "Distrito Federal", capital: "Brasília", zone: "3B", x: 66, y: 54 },
  { uf: "GO", name: "Goiás", capital: "Goiânia", zone: "4B", x: 61, y: 57 },
  { uf: "MS", name: "Mato Grosso do Sul", capital: "Campo Grande", zone: "4B", x: 49, y: 65 },
  { uf: "MG", name: "Minas Gerais", capital: "Belo Horizonte", zone: "3B", x: 73, y: 62 },
  { uf: "ES", name: "Espírito Santo", capital: "Vitória", zone: "4A", x: 83, y: 65 },
  { uf: "RJ", name: "Rio de Janeiro", capital: "Rio de Janeiro", zone: "4A", x: 78, y: 71 },
  { uf: "SP", name: "São Paulo", capital: "São Paulo", zone: "2M", x: 64, y: 72 },
  { uf: "PR", name: "Paraná", capital: "Curitiba", zone: "1M", x: 58, y: 78 },
  { uf: "SC", name: "Santa Catarina", capital: "Florianópolis", zone: "3A", x: 60, y: 84 },
  { uf: "RS", name: "Rio Grande do Sul", capital: "Porto Alegre", zone: "2R", x: 53, y: 91 },
];

const STATES_SORTED = [...STATES].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

const focusForZone = (zone: ZoneKey): MapView => {
  const pts = STATES.filter((s) => s.zone === zone);
  if (pts.length === 0) {
    const rs = STATES.find((s) => s.uf === "RS")!;
    return { scale: 2.6, x: rs.x, y: rs.y };
  }
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY);
  if (span > 45) return MAP_FULL;
  const scale = Math.min(2.6, Math.max(1.6, 60 / Math.max(span, 20)));
  return { scale, x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
};

type ZoneProfile = {
  name: string;
  repCity: string;
  repNome: string;
  repUf: string;
  criterio: string;
  az: string;
  azSub: string;
  radExplain: string;
  ampExplain: string;
  inerciaTitle: string;
  inerciaExplain: string;
  contrast: string;
};

const ZB_PROFILES: Record<ZoneKey, ZoneProfile> = {
  "1R": {
    name: "Muito fria com inverno rigoroso",
    repCity: "Canela/RS",
    repNome: "Canela",
    repUf: "RS",
    criterio: "TBSm < 18,8 °C · subdivisão por carga térmica de aquecimento",
    az: "15° N",
    azSub: "AZIMUTE DA FACHADA",
    radExplain: "Sol baixo no inverno e valioso: aberturas ao Norte captam calor gratuito.",
    ampExplain:
      "Inverno rigoroso com carga de aquecimento elevada; a umidade alta pede ventilação controlada contra condensação.",
    inerciaTitle: "Isolamento + Estanqueidade",
    inerciaExplain:
      "Paredes e cobertura isoladas, esquadrias vedadas e vidros com baixa perda térmica.",
    contrast:
      "Na <strong>ZB 1R (Muito fria, inverno rigoroso)</strong>, o foco é captar o sol de inverno e reter calor.",
  },
  "1M": {
    name: "Muito fria com inverno moderado",
    repCity: "Curitiba/PR",
    repNome: "Curitiba",
    repUf: "PR",
    criterio: "TBSm < 18,8 °C · inverno moderado",
    az: "22° NE",
    azSub: "AZIMUTE DA FACHADA",
    radExplain:
      "A menor radiação entre as cidades de referência: cada fachada ao Norte conta no inverno.",
    ampExplain:
      "Frio úmido com inverno mais brando que na 1R; o aquecimento ainda pesa e o mofo é o risco principal.",
    inerciaTitle: "Isolamento moderado + Ventilação controlada",
    inerciaExplain:
      "Boa resistência térmica nas paredes e na cobertura, sem abrir mão de ventilar para secar os ambientes.",
    contrast:
      "Na <strong>ZB 1M (Muito fria, inverno moderado)</strong>, o aquecimento pesa menos que na 1R, mas a umidade segue crítica.",
  },
  "2R": {
    name: "Fria com inverno rigoroso",
    repCity: "Porto Alegre/RS",
    repNome: "Porto Alegre",
    repUf: "RS",
    criterio: "18,8 ≤ TBSm < 20,9 °C · ao sul de 24,2°S e a oeste de 50,3°O",
    az: "34° NE",
    azSub: "AZIMUTE DA FACHADA",
    radExplain:
      "Sol baixo no inverno e forte no verão: o Norte ganha calor no inverno e pede beiral no verão.",
    ampExplain:
      "Invernos rigorosos e verões quentes e úmidos: a edificação precisa funcionar nas duas estações.",
    inerciaTitle: "Isolamento + Proteção solar seletiva",
    inerciaExplain:
      "Isolar paredes e cobertura para o inverno, prever beirais ou brises para o verão e ventilar de forma controlada.",
    contrast:
      "Na <strong>ZB 2R (Fria, inverno rigoroso)</strong>, o inverno pesa no aquecimento e o verão exige sombreamento. É a zona de Porto Alegre.",
  },
  "2M": {
    name: "Fria com inverno moderado",
    repCity: "São Paulo/SP",
    repNome: "São Paulo",
    repUf: "SP",
    criterio: "18,8 ≤ TBSm < 20,9 °C · inverno moderado",
    az: "34° NE",
    azSub: "AZIMUTE DA FACHADA",
    radExplain:
      "Radiação parecida com a da 2R; Norte e Nordeste seguem como melhores fachadas para ganho solar.",
    ampExplain:
      "Inverno moderado: a carga de aquecimento é menor que na 2R e o foco passa a ser o conforto ao longo do ano.",
    inerciaTitle: "Inércia moderada + Ventilação",
    inerciaExplain:
      "Alvenaria com boa resistência térmica e aberturas que permitam ventilar nos dias quentes.",
    contrast:
      "Na <strong>ZB 2M (Fria, inverno moderado)</strong>, o frio é menos severo que na 2R. A cidade de referência é São Paulo.",
  },
  "3A": {
    name: "Mista e úmida",
    repCity: "Florianópolis/SC",
    repNome: "Florianópolis",
    repUf: "SC",
    criterio: "20,9 ≤ TBSm < 22,9 °C · UR > 73,2%",
    az: "45° NE",
    azSub: "AZIMUTE DA FACHADA",
    radExplain:
      "Radiação moderada: beirais controlam o sol de verão e o Norte aproveita o sol de inverno.",
    ampExplain:
      "Umidade alta e pouca variação diária: os ambientes demoram a secar e a ventilação cruzada é prioridade.",
    inerciaTitle: "Ventilação cruzada + Proteção solar",
    inerciaExplain:
      "Vedações com boa resistência térmica sem excesso de massa e aberturas que renovem o ar úmido.",
    contrast:
      "Na <strong>ZB 3A (Mista e úmida)</strong>, a umidade do ar é o diferencial: ventilar bem evita mofo.",
  },
  "3B": {
    name: "Mista e seca",
    repCity: "Brasília/DF",
    repNome: "Brasília",
    repUf: "DF",
    criterio: "20,9 ≤ TBSm < 22,9 °C · UR ≤ 73,2%",
    az: "45° NE",
    azSub: "AZIMUTE DA FACHADA",
    radExplain:
      "Céu aberto e radiação alta: fachadas a Oeste exigem proteção e o Norte pede beiral dimensionado.",
    ampExplain:
      "Ar mais seco e grande variação entre dia e noite: a massa térmica amortece os picos de calor.",
    inerciaTitle: "Inércia alta + Ventilação noturna",
    inerciaExplain:
      "Paredes com massa térmica e ventilação à noite descarregam o calor acumulado durante o dia.",
    contrast:
      "Na <strong>ZB 3B (Mista e seca)</strong>, a amplitude térmica alta favorece a inércia térmica. Brasília e Belo Horizonte estão aqui.",
  },
  "4A": {
    name: "Levemente quente e úmida",
    repCity: "Rio de Janeiro/RJ",
    repNome: "Rio de Janeiro",
    repUf: "RJ",
    criterio: "22,9 ≤ TBSm < 25,0 °C · UR > 70,3%",
    az: "90° L",
    azSub: "AZIMUTE DA FACHADA",
    radExplain: "Sol forte de verão: sombreie Oeste e Norte com beirais e brises.",
    ampExplain:
      "Calor moderado com umidade alta: ventilar é a principal estratégia de conforto passivo.",
    inerciaTitle: "Ventilação + Proteção das fachadas expostas",
    inerciaExplain:
      "Aberturas bem posicionadas para ventilação cruzada e proteção solar nas fachadas mais expostas.",
    contrast:
      "Na <strong>ZB 4A (Levemente quente e úmida)</strong>, o calor é moderado mas a umidade é alta. Rio de Janeiro e Vitória estão aqui.",
  },
  "4B": {
    name: "Levemente quente e seca",
    repCity: "Goiânia/GO",
    repNome: "Goiânia",
    repUf: "GO",
    criterio: "22,9 ≤ TBSm < 25,0 °C · UR ≤ 70,3%",
    az: "90° L",
    azSub: "AZIMUTE DA FACHADA",
    radExplain: "Radiação alta e céu aberto: proteção solar a Oeste e na cobertura.",
    ampExplain: "Ar seco e grande variação diária: dias quentes e noites mais amenas.",
    inerciaTitle: "Inércia alta + Sombreamento",
    inerciaExplain:
      "Massa térmica protegida do sol direto, ventilação à noite e vegetação para umidificar o entorno.",
    contrast:
      "Na <strong>ZB 4B (Levemente quente e seca)</strong>, ar seco e amplitude alta pedem massa térmica sombreada. Goiânia e Campo Grande estão aqui.",
  },
  "5A": {
    name: "Quente e úmida",
    repCity: "Recife/PE",
    repNome: "Recife",
    repUf: "PE",
    criterio: "25,0 ≤ TBSm < 27,0 °C · UR > 68,7%",
    az: "90° L",
    azSub: "AZIMUTE DA FACHADA",
    radExplain: "Radiação alta o ano todo: vidros sem proteção superaquecem o ambiente.",
    ampExplain: "Calor e umidade constantes: ventilação cruzada permanente é a principal estratégia.",
    inerciaTitle: "Vedações leves + Sombreamento",
    inerciaExplain:
      "Materiais que não armazenam calor, beirais profundos e aberturas para ventilação cruzada.",
    contrast:
      "Na <strong>ZB 5A (Quente e úmida)</strong>, paredes pesadas sem ventilação retêm calor e umidade. Reúne capitais como Salvador, Recife, Rio Branco e Porto Velho.",
  },
  "5B": {
    name: "Quente e seca",
    repCity: "Cuiabá/MT",
    repNome: "Cuiabá",
    repUf: "MT",
    criterio: "25,0 ≤ TBSm < 27,0 °C · UR ≤ 68,7%",
    az: "90° L",
    azSub: "AZIMUTE DA FACHADA",
    radExplain: "Radiação alta e céu aberto: fachadas a Oeste e coberturas precisam de proteção.",
    ampExplain:
      "Calor com ar mais seco: a noite oferece alívio que a ventilação noturna pode aproveitar.",
    inerciaTitle: "Sombreamento + Ventilação noturna",
    inerciaExplain:
      "Proteger do sol direto e ventilar à noite; a massa térmica só ajuda quando está sombreada.",
    contrast:
      "Na <strong>ZB 5B (Quente e seca)</strong>, o ar seco e a amplitude permitem aproveitar a ventilação noturna. Cuiabá é a cidade de referência.",
  },
  "6A": {
    name: "Muito quente e úmida",
    repCity: "Fortaleza/CE",
    repNome: "Fortaleza",
    repUf: "CE",
    criterio: "TBSm ≥ 27,0 °C · UR > 66,8%",
    az: "110° SE",
    azSub: "CAPTAÇÃO DE VENTOS",
    radExplain: "Radiação muito alta: sombreamento integral das aberturas e da cobertura.",
    ampExplain: "Calor e umidade o ano todo, com pouca folga à noite: ventilação permanente.",
    inerciaTitle: "Vedações leves + Ventilação permanente",
    inerciaExplain:
      "Cobertura ventilada e refletiva, brises e elementos vazados (cobogós) que deixam o vento passar e bloqueiam o sol.",
    contrast:
      "Na <strong>ZB 6A (Muito quente e úmida)</strong>, sombrear e ventilar o tempo todo é essencial. Fortaleza, Manaus e Belém estão aqui.",
  },
  "6B": {
    name: "Muito quente e seca",
    repCity: "Petrolina/PE",
    repNome: "Petrolina",
    repUf: "PE",
    criterio: "TBSm ≥ 27,0 °C · UR ≤ 66,8%",
    az: "110° SE",
    azSub: "CAPTAÇÃO DE VENTOS",
    radExplain: "Radiação muito alta e ar seco: sombreamento integral e alto potencial fotovoltaico.",
    ampExplain:
      "Calor intenso e ar seco: pátios sombreados e vegetação ajudam a umidificar o ambiente.",
    inerciaTitle: "Inércia alta + Sombreamento",
    inerciaExplain:
      "Paredes pesadas e sombreadas, cobertura dupla e refletiva, poucas aberturas ao sol direto e pátios sombreados.",
    contrast:
      "Na <strong>ZB 6B (Muito quente e seca)</strong>, o calor é intenso e o ar é seco. Petrolina e Palmas estão aqui.",
  },
};

interface MapaZonasBrasilProps {
  onFiltrarZona?: (zona: ZoneKey) => void;
  onFiltrarUf?: (uf: string) => void;
}

export function MapaZonasBrasil({ onFiltrarZona, onFiltrarUf }: MapaZonasBrasilProps) {
  const [activeZone, setActiveZone] = useState<ZoneKey>("2R");
  const [selectedUf, setSelectedUf] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState<MapView>(MAP_FULL);
  const [isDimmed, setIsDimmed] = useState(true);
  const [showStateList, setShowStateList] = useState(false);

  const currentZone = ZB_PROFILES[activeZone];
  const zoomed = mapZoom.scale > 1;
  const selectedState = STATES.find((s) => s.uf === selectedUf) ?? null;
  const zoneCapitals = STATES.filter((s) => s.zone === activeZone);

  const cidadeRefMatch = buscarMunicipioPorNomeUf(currentZone.repNome, currentZone.repUf);
  // Indicadores da cidade de referência vêm da base LabEEE/UFSC (mesma fonte da página /clima/$slug)
  const refRad = formatarNumeroBr(
    cidadeRefMatch?.radiacaoDiariaWhM2 != null ? cidadeRefMatch.radiacaoDiariaWhM2 / 1000 : null,
    2,
  );
  const refAmp = formatarNumeroBr(cidadeRefMatch?.amplitudeTermicaC, 1);
  const refUr = formatarNumeroBr(cidadeRefMatch?.umidadeMediaAnual, 0);
  const refTbsm = formatarNumeroBr(cidadeRefMatch?.tempMediaAnual, 1);
  const municipiosNaZona = formatarNumeroBr(MUNICIPIOS_POR_ZONA[activeZone] ?? 0, 0);
  const capitalSelecionadaMatch = selectedState
    ? buscarMunicipioPorNomeUf(selectedState.capital, selectedState.uf)
    : null;

  const focusLabel = zoomed
    ? selectedState
      ? `Zoom: ${selectedState.name} (${selectedState.uf}) · ZB ${selectedState.zone}`
      : `Zoom: ZB ${activeZone} · ${currentZone.name}`
    : `Foco: ZB ${activeZone} (clique numa sigla ou na lista)`;

  const handleZoneSelect = (zoneKey: ZoneKey) => {
    setActiveZone(zoneKey);
    setSelectedUf(null);
    setMapZoom(focusForZone(zoneKey));
    setIsDimmed(true);
  };

  const handleStateSelect = (uf: string) => {
    const s = STATES.find((st) => st.uf === uf);
    if (!s) return;
    setSelectedUf(uf);
    setActiveZone(s.zone);
    setMapZoom({ scale: 2.6, x: s.x, y: s.y });
    setIsDimmed(true);
  };

  const handleResetZoom = () => {
    setMapZoom(MAP_FULL);
    setIsDimmed(false);
    setShowStateList(false);
  };

  return (
    <section className="relative overflow-hidden rounded-3xl border border-[#DCE4DF] bg-white p-5 sm:p-7 shadow-xs">
        <div
          className="pointer-events-none absolute -top-32 -right-32 h-80 w-80 rounded-full"
          style={{
            background: "radial-gradient(circle, rgba(37,88,65,0.08) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#255841]">
              <Compass className="size-3.5 text-[#3A7D5E]" />
              Mapa Interativo · ABNT NBR 15220-3:2024
            </span>
            <h2 className="mt-1 text-display text-xl font-semibold text-[#18221F] sm:text-2xl">
              Explore as 12 zonas bioclimáticas e as 27 capitais no mapa
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#52605B] sm:text-sm">
              Clique em uma zona ou sigla de estado para comparar radiação, amplitude térmica e
              estratégias construtivas — e abra o climograma real de 12 meses em 1 clique.
            </p>
          </div>
        </div>

        {/* Seletor das 12 Zonas */}
        <div className="relative z-10 mb-5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#6B7570]">
            Selecione a Zona:
          </span>
          {ZONE_ORDER.map((zb) => (
            <button
              key={zb}
              type="button"
              onClick={() => handleZoneSelect(zb)}
              className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition cursor-pointer ${
                activeZone === zb
                  ? "bg-[#255841] text-white shadow-xs"
                  : "border border-[#DCE4DF] bg-[#F7FAF8] text-[#52605B] hover:border-[#3A7D5E] hover:text-[#18221F]"
              }`}
            >
              ZB {zb}
            </button>
          ))}
        </div>

        <div className="relative z-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[1fr_370px]">
          {/* Coluna do Mapa */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4DF] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#255841]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: ZONE_DOT[activeZone] }}
                />
                <span>{focusLabel}</span>
              </span>
              <button
                type="button"
                onClick={handleResetZoom}
                className="rounded-lg bg-[#18221F] px-2.5 py-1 font-mono text-[11px] font-semibold text-white transition hover:opacity-90 cursor-pointer"
              >
                Ver Brasil 100% ⟲
              </button>
            </div>

            <div className="relative mx-auto my-2 aspect-[480/460] w-full max-w-md overflow-hidden rounded-xl border border-[#DCE4DF] bg-white/80">
              <div
                className="absolute inset-0 transition-transform duration-500 ease-out"
                style={{
                  transformOrigin: "50% 50%",
                  transform: `translate(${(50 - mapZoom.x) * mapZoom.scale}%, ${(50 - mapZoom.y) * mapZoom.scale}%) scale(${mapZoom.scale})`,
                }}
              >
                <BrazilMapSvg className="absolute inset-0 h-full w-full" />

                <div className="pointer-events-none absolute inset-0">
                  {STATES.map((p) => {
                    const isPinActive = p.zone === activeZone;
                    const isSelected = p.uf === selectedUf;
                    return (
                      <button
                        key={p.uf}
                        type="button"
                        title={`${p.name} · capital ${p.capital}: ZB ${p.zone}`}
                        onClick={() => handleStateSelect(p.uf)}
                        className={`alvo-compacto pointer-events-auto absolute select-none rounded px-1 py-0.5 font-mono text-[11px] font-bold transition-all duration-300 cursor-pointer ${
                          isSelected
                            ? "z-30 border border-white bg-[#255841] text-white shadow-[0_0_0_3px_rgba(37,88,65,0.45),0_2px_6px_rgba(0,0,0,0.3)]"
                            : isPinActive
                              ? "z-20 border border-white bg-[#18221F] text-white shadow-[0_0_0_3px_rgba(37,88,65,0.28),0_2px_6px_rgba(0,0,0,0.25)]"
                              : `z-10 border border-black/20 bg-white/95 text-gray-900 shadow hover:z-30 ${
                                  isDimmed ? "opacity-45 hover:opacity-100" : "opacity-100"
                                }`
                        }`}
                        style={{
                          left: `${p.x}%`,
                          top: `${p.y}%`,
                          transform: `translate(-50%, -50%) scale(${1 / mapZoom.scale})`,
                        }}
                      >
                        {p.uf}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Card do estado selecionado com ponte direta para /clima/$slug e filtro por UF */}
            {selectedState && (
              <div className="mt-2 rounded-xl border border-[#3A7D5E]/30 bg-[#EBF3EE]/70 px-3.5 py-3 text-xs leading-relaxed">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#18221F]">
                    {selectedState.name} ({selectedState.uf}) · Capital: {selectedState.capital}
                  </span>
                  <span
                    className="rounded px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                    style={{ backgroundColor: ZONE_DOT[selectedState.zone] }}
                  >
                    ZB {selectedState.zone}
                  </span>
                </div>
                <p className="mt-1 text-[#52605B]">
                  Zona da capital segundo a NBR 15220-3:2024. Outras cidades de {selectedState.name}{" "}
                  podem pertencer a zonas vizinhas.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {capitalSelecionadaMatch && (
                    <Link
                      to="/clima/$slug"
                      params={{ slug: capitalSelecionadaMatch.slug }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#255841] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#1D4633]"
                    >
                      <MapPin className="size-3" />
                      <span>Abrir climograma de {selectedState.capital}</span>
                      <ArrowRight className="size-3" />
                    </Link>
                  )}
                  {onFiltrarUf && (
                    <button
                      type="button"
                      onClick={() => onFiltrarUf(selectedState.uf)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3A7D5E]/35 bg-white px-3 py-1.5 text-[11px] font-bold text-[#255841] transition hover:bg-[#F7FAF8] cursor-pointer"
                    >
                      <span>Listar cidades de {selectedState.uf}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Lista de estados (27) */}
            {!zoomed && (
              <div className="mt-2 rounded-xl border border-[#DCE4DF] bg-white text-xs">
                <button
                  type="button"
                  onClick={() => setShowStateList((v) => !v)}
                  aria-expanded={showStateList}
                  className="flex w-full items-center justify-between px-3 py-2 font-mono text-[11px] uppercase text-[#52605B] hover:text-[#18221F] cursor-pointer"
                >
                  <span>Lista de estados (27)</span>
                  <span>{showStateList ? "Ocultar ▲" : "Mostrar ▼"}</span>
                </button>
                {showStateList && (
                  <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto p-2 pt-0 sm:grid-cols-2">
                    {STATES_SORTED.map((s) => (
                      <button
                        key={s.uf}
                        type="button"
                        onClick={() => handleStateSelect(s.uf)}
                        className={`flex items-center justify-between gap-2 rounded px-2 py-1.5 text-left transition cursor-pointer ${
                          s.uf === selectedUf
                            ? "bg-[#255841] text-white"
                            : "text-[#18221F] hover:bg-[#EBF3EE]"
                        }`}
                      >
                        <span>
                          <span className="font-mono font-bold">{s.uf}</span>{" "}
                          <span className="text-[11px] opacity-80">{s.name}</span>
                        </span>
                        <span
                          className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white"
                          style={{ backgroundColor: ZONE_DOT[s.zone] }}
                        >
                          {s.zone}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Capitais na zona */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE4DF] bg-white px-3 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] uppercase text-[#6B7570]">
                  Capitais na zona:
                </span>
                {zoneCapitals.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {zoneCapitals.map((s) => (
                      <button
                        key={s.uf}
                        type="button"
                        title={`${s.name} · ${s.capital}`}
                        onClick={() => handleStateSelect(s.uf)}
                        className="rounded bg-[#EBF3EE] px-2 py-0.5 font-mono text-[11px] font-bold text-[#255841] transition hover:bg-[#255841] hover:text-white cursor-pointer"
                      >
                        {s.uf}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-[#6B7570]">nenhuma capital nesta zona</span>
                )}
              </div>
              <span className="text-[11px] text-[#6B7570]">
                Referência: <strong className="text-[#18221F]">{currentZone.repCity}</strong>
              </span>
            </div>

            <div className="mt-3 rounded-xl border border-[#DCE4DF] bg-white p-3 text-xs leading-relaxed text-[#52605B]">
              <strong className="text-[#18221F]">Diferença chave:</strong>{" "}
              <span dangerouslySetInnerHTML={{ __html: currentZone.contrast }} />
            </div>
          </div>

          {/* Card Técnico da Zona */}
          <div className="flex flex-col justify-between gap-3">
            <div className="flex flex-1 flex-col justify-between rounded-2xl border-2 border-[#3A7D5E]/30 bg-[#F7FAF8] p-5 shadow-2xs">
              <div>
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6B7570]">
                    Referência · {currentZone.repCity}
                  </span>
                  <span className="rounded-md border border-[#3A7D5E]/30 bg-white px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#255841]">
                    NBR 15220-3:2024
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 border-b border-[#DCE4DF] pb-3.5">
                  <div>
                    <div className="text-display text-3xl font-extrabold text-[#255841]">
                      ZB {activeZone}
                    </div>
                    <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#255841]/80">
                      {currentZone.name}
                    </div>
                  </div>
                  <div>
                    <div className="text-display text-3xl font-extrabold text-[#18221F]">
                      {currentZone.az}
                    </div>
                    <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#6B7570]">
                      {currentZone.azSub}
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-[#DCE4DF] bg-white p-2.5">
                    <span className="font-bold text-[#18221F]">
                      Radiação horizontal média: {refRad} kWh/m²·dia
                    </span>
                    <p className="mt-0.5 text-[#52605B]">{currentZone.radExplain}</p>
                  </div>
                  <div className="rounded-xl border border-[#DCE4DF] bg-white p-2.5">
                    <span className="font-bold text-[#18221F]">
                      Amplitude {refAmp} K · UR média {refUr}%
                    </span>
                    <p className="mt-0.5 text-[#52605B]">{currentZone.ampExplain}</p>
                  </div>
                  <div className="rounded-xl border border-[#DCE4DF] bg-white p-2.5">
                    <span className="font-bold text-[#18221F]">{currentZone.inerciaTitle}</span>
                    <p className="mt-0.5 text-[#52605B]">{currentZone.inerciaExplain}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t border-[#DCE4DF] pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#52605B]">Municípios na zona:</span>
                  <span className="rounded-md bg-[#EBF3EE] px-2.5 py-0.5 font-mono font-bold text-[#255841]">
                    {municipiosNaZona}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-[#6B7570]">
                  Critério: {currentZone.criterio}. TBSm ref.: {refTbsm} °C (LabEEE/UFSC).
                </p>
              </div>
            </div>

            <div className="grid gap-2">
              {cidadeRefMatch && (
                <Link
                  to="/clima/$slug"
                  params={{ slug: cidadeRefMatch.slug }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#255841] px-4 py-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#1D4633]"
                >
                  <span>Abrir climograma de {currentZone.repCity}</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              )}
              {onFiltrarZona && (
                <button
                  type="button"
                  onClick={() => onFiltrarZona(activeZone)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#3A7D5E]/35 bg-white px-4 py-2.5 text-xs font-bold text-[#255841] transition hover:bg-[#EBF3EE] cursor-pointer"
                >
                  <span>Ver municípios da Zona {activeZone}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
  );
}

export function TabelaComparativaZonas() {
  return (
    <section className="rounded-3xl border border-[#DCE4DF] bg-white p-5 sm:p-7 shadow-xs">
        <div className="mb-5">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#255841]">
            O contexto muda a estratégia · ABNT NBR 15220-3:2024
          </span>
          <h2 className="mt-1 text-display text-xl font-semibold text-[#18221F] sm:text-2xl">
            Por que a mesma solução construtiva não funciona em todo o Brasil
          </h2>
          <p className="mt-1 text-xs text-[#52605B] sm:text-sm">
            Compare os grandes grupos climáticos do país e os erros mais comuns em compra e obra.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#DCE4DF]">
          <table className="tabela-fichas w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#DCE4DF] bg-[#F7FAF8] font-mono text-[11px] uppercase text-[#18221F]">
                <th className="px-4 py-3">Zona Bioclimática</th>
                <th className="px-4 py-3">Comportamento do Sol e Clima</th>
                <th className="px-4 py-3">Erro Comum na Compra / Obra</th>
                <th className="px-4 py-3">Especificação Correta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] text-[#52605B]">
              <tr className="hover:bg-[#F7FAF8]/70">
                <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#18221F]">
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-blue-500" />
                  ZB 1 e 2 (1R · 1M · 2R · 2M)
                  <br />
                  <span className="text-xs font-normal text-[#6B7570]">Muito fria e Fria</span>
                </td>
                <td data-rotulo="Sol e clima" className="px-4 py-3.5">
                  Inverno é a estação crítica, com radiação baixa e umidade relativa média entre 71%
                  e 83% nas cidades de referência.
                </td>
                <td data-rotulo="Erro comum" className="px-4 py-3.5 text-rose-700">
                  Quartos voltados para o <strong>Sul</strong>: ambientes gelados, mofo e alto gasto
                  com aquecimento.
                </td>
                <td data-rotulo="O certo" className="px-4 py-3.5">
                  Orientar dormitórios ao <strong>Norte/Nordeste</strong>; usar esquadrias vedadas e
                  isolamento térmico (mais rigoroso nas zonas R).
                </td>
              </tr>
              <tr className="bg-[#EBF3EE]/40 hover:bg-[#EBF3EE]/70">
                <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#255841]">
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[#255841]" />
                  ZB 3 e 4 (3A · 3B · 4A · 4B)
                  <br />
                  <span className="text-xs font-normal text-[#6B7570]">
                    Mista e Levemente quente
                  </span>
                </td>
                <td data-rotulo="Sol e clima" className="px-4 py-3.5">
                  Sol forte à tarde; nas zonas secas (B) a amplitude térmica passa de 11 K em
                  Brasília e Goiânia, e nas úmidas (A) a umidade pesa mais.
                </td>
                <td data-rotulo="Erro comum" className="px-4 py-3.5 text-rose-700">
                  Paredes finas ou panos de vidro a <strong>Oeste</strong> sem proteção:
                  superaquecimento às 16h.
                </td>
                <td data-rotulo="O certo" className="px-4 py-3.5">
                  Zonas B: <strong>alta inércia térmica</strong> sombreada e ventilação noturna.
                  Zonas A: ventilação cruzada. Em ambas, brises a Oeste.
                </td>
              </tr>
              <tr className="hover:bg-[#F7FAF8]/70">
                <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#18221F]">
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-rose-500" />
                  ZB 5A e 6A
                  <br />
                  <span className="text-xs font-normal text-[#6B7570]">Quente e Muito quente, úmidas</span>
                </td>
                <td data-rotulo="Sol e clima" className="px-4 py-3.5">
                  Radiação solar intensa o ano inteiro, média anual a partir de 25 °C e ar úmido.
                </td>
                <td data-rotulo="Erro comum" className="px-4 py-3.5 text-rose-700">
                  Lajes e paredes pesadas sem sombreamento acumulando calor interno.
                </td>
                <td data-rotulo="O certo" className="px-4 py-3.5">
                  Sombreamento integral, vedações leves e reflexivas, ventilação cruzada permanente
                  e beirais largos.
                </td>
              </tr>
              <tr className="bg-[#EBF3EE]/40 hover:bg-[#EBF3EE]/70">
                <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#18221F]">
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
                  ZB 5B e 6B
                  <br />
                  <span className="text-xs font-normal text-[#6B7570]">Quente e Muito quente, secas</span>
                </td>
                <td data-rotulo="Sol e clima" className="px-4 py-3.5">
                  Radiação solar intensa, média anual a partir de 25 °C e ar seco, com meses de pouca
                  chuva.
                </td>
                <td data-rotulo="Erro comum" className="px-4 py-3.5 text-rose-700">
                  Janelas abertas na hora mais quente e paredes finas expostas ao sol: o ar escaldante
                  entra e fica.
                </td>
                <td data-rotulo="O certo" className="px-4 py-3.5">
                  Paredes de <strong>alta inércia térmica</strong> sombreadas, poucas aberturas ao sol
                  direto, cobertura dupla e ventilação noturna.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
  );
}

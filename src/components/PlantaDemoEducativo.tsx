import { useState } from "react";
import { TIPOS_COMODO, VIDROS, type CorTintaKey, type EnvoltoriaKey, type TipoComodoKey, type TipoVidroKey } from "@/data/wellness";

export interface AmbienteDemo {
  id: string;
  nome: string;
  tipo: TipoComodoKey;
  comprimentoM: number;
  larguraM: number;
  peDireitoM: number;
  azimute: number;
  envoltoria: EnvoltoriaKey;
  cor: CorTintaKey;
  vidro: TipoVidroKey;
  percentualVidro: number;
  brise: number;
  personalizado?: boolean;
}

export interface ResultadoAmbienteDemo {
  areaPisoM2: number;
  cargaSensibleTotalW: number;
  densidadeCargaWm2: number;
  capacidadeTermicaBtuH: number;
  consumoMensalEstimadoKwh: number;
}

type Camada = "overview" | "thermal" | "iaq" | "lighting" | "acoustic" | "water";

const ROOMS = {
  sala: {
    name: 'Sala Integrada (Estar + Jantar)',
    area: '52,50 m²',
    disciplines: ['thermal', 'lighting', 'acoustic'],
    base: 'Pele de vidro panorâmica sem orientação declarada (Norte ausente na prancha base). 14 spots de 48,6 lm/W (98 W) + 9 m linear (158 W) = 256 W (4,88 W/m², s/ pendentes), com reflexo na TV e eco em superfícies lisas.',
    proposed: 'Norte validado confirmando fachada Oeste (270°): vidro laminado de controle solar (FS 0,43 · TL 0,47) + tela screen clara. Spots 95 lm/W IRC≥90 fora da zona de espelho + bias lighting 2700K atrás da TV + forro/painel acústico com lã de PET.',
    metrics: 'Potência teto: 256 W (4,88 W/m²) → 148 W (2,82 W/m²). Ganho solar na fachada Oeste cai 49% só com a troca do vidro.'
  },
  cozinha: {
    name: 'Cozinha Integrada',
    area: '12,80 m²',
    disciplines: ['iaq', 'lighting', 'water'],
    base: 'Cooktop a gás operando com coifa em modo depurador (sem duto externo), liberando NO₂ e partículas finas para a sala. Choque de cor 4000K nos armários vs 3000K na sala.',
    proposed: 'Vidro de controle solar igual ao da sala, cooktop por indução + coifa com duto de exaustão externa real, iluminação harmonizada em 3000K (IRC ≥ 90) e torneira com arejador eficiente (≤ 6 L/min).',
    metrics: 'Elimina combustão interna (NO₂/PM2.5) e reduz carga térmica latente/sensível durante o preparo.'
  },
  lavanderia: {
    name: 'Lavanderia',
    area: '6,50 m²',
    disciplines: ['water', 'iaq'],
    base: 'Equipamentos e torneira sem meta de eficiência hídrica/energética e ventilação permanente não verificada.',
    proposed: 'Torneira com vazão controlada, eletros Selo A e medidor inteligente de energia no quadro elétrico.',
    metrics: 'Submedição de circuitos críticos (climatização + piso aquecido) para gestão real de consumo.'
  },
  lavabo: {
    name: 'Lavabo (sem janela)',
    area: '2,40 m²',
    disciplines: ['iaq', 'water'],
    base: 'Ambiente 100% interno sem janela e sem ponto de exaustor mecânico previsto na prancha base.',
    proposed: 'Exaustor mecânico silencioso (< 35 dB) com temporizador ligado ao shaft + chapa drywall RU + torneira ≤ 6 L/min.',
    metrics: 'RFI #04: renovação mecânica obrigatória em sanitários sem ventilação natural para evitar mofo e odores.'
  },
  circulacao: {
    name: 'Circulação Íntima',
    area: '6,20 m²',
    disciplines: ['lighting', 'acoustic'],
    base: 'Circuito único forte sem cena noturna; portas das suítes sem vedação acústica perimetral.',
    proposed: 'Spots eficientes (95 lm/W) + balizadores de rodapé 2200K com sensor de presença noturno + guilhotina veda-porta nas suítes.',
    metrics: 'Protege o ciclo circadiano (melatonina) em deslocamentos noturnos e reduz fuga sonora da sala.'
  },
  suite_master: {
    name: 'Suíte Master',
    area: '22,00 m²',
    disciplines: ['iaq', 'lighting', 'acoustic'],
    base: 'Split tradicional sem renovação de ar (CO₂ > 1.500 ppm à noite). Marcenaria sem critério de baixa emissão de formaldeído.',
    proposed: 'Renovação de ar silenciosa, marcenaria MDF E0/E1 + tintas baixo VOC, iluminação dimerizável 2700K e manta acústica na parede do Banho Master.',
    metrics: 'Foco em qualidade do sono: controle de CO₂, baixo ruído de fundo e espectro quente à noite.'
  },
  banho_master: {
    name: 'Banho Master (Piso Aquecido)',
    area: '8,40 m²',
    disciplines: ['thermal', 'water', 'iaq'],
    base: 'Piso aquecido elétrico previsto sem placa isolante térmica sob os cabos (perda de calor para a laje inferior). Metais sem limite de vazão.',
    proposed: 'Placa isolante térmica sob o cabo + termostato Wi-Fi programável, drywall RU e restritores EDGE (chuveiro ≤ 8 L/min, torneira ≤ 6 L/min).',
    metrics: 'RFI #05 e #07: evita desperdício elétrico em resistência (COP = 1) e reduz consumo de água quente.'
  },
  suite_2: {
    name: 'Suíte 2 / Home Office',
    area: '14,50 m²',
    disciplines: ['lighting', 'iaq', 'acoustic'],
    base: 'Iluminação fixa em 3000K/4000K sem garantia de IRC ≥ 90 nem baixo flicker; superfícies lisas geram eco em chamadas.',
    proposed: 'Iluminação ajustável (Tunable 4000K de dia → 2700K à noite) com IRC ≥ 90 e driver flicker-free + painel acústico ripado com lã de PET.',
    metrics: 'Melhora conforto visual em telas (NBR ISO/CIE 8995-1) e inteligibilidade de voz em reuniões.'
  },
  banho_2: {
    name: 'Banho Suíte 2',
    area: '3,80 m²',
    disciplines: ['iaq', 'water'],
    base: 'Banheiro interno sem exaustão mecânica detalhada e metais sem controle de vazão.',
    proposed: 'Exaustor mecânico com timer, forro drywall RU com tinta antimofo e metas de vazão EDGE (≤ 8 / ≤ 6 L/min).',
    metrics: 'Bloqueia condensação e mofo em áreas úmidas confinadas.'
  },
  suite_3: {
    name: 'Suíte 3',
    area: '13,60 m²',
    disciplines: ['acoustic', 'iaq', 'lighting'],
    base: 'Cabeceira próxima à parede hidráulica sem tratamento acústico; spots de 48,6 lm/W sem dimerização.',
    proposed: 'Manta acústica nas tubulações de esgoto, spots 95 lm/W IRC≥90 dimerizáveis e materiais baixo VOC.',
    metrics: 'Conforto acústico NBR 15575 e redução de carga interna de iluminação.'
  },
  banho_3: {
    name: 'Banho Suíte 3',
    area: '3,80 m²',
    disciplines: ['water', 'iaq'],
    base: 'Metais hidráulicos comprados sem especificação de vazão máxima e forro de gesso comum.',
    proposed: 'Restritores de vazão EDGE (chuveiro ≤ 8 L/min, torneira ≤ 6 L/min) e forro drywall RU.',
    metrics: 'Economia contínua de água e energia de aquecimento sem perda de conforto.'
  }
};

const RFI_ITEMS = [
  {
    id: 'RFI #01',
    title: 'Ausência de Norte Geográfico na Prancha Base (Crítico)',
    baseDesc: 'Omissão muito comum em executivos de interiores/reforma, mas bloqueia a verificação de insolação, o dimensionamento de brises/vidros e o cálculo real de carga térmica de ar-condicionado.',
    propDesc: 'Norte geográfico validado em vistoria/satélite: Fachada Social confirmada a Oeste (270°), permitindo especificar vidro de controle solar (FS 0,43) e carga térmica real.'
  },
  {
    id: 'RFI #02',
    title: 'Ficha técnica dos vidros ausente (FS, TL, U)',
    baseDesc: 'Prancha não informa Fator Solar (FS), Transmissão Luminosa (TL) nem Transmitância Térmica (U) da pele de vidro.',
    propDesc: 'Exigida ficha técnica normativa (EN 410 / NFRC) e especificado vidro de controle solar com FS 0,43 e TL 0,47 (LSG = 1,09).'
  },
  {
    id: 'RFI #03',
    title: 'Luminárias principais de baixa eficácia (48,6 lm/W) e choque 3000K/4000K',
    baseDesc: '24 spots de 7 W entregando apenas 340 lm (168 W totais) e mistura de 4000K na cozinha com 3000K na sala.',
    propDesc: 'Troca para spots ≥ 95 lm/W com IRC ≥ 90 (86 W totais, -49%), harmonização de cor e luz indireta 2700K para cena noturna.'
  },
  {
    id: 'RFI #04',
    title: 'Lavabo sem ventilação natural nem exaustor previsto',
    baseDesc: 'Lavabo interno (2,40 m²) sem janela e sem ponto elétrico/duto de exaustão mecânica.',
    propDesc: 'Incluído exaustor silencioso (< 35 dB) com timer ligado ao shaft + forro drywall RU.'
  },
  {
    id: 'RFI #05',
    title: 'Piso aquecido sem isolante térmico declarado sob os cabos',
    baseDesc: 'Piso aquecido elétrico do Banho Master (8,40 m²) previsto direto sobre a laje, perdendo calor para o andar inferior.',
    propDesc: 'Especificada placa isolante térmica sob os cabos + termostato Wi-Fi programável com sensor de piso.'
  },
  {
    id: 'RFI #06',
    title: 'Cozinha a gás com depurador em vez de exaustão externa',
    baseDesc: 'Recirculação de ar sobre cooktop a gás mantém NO₂, umidade e PM2.5 circulando na sala integrada.',
    propDesc: 'Migração para cooktop por indução + coifa conectada a duto exclusivo de exaustão externa.'
  },
  {
    id: 'RFI #07',
    title: 'Vazão de metais hidráulicos não especificada',
    baseDesc: 'Torneiras e chuveiros sem limite de L/min nem verificação de pressão do andar.',
    propDesc: 'Adotadas metas de referência EDGE: chuveiros ≤ 8 L/min e torneiras ≤ 6 L/min com arejadores/restritores.'
  }
];

const GLASS_DATA = {
  A: {
    name: 'A · Incolor 6 mm', fs: VIDROS.comum.fs, tl: VIDROS.comum.tv, u: VIDROS.comum.u,
    verdict: 'Deixa entrar 85% da radiação solar (578,0 W/m²). Na fachada Oeste, a carga solar esmaga a condução e transforma a sala em estufa.'
  },
  B: {
    name: 'B · Fumê cinza 6 mm', fs: 0.59, tl: 0.44, u: 5.7,
    verdict: 'Mito da "caverna quente" (LSG = 0,75): corta 56% da luz natural, mas ainda deixa entrar 59% do calor solar.'
  },
  C: {
    name: 'C · Controle Solar Laminado 4+4 mm', fs: VIDROS.controle.fs, tl: VIDROS.controle.tv, u: VIDROS.controle.u,
    verdict: 'Melhor equilíbrio dos quatro (LSG = 1,09): reduz a potência total na janela para 4.315 W (-44% frente ao incolor) mantendo 47% da luz natural.'
  },
  D: {
    name: 'D · Duplo Incolor 6+12+6 mm', fs: VIDROS.insulado.fs, tl: VIDROS.insulado.tv, u: VIDROS.insulado.u,
    verdict: 'Mito do vidro duplo incolor no Brasil: reduz o U pela metade (33,6 W/m²), mas sob sol Oeste ainda deixa passar 510,0 W/m² de radiação (6.523 W totais).'
  }
};

type RoomId = keyof typeof ROOMS;
const IDS = Object.keys(ROOMS) as RoomId[];

// Premissas iniciais do estimador térmico (editáveis no painel). Área = comprimento × largura.
const amb = (id: RoomId, tipo: TipoComodoKey, comprimentoM: number, larguraM: number, azimute: number, percentualVidro: number): AmbienteDemo => ({
  id, nome: ROOMS[id].name, tipo, comprimentoM, larguraM, peDireitoM: 2.7, azimute,
  envoltoria: "ceramica", cor: "branca", vidro: "comum", percentualVidro, brise: 0,
});
const PREMISSAS: Record<RoomId, AmbienteDemo> = {
  sala: amb("sala", "sala", 7.5, 7, 270, 45),
  cozinha: amb("cozinha", "sala", 4, 3.2, 270, 30),
  lavanderia: amb("lavanderia", "sala", 2.6, 2.5, 0, 20),
  lavabo: amb("lavabo", "banheiro", 2, 1.2, 0, 0),
  circulacao: amb("circulacao", "sala", 5, 1.24, 180, 0),
  suite_master: amb("suite_master", "quarto", 5, 4.4, 180, 25),
  banho_master: amb("banho_master", "banheiro", 3.5, 2.4, 180, 12),
  suite_2: amb("suite_2", "escritorio", 5, 2.9, 90, 25),
  banho_2: amb("banho_2", "banheiro", 2, 1.9, 0, 0),
  suite_3: amb("suite_3", "quarto", 4, 3.4, 0, 24),
  banho_3: amb("banho_3", "banheiro", 2, 1.9, 0, 10),
};

/** Só a sala e a cozinha têm a fachada de vidro a Oeste; nos outros ambientes a proposta não mexe no calor. */
const VIDROS_PROPOSTA: Partial<Record<RoomId, TipoVidroKey>> = { sala: "controle", cozinha: "controle" };

const CAMADAS: [Camada, string, string][] = [
  ["overview", "Visão Geral", ""],
  ["thermal", "Térmica & Sol", "bg-amber-500"],
  ["iaq", "Qualidade do Ar", "bg-[#255841]"],
  ["lighting", "Iluminação Circadiana", "bg-yellow-500"],
  ["acoustic", "Acústica", "bg-violet-600"],
  ["water", "Água & Auditoria RFI", "bg-sky-600"],
];

type Pin = [number, number, string, string, boolean?];
const A = "#C2410C", W = "#D97706", T = "#255841", V = "#6D28D9", B = "#1D4ED8";
const PINS: Record<Camada, { base: Pin[]; prop: Pin[]; legenda: string; refs: string }> = {
  overview: {
    base: [[640, 175, "Norte Ausente · 256 W", A, true], [712, 435, "Gás + Depurador", A], [408, 468, "s/ Exaustor", A, true], [310, 125, "Piso Aq. s/ Isol.", W], [145, 290, "Office s/ IRC90", W]],
    prop: [[640, 175, "Oeste 270° · 148 W", T], [712, 435, "Indução + Duto Ext.", T], [408, 468, "Exaustor + RU", T], [310, 125, "Isolante + Wi-Fi", T], [145, 290, "Tunable IRC≥90", T]],
    legenda: "Alterne entre Projeto Base e Proposta para comparar as especificações.", refs: "11 ambientes · dados de exemplo",
  },
  thermal: {
    base: [[700, 180, "Orientação Desconhecida?", A, true], [700, 225, "Vidro sem ficha (FS/U)", W], [310, 175, "Perda p/ laje inferior", A]],
    prop: [[700, 180, "Oeste 270° · FS 0,43", T], [700, 225, "Tela Screen Clara", T], [310, 175, "Placa Isolante + Wi-Fi", T]],
    legenda: "Compare os 4 vidros no Simulador 1, abaixo.", refs: "RFI #01 · #02 · #05",
  },
  iaq: {
    base: [[712, 445, "NO₂ / PM2.5 (Depurador)", A, true], [408, 468, "Lavabo s/ Exaustor", A, true], [310, 295, "Banho 2 s/ Exaustão", W], [145, 130, "CO₂ >1500ppm noite", W]],
    prop: [[712, 445, "Indução + Exaustão Ext.", T], [408, 468, "Exaustor + Timer", T], [310, 295, "Exaustor + Drywall RU", T], [145, 130, "Renovação + MDF E0/E1", T]],
    legenda: "Combustão interna, mofo em banhos internos e emissões de VOCs.", refs: "RFI #04 · #06",
  },
  lighting: {
    base: [[580, 165, "14 spots 48,6 lm/W · Reflexo TV", A, true], [712, 445, "Choque 4000K vs 3000K", W], [145, 295, "Office s/ IRC≥90", W]],
    prop: [[580, 165, "95 lm/W · Bias Lighting 2700K", T], [712, 445, "Uniforme 3000K IRC≥90", T], [145, 295, "Tunable 4000K→2700K", T], [408, 220, "Balizador 2200K", "#B45309"]],
    legenda: "Teste a eficácia luminosa no Simulador 2, abaixo.", refs: "RFI #03 · 168 W → 86 W",
  },
  acoustic: {
    base: [[635, 180, "Eco: Vidro + Piso Liso", V, true], [145, 295, "Eco em Reuniões", V], [250, 445, "Ruído Hidráulico", A]],
    prop: [[635, 180, "Painel Acústico + Tapete", T], [145, 295, "Ripado + Lã PET", T], [250, 445, "Manta Acúst. Esgoto", T], [408, 250, "Veda-Porta Retrátil", T]],
    legenda: "Conforto sonoro sem alterar a arquitetura.", refs: "NBR 15575",
  },
  water: {
    base: [[310, 145, "Vazão s/ Controle", B, true], [310, 295, "Sem Restritor", B], [520, 445, "Sem Submedição", W], [700, 175, "RFI #01: Norte Ausente", A, true]],
    prop: [[310, 145, "Chuv ≤8 · Torn ≤6", B], [310, 295, "Restritores EDGE", B], [520, 445, "Medidor Inteligente", T], [700, 175, "7 RFIs endereçados ✓", T]],
    legenda: "Veja a lista completa no botão RFI & Checklist.", refs: "RFI #01 a #07 · EDGE",
  },
};

const PAREDES: [number, number, number, number][] = [[40, 50, 210, 190], [250, 50, 120, 190], [40, 240, 210, 145], [250, 240, 120, 145], [40, 385, 210, 145], [250, 385, 120, 145], [370, 50, 75, 380], [370, 430, 75, 100], [445, 50, 385, 335], [445, 385, 150, 145], [595, 385, 235, 145]];

const SIM_EXEMPLO = { areaVidro: 12, radiacao: 680, deltaT: 12, spotsSala: 14, spotsTotal: 24, lumens: 340, wattsBase: 7, linearBase: 158.4, linearEff: 98 };

/** Campo numérico que aceita digitação parcial e só aplica valores dentro dos limites. */
function Campo({ t, v, min, max, passo = 0.1, onChange }: { t: string; v: number; min: number; max: number; passo?: number; onChange: (v: number) => void }) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  return (
    <label className="block min-w-0 text-[11px] font-medium text-[#52605B]">{t}
      <input type="number" min={min} max={max} step={passo} value={rascunho ?? v} onBlur={() => setRascunho(null)}
        onChange={(e) => { const s = e.currentTarget.value; setRascunho(s); const x = Number(s); if (s !== "" && x >= min && x <= max) onChange(x); }}
        className="mt-1 h-9 w-full rounded-lg border border-[#DCE4DF] bg-white px-2.5 font-mono text-xs tabular-nums text-[#18221F] focus:border-[#3A7D5E] focus:outline-none focus:ring-2 focus:ring-[#3A7D5E]/20" />
    </label>
  );
}

function Lista<T extends string>({ t, v, opcoes, onChange }: { t: string; v: T; opcoes: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="block min-w-0 text-[11px] font-medium text-[#52605B]">{t}
      <select value={v} onChange={(e) => onChange(e.currentTarget.value as T)} className="mt-1 h-9 w-full rounded-lg border border-[#DCE4DF] bg-white px-2 text-xs text-[#18221F] focus:border-[#3A7D5E] focus:outline-none focus:ring-2 focus:ring-[#3A7D5E]/20">
        {opcoes.map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}
      </select>
    </label>
  );
}

const DIRECOES = ["Norte", "Nordeste", "Leste", "Sudeste", "Sul", "Sudoeste", "Oeste", "Noroeste"];
const girar = (graus: number) => ((graus % 360) + 360) % 360;
const direcao = (graus: number) => DIRECOES[Math.round(girar(graus) / 45) % 8];

const n = (v: number, c = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
const CARTAO = "rounded-2xl border border-[#DCE4DF] bg-white shadow-2xs";
const ROTULO = "font-mono text-[10px] font-bold uppercase tracking-[0.14em]";

function Grupo<T extends string>({ rotulo, valor, opcoes, onChange }: { rotulo: string; valor: T; opcoes: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={rotulo} className="inline-flex flex-wrap rounded-xl border border-[#DCE4DF] bg-[#EEF5EF] p-1">
      {opcoes.map(([k, t]) => (
        <button key={k} type="button" aria-pressed={valor === k} onClick={() => onChange(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${valor === k ? "bg-[#255841] text-white shadow-xs" : "text-[#52605B] hover:text-[#18221F]"}`}>{t}</button>
      ))}
    </div>
  );
}

function Dado({ t, v, cor = "text-[#18221F]" }: { t: string; v: string; cor?: string }) {
  return (
    <div className="rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] p-2.5 text-center">
      <div className="text-[10px] font-medium text-[#52605B]">{t}</div>
      <div className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${cor}`}>{v}</div>
    </div>
  );
}

export default function PlantaDemoEducativo({ estimar, hora, onChangeHora, clima, onChangeClima }: {
  estimar: (ambiente: AmbienteDemo) => ResultadoAmbienteDemo;
  hora: number;
  onChangeHora: (hora: number) => void;
  clima: "amena" | "quente";
  onChangeClima: (clima: "amena" | "quente") => void;
}) {
  const [cenario, setCenario] = useState<"base" | "prop">("base");
  const [vista, setVista] = useState<"2d" | "3d">("2d");
  const [camada, setCamada] = useState<Camada>("overview");
  const [sel, setSel] = useState<RoomId>("sala");
  const [rotZ, setRotZ] = useState(-32);
  const [rotX, setRotX] = useState(54);
  const [rfi, setRfi] = useState(false);
  const [vidro, setVidro] = useState<keyof typeof GLASS_DATA>("C");
  const [linear, setLinear] = useState<"base" | "eff">("eff");
  const [eficacia, setEficacia] = useState(95);
  const [ambientes, setAmbientes] = useState(PREMISSAS);
  const [vidrosProposta, setVidrosProposta] = useState(VIDROS_PROPOSTA);

  const [norte, setNorte] = useState<number | null>(null);
  const [sim, setSim] = useState(SIM_EXEMPLO);
  const mudarSim = (campo: keyof typeof SIM_EXEMPLO) => (v: number) => setSim((s) => ({ ...s, [campo]: v }));

  const areaDe = (id: RoomId) => ambientes[id].comprimentoM * ambientes[id].larguraM;
  const areaTotal = IDS.reduce((soma, id) => soma + areaDe(id), 0);
  const ambienteEditado = (id: RoomId) => (Object.keys(PREMISSAS[id]) as (keyof AmbienteDemo)[]).some((k) => ambientes[id][k] !== PREMISSAS[id][k]) || vidrosProposta[id] !== VIDROS_PROPOSTA[id];
  const simEditado = (Object.keys(SIM_EXEMPLO) as (keyof typeof SIM_EXEMPLO)[]).some((k) => sim[k] !== SIM_EXEMPLO[k]);
  const editado = simEditado || IDS.some(ambienteEditado) || norte !== null;
  const restaurar = () => { setNorte(null); setAmbientes(PREMISSAS); setVidrosProposta(VIDROS_PROPOSTA); setSim(SIM_EXEMPLO); setEficacia(95); setLinear("eff"); setVidro("C"); };

  // null = usa o exemplo do cenário (ausente no projeto base, Oeste na proposta).
  const base = cenario === "base";
  const fachada = norte ?? (base ? null : 270);
  const semNorte = fachada === null;
  const giro = (fachada ?? 270) - 270;
  const textoFachada = semNorte ? "" : `${direcao(fachada)} · ${fachada}°`;
  const sala = ROOMS[sel];
  const premissaBase = ambientes[sel];
  const premissa = base ? premissaBase : { ...premissaBase, vidro: vidrosProposta[sel] ?? premissaBase.vidro };
  const azimuteSala = girar(premissa.azimute + giro);
  const carga = estimar({ ...premissa, azimute: azimuteSala });
  const cargaBaseW = estimar({ ...premissaBase, azimute: azimuteSala }).cargaSensibleTotalW;
  const diferencaPct = cargaBaseW > 0 ? Math.round((1 - carga.cargaSensibleTotalW / cargaBaseW) * 100) : 0;
  // O vidro escolhido na proposta fica separado do projeto base; as outras medidas valem para os dois.
  const editar = ({ vidro: vidroNovo, ...campo }: Partial<AmbienteDemo>) => {
    if (vidroNovo && !base) setVidrosProposta((v) => ({ ...v, [sel]: vidroNovo }));
    setAmbientes((a) => ({ ...a, [sel]: { ...a[sel], ...campo, ...(vidroNovo && base ? { vidro: vidroNovo } : {}) } }));
  };
  const corTexto = base ? "text-amber-700" : "text-[#255841]";
  const selo = base
    ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
    : "border-[#3A7D5E]/30 bg-[#EBF3EE] text-[#255841] hover:bg-[#DCEFE3]";
  const tresD = vista === "3d";

  const g = GLASS_DATA[vidro];
  const qSol = g.fs * sim.radiacao;
  const qCond = g.u * sim.deltaT;
  const qIncolorTotal = (GLASS_DATA.A.fs * sim.radiacao + GLASS_DATA.A.u * sim.deltaT) * sim.areaVidro;
  const qAtualTotal = (qSol + qCond) * sim.areaVidro;
  const reducaoVidroPct = qIncolorTotal > 0 ? Math.round(((qIncolorTotal - qAtualTotal) / qIncolorTotal) * 100) : 0;

  const eficaciaBase = sim.lumens / sim.wattsBase;
  const spotW = sim.lumens / eficacia;
  const spotsW = sim.spotsSala * spotW;
  const spotsBaseW = sim.spotsSala * sim.wattsBase;
  const totalW = spotsW + (linear === "base" ? sim.linearBase : sim.linearEff);
  const reducao = ((spotsBaseW - spotsW) / spotsBaseW) * 100;

  // Indicadores do topo: a proposta usa a meta de 95 lm/W.
  const wattsMeta = sim.lumens / 95;
  const lmW = base ? eficaciaBase : 95;
  const wPonto = base ? sim.wattsBase : wattsMeta;
  const tetoSala = sim.spotsSala * wPonto + (base ? sim.linearBase : sim.linearEff);

  const kpis: [string, string, string, string][] = [
    ["Área (modelo)", `${n(areaTotal, 2)} m²`, "11 ambientes · editável", "text-[#18221F]"],
    ["Orientação Solar", semNorte ? "Ausente (RFI #01)" : textoFachada, semNorte ? "Impede cálculo real de sol/AC" : norte === null ? "Fachada de vidro · exemplo" : "Fachada · definida por você", semNorte ? "text-amber-700" : "text-[#255841]"],
    [`Spots (${sim.spotsTotal} un.)`, `${n(lmW, 1)} lm/W · ${n(sim.spotsTotal * wPonto)} W`, `${n(wPonto, 1)} W / ${n(sim.lumens)} lm por ponto`, corTexto],
    ["Sala Integrada (Teto)", `${n(tetoSala)} W · ${n(tetoSala / areaDe("sala"), 2)} W/m²`, `${sim.spotsSala} spots + linear`, base ? "text-[#18221F]" : "text-[#255841]"],
    ["Auditoria RFI", base ? "7 alertas ativos" : "7 itens endereçados", base ? "Revisão pré-obra" : "Proposta otimizada", corTexto],
  ];

  const planta = "block h-auto w-full";
  const camada3d = (z: number) => ({ transform: `translateZ(${tresD ? z : 0}px)`, transition: "transform .7s, opacity .45s" });

  return (
    <section className="space-y-3.5 rounded-3xl border border-[#DCE4DF] bg-[#F4F7F3] p-3 text-[#18221F] sm:p-5">
      <header className={`${CARTAO} flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between`}>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-[#255841] leading-none text-white shadow-xs">
            <span className="font-mono text-[8.5px] tracking-wider text-emerald-200">APT</span>
            <span className="text-sm font-extrabold">1402</span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-display text-base font-bold leading-tight sm:text-lg text-[#18221F]">
                Explore a planta do apartamento
              </h3>
              <span className="rounded-full border border-[#DCE4DF] bg-[#F7FAF8] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#52605B]">
                Exemplo editável
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#52605B]">
              1. Escolha um ambiente. 2. Veja o diagnóstico. 3. Ajuste se quiser.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Grupo rotulo="Cenário" valor={cenario} onChange={setCenario} opcoes={[["base", "Projeto Base (R00)"], ["prop", "Proposta Otimizada"]]} />
          <Grupo rotulo="Visualização da planta" valor={vista} onChange={setVista} opcoes={[["2d", "Planta 2D"], ["3d", "Axonométrica 3D"]]} />
          <button type="button" onClick={() => setRfi(true)} className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${selo}`}>
            Checklist RFI (7)
          </button>
          {editado && (
            <button type="button" onClick={restaurar} className="rounded-xl border border-[#DCE4DF] bg-white px-3 py-2 text-xs font-semibold text-[#52605B] hover:bg-[#EEF5EF] cursor-pointer">
              Restaurar
            </button>
          )}
        </div>
      </header>

      <details className="rounded-xl border border-[#DCE4DF] bg-white px-3.5 py-2.5">
        <summary className="cursor-pointer text-xs font-semibold text-[#52605B]">Ver indicadores do exemplo</summary>
        <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
          {kpis.map(([t, v, s, cor]) => (
            <div key={t} className="rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] p-3">
              <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#7A8883]">{t}</div>
              <div className={`mt-1 font-mono text-[15px] font-bold tabular-nums ${cor}`}>{v}</div>
              <div className="mt-0.5 text-[11px] text-[#52605B]">{s}</div>
            </div>
          ))}
        </div>
      </details>

      <div className="flex flex-col gap-2 rounded-xl border border-[#DCE4DF] bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-xs font-semibold text-[#52605B]">
          Mostrar na planta
          <select value={camada} onChange={(e) => setCamada(e.currentTarget.value as Camada)} className="h-9 min-w-0 flex-1 rounded-lg border border-[#DCE4DF] bg-white px-2 text-xs text-[#18221F] sm:flex-none">
            {CAMADAS.map(([key, nome]) => <option key={key} value={key}>{nome}</option>)}
          </select>
        </label>
        {tresD && (
          <div className="flex flex-wrap gap-3 text-xs text-[#52605B] px-1">
            <label className="flex items-center gap-1.5">Rotação<input type="range" min="-60" max="25" value={rotZ} onChange={(e) => setRotZ(Number(e.currentTarget.value))} className="w-24 accent-[#255841]" /></label>
            <label className="flex items-center gap-1.5">Inclinação<input type="range" min="35" max="66" value={rotX} onChange={(e) => setRotX(Number(e.currentTarget.value))} className="w-20 accent-[#255841]" /></label>
          </div>
        )}
      </div>

      <div className="grid items-start gap-3.5 lg:grid-cols-12">
        <div className={`${CARTAO} min-w-0 overflow-hidden lg:col-span-8`}>
          <div className={`border-b px-4 py-2.5 text-xs ${semNorte ? "border-amber-200 bg-amber-50/90 text-amber-900" : "border-[#DCE4DF] bg-[#EBF3EE] text-[#255841]"}`}>
            <strong>{semNorte ? "Norte geográfico ausente na prancha base" : `Fachada de vidro voltada para ${textoFachada}`}</strong>
            {semNorte ? " — orientação solar não declarada, crítica para conforto térmico e carga de ar-condicionado." : norte === null ? " — premissa validada na proposta." : " — orientação definida por você."}
          </div>
          <div className="border-b border-[#E2EAE3] bg-[#F7FAF8] px-4 py-2.5">
            <details>
              <summary className="cursor-pointer text-xs font-semibold text-[#52605B]">Ajustar orientação da fachada <span className="font-mono font-normal">· {semNorte ? "não informada" : textoFachada}</span></summary>
              <div className="mt-3 flex flex-col gap-2 text-xs sm:flex-row sm:items-center">
                <label className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                  <span className="shrink-0 font-semibold text-[#18221F]">Orientação</span>
                  <select value={fachada ?? ""} onChange={(e) => setNorte(e.currentTarget.value === "" ? null : Number(e.currentTarget.value))} aria-label="Orientação da fachada de vidro" className="h-9 rounded-lg border border-[#DCE4DF] bg-white px-2 text-xs text-[#18221F]">
                    <option value="">{base ? "Não informado (exemplo)" : "Usar o exemplo (Oeste)"}</option>
                    {DIRECOES.map((d, i) => <option key={d} value={i * 45}>Fachada a {d} ({i * 45}°)</option>)}
                    {fachada !== null && fachada % 45 !== 0 && <option value={fachada}>Fachada a {fachada}°</option>}
                  </select>
                  <input type="range" min="0" max="359" value={fachada ?? 270} onChange={(e) => setNorte(Number(e.currentTarget.value))} aria-label="Ajuste fino da orientação em graus" className="w-full accent-[#255841]" />
                </label>
                <span className="text-[10.5px] font-mono text-[#7A8883]">Lado direito da planta</span>
              </div>
            </details>
          </div>
          <div className="border-b border-[#E2EAE3] bg-white p-3 lg:hidden">
            <label className="block text-xs font-bold text-[#18221F]">
              1. Escolha um ambiente
              <select value={sel} onChange={(e) => setSel(e.currentTarget.value as RoomId)} className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-3 text-sm font-medium text-[#18221F]">
                {IDS.map((id) => <option key={id} value={id}>{ROOMS[id].name} · {n(areaDe(id), 1)} m²</option>)}
              </select>
            </label>
          </div>
          <div className="overflow-hidden p-2 sm:p-5" style={{ backgroundColor: "#F6F7F5", backgroundImage: "linear-gradient(to right, rgba(15,23,42,.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,.035) 1px, transparent 1px)", backgroundSize: "20px 20px" }}>
            <div className="mx-auto w-full max-w-[920px] py-2" style={{ perspective: "1500px" }}>
              <div className="relative" style={{ transformStyle: "preserve-3d", transition: "transform .7s cubic-bezier(.22,1,.36,1)", transform: tresD ? `rotateX(${rotX}deg) rotateZ(${rotZ}deg) scale(.86)` : "none" }}>
                <svg viewBox="0 0 920 580" className={`${planta} select-none`} style={{ filter: tresD ? "drop-shadow(-14px 22px 20px rgba(15,23,42,.18))" : "none" }} role="group" aria-label="Planta técnica interativa do apartamento">
            <defs>
              <pattern id="woodFloor" width="18" height="9" patternUnits="userSpaceOnUse">
                <rect width="18" height="9" fill="#FBFAF7" />
                <line x1="0" y1="9" x2="18" y2="9" stroke="#ECEAE4" strokeWidth="0.6" />
              </pattern>
              <pattern id="wetTile" width="14" height="14" patternUnits="userSpaceOnUse">
                <rect width="14" height="14" fill="#F8FAFC" />
                <path d="M 14 0 L 0 0 0 14" fill="none" stroke="#E8EDF2" strokeWidth="0.55" />
              </pattern>
            </defs>

            {/* Cotas externas CAD arquitetônicas */}
            <g stroke="#64748B" strokeWidth="0.8" fontFamily="monospace" fontSize="9" fill="#475569" pointerEvents="none">
              <line x1="40" y1="26" x2="830" y2="26" />
              <line x1="40" y1="20" x2="40" y2="32" />
              <line x1="830" y1="20" x2="830" y2="32" />
              <rect x="404" y="18" width="62" height="15" fill="#F6F7F5" stroke="none" />
              <text x="435" y="29" textAnchor="middle" fontWeight="700">15,50 m</text>

              <line x1="20" y1="50" x2="20" y2="530" />
              <line x1="14" y1="50" x2="26" y2="50" />
              <line x1="14" y1="530" x2="26" y2="530" />
              <text x="16" y="290" textAnchor="middle" transform="rotate(-90 16 290)" fontWeight="700">9,45 m</text>

              {/* Escala gráfica CAD no canto inferior esquerdo */}
              <g transform="translate(40, 554)">
                {/* 790 px = 15,50 m, ou 51 px por metro */}
                <rect x="0" y="0" width="51" height="4" fill="#334155" stroke="none" />
                <rect x="51" y="0" width="51" height="4" fill="#FFFFFF" stroke="#334155" strokeWidth="0.7" />
                <rect x="102" y="0" width="51" height="4" fill="#334155" stroke="none" />
                <text x="0" y="15" fontSize="8">0</text>
                <text x="51" y="15" textAnchor="middle" fontSize="8">1m</text>
                <text x="102" y="15" textAnchor="middle" fontSize="8">2m</text>
                <text x="153" y="15" textAnchor="middle" fontSize="8">3m</text>
                <text x="172" y="8" fontSize="8" fill="#7A8883">DESENHO ESQUEMÁTICO · PROPORÇÕES APROXIMADAS</text>
              </g>
            </g>

            {/* Contorno estrutural externo suave e limpo */}
            <rect x="38" y="48" width="794" height="484" fill="none" stroke="#334155" strokeWidth="3.2" pointerEvents="none" />

            <g role="button" tabIndex={0} aria-label={ROOMS.suite_master.name} aria-pressed={sel === "suite_master"} onClick={() => setSel("suite_master")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("suite_master"); } }} className="cursor-pointer">
              <rect x="40" y="50" width="210" height="190" fill={sel === "suite_master" ? "#EEF6F1" : "url(#woodFloor)"} stroke={sel === "suite_master" ? "#255841" : "#334155"} strokeWidth={sel === "suite_master" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.suite_master.disciplines.includes(camada) ? 1 : 0.28} />
              {/* Caixilho técnico (dupla linha de vidro) */}
              <g pointerEvents="none">
                <line x1="85" y1="50" x2="205" y2="50" stroke="#FFFFFF" strokeWidth="5" />
                <line x1="85" y1="48.5" x2="205" y2="48.5" stroke="#0F766E" strokeWidth="1.2" />
                <line x1="85" y1="51.5" x2="205" y2="51.5" stroke="#0F766E" strokeWidth="1.2" />
              </g>
              <g fill="#FFFFFF" fillOpacity="0.65" stroke="#94A3B8" strokeWidth="0.9" pointerEvents="none">
                <rect x="52" y="92" width="90" height="84" rx="2" />
                <rect x="56" y="100" width="18" height="30" rx="2" fill="#F1F5F9" />
                <rect x="56" y="138" width="18" height="30" rx="2" fill="#F1F5F9" />
                <line x1="82" y1="92" x2="82" y2="176" strokeDasharray="3 2" />
                <rect x="52" y="66" width="20" height="18" rx="1" />
                <rect x="52" y="182" width="20" height="18" rx="1" />
                <rect x="224" y="64" width="20" height="135" fill="#F1F5F9" />
                <line x1="234" y1="64" x2="234" y2="199" strokeDasharray="4 3" />
              </g>
              <text x="155" y="136" textAnchor="middle" fontSize="10.5" fill="#0F172A" fontWeight="700" letterSpacing="0.06em" pointerEvents="none">SUÍTE MASTER</text>
              <text x="155" y="150" textAnchor="middle" fontSize="9" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("suite_master"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.banho_master.name} aria-pressed={sel === "banho_master"} onClick={() => setSel("banho_master")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("banho_master"); } }} className="cursor-pointer">
              <rect x="250" y="50" width="120" height="190" fill={sel === "banho_master" ? "#EEF6F1" : "url(#wetTile)"} stroke={sel === "banho_master" ? "#255841" : "#334155"} strokeWidth={sel === "banho_master" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.banho_master.disciplines.includes(camada) ? 1 : 0.28} />
              <g pointerEvents="none">
                <line x1="276" y1="50" x2="344" y2="50" stroke="#FFFFFF" strokeWidth="5" />
                <line x1="276" y1="48.5" x2="344" y2="48.5" stroke="#0F766E" strokeWidth="1.2" />
                <line x1="276" y1="51.5" x2="344" y2="51.5" stroke="#0F766E" strokeWidth="1.2" />
              </g>
              <g fill="none" stroke="#94A3B8" strokeWidth="0.85" pointerEvents="none">
                <rect x="255" y="55" width="110" height="58" fill="#E0F2FE" fillOpacity="0.28" strokeDasharray="3 2" />
                <line x1="255" y1="55" x2="365" y2="113" strokeOpacity="0.35" />
                <line x1="365" y1="55" x2="255" y2="113" strokeOpacity="0.35" />
                <rect x="256" y="132" width="26" height="84" fill="#FFFFFF" />
                <ellipse cx="269" cy="154" rx="7" ry="10" />
                <ellipse cx="269" cy="192" rx="7" ry="10" />
              </g>
              <text x="315" y="168" textAnchor="middle" fontSize="9.5" fill="#0F172A" fontWeight="700" letterSpacing="0.05em" pointerEvents="none">BANHO</text>
              <text x="315" y="180" textAnchor="middle" fontSize="9.5" fill="#0F172A" fontWeight="700" letterSpacing="0.05em" pointerEvents="none">MASTER</text>
              <text x="315" y="193" textAnchor="middle" fontSize="8.8" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("banho_master"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.suite_2.name} aria-pressed={sel === "suite_2"} onClick={() => setSel("suite_2")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("suite_2"); } }} className="cursor-pointer">
              <rect x="40" y="240" width="210" height="145" fill={sel === "suite_2" ? "#EEF6F1" : "url(#woodFloor)"} stroke={sel === "suite_2" ? "#255841" : "#334155"} strokeWidth={sel === "suite_2" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.suite_2.disciplines.includes(camada) ? 1 : 0.28} />
              <g pointerEvents="none">
                <line x1="40" y1="272" x2="40" y2="352" stroke="#FFFFFF" strokeWidth="5" />
                <line x1="38.5" y1="272" x2="38.5" y2="352" stroke="#0F766E" strokeWidth="1.2" />
                <line x1="41.5" y1="272" x2="41.5" y2="352" stroke="#0F766E" strokeWidth="1.2" />
              </g>
              <g fill="#FFFFFF" fillOpacity="0.65" stroke="#94A3B8" strokeWidth="0.9" pointerEvents="none">
                <rect x="54" y="252" width="115" height="24" fill="#F1F5F9" />
                <circle cx="110" cy="292" r="9.5" />
                <rect x="54" y="346" width="110" height="30" rx="2" />
              </g>
              <text x="160" y="314" textAnchor="middle" fontSize="10" fill="#0F172A" fontWeight="700" letterSpacing="0.05em" pointerEvents="none">SUÍTE 2 / OFFICE</text>
              <text x="160" y="328" textAnchor="middle" fontSize="9" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("suite_2"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.banho_2.name} aria-pressed={sel === "banho_2"} onClick={() => setSel("banho_2")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("banho_2"); } }} className="cursor-pointer">
              <rect x="250" y="240" width="120" height="145" fill={sel === "banho_2" ? "#EEF6F1" : "url(#wetTile)"} stroke={sel === "banho_2" ? "#255841" : "#334155"} strokeWidth={sel === "banho_2" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.banho_2.disciplines.includes(camada) ? 1 : 0.28} />
              <rect x="255" y="245" width="52" height="58" fill="#E0F2FE" fillOpacity="0.28" stroke="#94A3B8" strokeWidth="0.85" strokeDasharray="3 2" pointerEvents="none" />
              <rect x="316" y="248" width="46" height="22" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.85" pointerEvents="none" />
              <text x="310" y="336" textAnchor="middle" fontSize="9" fill="#0F172A" fontWeight="700" letterSpacing="0.05em" pointerEvents="none">BANHO SUÍTE 2</text>
              <text x="310" y="349" textAnchor="middle" fontSize="8.8" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("banho_2"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.suite_3.name} aria-pressed={sel === "suite_3"} onClick={() => setSel("suite_3")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("suite_3"); } }} className="cursor-pointer">
              <rect x="40" y="385" width="210" height="145" fill={sel === "suite_3" ? "#EEF6F1" : "url(#woodFloor)"} stroke={sel === "suite_3" ? "#255841" : "#334155"} strokeWidth={sel === "suite_3" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.suite_3.disciplines.includes(camada) ? 1 : 0.28} />
              <g pointerEvents="none">
                <line x1="85" y1="530" x2="195" y2="530" stroke="#FFFFFF" strokeWidth="5" />
                <line x1="85" y1="528.5" x2="195" y2="528.5" stroke="#0F766E" strokeWidth="1.2" />
                <line x1="85" y1="531.5" x2="195" y2="531.5" stroke="#0F766E" strokeWidth="1.2" />
              </g>
              <g fill="#FFFFFF" fillOpacity="0.65" stroke="#94A3B8" strokeWidth="0.9" pointerEvents="none">
                <rect x="54" y="396" width="80" height="72" rx="2" />
                <rect x="58" y="403" width="16" height="25" rx="2" fill="#F1F5F9" />
                <rect x="58" y="435" width="16" height="25" rx="2" fill="#F1F5F9" />
                <rect x="224" y="400" width="20" height="112" fill="#F1F5F9" />
              </g>
              <text x="155" y="486" textAnchor="middle" fontSize="10" fill="#0F172A" fontWeight="700" letterSpacing="0.06em" pointerEvents="none">SUÍTE 3</text>
              <text x="155" y="500" textAnchor="middle" fontSize="9" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("suite_3"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.banho_3.name} aria-pressed={sel === "banho_3"} onClick={() => setSel("banho_3")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("banho_3"); } }} className="cursor-pointer">
              <rect x="250" y="385" width="120" height="145" fill={sel === "banho_3" ? "#EEF6F1" : "url(#wetTile)"} stroke={sel === "banho_3" ? "#255841" : "#334155"} strokeWidth={sel === "banho_3" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.banho_3.disciplines.includes(camada) ? 1 : 0.28} />
              <g pointerEvents="none">
                <line x1="276" y1="530" x2="344" y2="530" stroke="#FFFFFF" strokeWidth="5" />
                <line x1="276" y1="528.5" x2="344" y2="528.5" stroke="#0F766E" strokeWidth="1.2" />
                <line x1="276" y1="531.5" x2="344" y2="531.5" stroke="#0F766E" strokeWidth="1.2" />
              </g>
              <rect x="255" y="468" width="52" height="57" fill="#E0F2FE" fillOpacity="0.28" stroke="#94A3B8" strokeWidth="0.85" strokeDasharray="3 2" pointerEvents="none" />
              <rect x="316" y="400" width="46" height="22" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.85" pointerEvents="none" />
              <text x="310" y="446" textAnchor="middle" fontSize="9" fill="#0F172A" fontWeight="700" letterSpacing="0.05em" pointerEvents="none">BANHO SUÍTE 3</text>
              <text x="310" y="459" textAnchor="middle" fontSize="8.8" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("banho_3"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.circulacao.name} aria-pressed={sel === "circulacao"} onClick={() => setSel("circulacao")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("circulacao"); } }} className="cursor-pointer">
              <rect x="370" y="50" width="75" height="380" fill={sel === "circulacao" ? "#EEF6F1" : "url(#woodFloor)"} stroke={sel === "circulacao" ? "#255841" : "#334155"} strokeWidth={sel === "circulacao" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.circulacao.disciplines.includes(camada) ? 1 : 0.28} />
              <path d="M 370,190 A 26,26 0 0 1 396,216" fill="none" stroke="#94A3B8" strokeWidth="0.9" strokeDasharray="3 2" pointerEvents="none" />
              <path d="M 370,320 A 26,26 0 0 1 396,346" fill="none" stroke="#94A3B8" strokeWidth="0.9" strokeDasharray="3 2" pointerEvents="none" />
              <text x="408" y="240" textAnchor="middle" transform="rotate(-90 408 240)" fontSize="9.5" fill="#0F172A" fontWeight="700" letterSpacing="0.06em" pointerEvents="none">CIRCULAÇÃO ÍNTIMA · {n(areaDe("circulacao"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.lavabo.name} aria-pressed={sel === "lavabo"} onClick={() => setSel("lavabo")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("lavabo"); } }} className="cursor-pointer">
              <rect x="370" y="430" width="75" height="100" fill={sel === "lavabo" ? "#EEF6F1" : "url(#wetTile)"} stroke={sel === "lavabo" ? "#255841" : "#334155"} strokeWidth={sel === "lavabo" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.lavabo.disciplines.includes(camada) ? 1 : 0.28} />
              <rect x="376" y="438" width="20" height="34" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.85" pointerEvents="none" />
              <text x="408" y="492" textAnchor="middle" fontSize="9" fill="#0F172A" fontWeight="700" letterSpacing="0.05em" pointerEvents="none">LAVABO</text>
              <text x="408" y="504" textAnchor="middle" fontSize="8.5" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("lavabo"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.sala.name} aria-pressed={sel === "sala"} onClick={() => setSel("sala")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("sala"); } }} className="cursor-pointer">
              <rect x="445" y="50" width="385" height="335" fill={sel === "sala" ? "#F1F7F4" : "#FFFFFF"} stroke={sel === "sala" ? "#255841" : "#334155"} strokeWidth={sel === "sala" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.sala.disciplines.includes(camada) ? 1 : 0.28} />
              {/* Pele de vidro panorâmica — representação CAD de fachada cortina */}
              <g pointerEvents="none">
                <line x1="830" y1="50" x2="830" y2="385" stroke="#FFFFFF" strokeWidth="6" />
                <line x1="828" y1="50" x2="828" y2="385" stroke="#0F766E" strokeWidth="1.4" />
                <line x1="832" y1="50" x2="832" y2="385" stroke="#0F766E" strokeWidth="1.4" />
              </g>
              <g fill="#FFFFFF" fillOpacity="0.7" stroke="#94A3B8" strokeWidth="0.9" pointerEvents="none">
                <rect x="451" y="96" width="20" height="132" fill="#F1F5F9" />
                <rect x="457" y="120" width="5" height="84" fill="#1E293B" stroke="none" />
                <rect x="520" y="90" width="168" height="145" fill="none" stroke="#CBD5E1" strokeDasharray="4 3" />
                <rect x="548" y="138" width="54" height="48" rx="2" fill="#F8FAFC" />
                {/* Sofá CAD com modulação */}
                <rect x="646" y="100" width="42" height="126" rx="2" fill="#F8FAFC" />
                <line x1="655" y1="100" x2="655" y2="226" strokeOpacity="0.5" />
                <line x1="646" y1="142" x2="688" y2="142" strokeOpacity="0.45" />
                <line x1="646" y1="184" x2="688" y2="184" strokeOpacity="0.45" />
                {/* Mesa de jantar + cadeiras CAD */}
                <rect x="560" y="294" width="165" height="62" rx="2" fill="#F8FAFC" />
                {[578, 616, 654, 692].map((cx) => (
                  <g key={cx}>
                    <rect x={cx - 10} y="284" width="20" height="8" rx="1.5" fill="#F1F5F9" />
                    <rect x={cx - 10} y="358" width="20" height="8" rx="1.5" fill="#F1F5F9" />
                  </g>
                ))}
              </g>
              <text x="635" y="262" textAnchor="middle" fontSize="11.5" fill="#0F172A" fontWeight="700" letterSpacing="0.06em" pointerEvents="none">SALA INTEGRADA (ESTAR + JANTAR)</text>
              <text x="635" y="276" textAnchor="middle" fontSize="9.5" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("sala"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.lavanderia.name} aria-pressed={sel === "lavanderia"} onClick={() => setSel("lavanderia")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("lavanderia"); } }} className="cursor-pointer">
              <rect x="445" y="385" width="150" height="145" fill={sel === "lavanderia" ? "#EEF6F1" : "url(#wetTile)"} stroke={sel === "lavanderia" ? "#255841" : "#334155"} strokeWidth={sel === "lavanderia" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.lavanderia.disciplines.includes(camada) ? 1 : 0.28} />
              <g pointerEvents="none">
                <line x1="475" y1="530" x2="565" y2="530" stroke="#FFFFFF" strokeWidth="5" />
                <line x1="475" y1="528.5" x2="565" y2="528.5" stroke="#0F766E" strokeWidth="1.2" />
                <line x1="475" y1="531.5" x2="565" y2="531.5" stroke="#0F766E" strokeWidth="1.2" />
              </g>
              <rect x="455" y="486" width="52" height="34" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="0.85" pointerEvents="none" />
              <rect x="515" y="486" width="58" height="34" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.85" pointerEvents="none" />
              <text x="520" y="444" textAnchor="middle" fontSize="10" fill="#0F172A" fontWeight="700" letterSpacing="0.06em" pointerEvents="none">LAVANDERIA</text>
              <text x="520" y="458" textAnchor="middle" fontSize="9" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("lavanderia"), 2)} m²</text>
            </g>
            <g role="button" tabIndex={0} aria-label={ROOMS.cozinha.name} aria-pressed={sel === "cozinha"} onClick={() => setSel("cozinha")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel("cozinha"); } }} className="cursor-pointer">
              <rect x="595" y="385" width="235" height="145" fill={sel === "cozinha" ? "#EEF6F1" : "url(#wetTile)"} stroke={sel === "cozinha" ? "#255841" : "#334155"} strokeWidth={sel === "cozinha" ? 3 : 1.6} opacity={camada === "overview" || ROOMS.cozinha.disciplines.includes(camada) ? 1 : 0.28} />
              <g pointerEvents="none">
                <line x1="830" y1="385" x2="830" y2="530" stroke="#FFFFFF" strokeWidth="6" />
                <line x1="828" y1="385" x2="828" y2="530" stroke="#0F766E" strokeWidth="1.4" />
                <line x1="832" y1="385" x2="832" y2="530" stroke="#0F766E" strokeWidth="1.4" />
              </g>
              <g fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.85" pointerEvents="none">
                <rect x="608" y="492" width="208" height="28" />
                <rect x="688" y="497" width="34" height="18" rx="1.5" fill="#1E293B" stroke="none" />
                <circle cx="696" cy="503" r="2.2" fill="none" stroke="#94A3B8" strokeWidth="0.7" />
                <circle cx="714" cy="503" r="2.2" fill="none" stroke="#94A3B8" strokeWidth="0.7" />
                <circle cx="696" cy="510" r="2.2" fill="none" stroke="#94A3B8" strokeWidth="0.7" />
                <circle cx="714" cy="510" r="2.2" fill="none" stroke="#94A3B8" strokeWidth="0.7" />
                <rect x="632" y="398" width="150" height="30" rx="2" fill="#F1F5F9" />
              </g>
              <text x="712" y="458" textAnchor="middle" fontSize="10.5" fill="#0F172A" fontWeight="700" letterSpacing="0.06em" pointerEvents="none">COZINHA INTEGRADA</text>
              <text x="712" y="472" textAnchor="middle" fontSize="9" fill="#64748B" fontFamily="monospace" pointerEvents="none">{n(areaDe("cozinha"), 2)} m²</text>
            </g>
          
                </svg>
                {[5, 10, 15, 20].map((z) => (
                  <svg key={z} viewBox="0 0 920 580" aria-hidden="true" className={`${planta} pointer-events-none absolute inset-0`} style={{ ...camada3d(z), opacity: tresD ? 1 : 0 }}>
                    {PAREDES.map(([x, y, w, h]) => (
                      <rect
                        key={`${x}-${y}`}
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        fill="none"
                        stroke={z === 20 ? "#1E293B" : "#64748B"}
                        strokeOpacity={z === 20 ? 0.92 : 0.42}
                        strokeWidth={z === 20 ? 2.1 : 2.6}
                      />
                    ))}
                  </svg>
                ))}
                <svg viewBox="0 0 920 580" aria-hidden="true" className={`${planta} pointer-events-none absolute inset-0`} style={camada3d(24)}>
                  <g transform="translate(876, 76)" fontFamily="monospace" fontWeight="700" textAnchor="middle">
                    <circle r="26" fill={semNorte ? "#FFF7ED" : "#FFFFFF"} stroke={semNorte ? A : "#255841"} strokeWidth="1.5" strokeDasharray={semNorte ? "4 3" : undefined} />
                    {fachada === null ? <><text y="-1" fontSize="12" fill={A}>N?</text><text y="11" fontSize="7" fill={A}>AUSENTE</text></> : (
                      // Rumo da direita da planta = fachada; logo o Norte fica a (90° − fachada) do topo.
                      <g transform={`rotate(${90 - fachada})`}>
                        <polygon points="0,-12 5,5 0,1.5 -5,5" fill="#255841" />
                        <text y="-15" fontSize="10" fill="#255841">N</text>
                      </g>
                    )}
                  </g>
                  {!semNorte && <line x1="834" y1="50" x2="834" y2="530" stroke="#255841" strokeWidth="2.5" strokeDasharray="6 3" />}
                  <text x="858" y="315" textAnchor="middle" transform="rotate(90 858 315)" fill={semNorte ? A : "#255841"} fontSize="9.5" fontFamily="monospace" fontWeight="700" letterSpacing="0.08em">{semNorte ? "PELE DE VIDRO · ORIENTAÇÃO NÃO INFORMADA" : `FACHADA ${textoFachada.toUpperCase()}`}</text>
                  {camada === "thermal" && <rect x="255" y="120" width="110" height="110" fill={base ? W : T} opacity="0.16" rx="2" />}
                  {PINS[camada][cenario].map(([x, y, original, cor, pulsa]) => {
                    const texto = !semNorte && /Norte Ausente/.test(original) ? original.replace(/(RFI #01: )?Norte Ausente/, textoFachada) : original.replace("Oeste 270°", textoFachada || "Oeste 270°");
                    const w = Math.max(96, texto.length * 5.8 + 24);
                    return (
                      <g key={texto} transform={`translate(${x}, ${y})`}>
                        <rect
                          x={-w / 2}
                          y="-10.5"
                          width={w}
                          height="21"
                          rx="6"
                          fill="#FFFFFF"
                          fillOpacity="0.96"
                          stroke={cor}
                          strokeWidth={pulsa ? "1.5" : "1.1"}
                        />
                        <circle cx={-w / 2 + 9} cy="0" r="3.2" fill={cor} />
                        <text x="5" y="3.2" textAnchor="middle" fill="#18221F" fontSize="8.8" fontFamily="monospace" fontWeight="700">
                          {texto}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-t border-[#E2EAE3] bg-[#F7FAF8] px-4 py-2.5 text-xs text-[#52605B]">
            <span>{PINS[camada].legenda}</span><span className="font-mono text-[#7A8883]">{PINS[camada].refs}</span>
          </div>
        </div>

        <aside className={`${CARTAO} min-w-0 space-y-3 p-4 lg:col-span-4`}>
          <div className="flex items-start justify-between gap-2 border-b border-[#E2EAE3] pb-3">
            <div><span className={`${ROTULO} text-[#3A7D5E]`}>Inspetor Técnico</span><h4 className="text-display mt-0.5 text-lg font-bold text-[#18221F]">{sala.name}</h4></div>
            <div className="shrink-0 text-right font-mono"><div className="text-sm font-bold text-[#18221F]">{n(areaDe(sel), 2)} m²</div><span className={`mt-1 inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${selo}`}>{base ? "Alerta no Base" : "Otimizado"}</span></div>
          </div>
          <div className="rounded-xl border border-amber-200/90 border-l-4 border-l-amber-500 bg-amber-50/70 p-3 text-xs leading-relaxed"><strong className="text-amber-900">Diagnóstico — Projeto Base (R00)</strong><p className="mt-1 text-[#2E3532]">{sala.base}</p></div>
          <details className="rounded-xl border border-[#DCE4DF] bg-white p-3">
            <summary className="cursor-pointer text-xs font-bold text-[#255841]">Ver proposta e impacto</summary>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed">
              <div className="rounded-xl border border-[#3A7D5E]/25 border-l-4 border-l-[#255841] bg-[#EBF3EE]/70 p-3"><strong className="text-[#255841]">Solução — Proposta Wellness</strong><p className="mt-1 text-[#18221F]">{sala.proposed}</p></div>
              <div className="rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] p-3"><strong className="text-[#18221F]">Impacto & Métricas</strong><p className="mt-1 text-[#52605B]">{sala.metrics}</p></div>
            </div>
          </details>

          <details className="rounded-xl border border-[#DCE4DF] bg-[#F7FAF8]/60 p-3">
            <summary className="cursor-pointer text-xs font-bold text-[#255841] flex items-center justify-between">
              <span>Editar especificações térmicas deste ambiente</span>
              <span className="font-mono text-[10px] font-semibold text-[#52605B]">{n(carga.cargaSensibleTotalW)} W</span>
            </summary>
            <div key={`${sel}-${editado}`} className="mt-3 space-y-3 text-xs">
              {ambienteEditado(sel) && <p className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-[11px] text-amber-900">Valores alterados — os cards de texto acima mantêm a descrição do exemplo original.</p>}
              <div className="grid grid-cols-3 gap-2">
                <Campo t="Compr. (m)" v={premissa.comprimentoM} min={1} max={30} onChange={(v) => editar({ comprimentoM: v })} />
                <Campo t="Largura (m)" v={premissa.larguraM} min={1} max={30} onChange={(v) => editar({ larguraM: v })} />
                <Campo t="Pé-direito (m)" v={premissa.peDireitoM} min={2.2} max={10} onChange={(v) => editar({ peDireitoM: v })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Lista t="Uso" v={premissa.tipo} onChange={(v) => editar({ tipo: v })} opcoes={Object.entries(TIPOS_COMODO).map(([k, i]) => [k as TipoComodoKey, i.nome])} />
                <Lista t="Parede externa" v={premissa.envoltoria} onChange={(v) => editar({ envoltoria: v })} opcoes={[["concreto", "Concreto"], ["ceramica", "Bloco cerâmico"], ["termica", "Com isolamento"]]} />
                <Lista t="Cor externa" v={premissa.cor} onChange={(v) => editar({ cor: v })} opcoes={[["branca", "Clara"], ["terracota", "Intermediária"], ["grafite", "Escura"]]} />
                <Lista t="Tipo de vidro" v={premissa.vidro} onChange={(v) => editar({ vidro: v })} opcoes={[["comum", "Comum"], ["controle", "Controle solar"], ["lowE", "Duplo Low-E"]]} />
              </div>
              <div className="rounded-lg border border-[#DCE4DF] bg-white p-2 text-center font-mono font-bold text-[#255841]">{n(carga.cargaSensibleTotalW)} W · {n(carga.densidadeCargaWm2)} W/m²</div>
              {!base && (
                <p className="text-[11px] text-[#52605B]">
                  {diferencaPct !== 0
                    ? `Projeto base: ${n(cargaBaseW)} W. A proposta ${diferencaPct > 0 ? "reduz" : "aumenta"} ${Math.abs(diferencaPct)}% com a troca do vidro.`
                    : "Neste ambiente a proposta melhora outros pontos e não muda a carga térmica."}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2"><Dado t="Capacidade" v={`${n(carga.capacidadeTermicaBtuH)} BTU/h`} /><Dado t="Consumo mensal" v={`${n(carga.consumoMensalEstimadoKwh)} kWh`} /></div>
              <label className="block">Horário: {n(Math.floor(hora))}h{hora % 1 ? "30" : ""}<input type="range" min="6" max="18" step="0.5" value={hora} onChange={(e) => onChangeHora(Number(e.currentTarget.value))} className="w-full accent-[#255841]" /></label>
              <Grupo rotulo="Clima" valor={clima} onChange={onChangeClima} opcoes={[["amena", "Dia ameno"], ["quente", "Dia quente"]]} />
              <label className="block">Orientação deste ambiente: {direcao(azimuteSala)} · {azimuteSala}°{semNorte && " (suposta no cálculo)"}<input type="range" min="0" max="359" value={azimuteSala} onChange={(e) => editar({ azimute: girar(Number(e.currentTarget.value) - giro) })} className="w-full accent-[#255841]" /></label>
              <label className="block">Vidro na fachada: {premissa.percentualVidro}%<input type="range" min="0" max="80" value={premissa.percentualVidro} onChange={(e) => editar({ percentualVidro: Number(e.currentTarget.value) })} className="w-full accent-[#255841]" /></label>
              <label className="block">Proteção solar externa: {premissa.brise}%<input type="range" min="0" max="90" step="5" value={premissa.brise} onChange={(e) => editar({ brise: Number(e.currentTarget.value) })} className="w-full accent-[#255841]" /></label>
              <p className="text-[10.5px] text-[#7A8883]">Modelo educativo simplificado para comparação de cenários. O sol é um valor arredondado de céu limpo, que muda com o mês e a cidade.</p>
            </div>
          </details>

          <div className="hidden border-t border-[#E2EAE3] pt-3 lg:block">
            <div className={`${ROTULO} mb-2 text-[#7A8883]`}>Ambientes (11)</div>
            <div className="flex flex-wrap gap-1.5">
              {IDS.map((id) => <button key={id} type="button" aria-pressed={sel === id} onClick={() => setSel(id)} className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${sel === id ? "border-[#255841] bg-[#255841] text-white shadow-2xs" : "border-[#DCE4DF] bg-[#F7FAF8] text-[#52605B] hover:border-[#3A7D5E]/40 hover:text-[#18221F]"}`}>{ROOMS[id].name.split(" (")[0]}</button>)}
            </div>
          </div>
        </aside>
      </div>

      <details className="rounded-2xl border border-[#DCE4DF] bg-white p-3.5 sm:p-4">
        <summary className="cursor-pointer text-sm font-bold text-[#255841]">Simuladores complementares <span className="font-normal text-[#52605B]">· materiais e iluminação</span></summary>
        <p className="mt-1 text-xs text-[#52605B]">Abra apenas se quiser explorar esses cálculos em mais detalhe.</p>
        <div className="mt-3 grid gap-3.5 xl:grid-cols-2">
        <div className={`${CARTAO} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className={`${ROTULO} text-amber-700`}>Simulador 1 · Fachada envidraçada ({textoFachada || "orientação não informada"})</span>
              <h4 className="text-display mt-0.5 text-base font-bold text-[#18221F]">{n(sim.areaVidro, 1)} m² de vidro · I = {n(sim.radiacao)} W/m² · ΔT = {n(sim.deltaT)} K</h4>
            </div>
            {reducaoVidroPct > 0 && (
              <span className="rounded-full border border-[#3A7D5E]/30 bg-[#EBF3EE] px-2.5 py-1 font-mono text-[10.5px] font-bold text-[#255841]">
                −{reducaoVidroPct}% vs. incolor
              </span>
            )}
          </div>
          <div key={`v-${simEditado}`} className="mt-3 grid grid-cols-3 gap-2">
            <Campo t="Área de vidro (m²)" v={sim.areaVidro} min={1} max={200} passo={0.5} onChange={mudarSim("areaVidro")} />
            <Campo t="Radiação (W/m²)" v={sim.radiacao} min={0} max={1200} passo={10} onChange={mudarSim("radiacao")} />
            <Campo t="ΔT (K)" v={sim.deltaT} min={0} max={30} passo={1} onChange={mudarSim("deltaT")} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(GLASS_DATA) as (keyof typeof GLASS_DATA)[]).map((k) => (
              <button key={k} type="button" aria-pressed={vidro === k} onClick={() => setVidro(k)} className={`rounded-xl border-2 p-2.5 text-left text-xs transition-all cursor-pointer ${vidro === k ? "border-[#255841] bg-[#EBF3EE] shadow-2xs" : "border-[#E2EAE3] bg-[#F7FAF8] hover:border-[#3A7D5E]/40"}`}>
                <span className="block font-bold text-[#18221F]">{GLASS_DATA[k].name}</span><span className="font-mono text-[10px] text-[#52605B]">FS {n(GLASS_DATA[k].fs, 2)} · U {n(GLASS_DATA[k].u, 1)}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Dado t="q_sol (W/m²)" v={n(qSol, 1)} cor="text-amber-700" /><Dado t="q_cond (W/m²)" v={n(qCond, 1)} cor="text-sky-700" /><Dado t="q_total (W/m²)" v={n(qSol + qCond, 1)} /><Dado t={`Potência (${n(sim.areaVidro, 1)} m²)`} v={`${n(qAtualTotal)} W`} cor="text-[#255841]" /><Dado t="LSG (TL/FS)" v={n(g.tl / g.fs, 2)} cor="text-[#255841]" />
          </div>
          <p className="mt-3 rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] p-3 text-xs leading-relaxed text-[#2E3532]"><strong className="text-[#18221F]">{g.name}:</strong> {simEditado ? `Com os seus valores, o ganho total é de ${n(qAtualTotal)} W.` : g.verdict}</p>
        </div>

        <div className={`${CARTAO} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className={`${ROTULO} text-[#3A7D5E]`}>Simulador 2 · Eficiência luminosa</span>
              <h4 className="text-display mt-0.5 text-base font-bold text-[#18221F]">Sala Integrada ({n(areaDe("sala"), 2)} m² · {sim.spotsSala} spots × {n(sim.lumens)} lm)</h4>
            </div>
            <span className="rounded-full border border-[#3A7D5E]/30 bg-[#EBF3EE] px-2.5 py-1 font-mono text-[10.5px] font-bold text-[#255841]">
              {reducao >= 0.5 ? `−${n(Math.abs(reducao))}%` : reducao <= -0.5 ? `+${n(Math.abs(reducao))}%` : "0%"} nos spots
            </span>
          </div>
          <div key={`l-${simEditado}`} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Campo t="Spots na sala" v={sim.spotsSala} min={1} max={200} passo={1} onChange={mudarSim("spotsSala")} />
            <Campo t="Spots no total" v={sim.spotsTotal} min={1} max={500} passo={1} onChange={mudarSim("spotsTotal")} />
            <Campo t="Lúmens por spot" v={sim.lumens} min={100} max={3000} passo={10} onChange={mudarSim("lumens")} />
            <Campo t="Watts por spot (base)" v={sim.wattsBase} min={1} max={60} passo={0.5} onChange={mudarSim("wattsBase")} />
            <Campo t="Linear base (W)" v={sim.linearBase} min={0} max={2000} passo={1} onChange={mudarSim("linearBase")} />
            <Campo t="Linear eficiente (W)" v={sim.linearEff} min={0} max={2000} passo={1} onChange={mudarSim("linearEff")} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#18221F]">Perfil linear 9 m (teto)</span>
            <Grupo rotulo="Perfil linear" valor={linear} onChange={setLinear} opcoes={[["base", `Base (${n(sim.linearBase)} W)`], ["eff", `Eficiente (${n(sim.linearEff)} W)`]]} />
          </div>
          <label className="mt-3 block font-mono text-[11px] text-[#52605B]">Eficácia dos spots: <strong className="text-[#255841]">{n(eficacia, 1)} lm/W</strong>
            <input type="range" min="48" max="115" step="0.5" value={eficacia} onChange={(e) => setEficacia(Number(e.currentTarget.value))} className="w-full accent-[#255841]" />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Dado t="Watts / spot" v={`${n(spotW, 1)} W`} /><Dado t={`Total ${sim.spotsSala} spots`} v={`${n(spotsW)} W`} cor="text-[#255841]" /><Dado t="DPI da sala" v={`${n(totalW / areaDe("sala"), 2)} W/m²`} cor="text-[#255841]" /><Dado t="Redução spots" v={`${reducao >= 0.5 ? "-" : reducao <= -0.5 ? "+" : ""}${n(Math.abs(reducao))}%`} cor="text-[#255841]" />
          </div>
          <p className="mt-3 rounded-xl border border-[#3A7D5E]/25 bg-[#EBF3EE] p-2.5 text-center font-mono text-xs font-semibold text-[#255841]">Total teto Sala: {n(totalW)} W · Referência base: {n(spotsBaseW)} W nos {sim.spotsSala} spots</p>
        </div>
        </div>
      </details>

      <p className="text-center text-[11px] text-[#7A8883]"><strong>EcomindsX · Estudo Demonstrativo</strong> · Planta fictícia para aprendizado interativo; não substitui projeto executivo nem medição local.</p>

      {rfi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 backdrop-blur-xs p-4" onClick={() => setRfi(false)}>
          <div role="dialog" aria-modal="true" aria-label="RFI e checklist de auditoria" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && setRfi(false)} className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2EAE3] bg-[#F7FAF8] px-5 py-4">
              <div>
                <span className={`${ROTULO} text-[#3A7D5E]`}>Auditoria Pré-Obra · Apt. 1402</span>
                <h4 className="text-display text-lg font-bold text-[#18221F]">RFI & Checklist Técnico (7 itens)</h4>
              </div>
              <button type="button" autoFocus aria-label="Fechar" onClick={() => setRfi(false)} className="h-8 w-8 rounded-lg font-bold text-[#52605B] hover:bg-[#E2EAE3] cursor-pointer">✕</button>
            </div>
            <div className="space-y-2.5 overflow-y-auto p-5">
              {RFI_ITEMS.map((item) => (
                <div key={item.id} className={`flex flex-col gap-2 rounded-xl border p-3.5 sm:flex-row sm:justify-between ${base ? "border-amber-200 bg-amber-50/70" : "border-[#3A7D5E]/25 bg-[#EBF3EE]/70"}`}>
                  <div><div className="text-sm font-bold text-[#18221F]"><span className="mr-1.5 font-mono text-xs">{item.id}</span>{item.title}</div><p className="mt-1 text-xs leading-relaxed text-[#52605B]">{base ? item.baseDesc : item.propDesc}</p></div>
                  <span className={`shrink-0 self-start rounded-full px-2.5 py-1 font-mono text-[10px] font-bold text-white ${base ? "bg-amber-700" : "bg-[#255841]"}`}>{base ? "PENDENTE" : "ENDEREÇADO"}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

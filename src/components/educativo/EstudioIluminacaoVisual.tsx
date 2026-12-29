import {
  AREA_ESTUDO_LIVING_M2,
  calcCustoAnualRs,
  IMAGENS_LIVING,
  POTENCIA_LIVING_W,
} from "@/data/estudoLiving";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  Info,
  Layers,
  Lightbulb,
  Maximize2,
  Moon,
  Palette,
  Sparkles,
  Sun,
  X,
  Zap,
  ZoomIn,
} from "lucide-react";

type EstrategiaLuzId = "spots" | "plafon" | "camadas";
type AmbienteLuzId = "living" | "office";
type IrcNivel = 70 | 80 | 97;
type FocoMobileId = "inteira" | "sofa" | "centro" | "tv";

interface EstrategiaTexto {
  ordem: string;
  titulo: string;
  tituloCurto: string;
  subtitulo: string;
  tagStatus: string;
  tagClasse: string;
  luminarias: string;
  resumoHumano: string;
  explicacaoFisica: string;
  legendasMapa: string[];
}

interface EstrategiaMetrica {
  potenciaW: number;
  densidadeWm2: number;
  eficaciaRefLmW: number;
  ufEstimado: number;
  luxUteisMedios: number;
  uniformidade: string;
  /** Ofuscamento qualitativo: UGR exige fotometria e não se aplica bem a uma sala de 16 m². */
  ofuscamento: "baixo" | "moderado" | "alto";
  notaOfuscamento: string;
  custoAnualRs: number;
}

const MF_ESTUDO = 0.8;

function calcLuxMedio(potenciaW: number, lmW: number, uf: number): number {
  return Math.round((potenciaW * lmW * uf * MF_ESTUDO) / AREA_ESTUDO_LIVING_M2);
}

// UF típicos (Método dos Lúmens) para K ≈ 1,0 (4 × 4 m, pé-direito 2,7 m, plano 0,75 m) e
// refletâncias 0,7 / 0,5 / 0,2: luz direta concentrada aproveita mais lúmens no plano horizontal;
// luz indireta (sanca) e lavagem vertical aproveitam bem menos — o ganho das camadas está nas
// superfícies verticais e no teto iluminados, não no lux sobre o plano.
const METRICAS_LIVING: Record<EstrategiaLuzId, EstrategiaMetrica> = {
  spots: {
    potenciaW: POTENCIA_LIVING_W.spots,
    densidadeWm2: POTENCIA_LIVING_W.spots / AREA_ESTUDO_LIVING_M2,
    eficaciaRefLmW: 65,
    ufEstimado: 0.6,
    luxUteisMedios: calcLuxMedio(90, 65, 0.6), // ~176 lux
    uniformidade: "Baixa (poças + sombra)",
    ofuscamento: "moderado",
    notaOfuscamento: "Pontos muito brilhantes no campo de visão se o LED não for recuado",
    custoAnualRs: calcCustoAnualRs(90), // ~R$ 151/ano
  },
  plafon: {
    potenciaW: POTENCIA_LIVING_W.plafon,
    densidadeWm2: POTENCIA_LIVING_W.plafon / AREA_ESTUDO_LIVING_M2,
    eficaciaRefLmW: 92,
    ufEstimado: 0.55,
    luxUteisMedios: calcLuxMedio(72, 92, 0.55), // ~182 lux
    uniformidade: "Média (difusa, sem relevo)",
    ofuscamento: "moderado",
    notaOfuscamento: "Grande área brilhante no teto e reflexo na tela da TV",
    custoAnualRs: calcCustoAnualRs(72), // ~R$ 121/ano
  },
  camadas: {
    potenciaW: POTENCIA_LIVING_W.camadas,
    densidadeWm2: POTENCIA_LIVING_W.camadas / AREA_ESTUDO_LIVING_M2,
    eficaciaRefLmW: 110,
    // média ponderada: sanca 26 W (UF ~0,25) + lavagem TV/rack 20 W (~0,30) + leitura 10 W (~0,60)
    ufEstimado: 0.32,
    luxUteisMedios: calcLuxMedio(56, 110, 0.32), // ~99 lux no plano + reforço local na leitura
    uniformidade: "Boa (forro + planos verticais)",
    ofuscamento: "baixo",
    notaOfuscamento: "Fontes escondidas na sanca e no rack; sem reflexo direto na TV",
    custoAnualRs: calcCustoAnualRs(56), // ~R$ 94/ano
  },
};

const MAX_LUX_LIVING = Math.max(
  METRICAS_LIVING.spots.luxUteisMedios,
  METRICAS_LIVING.plafon.luxUteisMedios,
  METRICAS_LIVING.camadas.luxUteisMedios,
);

const TEXTOS_POR_AMBIENTE: Record<AmbienteLuzId, Record<EstrategiaLuzId, EstrategiaTexto>> = {
  living: {
    spots: {
      ordem: "01",
      titulo: "Só Spots no teto",
      tituloCurto: "9 Spots",
      subtitulo: "Mais Watts · efeito caverna",
      tagStatus: "90 W · Efeito caverna & ofuscamento",
      tagClasse: "border-rose-200/90 bg-white/86 text-rose-800",
      luminarias: "9 spots embutidos de 10 W (grade 3×3 · facho 30° = 90 W)",
      resumoHumano:
        "Mesmo com 9 spots ligados (90 W), o teto e o alto das paredes ficam escuros (efeito caverna), surgem círculos marcados no piso, conchas de luz nas paredes próximas e sombras mais duras sob os móveis.",
      explicacaoFisica:
        "Spots diretos com facho estreito (30°) concentram a luz para baixo e deixam o forro e o topo das paredes em penumbra. A sensação de claridade depende bastante da luz refletida nas superfícies verticais. Reflexos na TV ocorrem apenas quando a luminária cai no ângulo espelhado do observador.",
      legendasMapa: [
        "Facho 30°",
        "Teto escuro",
        "Concha na parede",
        "Poça no piso",
        "9 spots · 90 W",
      ],
    },
    plafon: {
      ordem: "02",
      titulo: "2 painéis embutidos",
      tituloCurto: "2 Painéis",
      subtitulo: "Luz plana & reflexo na TV",
      tagStatus: "72 W · Luz plana & reflexo na TV",
      tagClasse: "border-amber-200/90 bg-white/86 text-amber-900",
      luminarias: "2 painéis LED embutidos de 36 W em profundidade no eixo (120° = 72 W)",
      resumoHumano:
        "Os dois painéis de 36 W rentes ao teto clareiam de modo uniforme com menos potência que os 9 spots, mas deixam a sala plana e sem profundidade, além de gerar reflexo difuso visível no terço superior da TV e nas esquadrias de vidro.",
      explicacaoFisica:
        "Luminárias difusas de abertura ampla (120°) espalham luz por igual sem ângulo de corte nem hierarquia entre planos. Como o painel frontal fica no ângulo espelhado entre o sofá e a tela, a luz aparece como uma faixa clara no topo da TV.",
      legendasMapa: [
        "Abertura 120°",
        "Reflexo difuso na TV",
        "Luz plana sem relevo",
        "2 painéis · 72 W",
      ],
    },
    camadas: {
      ordem: "03",
      titulo: "Iluminação em camadas",
      tituloCurto: "Camadas",
      subtitulo: "−38% Watts · mais conforto",
      tagStatus: "56 W · Inspirado em critérios WELL",
      tagClasse: "border-[#3A7D5E]/30 bg-white/86 text-[#255841]",
      luminarias:
        "Cortineiro em L 26 W (~6,5 m × 4,0 W/m) + 3 trechos painel TV/rack 20 W (~6,6 m × ~3,0 W/m, baixa potência ou dimerizados) + leitura 10 W",
      resumoHumano:
        "Com menos potência que os 9 spots, o espaço ganha profundidade e conforto: luz indireta no cortineiro, linear no travertino e sob o rack, e apoio de leitura ao lado do sofá — valorizando texturas sem jogar reflexo direto na tela da TV.",
      explicacaoFisica:
        "A combinação de luz indireta, lavagem vertical e foco local aproveita a refletância do teto e das paredes claras. Como a sanca e as fitas da TV não ficam no ângulo espelhado do sofá para a tela, não há reflexo direto visível nesta cena. Nota: se os ~13,1 m de fita usarem 4,8 W/m a 100% (sem dimerização), a potência sobe para ~73 W.",
      legendasMapa: [
        "Cortineiro indireto",
        "Painel TV + rack",
        "Apoio leitura",
        "TV sem reflexo direto",
        "56 W",
      ],
    },
  },
  office: {
    spots: {
      ordem: "01",
      titulo: "12 spots quadrados",
      tituloCurto: "12 Spots",
      subtitulo: "Grade 5+5+2 · cena base",
      tagStatus: "Ofuscamento visual · ilustrativo",
      tagClasse: "border-rose-200/90 bg-white/86 text-rose-800",
      luminarias:
        "12 spots embutidos quadrados (arranjo assimétrico 5 + 5 + 2 · dados W não cadastrados)",
      resumoHumano:
        "Cenário ilustrativo com 12 spots quadrados em distribuição irregular na última fileira e brilho acentuado incidindo sobre a tela do monitor (o efeito visual de reflexo nesta foto é exagerado para fins didáticos).",
      explicacaoFisica:
        "Em telas verticais brilhantes, luminárias pontuais acima e atrás da posição do usuário tendem a formar pontos de ofuscamento refletido. A cena abre com 6500K e IRC 80, como no estudo de caso 04. A potência por spot e o arquivo fotométrico deste escritório não estão cadastrados.",
      legendasMapa: ["12 spots (5+5+2)", "Brilho acentuado na tela (ilustrativo)"],
    },
    plafon: {
      ordem: "02",
      titulo: "2 painéis embutidos",
      tituloCurto: "2 Painéis",
      subtitulo: "Eixo vertical · luz difusa",
      tagStatus: "Luz plana · reflexo nos vidros",
      tagClasse: "border-amber-200/90 bg-white/86 text-amber-900",
      luminarias:
        "2 painéis LED retangulares embutidos alinhados em profundidade (dados W não cadastrados)",
      resumoHumano:
        "Dois painéis largos embutidos geram luz uniforme e aparência mais institucional, com reflexo bem visível nas esquadrias e nos armários brilhantes. Embora esta imagem não mostre clarão no monitor, o painel frontal pode refletir na tela em ângulos específicos.",
      explicacaoFisica:
        "Grandes superfícies emissoras difusas reduzem sombras e hierarquia visual. Quando posicionadas próximas ao ângulo espelhado entre o observador e superfícies reflexivas (vidros, laca ou monitores brilhantes), produzem faixas claras contínuas.",
      legendasMapa: ["2 painéis em profundidade", "Reflexo nos vidros e armário"],
    },
    camadas: {
      ordem: "03",
      titulo: "Camadas + tarefa",
      tituloCurto: "Camadas",
      subtitulo: "Cortineiro + linear + mesa",
      tagStatus: "Inspirado em critérios WELL · ilustrativo",
      tagClasse: "border-[#3A7D5E]/30 bg-white/86 text-[#255841]",
      luminarias:
        "Cortineiro em L + perfil linear central + luminária articulada de mesa (dados W não cadastrados)",
      resumoHumano:
        "A luz indireta no cortineiro reduz o contraste com as janelas à noite, o perfil linear ilumina o plano da mesa fora do ângulo direto de reflexão da tela e a luminária articulada reforça o foco de tarefa.",
      explicacaoFisica:
        "Nota de continuidade das imagens: nesta foto do escritório, além da iluminação, o ar-condicionado split é substituído por grelha linear no forro e surgem vasos de plantas e luminária de mesa. Os cálculos numéricos ficam restritos ao Living de 16 m².",
      legendasMapa: ["Cortineiro em L", "Perfil linear sobre a mesa", "Luminária de tarefa"],
    },
  },
};

const ATALHOS_KELVIN = [
  { k: 2200, label: "2200K", fase: "Pré-sono", cor: "#FF9B3D" },
  { k: 2700, label: "2700K", fase: "Aconchego", cor: "#FFB86C" },
  { k: 3000, label: "3000K", fase: "Uso geral", cor: "#FFD39E" },
  { k: 4000, label: "4000K", fase: "Foco diurno", cor: "#FFF1DC" },
  { k: 6500, label: "6500K", fase: "Branco frio", cor: "#CBE0FF" },
] as const;

const AMBIENTES_LUZ: Record<
  AmbienteLuzId,
  {
    label: string;
    labelCurto: string;
    imagens: Record<EstrategiaLuzId, string>;
    alt: string;
    descricaoBase: string;
  }
> = {
  living: {
    label: "Living à Noite · 21h",
    labelCurto: "Living",
    imagens: IMAGENS_LIVING,
    alt: "Estudo de caso ilustrativo: living à noite comparando 9 spots (30°), 2 painéis embutidos de 36 W e iluminação em camadas",
    descricaoBase:
      "Compare em um estudo ilustrativo de 16 m² 9 spots focais (90 W), 2 painéis embutidos (72 W) e iluminação em camadas (56 W, dimerizada).",
  },
  office: {
    label: "Home Office (Entardecer)",
    labelCurto: "Office",
    imagens: {
      spots: "/images/educativo/office-ar-luz-base.webp",
      plafon: "/images/educativo/office-luz-plafon.webp",
      camadas: "/images/educativo/office-ar-luz-solucao.webp",
    },
    alt: "Estudo de caso ilustrativo: home office no entardecer comparando 12 spots quadrados, 2 painéis embutidos e iluminação em camadas",
    descricaoBase:
      "Comparação visual entre 12 spots quadrados (5+5+2), 2 painéis retangulares embutidos e iluminação em camadas (números de potência e lux não cadastrados para este ambiente).",
  },
};

// Wrapper interno de 177,78% dentro de caixa quadrada 1:1 mantém proporção 16:9 sem desalinhar o SVG
const TRANSLATE_POR_FOCO: Record<FocoMobileId, string> = {
  inteira: "translateX(0%)",
  sofa: "translateX(0%)",
  centro: "translateX(-21.875%)",
  tv: "translateX(-43.75%)",
};

const OPCOES_FOCO_MOBILE: { id: FocoMobileId; labelLiving: string; labelOffice: string }[] = [
  { id: "inteira", labelLiving: "Inteira", labelOffice: "Inteira" },
  { id: "sofa", labelLiving: "Sofá", labelOffice: "Janela" },
  { id: "centro", labelLiving: "Centro", labelOffice: "Mesa" },
  { id: "tv", labelLiving: "TV", labelOffice: "Armário" },
];

function kelvinParaOverlayRgba(kelvin: number): {
  tintRgba: string;
  softWashRgba: string;
  beamColor: string;
  nomeFaixa: string;
  notaUso: string;
} {
  const k = Math.max(2200, Math.min(6500, kelvin));

  let tintRgba = "rgba(255, 196, 128, 0.12)";
  let softWashRgba = "rgba(255, 200, 140, 0.04)";
  if (k < 3600) {
    const t = (3600 - k) / (3600 - 2200);
    const g = Math.round(215 - t * 88);
    const b = Math.round(158 - t * 132);
    const aColor = Number((0.06 + t * 0.28).toFixed(3));
    const aWash = Number((0.02 + t * 0.16).toFixed(3));
    tintRgba = `rgba(255, ${g}, ${b}, ${aColor})`;
    softWashRgba = `rgba(255, ${g}, ${b}, ${aWash})`;
  } else {
    const t = (k - 3600) / (6500 - 3600);
    const r = Math.round(245 - t * 115);
    const g = Math.round(248 - t * 62);
    const aColor = Number((0.04 + t * 0.25).toFixed(3));
    const aWash = Number((0.01 + t * 0.14).toFixed(3));
    tintRgba = `rgba(${r}, ${g}, 255, ${aColor})`;
    softWashRgba = `rgba(${r}, ${g}, 255, ${aWash})`;
  }

  if (k <= 2450) {
    return {
      tintRgba,
      softWashRgba,
      beamColor: "#ffae52",
      nomeFaixa: "Âmbar ultraquente",
      notaUso: "Mais indicada para relaxamento e transição pré-sono com baixa intensidade.",
    };
  }
  if (k <= 2850) {
    return {
      tintRgba,
      softWashRgba,
      beamColor: "#ffc987",
      nomeFaixa: "Branco quente suave",
      notaUso: "Aconchego para salas e quartos no período noturno.",
    };
  }
  if (k <= 3400) {
    return {
      tintRgba,
      softWashRgba,
      beamColor: "#ffe1ba",
      nomeFaixa: "Branco quente (uso geral)",
      notaUso: "Equilíbrio versátil para áreas sociais residenciais e valorização da madeira.",
    };
  }
  if (k <= 4600) {
    return {
      tintRgba,
      softWashRgba,
      beamColor: "#ffffff",
      nomeFaixa: "Branco neutro (foco diurno)",
      notaUso:
        "Favorece tarefas e leitura durante o dia; à noite, prefira reduzir intensidade e temperatura.",
    };
  }
  return {
    tintRgba,
    softWashRgba,
    beamColor: "#bfdbfe",
    nomeFaixa: "Branco frio",
    notaUso:
      "Mais comum em áreas técnicas e de serviço; tende a deixar madeira e pele acinzentadas.",
  };
}

/** Seta tracejada animada fina com halo suave translúcido para legibilidade discreta */
function SetaFotonica({
  d,
  stroke,
  markerId,
  dash = "7 6",
  dur = "1.4s",
  markerStartId,
}: {
  d: string;
  stroke: string;
  markerId: string;
  dash?: string;
  dur?: string;
  markerStartId?: string;
}) {
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke="rgba(24, 34, 31, 0.34)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dash}
        markerEnd={`url(#${markerId})`}
        markerStart={markerStartId ? `url(#${markerStartId})` : undefined}
      >
        <animate
          attributeName="stroke-dashoffset"
          from="13"
          to="0"
          dur={dur}
          repeatCount="indefinite"
        />
      </path>
    </g>
  );
}

/** Pílula translúcida clara e discreta para os rótulos do mapa */
function EtiquetaMapa({
  x,
  y,
  texto,
  width,
  strokeColor,
  textColor,
  somenteDesktop = false,
}: {
  x: number;
  y: number;
  texto: string;
  width: number;
  strokeColor: string;
  textColor: string;
  somenteDesktop?: boolean;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      className={somenteDesktop ? "hidden sm:block" : undefined}
    >
      <rect
        width={width}
        height="24"
        rx="12"
        fill="#ffffff"
        fillOpacity="0.88"
        stroke={strokeColor}
        strokeOpacity="0.7"
        strokeWidth="1"
      />
      <text
        x={width / 2}
        y="15.5"
        textAnchor="middle"
        fill={textColor}
        fontSize="9.5"
        fontWeight="600"
        fontFamily="monospace"
        letterSpacing="0.03em"
      >
        {texto}
      </text>
    </g>
  );
}

function MapaFotonicoLuz({
  ambiente,
  estrategia,
  beamColor,
  ocultarEtiquetasMobile = true,
}: {
  ambiente: AmbienteLuzId;
  estrategia: EstrategiaLuzId;
  beamColor: string;
  ocultarEtiquetasMobile?: boolean;
}) {
  const uid = useId().replace(/:/g, "");

  return (
    <svg
      viewBox="0 0 1200 675"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none h-full w-full transition-opacity duration-500"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-cone-rose`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#fda4af" stopOpacity="0.28" />
          <stop offset="65%" stopColor="#fb7185" stopOpacity="0.1" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0.01" />
        </linearGradient>
        <linearGradient id={`${uid}-cone-amber`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#fcd34d" stopOpacity="0.22" />
          <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.09" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0.01" />
        </linearGradient>
        <linearGradient id={`${uid}-cone-emerald`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.22" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0.01" />
        </linearGradient>
        {[
          { id: "arr-rose", color: "#fda4af" },
          { id: "arr-amber", color: "#fcd34d" },
          { id: "arr-emerald", color: "#6ee7b7" },
        ].map((m) => (
          <marker
            key={m.id}
            id={`${uid}-${m.id}`}
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.8 5 L 1 8.5 z" fill={m.color} />
          </marker>
        ))}
      </defs>

      {/* ── LIVING · 01: 9 SPOTS (30°) ── */}
      {ambiente === "living" && estrategia === "spots" && (
        <g>
          <polygon points="240,70 272,70 345,480 165,480" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="584,70 616,70 692,485 508,485" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="924,70 956,70 1040,500 850,500" fill={`url(#${uid}-cone-rose)`} />

          <path
            d="M 584 72 L 508 465 M 616 72 L 692 465 M 924 72 L 850 488 M 956 72 L 1040 488"
            fill="none"
            stroke="#fda4af"
            strokeWidth="1.2"
            strokeDasharray="4 5"
            opacity="0.65"
          />

          <ellipse
            cx="600"
            cy="485"
            rx="76"
            ry="14"
            fill="none"
            stroke="#fda4af"
            strokeWidth="1.6"
            strokeDasharray="5 4"
            opacity="0.8"
          />
          <ellipse
            cx="945"
            cy="500"
            rx="86"
            ry="16"
            fill="none"
            stroke="#fda4af"
            strokeWidth="1.9"
            strokeDasharray="5 4"
            opacity="0.9"
          />

          <SetaFotonica d="M 600 76 L 600 462" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <path d="M 575 132 Q 600 144 625 132" fill="none" stroke="#fda4af" strokeWidth="1.8" />
          <EtiquetaMapa
            x={634}
            y={112}
            width={82}
            texto="FACHO 30°"
            strokeColor="#fda4af"
            textColor="#881337"
            somenteDesktop={ocultarEtiquetasMobile}
          />

          <SetaFotonica
            d="M 792 126 L 792 52"
            stroke="#fda4af"
            markerId={`${uid}-arr-rose`}
            dur="1.7s"
          />
          <EtiquetaMapa
            x={745}
            y={132}
            width={94}
            texto="TETO ESCURO"
            strokeColor="#cbd5e1"
            textColor="#334155"
            somenteDesktop={ocultarEtiquetasMobile}
          />

          <path
            d="M 730 306 Q 772 248 814 306"
            fill="none"
            stroke="rgba(24, 34, 31, 0.34)"
            strokeWidth="4"
          />
          <path d="M 730 306 Q 772 248 814 306" fill="none" stroke="#fda4af" strokeWidth="2.1" />
          <SetaFotonica d="M 772 214 L 772 290" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <line
            x1="704"
            y1="286"
            x2="732"
            y2="286"
            stroke="#fda4af"
            strokeWidth="1.5"
            className={ocultarEtiquetasMobile ? "hidden sm:block" : undefined}
          />
          <EtiquetaMapa
            x={576}
            y={274}
            width={126}
            texto="CONCHA NA PAREDE"
            strokeColor="#fda4af"
            textColor="#881337"
            somenteDesktop={ocultarEtiquetasMobile}
          />

          <SetaFotonica d="M 940 76 L 945 480" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <circle cx="945" cy="498" r="5" fill="#fb7185" stroke="#ffffff" strokeWidth="1.8" />
          <EtiquetaMapa
            x={750}
            y={486}
            width={102}
            texto="POÇA NO PISO"
            strokeColor="#fda4af"
            textColor="#881337"
            somenteDesktop={ocultarEtiquetasMobile}
          />

          <EtiquetaMapa
            x={42}
            y={604}
            width={152}
            texto="9 SPOTS · 30° · 90 W"
            strokeColor="#fda4af"
            textColor="#881337"
            somenteDesktop={ocultarEtiquetasMobile}
          />
          <EtiquetaMapa
            x={1042}
            y={604}
            width={116}
            texto="TETO EM SOMBRA"
            strokeColor="#cbd5e1"
            textColor="#334155"
            somenteDesktop={ocultarEtiquetasMobile}
          />
        </g>
      )}

      {/* ── LIVING · 02: 2 PAINÉIS EMBUTIDOS (120°) ── */}
      {ambiente === "living" && estrategia === "plafon" && (
        <g>
          <polygon points="534,112 666,112 1085,590 115,590" fill={`url(#${uid}-cone-amber)`} />
          <path
            d="M 534 112 L 115 590 M 666 112 L 1085 590"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="1.3"
            strokeDasharray="5 6"
            opacity="0.65"
          />

          <rect
            x="534"
            y="57"
            width="132"
            height="55"
            rx="3"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="1.6"
            opacity="0.88"
          />
          <rect
            x="562"
            y="176"
            width="76"
            height="21"
            rx="2"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="1.4"
            opacity="0.8"
          />

          <SetaFotonica d="M 536 112 L 385 268" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <SetaFotonica d="M 664 112 L 775 230" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <EtiquetaMapa
            x={546}
            y={132}
            width={108}
            texto="ABERTURA 120°"
            strokeColor="#fcd34d"
            textColor="#78350f"
            somenteDesktop={ocultarEtiquetasMobile}
          />

          <SetaFotonica
            d="M 642 108 L 950 255"
            stroke="#fcd34d"
            markerId={`${uid}-arr-amber`}
            dur="1.3s"
          />
          <SetaFotonica
            d="M 950 262 L 265 356"
            stroke="#fcd34d"
            markerId={`${uid}-arr-amber`}
            dur="1.3s"
          />
          <circle cx="960" cy="259" r="6" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.8" />
          <line
            x1="960"
            y1="252"
            x2="960"
            y2="196"
            stroke="#fcd34d"
            strokeWidth="1.5"
            className={ocultarEtiquetasMobile ? "hidden sm:block" : undefined}
          />
          <EtiquetaMapa
            x={906}
            y={170}
            width={108}
            texto="REFLEXO NA TV"
            strokeColor="#fcd34d"
            textColor="#78350f"
            somenteDesktop={ocultarEtiquetasMobile}
          />

          <EtiquetaMapa
            x={42}
            y={604}
            width={158}
            texto="2 PAINÉIS 36 W · 72 W"
            strokeColor="#fcd34d"
            textColor="#78350f"
            somenteDesktop={ocultarEtiquetasMobile}
          />
          <EtiquetaMapa
            x={992}
            y={604}
            width={166}
            texto="LUZ PLANA · REFLEXO TV"
            strokeColor="#fcd34d"
            textColor="#78350f"
            somenteDesktop={ocultarEtiquetasMobile}
          />
        </g>
      )}

      {/* ── LIVING · 03: CAMADAS (56 W) ── */}
      {ambiente === "living" && estrategia === "camadas" && (
        <g>
          <polygon points="0,35 340,224 620,210 120,0" fill={`url(#${uid}-cone-emerald)`} />
          <polygon points="154,328 182,328 242,445 104,445" fill={`url(#${uid}-cone-emerald)`} />

          <SetaFotonica
            d="M 92 78 Q 220 108 338 152"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
          />
          <SetaFotonica
            d="M 540 218 L 540 128"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
            dur="1.5s"
          />
          <SetaFotonica
            d="M 985 178 L 985 218"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
            dur="1.6s"
          />
          <SetaFotonica
            d="M 985 408 L 985 376"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
            dur="1.6s"
          />
          <SetaFotonica
            d="M 168 334 L 182 418"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
            dur="1.4s"
          />

          <EtiquetaMapa
            x={926}
            y={124}
            width={116}
            texto="TV SEM REFLEXO"
            strokeColor="#6ee7b7"
            textColor="#1E4634"
            somenteDesktop={ocultarEtiquetasMobile}
          />
          <EtiquetaMapa
            x={226}
            y={390}
            width={108}
            texto="APOIO LEITURA"
            strokeColor="#6ee7b7"
            textColor="#1E4634"
            somenteDesktop={ocultarEtiquetasMobile}
          />

          <EtiquetaMapa
            x={42}
            y={604}
            width={184}
            texto="CORTINEIRO + TV + LEITURA"
            strokeColor="#6ee7b7"
            textColor="#1E4634"
            somenteDesktop={ocultarEtiquetasMobile}
          />
          <EtiquetaMapa
            x={1012}
            y={604}
            width={146}
            texto="LUZ INDIRETA · 56 W"
            strokeColor="#6ee7b7"
            textColor="#1E4634"
            somenteDesktop={ocultarEtiquetasMobile}
          />
        </g>
      )}

      {/* ── HOME OFFICE · 01: 12 SPOTS (5+5+2) ── */}
      {ambiente === "office" && estrategia === "spots" && (
        <g>
          <polygon points="468,38 504,38 565,335 415,335" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="586,38 622,38 678,335 532,335" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="710,38 746,38 804,335 654,335" fill={`url(#${uid}-cone-rose)`} />
          <SetaFotonica d="M 604 48 L 604 328" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <SetaFotonica
            d="M 488 48 L 555 322"
            stroke="#fda4af"
            markerId={`${uid}-arr-rose`}
            dur="1.45s"
          />
          <SetaFotonica
            d="M 726 48 L 652 322"
            stroke="#fda4af"
            markerId={`${uid}-arr-rose`}
            dur="1.45s"
          />
          <circle cx="604" cy="340" r="5.5" fill="#fb7185" stroke="#ffffff" strokeWidth="1.8" />
          <EtiquetaMapa
            x={42}
            y={604}
            width={128}
            texto="12 SPOTS (5+5+2)"
            strokeColor="#fda4af"
            textColor="#881337"
            somenteDesktop={ocultarEtiquetasMobile}
          />
        </g>
      )}

      {/* ── HOME OFFICE · 02: 2 PAINÉIS RETANGULARES ── */}
      {ambiente === "office" && estrategia === "plafon" && (
        <g>
          <polygon points="460,104 790,104 1080,530 165,530" fill={`url(#${uid}-cone-amber)`} />
          <rect
            x="460"
            y="48"
            width="330"
            height="58"
            rx="3"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="1.6"
            opacity="0.88"
          />
          <rect
            x="512"
            y="178"
            width="224"
            height="20"
            rx="2"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="1.4"
            opacity="0.8"
          />
          <SetaFotonica d="M 462 96 L 235 225" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <SetaFotonica d="M 788 96 L 1080 220" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <EtiquetaMapa
            x={42}
            y={604}
            width={168}
            texto="REFLEXO VIDROS/ARMÁRIO"
            strokeColor="#fcd34d"
            textColor="#78350f"
            somenteDesktop={ocultarEtiquetasMobile}
          />
        </g>
      )}

      {/* ── HOME OFFICE · 03: CAMADAS + TAREFA ── */}
      {ambiente === "office" && estrategia === "camadas" && (
        <g>
          <polygon points="0,30 390,224 830,224 80,0" fill={`url(#${uid}-cone-emerald)`} />
          <SetaFotonica
            d="M 215 74 Q 360 112 495 148"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
          />
          <SetaFotonica
            d="M 624 190 L 624 318"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
            dur="1.5s"
          />
          <SetaFotonica
            d="M 468 358 L 444 424"
            stroke="#6ee7b7"
            markerId={`${uid}-arr-emerald`}
            dur="1.4s"
          />
          <EtiquetaMapa
            x={42}
            y={604}
            width={202}
            texto="CORTINEIRO + LINEAR + TAREFA"
            strokeColor="#6ee7b7"
            textColor="#1E4634"
            somenteDesktop={ocultarEtiquetasMobile}
          />
        </g>
      )}
    </svg>
  );
}

export default function EstudioIluminacaoVisual() {
  const [ambiente, setAmbiente] = useState<AmbienteLuzId>("living");
  const [estrategia, setEstrategia] = useState<EstrategiaLuzId>("spots");
  const [kelvin, setKelvin] = useState<number>(3000);
  const [irc, setIrc] = useState<IrcNivel>(97);
  const [modoComparar, setModoComparar] = useState<boolean>(false);

  /** O escritório abre com a mesma luz do estudo de caso 04; o living, com 3000K e IRC 97. */
  function aplicarLuzDaCena(amb: AmbienteLuzId, est: EstrategiaLuzId) {
    const luzFria = amb === "office" && est !== "camadas";
    setKelvin(luzFria ? 6500 : 3000);
    setIrc(luzFria ? 80 : 97);
  }
  function trocarAmbiente(amb: AmbienteLuzId) {
    setAmbiente(amb);
    aplicarLuzDaCena(amb, estrategia);
  }
  function trocarEstrategia(est: EstrategiaLuzId) {
    setEstrategia(est);
    if (ambiente === "office") aplicarLuzDaCena(ambiente, est);
  }
  const [compararEmpilhado, setCompararEmpilhado] = useState<boolean>(false);
  const [divisorPct, setDivisorPct] = useState<number>(58);
  const [mapaFotonico, setMapaFotonico] = useState<boolean>(false);
  const [arrastando, setArrastando] = useState<boolean>(false);
  const [focoMobile, setFocoMobile] = useState<FocoMobileId>("inteira");
  const [modoTelaCheia, setModoTelaCheia] = useState<boolean>(false);
  const [modalEmpilhado, setModalEmpilhado] = useState<boolean>(true);
  const [ajustesRecolhidos, setAjustesRecolhidos] = useState<boolean>(false);
  const palcoRef = useRef<HTMLDivElement | null>(null);
  const arrastandoRef = useRef(false);

  const amb = AMBIENTES_LUZ[ambiente];
  const est = TEXTOS_POR_AMBIENTE[ambiente][estrategia];
  const corInfo = kelvinParaOverlayRgba(kelvin);
  const isLiving = ambiente === "living";
  const metrica = isLiving ? METRICAS_LIVING[estrategia] : null;
  const estrategiaDepoisComparador: EstrategiaLuzId =
    estrategia === "spots" ? "camadas" : estrategia;

  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) {
      setCompararEmpilhado(true);
    }
  }, []);

  useEffect(() => {
    (["spots", "plafon", "camadas"] as EstrategiaLuzId[]).forEach((id) => {
      const img = new Image();
      img.src = amb.imagens[id];
    });
  }, [amb]);

  useEffect(() => {
    if (!modoTelaCheia) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModoTelaCheia(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modoTelaCheia]);

  // Com os ajustes recolhidos, os botões flutuantes de contato somem (ver FloatingContact)
  useEffect(() => {
    if (!ajustesRecolhidos) return;
    document.body.dataset.ocultarContato = "true";
    return () => {
      delete document.body.dataset.ocultarContato;
    };
  }, [ajustesRecolhidos]);

  function atualizarDivisorPorClientX(clientX: number) {
    const el = palcoRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setDivisorPct(Math.max(5, Math.min(95, pct)));
  }

  // Simulação ilustrativa de IRC e Kelvin sobre a foto e as amostras
  const saturacaoPorIrc = irc === 70 ? 0.52 : irc === 80 ? 0.8 : 1.06;
  const contrastePorIrc = irc === 70 ? 0.88 : irc === 80 ? 0.96 : 1.02;
  // Sempre a mesma lista de funções: sem o hue-rotate(0deg) o navegador não anima a troca para IRC 97
  const huePorIrc =
    irc === 70 ? "hue-rotate(11deg)" : irc === 80 ? "hue-rotate(4deg)" : "hue-rotate(0deg)";
  const sepiaPorKelvin = kelvin < 3400 ? Number((((3400 - kelvin) / 1200) * 0.22).toFixed(3)) : 0;
  const filtroIrcAmostra =
    `saturate(${saturacaoPorIrc}) contrast(${contrastePorIrc}) ${huePorIrc}`.trim();
  const filtroFoto = `${filtroIrcAmostra} sepia(${sepiaPorKelvin})`.trim();

  const centroLuz = isLiving ? "64% 46%" : "54% 42%";
  const kelvinMaskGradient = `radial-gradient(ellipse 84% 92% at ${centroLuz}, ${corInfo.tintRgba} 0%, ${corInfo.tintRgba} 60%, transparent 100%)`;
  const kelvinWashGradient = `radial-gradient(ellipse 80% 88% at ${centroLuz}, ${corInfo.softWashRgba} 0%, transparent 92%)`;

  const economiaWattsVsSpotsPct = metrica
    ? Math.round(
        ((METRICAS_LIVING.spots.potenciaW - metrica.potenciaW) / METRICAS_LIVING.spots.potenciaW) *
          100,
      )
    : null;

  const zoomAtivoMobile = !modoComparar && focoMobile !== "inteira";

  return (
    <>
      <article
        id="estudio-iluminacao"
        className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white shadow-sm scroll-mt-24 sm:rounded-3xl"
      >
        {/* CABEÇALHO EDITORIAL */}
        <div className="border-b border-[#E2EAE3] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF]/60 px-3.5 py-4 sm:px-8 sm:py-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE4DF] bg-white px-2.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#255841] sm:gap-2 sm:px-3 sm:py-1 sm:text-[10px]">
              <Lightbulb className="size-3 shrink-0 text-amber-600" />
              <span className="sm:hidden">Estudo · Iluminação & Cor</span>
              <span className="hidden sm:inline">
                Estudo de Caso Ilustrativo · Iluminação, Cor & Eficiência
              </span>
            </div>

            <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-white p-0.5">
              {(["living", "office"] as AmbienteLuzId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    trocarAmbiente(id);
                    setFocoMobile("inteira");
                  }}
                  aria-pressed={ambiente === id}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    ambiente === id
                      ? "bg-[#EBF3EE] text-[#255841]"
                      : "text-[#52605B] hover:bg-[#F7FAF8] hover:text-[#18221F]"
                  }`}
                >
                  <span className="sm:hidden">{AMBIENTES_LUZ[id].labelCurto}</span>
                  <span className="hidden sm:inline">{AMBIENTES_LUZ[id].label}</span>
                </button>
              ))}
            </div>
          </div>

          <h2 className="mt-3 max-w-4xl text-display text-xl font-semibold leading-[1.18] text-[#18221F] sm:mt-3.5 sm:text-3xl md:text-[34px]">
            Por que encher o teto de spots gasta mais energia e entrega menos conforto visual?
          </h2>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[#52605B] sm:mt-2.5 sm:text-sm">
            {amb.descricaoBase} Ajuste também a temperatura de cor (2200K–6500K) e o efeito
            ilustrativo do <strong className="font-semibold text-[#18221F]">IRC</strong> nos
            materiais.
          </p>

          {/* Seletor das 3 estratégias (tons suaves e discretos) */}
          <div className="mt-4 flex flex-col gap-2 sm:mt-5 sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="grid grid-cols-3 gap-1.5 sm:gap-2"
              role="radiogroup"
              aria-label="Escolha a estratégia de iluminação"
            >
              {(["spots", "plafon", "camadas"] as EstrategiaLuzId[]).map((id) => {
                const item = TEXTOS_POR_AMBIENTE[ambiente][id];
                const ativo = estrategia === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => {
                      trocarEstrategia(id);
                      if (id === "spots" && modoComparar) setModoComparar(false);
                    }}
                    className={`flex flex-col items-start gap-1 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer sm:flex-row sm:gap-2.5 sm:rounded-2xl sm:px-3.5 sm:py-2.5 ${
                      ativo
                        ? id === "spots"
                          ? "border-rose-300 bg-rose-50/75"
                          : id === "plafon"
                            ? "border-amber-300 bg-amber-50/75"
                            : "border-[#3A7D5E]/45 bg-[#EBF3EE]"
                        : "border-[#DCE4DF] bg-white hover:border-[#3A7D5E]/35 hover:bg-[#F7FAF8]"
                    }`}
                  >
                    <span
                      className={`grid size-5 shrink-0 place-items-center rounded-md font-mono text-[9.5px] font-bold sm:mt-0.5 sm:size-6 sm:rounded-lg sm:text-[10px] ${
                        ativo
                          ? id === "camadas"
                            ? "bg-[#255841] text-white"
                            : id === "spots"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-900"
                          : "bg-[#F4F8F5] text-[#52605B]"
                      }`}
                    >
                      {item.ordem}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block text-[11px] font-semibold leading-tight sm:text-xs ${
                          ativo && id === "camadas" ? "text-[#255841]" : "text-[#18221F]"
                        }`}
                      >
                        <span className="sm:hidden">{item.tituloCurto}</span>
                        <span className="hidden sm:inline">{item.titulo}</span>
                      </span>
                      <span className="mt-0.5 hidden text-[11px] leading-tight text-[#6B7570] sm:block">
                        {item.subtitulo}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Ações do palco (discretas e coerentes com o tema claro) */}
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!modoComparar) {
                    if (estrategia === "spots") trocarEstrategia("camadas");
                    setDivisorPct(58);
                    setFocoMobile("inteira");
                    setModoComparar(true);
                  } else {
                    setModoComparar(false);
                  }
                }}
                aria-pressed={modoComparar}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-semibold transition-all cursor-pointer sm:shrink-0 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs ${
                  modoComparar
                    ? "border-[#3A7D5E]/40 bg-[#EBF3EE] text-[#255841]"
                    : "border-[#DCE4DF] bg-white text-[#2E3532] hover:border-[#3A7D5E]/35 hover:bg-[#F7FAF8]"
                }`}
              >
                <ArrowLeftRight className="size-3.5 shrink-0" />
                <span className="truncate sm:hidden">
                  {modoComparar ? "Comparando" : "Comparar"}
                </span>
                <span className="hidden sm:inline">
                  {modoComparar ? "Comparando" : "Comparar antes e depois"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMapaFotonico((prev) => !prev)}
                aria-pressed={mapaFotonico}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-semibold transition-all cursor-pointer sm:shrink-0 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs ${
                  mapaFotonico
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-[#DCE4DF] bg-white text-[#2E3532] hover:border-amber-300 hover:bg-amber-50/40"
                }`}
              >
                <Flame className="size-3.5 shrink-0" />
                <span className="truncate sm:hidden">{mapaFotonico ? "Mapa: ON" : "Mapa Luz"}</span>
                <span className="hidden sm:inline">
                  {mapaFotonico ? "Mapa de Luz: ligado" : "Mapa de Luz & Cones"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setModoTelaCheia(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-white px-2 py-2 text-[11px] font-semibold text-[#2E3532] transition-all hover:border-[#3A7D5E]/35 hover:bg-[#F7FAF8] cursor-pointer sm:shrink-0 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs"
              >
                <Maximize2 className="size-3.5 shrink-0" />
                <span className="truncate sm:hidden">Tela cheia</span>
                <span className="hidden sm:inline">Tela cheia / Reels</span>
              </button>
            </div>
          </div>
        </div>

        {/* PALCO FOTOGRÁFICO CLARO (SEM FAIXAS PRETAS) */}
        <div className="bg-white px-3 pt-3 sm:px-0 sm:pt-0">
          {/* Sub-barra contextual leve */}
          {modoComparar ? (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] px-3 py-1.5 sm:mb-0 sm:rounded-none sm:border-x-0 sm:border-t-0 sm:px-6">
              <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#52605B]">
                Comparação
              </span>
              <div className="inline-flex rounded-lg border border-[#DCE4DF] bg-white p-0.5 text-[10.5px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCompararEmpilhado(true)}
                  aria-pressed={compararEmpilhado}
                  className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    compararEmpilhado ? "bg-[#EBF3EE] text-[#255841]" : "text-[#52605B]"
                  }`}
                >
                  Empilhado
                </button>
                <button
                  type="button"
                  onClick={() => setCompararEmpilhado(false)}
                  aria-pressed={!compararEmpilhado}
                  className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    !compararEmpilhado ? "bg-[#EBF3EE] text-[#255841]" : "text-[#52605B]"
                  }`}
                >
                  Divisória
                </button>
              </div>
            </div>
          ) : (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] px-2.5 py-1.5 sm:hidden">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#52605B]">
                <ZoomIn className="size-3 text-[#255841]" />
                Foco
              </span>
              <div className="inline-flex gap-0.5 rounded-lg border border-[#DCE4DF] bg-white p-0.5">
                {OPCOES_FOCO_MOBILE.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFocoMobile(opt.id)}
                    aria-pressed={focoMobile === opt.id}
                    className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      focoMobile === opt.id ? "bg-[#EBF3EE] text-[#255841]" : "text-[#52605B]"
                    }`}
                  >
                    {isLiving ? opt.labelLiving : opt.labelOffice}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Área principal das fotos */}
          {modoComparar && compararEmpilhado ? (
            <div className="grid gap-2 bg-white sm:p-3">
              {(["spots", estrategiaDepoisComparador] as EstrategiaLuzId[]).map((id, idx) => (
                <div
                  key={`${ambiente}-stack-${id}`}
                  className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[#E2EAE3] bg-[#EEF5EF] select-none"
                >
                  <img
                    src={amb.imagens[id]}
                    alt={amb.alt}
                    draggable={false}
                    className="absolute inset-0 z-0 h-full w-full object-cover transition-[filter] duration-500 ease-out motion-reduce:transition-none"
                    style={{ filter: filtroFoto }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 z-10 transition-all duration-300 mix-blend-color"
                    style={{ backgroundImage: kelvinMaskGradient }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 z-10 transition-all duration-300"
                    style={{ backgroundImage: kelvinWashGradient }}
                  />
                  {mapaFotonico && (
                    <div className="pointer-events-none absolute inset-0 z-20">
                      <MapaFotonicoLuz
                        ambiente={ambiente}
                        estrategia={id}
                        beamColor={corInfo.beamColor}
                      />
                    </div>
                  )}
                  <div className="pointer-events-none absolute top-2 left-2 z-30 sm:top-3 sm:left-3">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wide backdrop-blur-md shadow-2xs sm:px-2.5 sm:py-1 sm:text-[10px] ${
                        idx === 0
                          ? "border-rose-200/90 bg-white/88 text-rose-800"
                          : "border-[#3A7D5E]/30 bg-white/88 text-[#255841]"
                      }`}
                    >
                      {idx === 0 ? "Antes" : "Depois"} · {TEXTOS_POR_AMBIENTE[ambiente][id].titulo}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              ref={palcoRef}
              {...(modoComparar && !compararEmpilhado
                ? {
                    role: "slider",
                    tabIndex: 0,
                    "aria-label": "Divisor antes e depois (use as setas)",
                    "aria-valuemin": 5,
                    "aria-valuemax": 95,
                    "aria-valuenow": Math.round(divisorPct),
                    onKeyDown: (e: ReactKeyboardEvent<HTMLDivElement>) => {
                      const passo = e.shiftKey ? 10 : 2;
                      if (e.key === "ArrowLeft") setDivisorPct((p) => Math.max(5, p - passo));
                      else if (e.key === "ArrowRight")
                        setDivisorPct((p) => Math.min(95, p + passo));
                      else if (e.key === "Home") setDivisorPct(5);
                      else if (e.key === "End") setDivisorPct(95);
                      else return;
                      e.preventDefault();
                    },
                  }
                : {})}
              onPointerDown={(e) => {
                if (!modoComparar || compararEmpilhado) return;
                arrastandoRef.current = true;
                setArrastando(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                atualizarDivisorPorClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!modoComparar || compararEmpilhado || !arrastandoRef.current) return;
                atualizarDivisorPorClientX(e.clientX);
              }}
              onPointerUp={() => {
                arrastandoRef.current = false;
                setArrastando(false);
              }}
              onPointerCancel={() => {
                arrastandoRef.current = false;
                setArrastando(false);
              }}
              className={`relative w-full overflow-hidden rounded-2xl border border-[#E2EAE3] bg-[#EEF5EF] select-none transition-all duration-300 sm:rounded-none sm:border-x-0 sm:border-t-0 ${
                zoomAtivoMobile ? "aspect-square sm:aspect-[16/9]" : "aspect-[16/9]"
              } ${modoComparar && !compararEmpilhado ? "cursor-ew-resize touch-none" : ""}`}
            >
              {modoComparar ? (
                <>
                  <img
                    src={amb.imagens[estrategiaDepoisComparador]}
                    alt={amb.alt}
                    draggable={false}
                    className="absolute inset-0 z-0 h-full w-full object-cover transition-[filter] duration-500 ease-out motion-reduce:transition-none"
                    style={{ filter: filtroFoto }}
                  />

                  <div
                    className="absolute inset-0 z-10 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - divisorPct}% 0 0)` }}
                  >
                    <img
                      src={amb.imagens.spots}
                      alt={amb.alt}
                      draggable={false}
                      className="h-full w-full object-cover transition-[filter] duration-500 ease-out motion-reduce:transition-none"
                      style={{ filter: filtroFoto }}
                    />
                  </div>

                  <div
                    className="pointer-events-none absolute inset-0 z-10 transition-all duration-300 mix-blend-color"
                    style={{ backgroundImage: kelvinMaskGradient }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 z-10 transition-all duration-300"
                    style={{ backgroundImage: kelvinWashGradient }}
                  />

                  {mapaFotonico && (
                    <>
                      <div
                        className="pointer-events-none absolute inset-0 z-20"
                        style={{ clipPath: `inset(0 0 0 ${divisorPct}%)` }}
                      >
                        <MapaFotonicoLuz
                          ambiente={ambiente}
                          estrategia={estrategiaDepoisComparador}
                          beamColor={corInfo.beamColor}
                        />
                      </div>
                      <div
                        className="pointer-events-none absolute inset-0 z-20"
                        style={{ clipPath: `inset(0 ${100 - divisorPct}% 0 0)` }}
                      >
                        <MapaFotonicoLuz
                          ambiente={ambiente}
                          estrategia="spots"
                          beamColor={corInfo.beamColor}
                        />
                      </div>
                    </>
                  )}

                  <div
                    className="pointer-events-none absolute inset-y-0 z-30 w-[1.5px] bg-white/95 shadow-[0_0_12px_rgba(24,34,31,0.35)]"
                    style={{ left: `${divisorPct}%` }}
                  >
                    <div
                      className={`absolute top-1/2 left-1/2 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#DCE4DF] bg-white/95 text-[#255841] shadow-md transition-transform duration-150 sm:size-9 ${
                        arrastando ? "scale-110 ring-4 ring-[#3A7D5E]/20" : ""
                      }`}
                    >
                      <ArrowLeftRight className="size-3.5" />
                    </div>
                  </div>

                  <div className="pointer-events-none absolute top-2 left-2 z-30 rounded-full border border-rose-200/90 bg-white/88 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-rose-800 backdrop-blur-md shadow-2xs sm:top-3.5 sm:left-3.5 sm:px-2.5 sm:py-1 sm:text-[10px]">
                    Antes
                    <span className="hidden sm:inline">
                      {" "}
                      · {TEXTOS_POR_AMBIENTE[ambiente].spots.titulo}
                    </span>
                  </div>
                  <div className="pointer-events-none absolute top-2 right-2 z-30 rounded-full border border-[#3A7D5E]/30 bg-white/88 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-[#255841] backdrop-blur-md shadow-2xs sm:top-3.5 sm:right-3.5 sm:px-2.5 sm:py-1 sm:text-[10px]">
                    Depois
                    <span className="hidden sm:inline">
                      {" "}
                      · {TEXTOS_POR_AMBIENTE[ambiente][estrategiaDepoisComparador].titulo}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  {/* Wrapper interno 16:9 travado (expande no mobile ao focar Sofá / Centro / TV sem desalinhar o SVG) */}
                  <div
                    className={`relative h-full transition-transform duration-500 ease-out sm:!w-full sm:!translate-x-0 ${
                      zoomAtivoMobile ? "w-[177.78%]" : "w-full"
                    }`}
                    style={
                      zoomAtivoMobile ? { transform: TRANSLATE_POR_FOCO[focoMobile] } : undefined
                    }
                  >
                    {(["spots", "plafon", "camadas"] as EstrategiaLuzId[]).map((id) => (
                      <img
                        key={`${ambiente}-${id}`}
                        src={amb.imagens[id]}
                        alt={amb.alt}
                        draggable={false}
                        aria-hidden={estrategia !== id}
                        className={`absolute inset-0 z-0 h-full w-full object-cover transition-all duration-500 ease-out ${
                          estrategia === id ? "opacity-100" : "pointer-events-none opacity-0"
                        }`}
                        style={{ filter: filtroFoto }}
                      />
                    ))}

                    <div
                      className="pointer-events-none absolute inset-0 z-10 transition-all duration-300 mix-blend-color"
                      style={{ backgroundImage: kelvinMaskGradient }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 z-10 transition-all duration-300"
                      style={{ backgroundImage: kelvinWashGradient }}
                    />

                    {mapaFotonico && (
                      <div className="pointer-events-none absolute inset-0 z-20">
                        <MapaFotonicoLuz
                          ambiente={ambiente}
                          estrategia={estrategia}
                          beamColor={corInfo.beamColor}
                          ocultarEtiquetasMobile={!zoomAtivoMobile}
                        />
                      </div>
                    )}
                  </div>

                  {/* Pílulas discretas translúcidas no canto superior */}
                  <div className="pointer-events-none absolute top-2 left-2 z-30 flex flex-wrap items-center gap-1.5 sm:top-3.5 sm:left-3.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold tracking-wide backdrop-blur-md shadow-2xs sm:px-2.5 sm:py-1 sm:text-[10px] ${est.tagClasse}`}
                    >
                      {estrategia === "camadas" ? (
                        <CheckCircle2 className="size-3 shrink-0" />
                      ) : (
                        <AlertTriangle className="size-3 shrink-0" />
                      )}
                      {est.tagStatus}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE4DF]/90 bg-white/86 px-2 py-0.5 font-mono text-[8.5px] font-semibold text-[#18221F] backdrop-blur-md shadow-2xs sm:px-2.5 sm:py-1 sm:text-[10px]">
                      <span
                        className="size-2 rounded-full border border-black/15"
                        style={{ backgroundColor: corInfo.beamColor }}
                      />
                      {kelvin}K · IRC {irc}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Legenda HTML clara e discreta do Mapa no celular */}
          {mapaFotonico && (
            <div className="mt-2 flex flex-wrap items-center gap-1 rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] px-2.5 py-2 sm:hidden">
              <span className="mr-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#255841]">
                Mapa:
              </span>
              {(modoComparar
                ? TEXTOS_POR_AMBIENTE[ambiente][estrategiaDepoisComparador].legendasMapa
                : est.legendasMapa
              ).map((leg) => (
                <span
                  key={leg}
                  className="rounded-full border border-[#DCE4DF] bg-white px-2 py-0.5 font-mono text-[9.5px] font-medium text-[#2E3532]"
                >
                  {leg}
                </span>
              ))}
            </div>
          )}

          {/* Legenda editorial clara logo abaixo da foto */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2EAE3] pb-2.5 text-[11px] text-[#52605B] sm:mt-0 sm:bg-[#F7FAF8]/75 sm:px-6 sm:py-2.5">
            {modoComparar ? (
              <span className="inline-flex items-center gap-1.5">
                <ArrowLeftRight className="size-3.5 shrink-0 text-[#255841]" />
                <span>
                  {compararEmpilhado
                    ? "Comparação empilhada: Antes (cima) × Depois (baixo)"
                    : "Arraste a divisória para comparar distribuição de luz, contraste e conforto"}
                </span>
              </span>
            ) : (
              <span className="font-mono text-[10px] leading-snug text-[#52605B] sm:text-[10.5px]">
                {est.luminarias}
              </span>
            )}
          </div>
        </div>

        {/* PAINEL INTERATIVO: KELVIN + IRC */}
        <div className="space-y-5 p-3.5 sm:space-y-6 sm:p-8">
          {/* Recolher ajustes: foto e controles cabem juntos na tela (gravação de vídeo) */}
          <div
            className={
              ajustesRecolhidos
                ? "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-2"
                : "flex justify-end"
            }
          >
            {ajustesRecolhidos && (
              <>
                <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-1">
                  <Sun className="size-3.5 shrink-0 text-amber-600" />
                  <input
                    type="range"
                    min={2200}
                    max={6500}
                    step={100}
                    value={kelvin}
                    onChange={(e) => setKelvin(Number(e.currentTarget.value))}
                    aria-label="Ajustar temperatura de cor em Kelvin"
                    className="h-2 min-w-0 flex-1 cursor-pointer accent-[#255841]"
                  />
                  <span className="w-14 text-right font-mono text-[11px] font-semibold tabular-nums text-[#18221F]">
                    {kelvin} K
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Índice de reprodução de cor (IRC)"
                  className="inline-flex rounded-xl border border-[#DCE4DF] bg-white p-0.5"
                >
                  {([70, 80, 97] as IrcNivel[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setIrc(v)}
                      aria-pressed={irc === v}
                      className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                        irc === v
                          ? "bg-[#EBF3EE] text-[#255841]"
                          : "text-[#52605B] hover:bg-[#F7FAF8]"
                      }`}
                    >
                      IRC {v}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => setAjustesRecolhidos((v) => !v)}
              aria-expanded={!ajustesRecolhidos}
              aria-controls="ajustes-iluminacao"
              className="ml-auto inline-flex items-center gap-1 rounded-xl border border-[#DCE4DF] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2E3532] transition-colors hover:border-[#3A7D5E]/35 hover:bg-[#F7FAF8] cursor-pointer"
            >
              {ajustesRecolhidos ? (
                <ChevronDown className="size-3.5 shrink-0" />
              ) : (
                <ChevronUp className="size-3.5 shrink-0" />
              )}
              {ajustesRecolhidos ? "Expandir" : "Recolher ajustes"}
            </button>
          </div>

          <div
            id="ajustes-iluminacao"
            className={ajustesRecolhidos ? "hidden" : "grid gap-4 lg:grid-cols-[1.35fr_1fr]"}
          >
            {/* Slider Temperatura de Cor */}
            <div className="space-y-3.5 rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-3.5 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#255841]">
                  <Sun className="size-3.5 text-amber-600" />
                  <span>Temperatura de Cor (Kelvin)</span>
                </div>
                <span className="rounded-full border border-[#DCE4DF] bg-white px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#18221F] tabular-nums sm:text-[11px]">
                  {kelvin} K · {corInfo.nomeFaixa}
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="relative flex h-7 items-center">
                  <div
                    className="h-3 w-full rounded-full border border-black/10 shadow-inner"
                    style={{
                      background:
                        "linear-gradient(90deg, #FF8E2B 0%, #FFB56B 22%, #FFD8AB 42%, #FFF5E8 62%, #E5F0FF 82%, #BDD7FF 100%)",
                    }}
                  />
                  <input
                    type="range"
                    min={2200}
                    max={6500}
                    step={100}
                    value={kelvin}
                    onChange={(e) => setKelvin(Number(e.currentTarget.value))}
                    aria-label="Ajustar temperatura de cor em Kelvin"
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                  <div
                    className="pointer-events-none absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#255841] bg-white shadow-sm transition-all"
                    style={{ left: `${((kelvin - 2200) / (6500 - 2200)) * 100}%` }}
                  />
                </div>

                <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                  {ATALHOS_KELVIN.map((opt) => {
                    const ativo = Math.abs(kelvin - opt.k) <= 150;
                    return (
                      <button
                        key={opt.k}
                        type="button"
                        onClick={() => setKelvin(opt.k)}
                        className={`rounded-xl border px-1 py-1.5 text-center transition-all cursor-pointer sm:px-2 ${
                          ativo
                            ? "border-[#3A7D5E]/40 bg-[#EBF3EE] text-[#255841]"
                            : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/35"
                        }`}
                      >
                        <span className="flex items-center justify-center gap-1 font-mono text-[9.5px] font-semibold sm:text-[10px]">
                          <span
                            className="hidden size-2 rounded-full border border-black/15 sm:inline-block"
                            style={{ backgroundColor: opt.cor }}
                          />
                          {opt.label}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[8.5px] sm:text-[9.5px] ${
                            ativo ? "text-[#255841]/80" : "text-[#6B7570]"
                          }`}
                        >
                          {opt.fase}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2EAE3] bg-white px-3 py-2.5 text-xs sm:px-3.5">
                <div className="flex items-start gap-2">
                  <Moon className="mt-0.5 size-4 shrink-0 text-[#52605B]" />
                  <div>
                    <p className="text-[11.5px] leading-snug text-[#2E3532]">
                      <strong>
                        {kelvin <= 3400 ? "Uso sugerido à noite:" : "Nota sobre uso noturno:"}
                      </strong>{" "}
                      O efeito no sono depende da intensidade, do tempo de exposição e do horário,
                      não só do Kelvin. À noite, prefira luz mais fraca e quente.
                    </p>
                    <p className="mt-1 text-[10.5px] text-[#6B7570]">{corInfo.notaUso}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Seletor de IRC + Amostras */}
            <div className="space-y-3.5 rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-3.5 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#255841]">
                  <Palette className="size-3.5 text-[#3A7D5E]" />
                  <span>Fidelidade de Cor (IRC / CRI)</span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#18221F]">
                  IRC {irc}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { v: 70 as const, label: "IRC 70", sub: "Tons lavados" },
                    { v: 80 as const, label: "IRC 80", sub: "Padrão básico" },
                    { v: 97 as const, label: "IRC 97", sub: "Conferir R9 na ficha" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setIrc(opt.v)}
                    aria-pressed={irc === opt.v}
                    className={`rounded-xl border p-2 text-left transition-all cursor-pointer ${
                      irc === opt.v
                        ? "border-[#3A7D5E]/40 bg-[#EBF3EE] text-[#255841]"
                        : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/35"
                    }`}
                  >
                    <span className="block font-mono text-[11px] font-bold">{opt.label}</span>
                    <span
                      className={`mt-0.5 block text-[9.5px] leading-tight sm:text-[10px] ${
                        irc === opt.v ? "text-[#255841]/80" : "text-[#6B7570]"
                      }`}
                    >
                      {opt.sub}
                    </span>
                  </button>
                ))}
              </div>

              <div className="rounded-lg border border-[#E2EAE3] bg-white px-2.5 py-2 text-[10.5px] leading-snug text-[#2E3532]">
                <Info className="mr-1 inline size-3.5 align-text-bottom text-[#255841]" />
                <strong>IRC:</strong> indica quão fiéis as cores parecem sob a luz (0 a 100).
                {irc === 97
                  ? " Em IRC 97, o índice R9 (tons vermelhos e amadeirados) deve ser conferido na ficha técnica da lâmpada."
                  : " Quanto mais baixo o IRC, mais lavados ou deslocados ficam tons de madeira, pele e vegetação."}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-[#52605B]">
                    Acabamentos sob IRC {irc}:
                  </p>
                  <span className="text-[10px] italic text-[#6B7570]">simulação ilustrativa</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  {[
                    { nome: "Carvalho", hex: "#B88454" },
                    { nome: "Travertino", hex: "#DDD0BC" },
                    { nome: "Terracota", hex: "#C26243" },
                    { nome: "Folhagem", hex: "#3D7A56" },
                  ].map((mat) => (
                    <div
                      key={mat.nome}
                      className="rounded-xl border border-[#DCE4DF] bg-white p-1.5 text-center"
                    >
                      <div
                        className="h-8 w-full rounded-lg transition-all duration-300"
                        style={{
                          backgroundColor: mat.hex,
                          filter: filtroIrcAmostra,
                        }}
                      />
                      <span className="mt-1 block truncate text-[9.5px] font-medium text-[#2E3532] sm:text-[10px]">
                        {mat.nome}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RESUMO HUMANO + FÍSICA DA LUZ */}
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1.2fr_1fr]">
            <div
              className={`rounded-2xl border p-4 sm:p-5 ${
                estrategia === "spots"
                  ? "border-rose-200/80 bg-rose-50/45"
                  : estrategia === "plafon"
                    ? "border-amber-200/80 bg-amber-50/45"
                    : "border-[#3A7D5E]/25 bg-[#EEF5EF]/60"
              }`}
            >
              <span
                className={`font-mono text-[10px] font-semibold uppercase tracking-[0.12em] ${
                  estrategia === "spots"
                    ? "text-rose-700"
                    : estrategia === "plafon"
                      ? "text-amber-800"
                      : "text-[#255841]"
                }`}
              >
                O que você percebe no ambiente · {est.titulo}
              </span>
              <p className="mt-2 text-[13px] font-medium leading-relaxed text-[#18221F] sm:text-sm">
                {est.resumoHumano}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#255841]">
                <Info className="size-3.5" />A física da luz (Watts ≠ Claridade)
              </span>
              <p className="mt-2 text-xs leading-relaxed text-[#52605B] sm:text-[13px]">
                {est.explicacaoFisica}
              </p>
            </div>
          </div>

          {/* 4 INDICADORES (2×2 no celular para leitura rápida) */}
          {metrica ? (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#DCE4DF] bg-white p-3 sm:p-4">
                <div className="flex items-center justify-between gap-1 text-[#6B7570]">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider sm:text-[10px]">
                    Potência
                  </span>
                  <Zap
                    className={`size-4 shrink-0 ${
                      estrategia === "spots"
                        ? "text-rose-500"
                        : estrategia === "plafon"
                          ? "text-amber-500"
                          : "text-[#255841]"
                    }`}
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-1 sm:mt-2">
                  <p
                    className={`font-mono text-base font-bold tabular-nums sm:text-lg ${
                      estrategia === "spots"
                        ? "text-rose-700"
                        : estrategia === "plafon"
                          ? "text-amber-800"
                          : "text-[#255841]"
                    }`}
                  >
                    {metrica.potenciaW} W
                  </p>
                  <span
                    className={`rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-medium sm:px-2 sm:text-[9.5px] ${
                      estrategia === "camadas"
                        ? "border-[#3A7D5E]/25 bg-[#EBF3EE] text-[#255841]"
                        : estrategia === "plafon"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    {estrategia === "spots" ? "Base" : `−${economiaWattsVsSpotsPct}% W`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF5EF]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      estrategia === "camadas"
                        ? "bg-[#255841]"
                        : estrategia === "plafon"
                          ? "bg-amber-400"
                          : "bg-rose-400"
                    }`}
                    style={{
                      width: `${Math.round((metrica.potenciaW / METRICAS_LIVING.spots.potenciaW) * 100)}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[10.5px] leading-snug text-[#52605B] sm:text-[11px]">
                  {metrica.densidadeWm2.toFixed(1).replace(".", ",")} W/m² · ~R${" "}
                  {metrica.custoAnualRs}/ano*
                </p>
              </div>

              <div className="rounded-2xl border border-[#DCE4DF] bg-white p-3 sm:p-4">
                <div className="flex items-center justify-between gap-1 text-[#6B7570]">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider sm:text-[10px]">
                    Lux médio (est.)
                  </span>
                  <Sun className="size-4 shrink-0 text-amber-500" />
                </div>
                <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-[#18221F] sm:mt-2 sm:text-lg">
                  ~{metrica.luxUteisMedios} lux
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF5EF]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      estrategia === "camadas"
                        ? "bg-[#255841]"
                        : estrategia === "plafon"
                          ? "bg-amber-400"
                          : "bg-rose-400"
                    }`}
                    style={{
                      width: `${Math.round((metrica.luxUteisMedios / MAX_LUX_LIVING) * 100)}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[10.5px] leading-snug text-[#52605B] sm:text-[11px]">
                  No plano a 0,75 m · UF {metrica.ufEstimado.toFixed(2).replace(".", ",")} ·{" "}
                  {metrica.uniformidade}
                  {estrategia === "camadas" &&
                    ". Menos lux no plano, mas teto e paredes claros dão sensação de sala iluminada; a leitura tem luz própria."}
                </p>
              </div>

              <div className="rounded-2xl border border-[#DCE4DF] bg-white p-3 sm:p-4">
                <div className="flex items-center justify-between gap-1 text-[#6B7570]">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider sm:text-[10px]">
                    Eficácia ref.
                  </span>
                  <Layers className="size-4 shrink-0 text-[#3A7D5E]" />
                </div>
                <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-[#18221F] sm:mt-2 sm:text-lg">
                  {metrica.eficaciaRefLmW} lm/W
                </p>
                <p className="mt-1.5 text-[10.5px] leading-snug text-[#52605B] sm:text-[11px]">
                  Premissa ilustrativa; fitas difusas ou luz indireta podem entregar menos
                </p>
              </div>

              <div className="rounded-2xl border border-[#DCE4DF] bg-white p-3 sm:p-4">
                <div className="flex items-center justify-between gap-1 text-[#6B7570]">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider sm:text-[10px]">
                    Ofuscamento
                  </span>
                  <Eye className="size-4 shrink-0 text-sky-600" />
                </div>
                <p className="mt-1.5 font-mono text-base font-bold capitalize text-[#18221F] sm:mt-2 sm:text-lg">
                  {metrica.ofuscamento}
                </p>
                <p className="mt-1.5 text-[10.5px] leading-snug text-[#52605B] sm:text-[11px]">
                  {metrica.notaOfuscamento} (avaliação qualitativa)
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 text-xs text-[#52605B]">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 size-4 shrink-0 text-[#255841]" />
                <p className="leading-relaxed">
                  <strong>Indicadores numéricos não cadastrados para o Home Office:</strong> esta
                  aba apresenta apenas a comparação visual das cenas (`12 spots 5+5+2`, `2 painéis
                  embutidos` e `cortineiro + linear + tarefa`). É o mesmo escritório de 16 m² do
                  estudo de caso 04. Potências instaladas e arquivos fotométricos precisam ser
                  definidos antes de exibir Watts, lux ou custo anual.
                </p>
              </div>
            </div>
          )}

          {/* RODAPÉ */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EAE3] pt-3 text-[10.5px] text-[#6B7570] sm:text-[11px]">
            <span>
              *Estudo ilustrativo do Living pelo Método dos Lúmens (16 m², ~4,0 × 4,0 m, plano útil
              0,75 m, MF 0,80; UF estimado 0,60 / 0,55 / 0,32; eficácias de referência 65 / 92 / 110
              lm/W; 5 h/dia · 1.825 h/ano a R$ 0,92/kWh, tarifa de exemplo). Lux é só no plano
              horizontal; não mede a luz em paredes e teto. Não substitui cálculo fotométrico
              executivo (DIALux/Relux).
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[#255841]">
              <Sparkles className="size-3" />
              Ref.: ABNT NBR ISO/CIE 8995-1 · Inspirado em critérios WELL v2 Light
            </span>
          </div>
        </div>
      </article>

      {/* MODAL TELA CHEIA / REELS (CLARO, SEM FUNDO PRETO) */}
      {modoTelaCheia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualização ampliada do simulador de iluminação"
          className="fixed inset-0 z-[100] flex h-[100dvh] flex-col justify-between bg-[#F7FAF8]/98 px-3 pt-3 pb-4 text-[#18221F] backdrop-blur-sm sm:px-6 sm:py-5"
        >
          {/* Barra superior */}
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setModalEmpilhado(true)}
                  aria-pressed={modalEmpilhado}
                  className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                    modalEmpilhado ? "bg-[#EBF3EE] text-[#255841]" : "text-[#52605B]"
                  }`}
                >
                  Empilhado
                </button>
                <button
                  type="button"
                  onClick={() => setModalEmpilhado(false)}
                  aria-pressed={!modalEmpilhado}
                  className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                    !modalEmpilhado ? "bg-[#EBF3EE] text-[#255841]" : "text-[#52605B]"
                  }`}
                >
                  Zoom / Foco
                </button>
              </div>

              <button
                type="button"
                onClick={() => trocarAmbiente(isLiving ? "office" : "living")}
                className="rounded-xl border border-[#DCE4DF] bg-white px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-[#2E3532] cursor-pointer"
              >
                {amb.labelCurto}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModoTelaCheia(false)}
              aria-label="Fechar tela cheia"
              className="grid size-9 place-items-center rounded-full border border-[#DCE4DF] bg-white text-[#18221F] hover:bg-[#EEF5EF] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Área central ampliada */}
          <div className="mx-auto my-auto flex w-full max-w-5xl flex-col gap-2 py-2">
            {modalEmpilhado ? (
              <div className="grid gap-2 md:grid-cols-2">
                {(["spots", estrategiaDepoisComparador] as EstrategiaLuzId[]).map((id, idx) => (
                  <div
                    key={`modal-stack-${id}`}
                    className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[#E2EAE3] bg-[#EEF5EF]"
                  >
                    <img
                      src={amb.imagens[id]}
                      alt={amb.alt}
                      draggable={false}
                      className="absolute inset-0 z-0 h-full w-full object-cover transition-[filter] duration-500 ease-out motion-reduce:transition-none"
                      style={{ filter: filtroFoto }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 z-10 mix-blend-color"
                      style={{ backgroundImage: kelvinMaskGradient }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 z-10"
                      style={{ backgroundImage: kelvinWashGradient }}
                    />
                    {mapaFotonico && (
                      <div className="pointer-events-none absolute inset-0 z-20">
                        <MapaFotonicoLuz
                          ambiente={ambiente}
                          estrategia={id}
                          beamColor={corInfo.beamColor}
                        />
                      </div>
                    )}
                    <span
                      className={`absolute top-2 left-2 z-30 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wide backdrop-blur-md shadow-2xs ${
                        idx === 0
                          ? "border-rose-200/90 bg-white/88 text-rose-800"
                          : "border-[#3A7D5E]/30 bg-white/88 text-[#255841]"
                      }`}
                    >
                      {idx === 0 ? "Antes" : "Depois"} · {TEXTOS_POR_AMBIENTE[ambiente][id].titulo}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <div
                  className={`relative mx-auto w-full overflow-hidden rounded-2xl border border-[#E2EAE3] bg-[#EEF5EF] ${
                    focoMobile === "inteira"
                      ? "aspect-[16/9] max-h-[62dvh]"
                      : "aspect-square max-h-[62dvh] sm:aspect-[16/9]"
                  }`}
                >
                  <div
                    className={`relative h-full transition-transform duration-500 ease-out sm:!w-full sm:!translate-x-0 ${
                      focoMobile !== "inteira" ? "w-[177.78%]" : "w-full"
                    }`}
                    style={
                      focoMobile !== "inteira"
                        ? { transform: TRANSLATE_POR_FOCO[focoMobile] }
                        : undefined
                    }
                  >
                    <img
                      src={amb.imagens[estrategia]}
                      alt={amb.alt}
                      draggable={false}
                      className="absolute inset-0 z-0 h-full w-full object-cover transition-[filter] duration-500 ease-out motion-reduce:transition-none"
                      style={{ filter: filtroFoto }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 z-10 mix-blend-color"
                      style={{ backgroundImage: kelvinMaskGradient }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 z-10"
                      style={{ backgroundImage: kelvinWashGradient }}
                    />
                    {mapaFotonico && (
                      <div className="pointer-events-none absolute inset-0 z-20">
                        <MapaFotonicoLuz
                          ambiente={ambiente}
                          estrategia={estrategia}
                          beamColor={corInfo.beamColor}
                          ocultarEtiquetasMobile={focoMobile === "inteira"}
                        />
                      </div>
                    )}
                  </div>
                  <span
                    className={`pointer-events-none absolute top-2 left-2 z-30 rounded-full border px-2.5 py-0.5 font-mono text-[9.5px] font-semibold tracking-wide backdrop-blur-md shadow-2xs ${est.tagClasse}`}
                  >
                    {est.tagStatus}
                  </span>
                </div>

                {/* Botões de foco no mobile dentro da tela cheia */}
                <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#DCE4DF] bg-white p-1 text-[11px] font-semibold sm:hidden">
                  {OPCOES_FOCO_MOBILE.map((opt) => (
                    <button
                      key={`modal-foco-${opt.id}`}
                      type="button"
                      onClick={() => setFocoMobile(opt.id)}
                      aria-pressed={focoMobile === opt.id}
                      className={`rounded-lg py-1.5 transition-colors cursor-pointer ${
                        focoMobile === opt.id ? "bg-[#EBF3EE] text-[#255841]" : "text-[#52605B]"
                      }`}
                    >
                      {isLiving ? opt.labelLiving : opt.labelOffice}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Chips de legenda discretos no mobile dentro do modal */}
            {mapaFotonico && (
              <div className="flex flex-wrap items-center gap-1 sm:hidden">
                {(modalEmpilhado
                  ? TEXTOS_POR_AMBIENTE[ambiente][estrategiaDepoisComparador].legendasMapa
                  : est.legendasMapa
                ).map((leg) => (
                  <span
                    key={`modal-leg-${leg}`}
                    className="rounded-full border border-[#DCE4DF] bg-white px-2 py-0.5 font-mono text-[9.5px] font-medium text-[#2E3532]"
                  >
                    {leg}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Controles compactos claros no rodapé do modal */}
          <div className="mx-auto w-full max-w-5xl space-y-2 rounded-2xl border border-[#DCE4DF] bg-white p-2.5 shadow-xs sm:p-3">
            <div className="grid grid-cols-3 gap-1.5">
              {(["spots", "plafon", "camadas"] as EstrategiaLuzId[]).map((id) => (
                <button
                  key={`modal-est-${id}`}
                  type="button"
                  onClick={() => trocarEstrategia(id)}
                  className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    estrategia === id
                      ? id === "spots"
                        ? "border-rose-300 bg-rose-50/80 text-rose-800"
                        : id === "plafon"
                          ? "border-amber-300 bg-amber-50/80 text-amber-900"
                          : "border-[#3A7D5E]/40 bg-[#EBF3EE] text-[#255841]"
                      : "border-[#E2EAE3] bg-[#F7FAF8] text-[#52605B]"
                  }`}
                >
                  {TEXTOS_POR_AMBIENTE[ambiente][id].ordem} ·{" "}
                  {TEXTOS_POR_AMBIENTE[ambiente][id].tituloCurto}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-1">
                <input
                  type="range"
                  min={2200}
                  max={6500}
                  step={100}
                  value={kelvin}
                  onChange={(e) => setKelvin(Number(e.currentTarget.value))}
                  aria-label="Temperatura de cor em Kelvin"
                  className="h-2 min-w-0 flex-1 accent-[#255841]"
                />
                <span className="w-12 text-right font-mono text-[11px] font-semibold tabular-nums text-[#18221F]">
                  {kelvin}K
                </span>
              </div>
              <div
                role="group"
                aria-label="Índice de reprodução de cor (IRC)"
                className="inline-flex rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] p-0.5"
              >
                {([70, 80, 97] as IrcNivel[]).map((v) => (
                  <button
                    key={`modal-irc-${v}`}
                    type="button"
                    onClick={() => setIrc(v)}
                    aria-pressed={irc === v}
                    className={`rounded-md px-2 py-1 font-mono text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      irc === v ? "bg-[#DDEBE2] text-[#255841]" : "text-[#52605B] hover:bg-white"
                    }`}
                  >
                    IRC {v}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMapaFotonico((p) => !p)}
                className={`ml-auto rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer sm:ml-0 ${
                  mapaFotonico
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-[#DCE4DF] bg-[#F7FAF8] text-[#52605B]"
                }`}
              >
                Mapa
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

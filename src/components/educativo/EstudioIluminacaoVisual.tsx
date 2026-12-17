import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  Flame,
  Info,
  Layers,
  Lightbulb,
  Moon,
  Palette,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";

type EstrategiaLuzId = "spots" | "plafon" | "camadas";
type AmbienteLuzId = "living" | "office";
type IrcNivel = 70 | 80 | 97;

interface EstrategiaTexto {
  ordem: string;
  titulo: string;
  subtitulo: string;
  tagStatus: string;
  tagCor: string;
  luminarias: string;
  resumoHumano: string;
  explicacaoFisica: string;
}

interface EstrategiaMetrica {
  potenciaW: number;
  densidadeWm2: number;
  eficaciaRefLmW: number;
  ufEstimado: number;
  luxUteisMedios: number;
  uniformidade: string;
  ugr: number;
  custoAnualRs: number;
}

const AREA_ESTUDO_LIVING_M2 = 16;
const MF_ESTUDO = 0.8;
const TARIFA_KWH_RS = 0.92;
const HORAS_ANO = 1825; // 5 h/dia × 365 dias

function calcLuxMedio(potenciaW: number, lmW: number, uf: number): number {
  return Math.round((potenciaW * lmW * uf * MF_ESTUDO) / AREA_ESTUDO_LIVING_M2);
}

function calcCustoAnualRs(potenciaW: number): number {
  return Math.round((potenciaW / 1000) * HORAS_ANO * TARIFA_KWH_RS);
}

const METRICAS_LIVING: Record<EstrategiaLuzId, EstrategiaMetrica> = {
  spots: {
    potenciaW: 90,
    densidadeWm2: 90 / AREA_ESTUDO_LIVING_M2,
    eficaciaRefLmW: 65,
    ufEstimado: 0.42,
    luxUteisMedios: calcLuxMedio(90, 65, 0.42), // ~123 lux
    uniformidade: "Baixa (poças + sombra)",
    ugr: 24,
    custoAnualRs: calcCustoAnualRs(90), // ~R$ 151/ano
  },
  plafon: {
    potenciaW: 72,
    densidadeWm2: 72 / AREA_ESTUDO_LIVING_M2,
    eficaciaRefLmW: 92,
    ufEstimado: 0.62,
    luxUteisMedios: calcLuxMedio(72, 92, 0.62), // ~205 lux
    uniformidade: "Média (difusa, sem relevo)",
    ugr: 22,
    custoAnualRs: calcCustoAnualRs(72), // ~R$ 121/ano
  },
  camadas: {
    potenciaW: 56,
    densidadeWm2: 56 / AREA_ESTUDO_LIVING_M2,
    eficaciaRefLmW: 125,
    ufEstimado: 0.52,
    luxUteisMedios: calcLuxMedio(56, 125, 0.52), // ~182 lux
    uniformidade: "Alta (forro + planos verticais)",
    ugr: 15,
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
      subtitulo: "Mais Watts · efeito caverna",
      tagStatus: "90 W · Efeito caverna & ofuscamento",
      tagCor: "bg-rose-600 text-white",
      luminarias: "9 spots embutidos de 10 W (grade 3×3 · facho 30° = 90 W)",
      resumoHumano:
        "Mesmo com 9 spots ligados (90 W), o teto e o alto das paredes ficam escuros (efeito caverna), surgem círculos marcados no piso, conchas de luz nas paredes próximas e sombras mais duras sob os móveis.",
      explicacaoFisica:
        "Spots diretos com facho estreito (30°) concentram a luz para baixo e deixam o forro e o topo das paredes em penumbra. A sensação de claridade depende bastante da luz refletida nas superfícies verticais. Reflexos na TV ocorrem apenas quando a luminária cai no ângulo espelhado do observador.",
    },
    plafon: {
      ordem: "02",
      titulo: "2 painéis embutidos",
      subtitulo: "Luz plana & reflexo na TV",
      tagStatus: "72 W · Luz plana & reflexo na TV",
      tagCor: "bg-amber-600 text-white",
      luminarias: "2 painéis LED embutidos de 36 W em profundidade no eixo (120° = 72 W)",
      resumoHumano:
        "Os dois painéis de 36 W rentes ao teto clareiam de modo uniforme com menos potência que os 9 spots, mas deixam a sala plana e sem profundidade, além de gerar reflexo difuso visível no terço superior da TV e nas esquadrias de vidro.",
      explicacaoFisica:
        "Luminárias difusas de abertura ampla (120°) espalham luz por igual sem ângulo de corte nem hierarquia entre planos. Como o painel frontal fica no ângulo espelhado entre o sofá e a tela, a luz aparece como uma faixa clara no topo da TV.",
    },
    camadas: {
      ordem: "03",
      titulo: "Iluminação em camadas",
      subtitulo: "−38% Watts · mais conforto",
      tagStatus: "56 W · Inspirado em critérios WELL",
      tagCor: "bg-[#255841] text-white",
      luminarias:
        "Cortineiro em L 26 W (~6,5 m × 4,0 W/m) + 3 trechos painel TV/rack 20 W (~6,6 m × ~3,0 W/m, baixa potência ou dimerizados) + leitura 10 W",
      resumoHumano:
        "Com menos potência que os 9 spots, o espaço ganha profundidade e conforto: luz indireta no cortineiro, linear no travertino e sob o rack, e apoio de leitura ao lado do sofá — valorizando texturas sem jogar reflexo direto na tela da TV.",
      explicacaoFisica:
        "A combinação de luz indireta, lavagem vertical e foco local aproveita a refletância do teto e das paredes claras. Como a sanca e as fitas da TV não ficam no ângulo espelhado do sofá para a tela, não há reflexo direto visível nesta cena. Nota: se os ~13,1 m de fita usarem 4,8 W/m a 100% (sem dimerização), a potência sobe para ~73 W.",
    },
  },
  office: {
    spots: {
      ordem: "01",
      titulo: "12 spots quadrados",
      subtitulo: "Grade 5+5+2 · cena base",
      tagStatus: "Ofuscamento visual · imagem ilustrativa",
      tagCor: "bg-rose-600 text-white",
      luminarias: "12 spots embutidos quadrados (arranjo assimétrico 5 + 5 + 2 · dados W não cadastrados)",
      resumoHumano:
        "Cenário ilustrativo com 12 spots quadrados em distribuição irregular na última fileira e brilho acentuado incidindo sobre a tela do monitor (o efeito visual de reflexo nesta foto é exagerado para fins didáticos).",
      explicacaoFisica:
        "Em telas verticais brilhantes, luminárias pontuais acima e atrás da posição do usuário tendem a formar pontos de ofuscamento refletido. A área, a potência por spot e o arquivo fotométrico deste escritório não estão cadastrados neste estudo.",
    },
    plafon: {
      ordem: "02",
      titulo: "2 painéis embutidos",
      subtitulo: "Eixo vertical · luz difusa",
      tagStatus: "Luz plana · reflexo nos vidros",
      tagCor: "bg-amber-600 text-white",
      luminarias: "2 painéis LED retangulares embutidos alinhados em profundidade (dados W não cadastrados)",
      resumoHumano:
        "Dois painéis largos embutidos geram luz uniforme e aparência mais institucional, com reflexo bem visível nas esquadrias e nos armários brilhantes. Embora esta imagem não mostre clarão no monitor, o painel frontal pode refletir na tela em ângulos específicos.",
      explicacaoFisica:
        "Grandes superfícies emissoras difusas reduzem sombras e hierarquia visual. Quando posicionadas próximas ao ângulo espelhado entre o observador e superfícies reflexivas (vidros, laca ou monitores brilhantes), produzem faixas claras contínuas.",
    },
    camadas: {
      ordem: "03",
      titulo: "Camadas + tarefa",
      subtitulo: "Cortineiro + linear + mesa",
      tagStatus: "Inspirado em critérios WELL · ilustrativo",
      tagCor: "bg-[#255841] text-white",
      luminarias: "Cortineiro em L + perfil linear central + luminária articulada de mesa (dados W não cadastrados)",
      resumoHumano:
        "A luz indireta no cortineiro reduz o contraste com as janelas à noite, o perfil linear ilumina o plano da mesa fora do ângulo direto de reflexão da tela e a luminária articulada reforça o foco de tarefa.",
      explicacaoFisica:
        "Nota de continuidade das imagens: nesta foto do escritório, além da iluminação, o ar-condicionado split é substituído por grelha linear no forro e surgem vasos de plantas e luminária de mesa. Os cálculos numéricos ficam restritos ao Living de 16 m².",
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
    imagens: Record<EstrategiaLuzId, string>;
    alt: string;
    descricaoBase: string;
  }
> = {
  living: {
    label: "Living à Noite · 21h",
    imagens: {
      spots: "/images/educativo/living-luz-spots.jpeg",
      plafon: "/images/educativo/living-luz-plafon.jpeg",
      camadas: "/images/educativo/living-luz-camadas.jpeg",
    },
    alt: "Estudo de caso ilustrativo: living à noite comparando 9 spots (30°), 2 painéis embutidos de 36 W e iluminação em camadas",
    descricaoBase:
      "Compare em um estudo ilustrativo de 16 m² 9 spots focais (90 W), 2 painéis embutidos (72 W) e iluminação em camadas (56 W, dimerizada).",
  },
  office: {
    label: "Home Office (Entardecer)",
    imagens: {
      spots: "/images/educativo/office-ar-luz-base.jpg",
      plafon: "/images/educativo/office-luz-plafon.jpg",
      camadas: "/images/educativo/office-ar-luz-solucao.jpg",
    },
    alt: "Estudo de caso ilustrativo: home office no entardecer comparando 12 spots quadrados, 2 painéis embutidos e iluminação em camadas",
    descricaoBase:
      "Comparação visual entre 12 spots quadrados (5+5+2), 2 painéis retangulares embutidos e iluminação em camadas (números de potência e lux não cadastrados para este ambiente).",
  },
};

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
      notaUso: "Favorece tarefas e leitura durante o dia; à noite, prefira reduzir intensidade e temperatura.",
    };
  }
  return {
    tintRgba,
    softWashRgba,
    beamColor: "#bfdbfe",
    nomeFaixa: "Branco frio",
    notaUso: "Mais comum em áreas técnicas e de serviço; tende a deixar madeira e pele acinzentadas.",
  };
}

/** Seta tracejada animada com contorno escuro (halo) para manter leitura em fundos claros e escuros */
function SetaFotonica({
  d,
  stroke,
  markerId,
  dash = "9 7",
  dur = "1.35s",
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
        stroke="rgba(15, 23, 42, 0.65)"
        strokeWidth="5.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dash}
        markerEnd={`url(#${markerId})`}
        markerStart={markerStartId ? `url(#${markerStartId})` : undefined}
      >
        <animate attributeName="stroke-dashoffset" from="16" to="0" dur={dur} repeatCount="indefinite" />
      </path>
    </g>
  );
}

function EtiquetaMapa({
  x,
  y,
  texto,
  width,
  bg,
  textColor,
}: {
  x: number;
  y: number;
  texto: string;
  width: number;
  bg: string;
  textColor: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        width={width}
        height="30"
        rx="15"
        fill={bg}
        fillOpacity="0.93"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.2"
      />
      <text
        x={width / 2}
        y="19"
        textAnchor="middle"
        fill={textColor}
        fontSize="11"
        fontWeight="700"
        fontFamily="monospace"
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
}: {
  ambiente: AmbienteLuzId;
  estrategia: EstrategiaLuzId;
  beamColor: string;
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
          <stop offset="0%" stopColor="#fda4af" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#fb7185" stopOpacity="0.14" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={`${uid}-cone-amber`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#fcd34d" stopOpacity="0.28" />
          <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.12" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={`${uid}-cone-emerald`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.26" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0.02" />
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
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.8 5 L 1 8.5 z" fill={m.color} />
          </marker>
        ))}
      </defs>

      {/* ── LIVING · 01: 9 SPOTS (30°) ── */}
      {ambiente === "living" && estrategia === "spots" && (
        <g>
          {/* Cones 30° bem legíveis (sem mix-blend-mode isolado) */}
          <polygon points="240,70 272,70 345,480 165,480" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="584,70 616,70 692,485 508,485" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="924,70 956,70 1040,500 850,500" fill={`url(#${uid}-cone-rose)`} />

          {/* Linhas de borda do cone central e direito para evidenciar o facho estreito */}
          <path
            d="M 584 72 L 508 465 M 616 72 L 692 465 M 924 72 L 850 488 M 956 72 L 1040 488"
            fill="none"
            stroke="#fda4af"
            strokeWidth="1.4"
            strokeDasharray="5 5"
            opacity="0.72"
          />

          {/* Poças marcadas no piso */}
          <ellipse cx="600" cy="485" rx="76" ry="14" fill="none" stroke="#fda4af" strokeWidth="2" strokeDasharray="6 4" opacity="0.85" />
          <ellipse cx="945" cy="500" rx="86" ry="16" fill="none" stroke="#fda4af" strokeWidth="2.4" strokeDasharray="6 4" opacity="0.95" />

          {/* Arco indicando facho de 30° sob o spot central */}
          <SetaFotonica d="M 600 76 L 600 462" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <path d="M 575 132 Q 600 146 625 132" fill="none" stroke="#fda4af" strokeWidth="2.2" />
          <EtiquetaMapa x={634} y={108} width={96} texto="FACHO 30°" bg="#881337" textColor="#ffe4e6" />

          {/* Flecha de teto escuro (efeito caverna) */}
          <SetaFotonica d="M 792 126 L 792 52" stroke="#fda4af" markerId={`${uid}-arr-rose`} dur="1.7s" />
          <EtiquetaMapa x={734} y={132} width={118} texto="TETO ESCURO" bg="#0f172a" textColor="#fda4af" />

          {/* Arco e seta da concha ("scallop") na parede branca do fundo sob o spot 3R */}
          <path
            d="M 730 306 Q 772 248 814 306"
            fill="none"
            stroke="rgba(15, 23, 42, 0.65)"
            strokeWidth="5"
          />
          <path
            d="M 730 306 Q 772 248 814 306"
            fill="none"
            stroke="#fda4af"
            strokeWidth="2.6"
          />
          <SetaFotonica d="M 772 214 L 772 290" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <line x1="704" y1="286" x2="732" y2="286" stroke="#fda4af" strokeWidth="2" />
          <EtiquetaMapa x={560} y={271} width={144} texto="CONCHA NA PAREDE" bg="#881337" textColor="#ffe4e6" />

          {/* Flecha até a poça marcada no piso à direita */}
          <SetaFotonica d="M 940 76 L 945 480" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <circle cx="945" cy="498" r="6" fill="#fb7185" stroke="#ffffff" strokeWidth="2" />
          <EtiquetaMapa x={720} y={483} width={132} texto="POÇA NO PISO" bg="#7f1d1d" textColor="#fef2f2" />

          {/* Pílulas de rodapé */}
          <EtiquetaMapa x={48} y={592} width={236} texto="9 SPOTS · FACHO 30° · 90 W" bg="#7f1d1d" textColor="#fef2f2" />
          <EtiquetaMapa x={944} y={592} width={208} texto="TETO E TOPO EM SOMBRA" bg="#0f172a" textColor="#fda4af" />
        </g>
      )}

      {/* ── LIVING · 02: 2 PAINÉIS EMBUTIDOS (120°) ── */}
      {ambiente === "living" && estrategia === "plafon" && (
        <g>
          {/* Leque difuso largo de 120° */}
          <polygon points="534,112 666,112 1085,590 115,590" fill={`url(#${uid}-cone-amber)`} />
          <path
            d="M 534 112 L 115 590 M 666 112 L 1085 590"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            opacity="0.72"
          />

          {/* Destaque discreto nos 2 painéis alinhados em profundidade */}
          <rect x="534" y="57" width="132" height="55" rx="3" fill="none" stroke="#fcd34d" strokeWidth="2" opacity="0.9" />
          <rect x="562" y="176" width="76" height="21" rx="2" fill="none" stroke="#fcd34d" strokeWidth="1.8" opacity="0.85" />

          {/* Setas de abertura ampla 120° */}
          <SetaFotonica d="M 536 112 L 385 268" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <SetaFotonica d="M 664 112 L 775 230" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <EtiquetaMapa x={534} y={130} width={132} texto="ABERTURA 120°" bg="#78350f" textColor="#fef3c7" />

          {/* Trajeto real do reflexo do painel frontal na TV (topo da tela em 960, 259) */}
          <SetaFotonica d="M 642 108 L 950 255" stroke="#fcd34d" markerId={`${uid}-arr-amber`} dur="1.25s" />
          <SetaFotonica d="M 950 262 L 265 356" stroke="#fcd34d" markerId={`${uid}-arr-amber`} dur="1.25s" />
          <circle cx="960" cy="259" r="7.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="2.2" />
          <line x1="960" y1="250" x2="960" y2="196" stroke="#fcd34d" strokeWidth="2" />
          <EtiquetaMapa x={885} y={165} width={150} texto="REFLEXO NA TV" bg="#78350f" textColor="#fef3c7" />

          {/* Pílulas de rodapé */}
          <EtiquetaMapa x={48} y={592} width={250} texto="2 PAINÉIS 36 W (120°) · 72 W" bg="#78350f" textColor="#fef3c7" />
          <EtiquetaMapa x={872} y={592} width={280} texto="LUZ PLANA · REFLEXO DIFUSO NA TV" bg="#78350f" textColor="#fef3c7" />
        </g>
      )}

      {/* ── LIVING · 03: CAMADAS (56 W) ── */}
      {ambiente === "living" && estrategia === "camadas" && (
        <g>
          {/* Rebate suave do cortineiro esquerdo e do fundo */}
          <polygon points="0,35 340,224 620,210 120,0" fill={`url(#${uid}-cone-emerald)`} />
          {/* Cone suave da luminária de leitura junto ao sofá */}
          <polygon points="154,328 182,328 242,445 104,445" fill={`url(#${uid}-cone-emerald)`} />

          {/* Setas de luz indireta e lavagem vertical */}
          <SetaFotonica d="M 92 78 Q 220 108 338 152" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} />
          <SetaFotonica d="M 540 218 L 540 128" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} dur="1.5s" />
          <SetaFotonica d="M 985 178 L 985 218" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} dur="1.6s" />
          <SetaFotonica d="M 985 408 L 985 376" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} dur="1.6s" />
          <SetaFotonica d="M 168 334 L 182 418" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} dur="1.4s" />

          <EtiquetaMapa x={900} y={118} width={174} texto="TV SEM REFLEXO DIRETO" bg="#14532d" textColor="#ecfdf5" />
          <EtiquetaMapa x={228} y={388} width={118} texto="APOIO LEITURA" bg="#14532d" textColor="#ecfdf5" />

          {/* Pílulas de rodapé */}
          <EtiquetaMapa x={48} y={592} width={286} texto="CORTINEIRO + PAINEL TV + LEITURA" bg="#14532d" textColor="#ecfdf5" />
          <EtiquetaMapa x={962} y={592} width={190} texto="LUZ INDIRETA · 56 W" bg="#14532d" textColor="#ecfdf5" />
        </g>
      )}

      {/* ── HOME OFFICE · 01: 12 SPOTS (5+5+2) ── */}
      {ambiente === "office" && estrategia === "spots" && (
        <g>
          <polygon points="468,38 504,38 565,335 415,335" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="586,38 622,38 678,335 532,335" fill={`url(#${uid}-cone-rose)`} />
          <polygon points="710,38 746,38 804,335 654,335" fill={`url(#${uid}-cone-rose)`} />
          <SetaFotonica d="M 604 48 L 604 328" stroke="#fda4af" markerId={`${uid}-arr-rose`} />
          <SetaFotonica d="M 488 48 L 555 322" stroke="#fda4af" markerId={`${uid}-arr-rose`} dur="1.45s" />
          <SetaFotonica d="M 726 48 L 652 322" stroke="#fda4af" markerId={`${uid}-arr-rose`} dur="1.45s" />
          <circle cx="604" cy="340" r="7" fill="#fb7185" stroke="#ffffff" strokeWidth="2" />
          <EtiquetaMapa x={48} y={592} width={296} texto="12 SPOTS (5+5+2) · BRILHO NA TELA" bg="#881337" textColor="#ffe4e6" />
        </g>
      )}

      {/* ── HOME OFFICE · 02: 2 PAINÉIS RETANGULARES ── */}
      {ambiente === "office" && estrategia === "plafon" && (
        <g>
          <polygon points="460,104 790,104 1080,530 165,530" fill={`url(#${uid}-cone-amber)`} />
          <rect x="460" y="48" width="330" height="58" rx="3" fill="none" stroke="#fcd34d" strokeWidth="2" opacity="0.9" />
          <rect x="512" y="178" width="224" height="20" rx="2" fill="none" stroke="#fcd34d" strokeWidth="1.8" opacity="0.85" />
          <SetaFotonica d="M 462 96 L 235 225" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <SetaFotonica d="M 788 96 L 1080 220" stroke="#fcd34d" markerId={`${uid}-arr-amber`} />
          <EtiquetaMapa x={48} y={592} width={316} texto="2 PAINÉIS · REFLEXO NOS VIDROS/ARMÁRIO" bg="#78350f" textColor="#fef3c7" />
        </g>
      )}

      {/* ── HOME OFFICE · 03: CAMADAS + TAREFA ── */}
      {ambiente === "office" && estrategia === "camadas" && (
        <g>
          <polygon points="0,30 390,224 830,224 80,0" fill={`url(#${uid}-cone-emerald)`} />
          <SetaFotonica d="M 215 74 Q 360 112 495 148" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} />
          <SetaFotonica d="M 624 190 L 624 318" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} dur="1.5s" />
          <SetaFotonica d="M 468 358 L 444 424" stroke="#6ee7b7" markerId={`${uid}-arr-emerald`} dur="1.4s" />
          <EtiquetaMapa x={48} y={592} width={256} texto="CORTINEIRO + LINEAR + TAREFA" bg="#14532d" textColor="#ecfdf5" />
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
  const [divisorPct, setDivisorPct] = useState<number>(58);
  const [mapaFotonico, setMapaFotonico] = useState<boolean>(false);
  const [arrastando, setArrastando] = useState<boolean>(false);
  const palcoRef = useRef<HTMLDivElement | null>(null);
  const arrastandoRef = useRef(false);

  const amb = AMBIENTES_LUZ[ambiente];
  const est = TEXTOS_POR_AMBIENTE[ambiente][estrategia];
  const corInfo = kelvinParaOverlayRgba(kelvin);
  const isLiving = ambiente === "living";
  const metrica = isLiving ? METRICAS_LIVING[estrategia] : null;

  useEffect(() => {
    (["spots", "plafon", "camadas"] as EstrategiaLuzId[]).forEach((id) => {
      const img = new Image();
      img.src = amb.imagens[id];
    });
  }, [amb]);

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
  const huePorIrc = irc === 70 ? "hue-rotate(11deg)" : irc === 80 ? "hue-rotate(4deg)" : "";
  const sepiaPorKelvin =
    kelvin < 3400 ? Number((((3400 - kelvin) / 1200) * 0.22).toFixed(3)) : 0;
  const filtroIrcAmostra = `saturate(${saturacaoPorIrc}) contrast(${contrastePorIrc}) ${huePorIrc}`.trim();
  const filtroFoto = `${filtroIrcAmostra} sepia(${sepiaPorKelvin})`.trim();

  const centroLuz = isLiving ? "64% 46%" : "54% 42%";
  const kelvinMaskGradient = `radial-gradient(ellipse 84% 92% at ${centroLuz}, ${corInfo.tintRgba} 0%, ${corInfo.tintRgba} 60%, transparent 100%)`;
  const kelvinWashGradient = `radial-gradient(ellipse 80% 88% at ${centroLuz}, ${corInfo.softWashRgba} 0%, transparent 92%)`;
  const estrategiaDepoisComparador: EstrategiaLuzId =
    estrategia === "spots" ? "camadas" : estrategia;

  const economiaWattsVsSpotsPct = metrica
    ? Math.round(
        ((METRICAS_LIVING.spots.potenciaW - metrica.potenciaW) /
          METRICAS_LIVING.spots.potenciaW) *
          100,
      )
    : null;

  return (
    <article
      id="estudio-iluminacao"
      className="overflow-hidden rounded-3xl border border-[#DCE4DF] bg-white shadow-sm scroll-mt-24"
    >
      {/* CABEÇALHO EDITORIAL */}
      <div className="border-b border-[#E2EAE3] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF]/70 px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#3A7D5E]/25 bg-[#EBF3EE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
            <Lightbulb className="size-3.5 text-amber-600" />
            <span>Estudo de Caso Ilustrativo · Iluminação, Cor & Eficiência</span>
          </div>

          <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-white p-1">
            {(["living", "office"] as AmbienteLuzId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setAmbiente(id)}
                aria-pressed={ambiente === id}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  ambiente === id
                    ? "bg-[#255841] text-white"
                    : "text-[#52605B] hover:bg-[#F7FAF8] hover:text-[#18221F]"
                }`}
              >
                {AMBIENTES_LUZ[id].label}
              </button>
            ))}
          </div>
        </div>

        <h2 className="mt-3.5 max-w-4xl text-display text-2xl font-semibold leading-[1.15] text-[#18221F] sm:text-3xl md:text-[34px]">
          Por que encher o teto de spots gasta mais energia e entrega menos conforto visual?
        </h2>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#52605B]">
          {amb.descricaoBase} Ajuste também a temperatura de cor (2200K–6500K) e o efeito
          ilustrativo do <strong className="font-semibold text-[#18221F]">IRC</strong> nos
          materiais.
        </p>

        {/* Seletor das 3 estratégias */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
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
                    setEstrategia(id);
                    if (id === "spots" && modoComparar) setModoComparar(false);
                  }}
                  className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                    ativo
                      ? id === "spots"
                        ? "border-rose-500 bg-rose-50/90 shadow-xs"
                        : id === "plafon"
                          ? "border-amber-500 bg-amber-50/90 shadow-xs"
                          : "border-[#255841] bg-[#255841] text-white shadow-xs"
                      : "border-[#DCE4DF] bg-white hover:border-[#3A7D5E]/50 hover:bg-[#F7FAF8]"
                  }`}
                >
                  <span
                    className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg font-mono text-[10px] font-bold ${
                      ativo
                        ? id === "camadas"
                          ? "bg-white/20 text-white"
                          : id === "spots"
                            ? "bg-rose-600 text-white"
                            : "bg-amber-600 text-white"
                        : "bg-[#EEF5EF] text-[#255841]"
                    }`}
                  >
                    {item.ordem}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-xs font-bold leading-tight ${
                        ativo && id === "camadas" ? "text-white" : "text-[#18221F]"
                      }`}
                    >
                      {item.titulo}
                    </span>
                    <span
                      className={`mt-0.5 block text-[11px] leading-tight ${
                        ativo && id === "camadas" ? "text-emerald-100" : "text-[#6B7570]"
                      }`}
                    >
                      {item.subtitulo}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!modoComparar) {
                  if (estrategia === "spots") setEstrategia("camadas");
                  setDivisorPct(58);
                  setModoComparar(true);
                } else {
                  setModoComparar(false);
                }
              }}
              aria-pressed={modoComparar}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                modoComparar
                  ? "border-[#255841] bg-[#255841] text-white shadow-xs"
                  : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50 hover:bg-[#F7FAF8]"
              }`}
            >
              <ArrowLeftRight className="size-3.5" />
              <span>{modoComparar ? "Comparando cenários" : "Comparar antes e depois"}</span>
            </button>

            <button
              type="button"
              onClick={() => setMapaFotonico((prev) => !prev)}
              aria-pressed={mapaFotonico}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                mapaFotonico
                  ? "border-orange-600 bg-orange-600 text-white shadow-xs"
                  : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-orange-400 hover:bg-orange-50/50"
              }`}
            >
              <Flame className="size-3.5" />
              <span>{mapaFotonico ? "Mapa de Luz & Cones: ligado" : "Ver Mapa de Luz & Cones"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* PALCO FOTOGRÁFICO */}
      <div className="bg-[#0B1120]">
        <div
          ref={palcoRef}
          onPointerDown={(e) => {
            if (!modoComparar) return;
            arrastandoRef.current = true;
            setArrastando(true);
            e.currentTarget.setPointerCapture(e.pointerId);
            atualizarDivisorPorClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!modoComparar || !arrastandoRef.current) return;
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
          className={`relative aspect-[16/9] w-full overflow-hidden select-none ${
            modoComparar ? "cursor-ew-resize touch-none" : ""
          }`}
        >
          {modoComparar ? (
            <>
              <img
                src={amb.imagens[estrategiaDepoisComparador]}
                alt={amb.alt}
                draggable={false}
                className="absolute inset-0 z-0 h-full w-full object-cover"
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
                  className="h-full w-full object-cover"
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
                className="pointer-events-none absolute inset-y-0 z-30 w-0.5 bg-white shadow-[0_0_20px_rgba(0,0,0,0.75)]"
                style={{ left: `${divisorPct}%` }}
              >
                <div
                  className={`absolute top-1/2 left-1/2 flex size-8 sm:size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#255841] text-white shadow-xl transition-transform duration-150 ${
                    arrastando ? "scale-110 ring-4 ring-emerald-400/35" : ""
                  }`}
                >
                  <ArrowLeftRight className="size-3.5 sm:size-4" />
                </div>
              </div>

              <div className="pointer-events-none absolute top-2 left-2 z-30 rounded-full bg-rose-700/88 px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-4 sm:left-4 sm:px-3 sm:py-1 sm:text-[10px]">
                Antes
                <span className="hidden sm:inline">
                  {" "}
                  · {TEXTOS_POR_AMBIENTE[ambiente].spots.titulo}
                </span>
              </div>
              <div className="pointer-events-none absolute top-2 right-2 z-30 rounded-full bg-[#255841]/90 px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-4 sm:right-4 sm:px-3 sm:py-1 sm:text-[10px]">
                Depois
                <span className="hidden sm:inline">
                  {" "}
                  · {TEXTOS_POR_AMBIENTE[ambiente][estrategiaDepoisComparador].titulo}
                </span>
              </div>
            </>
          ) : (
            <>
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
                  />
                </div>
              )}

              <div className="pointer-events-none absolute top-2 left-2 z-30 flex flex-wrap items-center gap-1.5 sm:top-4 sm:left-4 sm:gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider shadow-sm sm:gap-1.5 sm:px-3 sm:py-1 sm:text-[10px] ${est.tagCor}`}
                >
                  {estrategia === "camadas" ? (
                    <CheckCircle2 className="size-3 sm:size-3.5" />
                  ) : (
                    <AlertTriangle className="size-3 sm:size-3.5" />
                  )}
                  {est.tagStatus}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/72 px-2 py-0.5 font-mono text-[8.5px] font-bold text-white backdrop-blur-xs sm:px-3 sm:py-1 sm:text-[10px]">
                  <span
                    className="size-2 rounded-full border border-white/60 sm:size-2.5"
                    style={{ backgroundColor: corInfo.beamColor }}
                  />
                  {kelvin}K · IRC {irc}
                </span>
              </div>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#131C2B] px-4 py-2 text-[11px] text-slate-300 sm:px-6">
          {modoComparar ? (
            <span className="inline-flex items-center gap-1.5">
              <ArrowLeftRight className="size-3.5 text-emerald-400" />
              <span>Arraste a divisória para comparar distribuição de luz, contraste e conforto</span>
            </span>
          ) : (
            <span className="font-mono text-[10.5px] text-slate-300">{est.luminarias}</span>
          )}
        </div>
      </div>

      {/* PAINEL INTERATIVO: KELVIN + IRC */}
      <div className="space-y-6 p-5 sm:p-8">
        <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          {/* Slider Temperatura de Cor */}
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                <Sun className="size-3.5 text-amber-600" />
                <span>Degradê de Temperatura de Cor (Kelvin)</span>
              </div>
              <span className="rounded-full border border-[#DCE4DF] bg-white px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#18221F] tabular-nums">
                {kelvin} K · {corInfo.nomeFaixa}
              </span>
            </div>

            <div className="space-y-2">
              <div className="relative flex items-center">
                <div
                  className="h-3.5 w-full rounded-full border border-black/10 shadow-inner"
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
                  className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 size-5 rounded-full border-2 border-[#18221F] bg-white shadow-md transition-all"
                  style={{ left: `${((kelvin - 2200) / (6500 - 2200)) * 100}%` }}
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {ATALHOS_KELVIN.map((opt) => {
                  const ativo = Math.abs(kelvin - opt.k) <= 150;
                  return (
                    <button
                      key={opt.k}
                      type="button"
                      onClick={() => setKelvin(opt.k)}
                      className={`rounded-xl border px-2 py-1.5 text-center transition-all cursor-pointer ${
                        ativo
                          ? "border-[#255841] bg-[#255841] text-white shadow-2xs"
                          : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50"
                      }`}
                    >
                      <span className="flex items-center justify-center gap-1 font-mono text-[10px] font-bold">
                        <span
                          className="size-2 rounded-full border border-black/15"
                          style={{ backgroundColor: opt.cor }}
                        />
                        {opt.label}
                      </span>
                      <span
                        className={`block truncate text-[9.5px] ${
                          ativo ? "text-emerald-100" : "text-[#6B7570]"
                        }`}
                      >
                        {opt.fase}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2EAE3] bg-white px-3.5 py-2.5 text-xs">
              <div className="flex items-start gap-2">
                <Moon className="mt-0.5 size-4 shrink-0 text-indigo-600" />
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
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                <Palette className="size-3.5 text-[#3A7D5E]" />
                <span>Fidelidade de Cor (IRC / CRI)</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-[#18221F]">IRC {irc}</span>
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
                      ? "border-[#255841] bg-[#255841] text-white shadow-2xs"
                      : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50"
                  }`}
                >
                  <span className="block font-mono text-[11px] font-extrabold">{opt.label}</span>
                  <span
                    className={`mt-0.5 block text-[10px] leading-tight ${
                      irc === opt.v ? "text-emerald-100" : "text-[#6B7570]"
                    }`}
                  >
                    {opt.sub}
                  </span>
                </button>
              ))}
            </div>

            <div className="rounded-lg border border-emerald-100 bg-emerald-50/70 px-2.5 py-2 text-[10.5px] leading-snug text-[#255841]">
              <Info className="mr-1 inline size-3.5 align-text-bottom" />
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
              <div className="grid grid-cols-4 gap-2">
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
                    <span className="mt-1 block truncate text-[10px] font-semibold text-[#2E3532]">
                      {mat.nome}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RESUMO HUMANO + FÍSICA DA LUZ */}
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div
            className={`rounded-2xl border p-4 sm:p-5 ${
              estrategia === "spots"
                ? "border-rose-200 bg-rose-50/60"
                : estrategia === "plafon"
                  ? "border-amber-200 bg-amber-50/60"
                  : "border-[#3A7D5E]/30 bg-[#EEF5EF]/75"
            }`}
          >
            <span
              className={`font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                estrategia === "spots"
                  ? "text-rose-700"
                  : estrategia === "plafon"
                    ? "text-amber-800"
                    : "text-[#255841]"
              }`}
            >
              O que você percebe no ambiente · {est.titulo}
            </span>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[#18221F]">
              {est.resumoHumano}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
              <Info className="size-3.5" />A física da luz (Watts ≠ Claridade)
            </span>
            <p className="mt-2 text-xs leading-relaxed text-[#52605B] sm:text-[13px]">
              {est.explicacaoFisica}
            </p>
          </div>
        </div>

        {/* 4 INDICADORES */}
        {metrica ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Potência instalada
                </span>
                <Zap
                  className={`size-4 ${
                    estrategia === "spots"
                      ? "text-rose-600"
                      : estrategia === "plafon"
                        ? "text-amber-600"
                        : "text-[#255841]"
                  }`}
                />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p
                  className={`font-mono text-lg font-extrabold tabular-nums ${
                    estrategia === "spots"
                      ? "text-rose-700"
                      : estrategia === "plafon"
                        ? "text-amber-700"
                        : "text-[#255841]"
                  }`}
                >
                  {metrica.potenciaW} W
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    estrategia === "camadas"
                      ? "bg-[#EBF3EE] text-[#255841]"
                      : estrategia === "plafon"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {estrategia === "spots" ? "Base (9 spots)" : `−${economiaWattsVsSpotsPct}% W`}
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EEF5EF]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    estrategia === "camadas"
                      ? "bg-[#255841]"
                      : estrategia === "plafon"
                        ? "bg-amber-500"
                        : "bg-rose-600"
                  }`}
                  style={{
                    width: `${Math.round((metrica.potenciaW / METRICAS_LIVING.spots.potenciaW) * 100)}%`,
                  }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#52605B]">
                {metrica.densidadeWm2.toFixed(1).replace(".", ",")} W/m² · ~R$ {metrica.custoAnualRs}/ano*
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Iluminância média (est.)
                </span>
                <Sun className="size-4 text-amber-600" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="font-mono text-lg font-extrabold tabular-nums text-[#18221F]">
                  ~{metrica.luxUteisMedios} lux
                </p>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EEF5EF]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    estrategia === "camadas"
                      ? "bg-[#255841]"
                      : estrategia === "plafon"
                        ? "bg-amber-500"
                        : "bg-rose-600"
                  }`}
                  style={{ width: `${Math.round((metrica.luxUteisMedios / MAX_LUX_LIVING) * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#52605B]">
                Plano 0,75 m · UF {metrica.ufEstimado.toFixed(2).replace(".", ",")} ·{" "}
                {metrica.uniformidade}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Eficácia de referência (sistema)
                </span>
                <Layers className="size-4 text-[#3A7D5E]" />
              </div>
              <p className="mt-2 font-mono text-lg font-extrabold tabular-nums text-[#18221F]">
                {metrica.eficaciaRefLmW} lm/W
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-[#52605B]">
                Premissa ilustrativa; fitas em perfil difuso ou luz indireta podem entregar menos
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Ofuscamento (UGR est.)
                </span>
                <Eye className="size-4 text-sky-600" />
              </div>
              <p className="mt-2 font-mono text-lg font-extrabold tabular-nums text-[#18221F]">
                UGR ~{metrica.ugr}
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-[#52605B]">
                {metrica.ugr <= 16
                  ? "Baixo ofuscamento esperado (referência ≤ 19)"
                  : "Maior risco de cansaço ocular conforme ângulo de visão"}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 text-xs text-[#52605B]">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 size-4 shrink-0 text-[#255841]" />
              <p className="leading-relaxed">
                <strong>Indicadores numéricos não cadastrados para o Home Office:</strong> esta aba
                apresenta apenas a comparação visual das cenas (`12 spots 5+5+2`, `2 painéis
                embutidos` e `cortineiro + linear + tarefa`). Área, potências instaladas e arquivos
                fotométricos precisam ser definidos antes de exibir Watts, lux ou custo anual.
              </p>
            </div>
          </div>
        )}

        {/* RODAPÉ */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EAE3] pt-3 text-[11px] text-[#6B7570]">
          <span>
            *Estudo ilustrativo do Living pelo Método dos Lúmens (16 m², ~4,0 × 4,0 m, plano útil
            0,75 m, MF 0,80; UF estimado 0,42 / 0,62 / 0,52; eficácias de referência 65 / 92 / 125
            lm/W; 5 h/dia · 1.825 h/ano a R$ 0,92/kWh). Não substitui cálculo fotométrico executivo
            (DIALux/Relux).
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
            <Sparkles className="size-3" />
            Ref.: ABNT NBR ISO/CIE 8995-1 · Inspirado em critérios WELL v2 Light
          </span>
        </div>
      </div>
    </article>
  );
}
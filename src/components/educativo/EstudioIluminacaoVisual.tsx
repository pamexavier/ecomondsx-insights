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

interface EstrategiaLuzConfig {
  id: EstrategiaLuzId;
  ordem: string;
  titulo: string;
  subtitulo: string;
  tagStatus: string;
  tagCor: string;
  potenciaW: number;
  densidadeWm2: number;
  eficaciaRealLmW: number;
  luxUteisMedios: number;
  uniformidade: string;
  ugr: number;
  custoAnualRs: number;
  resumoHumano: string;
  explicacaoFisica: string;
  luminarias: string;
}

const ESTRATEGIAS_LUZ: Record<EstrategiaLuzId, EstrategiaLuzConfig> = {
  spots: {
    id: "spots",
    ordem: "01",
    titulo: "Só Spots no teto",
    subtitulo: "Mais Watts · menos conforto",
    tagStatus: "120 W · Efeito caverna & glare",
    tagCor: "bg-rose-600 text-white",
    potenciaW: 120,
    densidadeWm2: 7.5,
    eficaciaRealLmW: 65,
    luxUteisMedios: 165,
    uniformidade: "0,28 (poças + sombra)",
    ugr: 24,
    custoAnualRs: 202,
    luminarias: "12 spots embutidos 10 W (facho 30°)",
    resumoHumano:
      "Mesmo com o teto cheio de spots (120 W ligados!), a sala parece escura nos cantos, cria sombras duras no rosto, ofusca a vista e gera reflexos na TV e no piso.",
    explicacaoFisica:
      "Spots diretos concentram luz em cones estreitos (24°–36°) apontados só para o piso e perdem fluxo em refletores profundos. As paredes ficam escuras — e o cérebro humano julga a claridade de um espaço principalmente pela luz refletida nas paredes verticais.",
  },
  plafon: {
    id: "plafon",
    ordem: "02",
    titulo: "Painel central chapado",
    subtitulo: "Luz plana sem profundidade",
    tagStatus: "72 W · Chapado & reflexo",
    tagCor: "bg-amber-600 text-white",
    potenciaW: 72,
    densidadeWm2: 4.5,
    eficaciaRealLmW: 92,
    luxUteisMedios: 260,
    uniformidade: "0,54 (média)",
    ugr: 22,
    custoAnualRs: 121,
    luminarias: "2 painéis LED embutidos 36 W (120°)",
    resumoHumano:
      "Clareia melhor que os spots gastando menos energia, mas deixa o ambiente com cara de escritório/clínica: apaga a textura da madeira e do travertino e cria clarão direto na tela.",
    explicacaoFisica:
      "Luminárias centrais difusas jogam muita luz para baixo sem modelagem espacial nem controle de ângulo de corte, elevando o índice de ofuscamento (UGR > 21) e reduzindo o contraste arquitetônico.",
  },
  camadas: {
    id: "camadas",
    ordem: "03",
    titulo: "Iluminação em camadas",
    subtitulo: "−53% Watts · +58% lux úteis",
    tagStatus: "56 W · Conforto WELL & alto rendimento",
    tagCor: "bg-[#255841] text-white",
    potenciaW: 56,
    densidadeWm2: 3.5,
    eficaciaRealLmW: 125,
    luxUteisMedios: 260,
    uniformidade: "0,76 (homogênea · 400 lux tarefa)",
    ugr: 15,
    custoAnualRs: 94,
    luminarias: "Sanca indireta 26 W + perfil linear 20 W + tarefa 10 W",
    resumoHumano:
      "Com menos da metade dos Watts dos spots, o ambiente fica muito mais claro, amplo e acolhedor: paredes suavemente lavadas (~260 lux médios + 400 lux na leitura/trabalho), zero reflexo na tela e destaque elegante nos materiais naturais.",
    explicacaoFisica:
      "LEDs lineares de alta eficácia (120–130 lm/W em IRC 95+) combinados em sanca indireta, perfil difuso e luminária de tarefa aproveitam a refletância do teto e das paredes claras para entregar luz homogênea e confortável (UGR ≤ 16) sem desperdiçar potência em poças de luz.",
  },
};

const ATALHOS_KELVIN = [
  { k: 2200, label: "2200K", fase: "Pré-sono", cor: "#FF9B3D" },
  { k: 2700, label: "2700K", fase: "Aconchego", cor: "#FFB86C" },
  { k: 3000, label: "3000K", fase: "Alto padrão", cor: "#FFD39E" },
  { k: 4000, label: "4000K", fase: "Foco diurno", cor: "#FFF1DC" },
  { k: 6500, label: "6500K", fase: "Frio clínico", cor: "#CBE0FF" },
] as const;

const AMBIENTES_LUZ: Record<
  AmbienteLuzId,
  {
    label: string;
    imagens: Record<EstrategiaLuzId, string>;
    alt: string;
    areaM2: number;
  }
> = {
  living: {
    label: "Living à Noite · 21h",
    imagens: {
      spots: "/images/educativo/living-luz-spots.jpg",
      plafon: "/images/educativo/living-luz-plafon.jpg",
      camadas: "/images/educativo/living-luz-camadas.jpg",
    },
    alt: "Estudo de caso ilustrativo: living panorâmico à noite demonstrando reflexo de spots de LED na TV versus iluminação em camadas sem ofuscamento",
    areaM2: 16,
  },
  office: {
    label: "Home Office (Entardecer)",
    imagens: {
      spots: "/images/educativo/office-ar-luz-base.jpg",
      plafon: "/images/educativo/office-luz-plafon.jpg",
      camadas: "/images/educativo/office-ar-luz-solucao.jpg",
    },
    alt: "Estudo de caso ilustrativo: home office no fim da tarde comparando spots 6500K, painel central chapado e iluminação em camadas 3000K",
    areaM2: 16,
  },
};

/** Interpolação suave de temperatura de cor (2200K–6500K) em lavagem óptica realista */
function kelvinParaOverlayRgba(kelvin: number): {
  tintRgba: string;
  softWashRgba: string;
  beamColor: string;
  nomeFaixa: string;
  efeitoCircadiano: string;
  supressaoMelatoninaPct: number;
  horarioIdeal: string;
} {
  const k = Math.max(2200, Math.min(6500, kelvin));

  // Curva contínua quente (2200K) → neutro (3600K) → frio clínico (6500K)
  let tintRgba = "rgba(255, 196, 128, 0.12)";
  let softWashRgba = "rgba(255, 200, 140, 0.04)";
  if (k < 3600) {
    const t = (3600 - k) / (3600 - 2200); // 0 em 3600K → 1 em 2200K
    const g = Math.round(215 - t * 88);
    const b = Math.round(158 - t * 132);
    const aColor = Number((0.06 + t * 0.28).toFixed(3));
    const aWash = Number((0.02 + t * 0.16).toFixed(3));
    tintRgba = `rgba(255, ${g}, ${b}, ${aColor})`;
    softWashRgba = `rgba(255, ${g}, ${b}, ${aWash})`;
  } else {
    const t = (k - 3600) / (6500 - 3600); // 0 em 3600K → 1 em 6500K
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
      nomeFaixa: "Âmbar ultraquente (Vela)",
      efeitoCircadiano: "Preserva 95% da melatonina — ideal 1–2h antes de dormir.",
      supressaoMelatoninaPct: 8,
      horarioIdeal: "21h – 23h30 (Relaxamento)",
    };
  }
  if (k <= 2850) {
    return {
      tintRgba,
      softWashRgba,
      beamColor: "#ffc987",
      nomeFaixa: "Branco super quente",
      efeitoCircadiano: "Aconchego imediato sem estimular alerta excessivo à noite.",
      supressaoMelatoninaPct: 18,
      horarioIdeal: "19h – 22h (Living & Suíte)",
    };
  }
  if (k <= 3400) {
    return {
      tintRgba,
      softWashRgba,
      beamColor: "#ffe1ba",
      nomeFaixa: "Branco quente arquitetônico",
      efeitoCircadiano:
        "Equilíbrio clássico para residências de alto padrão (madeira e pedra vivas).",
      supressaoMelatoninaPct: 30,
      horarioIdeal: "17h – 21h (Uso geral)",
    };
  }
  if (k <= 4600) {
    return {
      tintRgba,
      softWashRgba,
      beamColor: "#ffffff",
      nomeFaixa: "Branco neutro (Produtividade)",
      efeitoCircadiano: "Bom para leitura, cozinha e foco durante o dia; evite após 19h.",
      supressaoMelatoninaPct: 58,
      horarioIdeal: "09h – 17h (Trabalho & Cozinha)",
    };
  }
  return {
    tintRgba,
    softWashRgba,
    beamColor: "#bfdbfe",
    nomeFaixa: "Branco frio clínico (Pico azul)",
    efeitoCircadiano:
      "Alto pico no espectro azul (~480 nm): suprime melatonina à noite e deixa madeira/pele acinzentadas.",
    supressaoMelatoninaPct: 86,
    horarioIdeal: "Apenas áreas técnicas / hospitais",
  };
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
      className="pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity duration-500"
      aria-hidden="true"
    >
      <defs>
        <filter id={`${uid}-cone-blur`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="20" />
        </filter>
        <linearGradient id={`${uid}-cone-spot`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={beamColor} stopOpacity="0.48" />
          <stop offset="55%" stopColor={beamColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-cove-wash`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={beamColor} stopOpacity="0.42" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0" />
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
            refX="7"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={m.color} />
          </marker>
        ))}
      </defs>

      {/* ── LIVING À NOITE · MAPA VOLUMÉTRICO ALINHADO AOS NOVOS RENDERS ── */}
      {ambiente === "living" && estrategia === "spots" && (
        <g>
          <g filter={`url(#${uid}-cone-blur)`} style={{ mixBlendMode: "screen" }}>
            <polygon points="424,54 456,54 540,565 340,565" fill={`url(#${uid}-cone-spot)`} />
            <polygon points="712,54 744,54 830,585 620,585" fill={`url(#${uid}-cone-spot)`} />
            <ellipse cx="440" cy="548" rx="88" ry="18" fill={beamColor} opacity="0.26" />
            <ellipse cx="725" cy="570" rx="95" ry="18" fill={beamColor} opacity="0.26" />
          </g>

          {/* Raio óptico especular: Spot direito (728,54) → TV (885,320) → Sofá (510,455) */}
          <path
            d="M 728 56 L 885 320 L 520 455"
            fill="none"
            stroke="#fda4af"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="10 10"
            markerEnd={`url(#${uid}-arr-rose)`}
          >
            <animate
              attributeName="stroke-dashoffset"
              from="20"
              to="0"
              dur="1.3s"
              repeatCount="indefinite"
            />
          </path>
          <circle cx="885" cy="320" r="7" fill="#fb7185" stroke="#ffffff" strokeWidth="2" />

          <g transform="translate(815, 220)">
            <rect
              width="284"
              height="34"
              rx="17"
              fill="#881337"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.22)"
            />
            <text
              x="16"
              y="21"
              fill="#ffe4e6"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              REFLEXO NA TV · UGR 24
            </text>
          </g>
          <g transform="translate(888, 592)">
            <rect
              width="264"
              height="34"
              rx="17"
              fill="#0f172a"
              fillOpacity="0.9"
              stroke="rgba(255,255,255,0.2)"
            />
            <text
              x="16"
              y="21"
              fill="#fda4af"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              PAREDE EM SOMBRA · 45 LUX
            </text>
          </g>
          <g transform="translate(48, 592)">
            <rect
              width="274"
              height="34"
              rx="17"
              fill="#7f1d1d"
              fillOpacity="0.9"
              stroke="rgba(255,255,255,0.2)"
            />
            <text
              x="16"
              y="21"
              fill="#fef2f2"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              POÇA NO PISO · 680 LUX · 120 W
            </text>
          </g>
        </g>
      )}

      {ambiente === "living" && estrategia === "plafon" && (
        <g>
          <g filter={`url(#${uid}-cone-blur)`} style={{ mixBlendMode: "screen" }}>
            <polygon
              points="485,68 715,68 985,615 315,615"
              fill={`url(#${uid}-cone-spot)`}
              opacity="0.58"
            />
          </g>
          <path
            d="M 655 72 L 880 322 L 540 452"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="10 10"
            markerEnd={`url(#${uid}-arr-amber)`}
          >
            <animate
              attributeName="stroke-dashoffset"
              from="20"
              to="0"
              dur="1.4s"
              repeatCount="indefinite"
            />
          </path>
          <circle cx="880" cy="322" r="7" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />

          <g transform="translate(48, 592)">
            <rect
              width="302"
              height="34"
              rx="17"
              fill="#78350f"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.2)"
            />
            <text
              x="16"
              y="21"
              fill="#fef3c7"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              LUZ PLANA 120° · 72 W · 260 LUX
            </text>
          </g>
          <g transform="translate(815, 220)">
            <rect
              width="284"
              height="34"
              rx="17"
              fill="#78350f"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.22)"
            />
            <text
              x="16"
              y="21"
              fill="#fef3c7"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              CLARÃO DIFUSO NA TV · UGR 22
            </text>
          </g>
        </g>
      )}

      {ambiente === "living" && estrategia === "camadas" && (
        <g>
          <g filter={`url(#${uid}-cone-blur)`} style={{ mixBlendMode: "screen" }}>
            <polygon
              points="1020,0 790,190 420,215 360,45"
              fill={`url(#${uid}-cove-wash)`}
              opacity="0.72"
            />
          </g>
          {[
            "M 955 52 Q 775 88 585 152",
            "M 875 118 Q 740 165 568 242",
            "M 970 72 Q 1050 195 1075 360",
          ].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="10 10"
              markerEnd={`url(#${uid}-arr-emerald)`}
              opacity="0.92"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="20"
                to="0"
                dur={`${1.4 + idx * 0.15}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}

          <g transform="translate(425, 58)">
            <rect
              width="350"
              height="34"
              rx="17"
              fill="#14532d"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.22)"
            />
            <text
              x="16"
              y="21"
              fill="#ecfdf5"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              REBATE INDIRETO NO FORRO · 56 W
            </text>
          </g>
          <g transform="translate(815, 220)">
            <rect
              width="274"
              height="34"
              rx="17"
              fill="#14532d"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.22)"
            />
            <text
              x="16"
              y="21"
              fill="#ecfdf5"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              TV SEM REFLEXO · UGR 15
            </text>
          </g>
          <g transform="translate(796, 592)">
            <rect
              width="356"
              height="34"
              rx="17"
              fill="#14532d"
              fillOpacity="0.9"
              stroke="rgba(255,255,255,0.2)"
            />
            <text
              x="16"
              y="21"
              fill="#ecfdf5"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              260 LUX MÉDIOS · UNIFORMIDADE 0,76
            </text>
          </g>
        </g>
      )}

      {/* ── HOME OFFICE · MAPA ALINHADO AOS 3 CENÁRIOS REAIS ── */}
      {ambiente === "office" && estrategia === "spots" && (
        <g>
          <g filter={`url(#${uid}-cone-blur)`} style={{ mixBlendMode: "screen" }}>
            <polygon points="565,45 645,45 765,465 445,465" fill={`url(#${uid}-cone-spot)`} />
          </g>
          <path
            d="M 605 52 L 605 356 L 690 482"
            fill="none"
            stroke="#fda4af"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="10 10"
            markerEnd={`url(#${uid}-arr-rose)`}
          >
            <animate
              attributeName="stroke-dashoffset"
              from="20"
              to="0"
              dur="1.3s"
              repeatCount="indefinite"
            />
          </path>
          <circle cx="605" cy="356" r="7" fill="#fb7185" stroke="#ffffff" strokeWidth="2" />
          <g transform="translate(48, 592)">
            <rect
              width="320"
              height="34"
              rx="17"
              fill="#881337"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.22)"
            />
            <text
              x="16"
              y="21"
              fill="#ffe4e6"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              OFUSCAMENTO NO MONITOR · UGR 24
            </text>
          </g>
        </g>
      )}

      {ambiente === "office" && estrategia === "plafon" && (
        <g>
          <g filter={`url(#${uid}-cone-blur)`} style={{ mixBlendMode: "screen" }}>
            <polygon
              points="465,65 775,65 980,530 280,530"
              fill={`url(#${uid}-cone-spot)`}
              opacity="0.56"
            />
          </g>
          <path
            d="M 620 74 L 580 352 L 665 478"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeDasharray="10 10"
            markerEnd={`url(#${uid}-arr-amber)`}
          >
            <animate
              attributeName="stroke-dashoffset"
              from="20"
              to="0"
              dur="1.4s"
              repeatCount="indefinite"
            />
          </path>
          <circle cx="580" cy="352" r="7" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />
          <g transform="translate(48, 592)">
            <rect
              width="342"
              height="34"
              rx="17"
              fill="#78350f"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.22)"
            />
            <text
              x="16"
              y="21"
              fill="#fef3c7"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              PAINEL CENTRAL 120° · CLARÃO NA TELA
            </text>
          </g>
        </g>
      )}

      {ambiente === "office" && estrategia === "camadas" && (
        <g>
          <g filter={`url(#${uid}-cone-blur)`} style={{ mixBlendMode: "screen" }}>
            <polygon
              points="210,55 960,55 1040,460 160,460"
              fill={`url(#${uid}-cove-wash)`}
              opacity="0.55"
            />
          </g>
          {["M 260 80 Q 430 120 560 185", "M 455 375 Q 515 415 565 430"].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="10 10"
              markerEnd={`url(#${uid}-arr-emerald)`}
              opacity="0.92"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="20"
                to="0"
                dur={`${1.4 + idx * 0.2}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <g transform="translate(48, 592)">
            <rect
              width="352"
              height="34"
              rx="17"
              fill="#14532d"
              fillOpacity="0.92"
              stroke="rgba(255,255,255,0.22)"
            />
            <text
              x="16"
              y="21"
              fill="#ecfdf5"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              SANCA + TAREFA · 3000K · UGR 15
            </text>
          </g>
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

  const est = ESTRATEGIAS_LUZ[estrategia];
  const amb = AMBIENTES_LUZ[ambiente];
  const corInfo = kelvinParaOverlayRgba(kelvin);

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

  // Filtro óptico suave e contínuo de Kelvin + IRC (preserva céu noturno com gradiente interior)
  const saturacaoPorIrc = irc === 70 ? 0.56 : irc === 80 ? 0.8 : 1.06;
  const huePorIrc = irc === 70 ? "hue-rotate(11deg)" : "";
  const sepiaPorKelvin =
    kelvin < 3400 ? Number((((3400 - kelvin) / 1200) * 0.22).toFixed(3)) : 0;
  const filtroFoto = `saturate(${saturacaoPorIrc}) sepia(${sepiaPorKelvin}) ${huePorIrc}`;
  const centroLuz = ambiente === "living" ? "64% 46%" : "54% 42%";
  const kelvinMaskGradient = `radial-gradient(ellipse 84% 92% at ${centroLuz}, ${corInfo.tintRgba} 0%, ${corInfo.tintRgba} 60%, transparent 100%)`;
  const kelvinWashGradient = `radial-gradient(ellipse 80% 88% at ${centroLuz}, ${corInfo.softWashRgba} 0%, transparent 92%)`;
  const estrategiaDepoisComparador: EstrategiaLuzId =
    estrategia === "spots" ? "camadas" : estrategia;

  const economiaWattsVsSpotsPct = Math.round(
    ((ESTRATEGIAS_LUZ.spots.potenciaW - est.potenciaW) / ESTRATEGIAS_LUZ.spots.potenciaW) * 100,
  );
  const ganhoLuxVsSpotsPct = Math.round(
    ((est.luxUteisMedios - ESTRATEGIAS_LUZ.spots.luxUteisMedios) /
      ESTRATEGIAS_LUZ.spots.luxUteisMedios) *
      100,
  );

  return (
    <article
      id="estudio-iluminacao"
      className="overflow-hidden rounded-3xl border border-[#DCE4DF] bg-white shadow-sm scroll-mt-24"
    >
      {/* ── CABEÇALHO EDITORIAL ── */}
      <div className="border-b border-[#E2EAE3] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF]/70 px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#3A7D5E]/25 bg-[#EBF3EE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
            <Lightbulb className="size-3.5 text-amber-600" />
            <span>Estúdio de Caso Ilustrativo · Iluminação, Degradê de Cor & Eficiência</span>
          </div>

          {/* Troca rápida de ambiente */}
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
          Teste ao vivo em um estudo de caso de 16 m² a diferença entre{" "}
          <strong className="font-semibold text-[#18221F]">spots focais (120 W)</strong> e{" "}
          <strong className="font-semibold text-[#18221F]">iluminação em camadas (56 W)</strong>,
          deslize o{" "}
          <strong className="font-semibold text-[#18221F]">
            degradê de temperatura de cor (2200K–6500K)
          </strong>{" "}
          e compare o impacto do <strong className="font-semibold text-[#18221F]">IRC</strong> nos
          materiais.
        </p>

        {/* Seletor das 3 estratégias luminotécnicas */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Escolha a estratégia de iluminação"
          >
            {(["spots", "plafon", "camadas"] as EstrategiaLuzId[]).map((id) => {
              const item = ESTRATEGIAS_LUZ[id];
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
              <span>{modoComparar ? "Comparando na TV" : "Comparar reflexo na TV"}</span>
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
              <span>
                {mapaFotonico ? "Mapa de Luz & Cones: ligado" : "Ver Mapa de Luz & Cones"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ── PALCO FOTOGRÁFICO NOTURNO COM REFLEXO DE LED NA TV (16:9) ── */}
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
                className="absolute inset-0 h-full w-full object-cover"
                style={{ filter: filtroFoto }}
              />
              {mapaFotonico && (
                <MapaFotonicoLuz
                  ambiente={ambiente}
                  estrategia={estrategiaDepoisComparador}
                  beamColor={corInfo.beamColor}
                />
              )}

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
                {mapaFotonico && (
                  <MapaFotonicoLuz
                    ambiente={ambiente}
                    estrategia="spots"
                    beamColor={corInfo.beamColor}
                  />
                )}
              </div>

              <div
                className="pointer-events-none absolute inset-0 z-10 transition-all duration-300 mix-blend-color"
                style={{ backgroundImage: kelvinMaskGradient }}
              />
              <div
                className="pointer-events-none absolute inset-0 z-10 transition-all duration-300"
                style={{ backgroundImage: kelvinWashGradient }}
              />

              <div
                className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-white shadow-[0_0_20px_rgba(0,0,0,0.75)]"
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

              <div className="pointer-events-none absolute top-2 left-2 z-20 rounded-full bg-rose-700/88 px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-4 sm:left-4 sm:px-3 sm:py-1 sm:text-[10px]">
                Antes<span className="hidden sm:inline"> · Só Spots (reflexo na TV)</span>
              </div>
              <div className="pointer-events-none absolute top-2 right-2 z-20 rounded-full bg-[#255841]/90 px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-4 sm:right-4 sm:px-3 sm:py-1 sm:text-[10px]">
                Depois
                <span className="hidden sm:inline">
                  {" "}
                  · {ESTRATEGIAS_LUZ[estrategiaDepoisComparador].titulo}
                </span>
              </div>
            </>
          ) : (
            <>
              {/* Crossfade real empilhando as 3 cenas fotográficas do ambiente */}
              {(["spots", "plafon", "camadas"] as EstrategiaLuzId[]).map((id) => (
                <img
                  key={`${ambiente}-${id}`}
                  src={amb.imagens[id]}
                  alt={amb.alt}
                  draggable={false}
                  aria-hidden={estrategia !== id}
                  className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out ${
                    estrategia === id ? "opacity-100" : "pointer-events-none opacity-0"
                  }`}
                  style={{ filter: filtroFoto }}
                />
              ))}

              {/* Camada de Temperatura de Cor ponderada para o interior (preserva céu noturno) */}
              <div
                className="pointer-events-none absolute inset-0 transition-all duration-300 mix-blend-color"
                style={{ backgroundImage: kelvinMaskGradient }}
              />
              <div
                className="pointer-events-none absolute inset-0 transition-all duration-300"
                style={{ backgroundImage: kelvinWashGradient }}
              />

              {/* Mapa Fotométrico SVG volumétrico alinhado com cada cena */}
              {mapaFotonico && (
                <MapaFotonicoLuz
                  ambiente={ambiente}
                  estrategia={estrategia}
                  beamColor={corInfo.beamColor}
                />
              )}

              {/* Badges superiores no palco */}
              <div className="pointer-events-none absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1.5 sm:top-4 sm:left-4 sm:gap-2">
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
              <span>Arraste a divisória sobre a TV para comparar o reflexo dos LEDs</span>
            </span>
          ) : (
            <span className="font-mono text-[10.5px] text-slate-300">{est.luminarias}</span>
          )}
        </div>
      </div>

      {/* ── PAINEL INTERATIVO: DEGRADÊ DE COR (KELVIN) + IRC + MATERIAIS ── */}
      <div className="space-y-6 p-5 sm:p-8">
        <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          {/* Slider Degradê de Temperatura de Cor (2200K → 6500K) */}
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                <Sun className="size-3.5 text-amber-600" />
                <span>Degradê de Temperatura de Cor (Kelvin)</span>
              </div>
              <span className="rounded-full bg-white border border-[#DCE4DF] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#18221F] tabular-nums">
                {kelvin} K · {corInfo.nomeFaixa}
              </span>
            </div>

            {/* Barra de degradê físico contínuo */}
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
                {/* Marcador visual sobre o degradê */}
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

            {/* Impacto circadiano em tempo real */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2EAE3] bg-white px-3.5 py-2.5 text-xs">
              <div className="flex items-start gap-2 max-w-lg">
                <Moon className="mt-0.5 size-4 shrink-0 text-indigo-600" />
                <p className="text-[11.5px] leading-snug text-[#2E3532]">
                  <strong>Ciclo circadiano ({corInfo.horarioIdeal}):</strong>{" "}
                  {corInfo.efeitoCircadiano}
                </p>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                  corInfo.supressaoMelatoninaPct <= 30
                    ? "bg-[#EBF3EE] text-[#255841]"
                    : corInfo.supressaoMelatoninaPct <= 60
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                }`}
              >
                Supressão melatonina: ~{corInfo.supressaoMelatoninaPct}%
              </span>
            </div>
          </div>

          {/* Seletor de IRC (Índice de Reprodução de Cor) + Amostras de Materiais */}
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
                  { v: 70 as const, label: "IRC 70", sub: "LED comum (lavado)" },
                  { v: 80 as const, label: "IRC 80", sub: "Padrão básico" },
                  { v: 97 as const, label: "IRC 97", sub: "Alto padrão (R9>85)" },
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

            {/* Amostras reais de acabamentos reagindo ao IRC */}
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[#52605B]">
                Como os acabamentos do projeto reagem sob IRC {irc}:
              </p>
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
                        filter: `saturate(${saturacaoPorIrc}) ${huePorIrc}`,
                      }}
                    />
                    <span className="mt-1 block text-[10px] font-semibold text-[#2E3532]">
                      {mat.nome}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── RESUMO HUMANO + POR QUE SPOTS GASTAM MAIS E ILUMINAM MENOS ── */}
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

        {/* ── 4 INDICADORES COMPARATIVOS (WATTS × LUX ÚTEIS × EFICÁCIA × CONFORTO) ── */}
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
                {est.potenciaW} W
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
                {estrategia === "spots" ? "Base (mais alto)" : `−${economiaWattsVsSpotsPct}% W`}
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
                style={{ width: `${Math.round((est.potenciaW / 120) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#52605B]">
              {est.densidadeWm2.toFixed(1).replace(".", ",")} W/m² · ~R$ {est.custoAnualRs}/ano*
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
            <div className="flex items-center justify-between text-[#6B7570]">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                Luz útil entregue
              </span>
              <Sun className="size-4 text-amber-600" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#18221F]">
                {est.luxUteisMedios} lux
              </p>
              {estrategia !== "spots" && (
                <span className="rounded-full bg-[#EBF3EE] px-2 py-0.5 font-mono text-[10px] font-bold text-[#255841]">
                  +{ganhoLuxVsSpotsPct}% luz
                </span>
              )}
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
                style={{ width: `${Math.round((est.luxUteisMedios / 360) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#52605B]">Uniformidade: {est.uniformidade}</p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
            <div className="flex items-center justify-between text-[#6B7570]">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                Eficácia real do sistema
              </span>
              <Layers className="size-4 text-[#3A7D5E]" />
            </div>
            <p className="mt-2 font-mono text-lg font-extrabold tabular-nums text-[#18221F]">
              {est.eficaciaRealLmW} lm/W
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-[#52605B]">
              Lúmens úteis por Watt (quanto maior, mais luz com menos calor e energia)
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
            <div className="flex items-center justify-between text-[#6B7570]">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                Ofuscamento (UGR)
              </span>
              <Eye className="size-4 text-sky-600" />
            </div>
            <p className="mt-2 font-mono text-lg font-extrabold tabular-nums text-[#18221F]">
              UGR {est.ugr}
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-[#52605B]">
              {est.ugr <= 16
                ? "Excelente conforto visual (norma pede ≤ 19)"
                : "Alto risco de cansaço ocular e reflexo em telas"}
            </p>
          </div>
        </div>

        {/* Rodapé didático */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EAE3] pt-3 text-[11px] text-[#6B7570]">
          <span>
            *Estudo de caso ilustrativo (Método dos Lúmens · 16 m², 5 h/dia · 1.825 h/ano, tarifa
            ref. R$ 0,92/kWh; UF 0,42 em spots recuados vs UF 0,58–0,85 em camadas com LEDs IRC
            95+). Não substitui cálculo fotométrico executivo (DIALux/Relux).
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
            <Sparkles className="size-3" />
            Ref.: ABNT NBR ISO/CIE 8995-1 · WELL v2 Light
          </span>
        </div>
      </div>
    </article>
  );
}

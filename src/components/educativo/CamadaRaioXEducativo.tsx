import { useId } from "react";
import type { CasoEducativoId, CenarioId } from "@/data/casosEducativo";

interface CamadaRaioXEducativoProps {
  casoId: CasoEducativoId;
  cenario: CenarioId;
}

function PillBadge({
  x,
  y,
  width,
  bg,
  dotColor,
  textColor,
  text,
}: {
  x: number;
  y: number;
  width: number;
  bg: string;
  dotColor: string;
  textColor: string;
  text: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x="0"
        y="0"
        width={width}
        height="36"
        rx="18"
        fill={bg}
        fillOpacity="0.88"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.2"
      />
      <circle cx="18" cy="18" r="5" fill={dotColor} />
      <text
        x="32"
        y="22"
        fill={textColor}
        fontSize="12.5"
        fontWeight="700"
        fontFamily="monospace"
      >
        {text}
      </text>
    </g>
  );
}

export default function CamadaRaioXEducativo({ casoId, cenario }: CamadaRaioXEducativoProps) {
  const uid = useId().replace(/:/g, "");

  return (
    <svg
      viewBox="0 0 1200 675"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity duration-500"
      aria-hidden="true"
    >
      <defs>
        {/* Desfoque atmosférico para eliminar bordas duras nas zonas térmicas/umidade */}
        <filter id={`${uid}-blur-lg`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="30" />
        </filter>
        <filter id={`${uid}-blur-md`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="16" />
        </filter>

        {/* Pontas de seta direcionais para fluxos físicos */}
        {[
          { id: "arrow-yellow", color: "#fde047" },
          { id: "arrow-orange", color: "#fb923c" },
          { id: "arrow-red", color: "#fca5a5" },
          { id: "arrow-blue", color: "#7dd3fc" },
          { id: "arrow-emerald", color: "#6ee7b7" },
          { id: "arrow-amber", color: "#fcd34d" },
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

        <radialGradient id={`${uid}-heat-intense`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.56" />
          <stop offset="50%" stopColor="#f97316" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-heat-warm`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f97316" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-cold-damp`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.52" />
          <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-co2-cloud`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#dc2626" stopOpacity="0.4" />
          <stop offset="55%" stopColor="#9333ea" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#9333ea" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-cool`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
          <stop offset="58%" stopColor="#0ea5e9" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-beam-hot`} x1="0%" y1="0%" x2="100%" y2="35%">
          <stop offset="0%" stopColor="#ff4500" stopOpacity="0.52" />
          <stop offset="50%" stopColor="#f97316" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#facc15" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={`${uid}-beam-cool`} x1="0%" y1="0%" x2="100%" y2="20%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={`${uid}-glare-cold`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.46" />
          <stop offset="65%" stopColor="#93c5fd" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-warm-cove`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.3" />
          <stop offset="70%" stopColor="#34d399" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* ════════════ CASO 01: LIVING OESTE ════════════ */}
      {casoId === "living-oeste" && cenario === "base" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <polygon
              points="70,135 510,235 1070,465 490,655 70,515"
              fill={`url(#${uid}-beam-hot)`}
            />
            <ellipse cx="470" cy="520" rx="235" ry="120" fill={`url(#${uid}-heat-intense)`} />
            <ellipse cx="890" cy="330" rx="120" ry="92" fill={`url(#${uid}-heat-intense)`} />
          </g>
          {[
            "M 110 210 L 420 338",
            "M 165 280 L 560 442",
            "M 275 235 L 810 330",
            "M 335 262 L 1015 352",
          ].map((d, idx) => (
            <g key={idx}>
              <path
                d={d}
                fill="none"
                stroke="#f97316"
                strokeWidth="10"
                strokeLinecap="round"
                opacity="0.22"
                filter={`url(#${uid}-blur-md)`}
              />
              <path
                d={d}
                fill="none"
                stroke="#fef08a"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="14 14"
                markerEnd={`url(#${uid}-arrow-yellow)`}
                opacity="0.92"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="28"
                  to="0"
                  dur={`${1.15 + idx * 0.15}s`}
                  repeatCount="indefinite"
                />
              </path>
            </g>
          ))}
          <PillBadge
            x={510}
            y={42}
            width={240}
            bg="#0f172a"
            dotColor="#ef4444"
            textColor="#ffffff"
            text="AC EM 100% · 31k BTU/h"
          />
          <PillBadge
            x={48}
            y={592}
            width={278}
            bg="#7f1d1d"
            dotColor="#fde047"
            textColor="#fef2f2"
            text="SUPERFÍCIE 46 °C · IRRADIANDO"
          />
        </g>
      )}

      {casoId === "living-oeste" && cenario === "paliativo" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="165" cy="340" rx="220" ry="300" fill={`url(#${uid}-heat-intense)`} />
            <ellipse cx="485" cy="490" rx="230" ry="130" fill={`url(#${uid}-heat-warm)`} />
          </g>
          {[195, 298, 405, 510].map((y, idx) => (
            <path
              key={y}
              d={`M 235 ${y} Q 305 ${y - 20} 375 ${y} T 515 ${y}`}
              fill="none"
              stroke="#fdba74"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray="10 12"
              markerEnd={`url(#${uid}-arrow-orange)`}
              opacity="0.92"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="22"
                to="0"
                dur={`${1.35 + idx * 0.12}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <PillBadge
            x={48}
            y={592}
            width={308}
            bg="#7c2d12"
            dotColor="#fb923c"
            textColor="#ffedd5"
            text="BOLSÃO 52 °C · CORTINA A 42 °C"
          />
          <PillBadge
            x={510}
            y={42}
            width={236}
            bg="#0f172a"
            dotColor="#f59e0b"
            textColor="#ffffff"
            text="AC EM 78% · 24k BTU/h"
          />
        </g>
      )}

      {casoId === "living-oeste" && cenario === "solucao" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <polygon
              points="140,140 540,210 1030,420 520,650 140,560"
              fill={`url(#${uid}-beam-cool)`}
            />
            <ellipse cx="485" cy="510" rx="220" ry="115" fill={`url(#${uid}-cool)`} />
          </g>
          {[185, 290, 395].map((y, idx) => (
            <g key={y}>
              <path
                d={`M 32 ${y - 24} L 152 ${y} L 76 ${y + 38}`}
                fill="none"
                stroke="#fde047"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="10 10"
                markerEnd={`url(#${uid}-arrow-yellow)`}
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="20"
                  to="0"
                  dur={`${1.2 + idx * 0.15}s`}
                  repeatCount="indefinite"
                />
              </path>
              <circle cx="152" cy={y} r="5" fill="#fde047" opacity="0.92" />
            </g>
          ))}
          <PillBadge
            x={48}
            y={592}
            width={298}
            bg="#14532d"
            dotColor="#34d399"
            textColor="#ecfdf5"
            text="SOL BARRADO FORA · −85% CALOR"
          />
          <PillBadge
            x={510}
            y={42}
            width={232}
            bg="#0f172a"
            dotColor="#10b981"
            textColor="#ffffff"
            text="AC EM 30% · 9k BTU/h"
          />
          <PillBadge
            x={868}
            y={592}
            width={276}
            bg="#14532d"
            dotColor="#6ee7b7"
            textColor="#ecfdf5"
            text="SUPERFÍCIE 25 °C · CONFORTO"
          />
        </g>
      )}

      {/* ════════════ CASO 02: SUÍTE & MOFO (CONDENSAÇÃO) ════════════ */}
      {casoId === "suite-mofo" && cenario === "base" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="180" cy="340" rx="200" ry="300" fill={`url(#${uid}-cold-damp)`} />
            <ellipse cx="470" cy="165" rx="155" ry="110" fill={`url(#${uid}-cold-damp)`} />
            <ellipse cx="470" cy="465" rx="130" ry="90" fill={`url(#${uid}-cold-damp)`} />
            <ellipse
              cx="940"
              cy="360"
              rx="125"
              ry="180"
              fill={`url(#${uid}-cold-damp)`}
              opacity="0.72"
            />
          </g>
          {[
            "M 680 410 Q 570 310 478 192",
            "M 640 445 Q 480 420 345 365",
            "M 760 415 Q 845 370 912 325",
          ].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray="12 12"
              markerEnd={`url(#${uid}-arrow-blue)`}
              opacity="0.92"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="24"
                to="0"
                dur={`${1.4 + idx * 0.2}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <PillBadge
            x={475}
            y={42}
            width={326}
            bg="#1e3a8a"
            dotColor="#38bdf8"
            textColor="#e0f2fe"
            text="PONTE TÉRMICA 11,0 °C · CONDENSA"
          />
          <PillBadge
            x={48}
            y={592}
            width={266}
            bg="#7f1d1d"
            dotColor="#fca5a5"
            textColor="#fef2f2"
            text="VIDRO A 9,8 °C · UR 82%"
          />
        </g>
      )}

      {casoId === "suite-mofo" && cenario === "paliativo" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="175" cy="340" rx="195" ry="290" fill={`url(#${uid}-cold-damp)`} />
            <ellipse cx="470" cy="175" rx="148" ry="100" fill={`url(#${uid}-heat-warm)`} />
            <ellipse cx="470" cy="465" rx="130" ry="88" fill={`url(#${uid}-cold-damp)`} />
          </g>
          {["M 670 420 Q 540 340 468 212", "M 620 455 Q 470 435 340 398"].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#fcd34d"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray="10 12"
              markerEnd={`url(#${uid}-arrow-amber)`}
              opacity="0.92"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="22"
                to="0"
                dur={`${1.5 + idx * 0.2}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <PillBadge
            x={470}
            y={42}
            width={334}
            bg="#78350f"
            dotColor="#fbbf24"
            textColor="#fef3c7"
            text="PAREDE SEGUE A 11,0 °C · MOFO VOLTA"
          />
          <PillBadge
            x={48}
            y={592}
            width={276}
            bg="#78350f"
            dotColor="#fcd34d"
            textColor="#fef3c7"
            text="UR 78% · ORVALHO A 14,1 °C"
          />
        </g>
      )}

      {casoId === "suite-mofo" && cenario === "solucao" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="640" cy="310" rx="310" ry="210" fill={`url(#${uid}-cool)`} />
          </g>
          {["M 660 110 Q 740 180 855 220", "M 660 110 Q 580 185 488 242"].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray="12 12"
              markerEnd={`url(#${uid}-arrow-emerald)`}
              opacity="0.92"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="24"
                to="0"
                dur={`${1.4 + idx * 0.15}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <PillBadge
            x={475}
            y={42}
            width={332}
            bg="#14532d"
            dotColor="#34d399"
            textColor="#ecfdf5"
            text="PAREDE ISOLADA 17,7 °C · ZERO MOFO"
          />
          <PillBadge
            x={48}
            y={592}
            width={284}
            bg="#14532d"
            dotColor="#6ee7b7"
            textColor="#ecfdf5"
            text="VIDRO DUPLO SECO · UR 52%"
          />
        </g>
      )}

      {/* ════════════ CASO 03: SUÍTE ÀS 22h (PAREDE QUENTE) ════════════ */}
      {casoId === "suite-noite" && cenario === "base" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="110" cy="340" rx="165" ry="330" fill={`url(#${uid}-heat-intense)`} />
            <ellipse cx="620" cy="70" rx="440" ry="125" fill={`url(#${uid}-heat-intense)`} />
          </g>
          {[
            "M 145 220 Q 290 250 442 375",
            "M 155 390 Q 320 420 474 468",
            "M 560 112 Q 590 240 612 382",
            "M 740 115 Q 720 245 702 382",
          ].map((d, idx) => (
            <g key={idx}>
              <path
                d={d}
                fill="none"
                stroke="#ef4444"
                strokeWidth="9"
                strokeLinecap="round"
                opacity="0.22"
                filter={`url(#${uid}-blur-md)`}
              />
              <path
                d={d}
                fill="none"
                stroke="#fca5a5"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeDasharray="12 12"
                markerEnd={`url(#${uid}-arrow-red)`}
                opacity="0.92"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="24"
                  to="0"
                  dur={`${1.25 + idx * 0.15}s`}
                  repeatCount="indefinite"
                />
              </path>
            </g>
          ))}
          <PillBadge
            x={48}
            y={592}
            width={308}
            bg="#7f1d1d"
            dotColor="#fca5a5"
            textColor="#fef2f2"
            text="PAREDE OESTE 35,5 °C ÀS 22h"
          />
          <PillBadge
            x={415}
            y={42}
            width={282}
            bg="#7f1d1d"
            dotColor="#f97316"
            textColor="#fef2f2"
            text="LAJE IRRADIANDO 34 °C"
          />
        </g>
      )}

      {casoId === "suite-noite" && cenario === "paliativo" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="115" cy="340" rx="160" ry="310" fill={`url(#${uid}-heat-warm)`} />
            <ellipse cx="560" cy="65" rx="380" ry="110" fill={`url(#${uid}-heat-warm)`} />
            <ellipse cx="790" cy="340" rx="230" ry="155" fill={`url(#${uid}-cold-damp)`} />
          </g>
          {["M 960 155 Q 845 245 726 382", "M 975 170 Q 890 280 794 415"].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="14 10"
              markerEnd={`url(#${uid}-arrow-blue)`}
              opacity="0.94"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="24"
                to="0"
                dur={`${0.95 + idx * 0.15}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <path
            d="M 160 360 Q 320 390 482 438"
            fill="none"
            stroke="#fb923c"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeDasharray="10 12"
            markerEnd={`url(#${uid}-arrow-orange)`}
          >
            <animate
              attributeName="stroke-dashoffset"
              from="22"
              to="0"
              dur="1.3s"
              repeatCount="indefinite"
            />
          </path>
          <PillBadge
            x={420}
            y={42}
            width={278}
            bg="#0f172a"
            dotColor="#38bdf8"
            textColor="#ffffff"
            text="AC 18 °C TURBO · 44 dB"
          />
          <PillBadge
            x={48}
            y={592}
            width={302}
            bg="#7c2d12"
            dotColor="#fb923c"
            textColor="#ffedd5"
            text="PAREDE SEGUE QUENTE · 32 °C"
          />
        </g>
      )}

      {casoId === "suite-noite" && cenario === "solucao" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="620" cy="410" rx="310" ry="175" fill={`url(#${uid}-cool)`} />
          </g>
          {["M 275 280 Q 435 320 612 382", "M 290 390 Q 445 420 632 448"].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray="14 14"
              markerEnd={`url(#${uid}-arrow-emerald)`}
              opacity="0.92"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="28"
                to="0"
                dur={`${1.5 + idx * 0.2}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <PillBadge
            x={48}
            y={592}
            width={318}
            bg="#14532d"
            dotColor="#34d399"
            textColor="#ecfdf5"
            text="PAREDE ISOLADA 24,5 °C · −82%"
          />
          <PillBadge
            x={415}
            y={42}
            width={292}
            bg="#14532d"
            dotColor="#6ee7b7"
            textColor="#ecfdf5"
            text="LAJE ISOLADA · SONO 23,8 °C"
          />
        </g>
      )}

      {/* ════════════ CASO 04: HOME OFFICE (AR CO₂/VOCs & LUZ) ════════════ */}
      {casoId === "office-ar-luz" && cenario === "base" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <polygon points="480,65 720,65 820,460 390,460" fill={`url(#${uid}-glare-cold)`} />
            <ellipse cx="640" cy="360" rx="265" ry="155" fill={`url(#${uid}-co2-cloud)`} />
            <ellipse
              cx="960"
              cy="360"
              rx="175"
              ry="205"
              fill={`url(#${uid}-co2-cloud)`}
              opacity="0.72"
            />
          </g>
          <path
            d="M 960 185 C 865 265, 740 280, 665 225 C 600 175, 760 130, 925 155"
            fill="none"
            stroke="#f87171"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeDasharray="12 10"
            markerEnd={`url(#${uid}-arrow-red)`}
            opacity="0.92"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="22"
              to="0"
              dur="1.6s"
              repeatCount="indefinite"
            />
          </path>
          {/* Posicionadas na base para NUNCA colidir com hotspots do teto/AC/monitor */}
          <PillBadge
            x={48}
            y={592}
            width={318}
            bg="#1e3a8a"
            dotColor="#93c5fd"
            textColor="#e0f2fe"
            text="6500K DURO · UGR 24 (GLARE)"
          />
          <PillBadge
            x={828}
            y={592}
            width={324}
            bg="#7f1d1d"
            dotColor="#fca5a5"
            textColor="#fef2f2"
            text="CO₂ 1.780 ppm · VOCs 920 µg/m³"
          />
        </g>
      )}

      {casoId === "office-ar-luz" && cenario === "paliativo" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <ellipse cx="635" cy="360" rx="245" ry="145" fill={`url(#${uid}-heat-warm)`} />
          </g>
          <path
            d="M 195 290 Q 320 315 438 350"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeDasharray="10 12"
            markerEnd={`url(#${uid}-arrow-amber)`}
            opacity="0.92"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="22"
              to="0"
              dur="1.7s"
              repeatCount="indefinite"
            />
          </path>
          <PillBadge
            x={48}
            y={592}
            width={338}
            bg="#78350f"
            dotColor="#fbbf24"
            textColor="#fef3c7"
            text="CONTRASTE > 10:1 · VISTA CANSADA"
          />
          <PillBadge
            x={828}
            y={592}
            width={324}
            bg="#78350f"
            dotColor="#fcd34d"
            textColor="#fef3c7"
            text="CO₂ 1.320 ppm · SEM FILTRO PM2.5"
          />
        </g>
      )}

      {casoId === "office-ar-luz" && cenario === "solucao" && (
        <g>
          <g filter={`url(#${uid}-blur-lg)`} style={{ mixBlendMode: "screen" }}>
            <polygon points="240,65 960,65 1040,460 180,460" fill={`url(#${uid}-warm-cove)`} />
            <ellipse cx="600" cy="390" rx="265" ry="140" fill={`url(#${uid}-cool)`} />
          </g>
          {["M 885 88 Q 770 185 618 265", "M 915 88 Q 845 230 768 360"].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray="12 12"
              markerEnd={`url(#${uid}-arrow-emerald)`}
              opacity="0.94"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="24"
                to="0"
                dur={`${1.4 + idx * 0.2}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          <PillBadge
            x={48}
            y={592}
            width={344}
            bg="#14532d"
            dotColor="#fbbf24"
            textColor="#ecfdf5"
            text="3000K · IRC 97 · UGR 15 (ZERO GLARE)"
          />
          <PillBadge
            x={838}
            y={592}
            width={314}
            bg="#14532d"
            dotColor="#6ee7b7"
            textColor="#ecfdf5"
            text="ERV FILTRADO · CO₂ 760 ppm"
          />
        </g>
      )}
    </svg>
  );
}

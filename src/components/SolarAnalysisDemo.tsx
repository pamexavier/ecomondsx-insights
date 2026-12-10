import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  CloudSun,
  Compass,
  FileText,
  LoaderCircle,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from "lucide-react";

/**
 * Demonstração guiada do Vector-X.
 *
 * Layout (de cima para baixo): cabeçalho → legenda do robô → cena.
 *  - Passo 0   : robô no centro se apresentando
 *  - Passos 1-6: robô pequeno ao lado da legenda (no topo) e a cena embaixo
 *  - Passo 7   : robô volta ao centro com o botão "Começar minha análise"
 *
 * Modo gravação: abra a página com `?demo=1`.
 *  - ocupa a tela inteira (tamanhos maiores), sem controles e sem rolagem
 *  - toca sozinho e para no último quadro (sem loop)
 *  - atalhos: Espaço = pausar/continuar, ← → = voltar/avançar, R = reiniciar
 */

type Passo = {
  chave: string;
  rotulo: string;
  fala: string;
  modo: "centro" | "canto";
};

const PASSOS: Passo[] = [
  {
    chave: "intro",
    rotulo: "Apresentação",
    fala: "Oi! Eu sou o Vector-X. Vou te mostrar como a leitura solar do seu imóvel começa.",
    modo: "centro",
  },
  {
    chave: "dados",
    rotulo: "Objetivo e imóvel",
    fala: "Primeiro, diga o que você quer avaliar e qual é o tipo de imóvel.",
    modo: "canto",
  },
  {
    chave: "endereco",
    rotulo: "Endereço e andar",
    fala: "Agora informe o CEP, o número e o andar. O andar me ajuda a entender a altura da janela.",
    modo: "canto",
  },
  {
    chave: "mapa",
    rotulo: "Marque no mapa",
    fala: "No mapa, arraste o pino até o prédio e confirme o local.",
    modo: "canto",
  },
  {
    chave: "fachada",
    rotulo: "Escolha a fachada",
    fala: "Escolha uma fachada detectada ou selecione a orientação manualmente.",
    modo: "canto",
  },
  {
    chave: "analise",
    rotulo: "Análise solar",
    fala: "Agora eu cruzo clima, trajetória do sol, fachada e as obstruções do entorno.",
    modo: "canto",
  },
  {
    chave: "laudo",
    rotulo: "Relatório completo",
    fala: "No relatório você recebe clima e zona, carta solar, cômodos, materiais e entorno.",
    modo: "canto",
  },
  {
    chave: "final",
    rotulo: "Pronto",
    fala: "Pronto! Leva poucos minutos. Vamos começar a análise do seu imóvel?",
    modo: "centro",
  },
];

const ULTIMO = PASSOS.length - 1;
const TOTAL_PASSOS_FORM = ULTIMO - 1; // passos 1..6

// Tempo de cada passo proporcional ao tamanho da fala (leitura confortável).
const MS_POR_CARACTERE = 75;
const MS_MINIMO = 4500;
const MS_DIGITACAO = 32;

/** Efeito de digitação. Quando `ativo` é falso, mostra o texto completo. */
function useDigitacao(texto: string, ativo: boolean, velocidade = MS_DIGITACAO) {
  const [estado, setEstado] = useState({ t: "", n: 0 });

  useEffect(() => {
    if (!ativo) return;
    setEstado({ t: texto, n: 0 });
    const id = window.setInterval(() => {
      setEstado((e) =>
        e.t === texto && e.n < texto.length ? { t: texto, n: e.n + 1 } : e,
      );
    }, velocidade);
    return () => window.clearInterval(id);
  }, [texto, ativo, velocidade]);

  if (!ativo) return texto.length;
  return estado.t === texto ? estado.n : 0;
}

export function SolarAnalysisDemo({
  onStartAnalysis,
}: {
  onStartAnalysis: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [reproduzindo, setReproduzindo] = useState(false);
  const [modoDemo, setModoDemo] = useState(false);

  const g = modoDemo; // "g" = tamanhos grandes (modo gravação)
  const passo = PASSOS[etapa];
  const centro = passo.modo === "centro";
  const ehFinal = etapa === ULTIMO;
  const ehPassoForm = etapa >= 1 && etapa <= TOTAL_PASSOS_FORM;

  const caracteres = useDigitacao(passo.fala, reproduzindo);
  const textoVisivel = passo.fala.slice(0, caracteres);
  const falando = reproduzindo && caracteres < passo.fala.length;

  // Detecta modo gravação e decide se começa tocando.
  useEffect(() => {
    const demo = new URLSearchParams(window.location.search).get("demo") === "1";
    setModoDemo(demo);
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (demo || !reduzido) setReproduzindo(true);
  }, []);

  // Modo gravação: sem barra de rolagem atrás.
  useEffect(() => {
    if (!modoDemo) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [modoDemo]);

  // Avanço automático, com tempo proporcional ao tamanho da fala.
  const duracao = Math.max(MS_MINIMO, passo.fala.length * MS_POR_CARACTERE);
  useEffect(() => {
    if (!reproduzindo) return;
    const timer = window.setTimeout(() => {
      if (etapa === ULTIMO) setReproduzindo(false);
      else setEtapa((atual) => atual + 1);
    }, duracao);
    return () => window.clearTimeout(timer);
  }, [etapa, reproduzindo, duracao]);

  const iniciarOuPausar = () => {
    if (reproduzindo) {
      setReproduzindo(false);
      return;
    }
    if (etapa === ULTIMO) setEtapa(0);
    setReproduzindo(true);
  };

  const irPara = (indice: number) => {
    setReproduzindo(false);
    setEtapa(indice);
  };

  // Atalhos de teclado para quem está gravando.
  useEffect(() => {
    if (!modoDemo) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement) return;
      if (e.key === " ") {
        e.preventDefault();
        if (reproduzindo) {
          setReproduzindo(false);
        } else {
          if (etapa === ULTIMO) setEtapa(0);
          setReproduzindo(true);
        }
      } else if (e.key === "ArrowRight") {
        setReproduzindo(false);
        setEtapa((a) => Math.min(a + 1, ULTIMO));
      } else if (e.key === "ArrowLeft") {
        setReproduzindo(false);
        setEtapa((a) => Math.max(a - 1, 0));
      } else if (e.key === "r" || e.key === "R") {
        setEtapa(0);
        setReproduzindo(true);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [modoDemo, reproduzindo, etapa]);

  // Posição do robô: um único elemento que desliza entre o centro e o topo.
  const posicaoRobo = centro
    ? g
      ? "left-1/2 top-[36%] size-52 -translate-x-1/2 -translate-y-1/2 lg:size-64"
      : "left-1/2 top-[40%] size-28 -translate-x-1/2 -translate-y-1/2 sm:size-32"
    : g
      ? "left-5 top-[72px] size-24 translate-x-0 translate-y-0"
      : "left-4 top-[54px] size-14 translate-x-0 translate-y-0";

  // Posição do sol ao longo do arco solar arquitetônico (progride conforme as etapas)
  const progressoSol = ULTIMO > 0 ? etapa / ULTIMO : 0;
  const invT = 1 - progressoSol;
  const solArcoX = invT * invT * 48 + 2 * invT * progressoSol * 320 + progressoSol * progressoSol * 592;
  const solArcoY = invT * invT * 218 + 2 * invT * progressoSol * 28 + progressoSol * progressoSol * 218;
  const solPctX = (solArcoX / 640) * 100;
  const solPctY = (solArcoY / 260) * 100;

  const palcoClasses = g
    ? "relative flex h-full flex-col bg-surface"
    : "relative flex h-[385px] flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#E9F2EC]/70 via-[#F4F7F3]/35 to-transparent sm:h-[365px]";

  return (
    <section
      aria-labelledby="titulo-demo-solar"
      className={g ? "fixed inset-0 z-50" : "mx-auto my-2 max-w-4xl"}
    >
      <h2 id="titulo-demo-solar" className="sr-only">
        Demonstração guiada: do endereço à leitura solar
      </h2>

      <div className={palcoClasses}>
        {/* Camada atmosférica viva: halo solar suave + arco de carta solar acompanhando as etapas */}
        {!g && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {/* Halo cálido que acompanha a posição do sol no arco */}
            <div
              className="absolute h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-1000 ease-out"
              style={{
                left: `${solPctX}%`,
                top: `${solPctY}%`,
                background:
                  "radial-gradient(circle, rgba(245,193,108,0.26) 0%, rgba(76,154,116,0.09) 45%, transparent 72%)",
              }}
            />

            {/* Trajetória solar arquitetônica (SVG) */}
            <svg
              viewBox="0 0 640 260"
              preserveAspectRatio="none"
              className="absolute inset-x-0 top-6 h-[220px] w-full opacity-80"
            >
              {/* Linha do horizonte sutil */}
              <line
                x1="36"
                y1="218"
                x2="604"
                y2="218"
                stroke="#3A7D5E"
                strokeOpacity="0.14"
                strokeWidth="1"
              />
              {/* Arco secundário (inverno) */}
              <path
                d="M 88 218 Q 320 92 552 218"
                fill="none"
                stroke="#3A7D5E"
                strokeOpacity="0.11"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
              {/* Arco principal (verão) */}
              <path
                d="M 48 218 Q 320 28 592 218"
                fill="none"
                stroke="#3A7D5E"
                strokeOpacity="0.24"
                strokeWidth="1.25"
                strokeDasharray="4 5"
              />
              {/* Sol percorrendo o arco */}
              <g
                style={{
                  transform: `translate(${solArcoX}px, ${solArcoY}px)`,
                  transition: "transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                <circle r="16" fill="#F59E0B" fillOpacity="0.14" />
                <circle r="8.5" fill="#FBBF24" fillOpacity="0.28" />
                <circle r="4.5" fill="#D97706" />
              </g>
            </svg>

            {/* Anéis de bússola solar girando suavemente atrás do mascote na introdução e final */}
            {centro && (
              <svg
                viewBox="0 0 260 260"
                className="absolute left-1/2 top-[40%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 sm:h-60 sm:w-60"
              >
                <g className="vx-orbita-lenta" style={{ transformOrigin: "130px 130px" }}>
                  <circle
                    cx="130"
                    cy="130"
                    r="102"
                    fill="none"
                    stroke="#3A7D5E"
                    strokeOpacity="0.18"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />
                  <circle cx="130" cy="28" r="3" fill="#D97706" fillOpacity="0.7" />
                  <circle cx="232" cy="130" r="2.2" fill="#3A7D5E" fillOpacity="0.45" />
                </g>
                <g className="vx-orbita-reversa" style={{ transformOrigin: "130px 130px" }}>
                  <circle
                    cx="130"
                    cy="130"
                    r="74"
                    fill="none"
                    stroke="#255841"
                    strokeOpacity="0.14"
                    strokeWidth="1"
                    strokeDasharray="2 7"
                  />
                </g>
                <text x="130" y="18" textAnchor="middle" fill="#3A7D5E" fillOpacity="0.45" fontSize="9" fontFamily="monospace" fontWeight="700">N</text>
                <text x="246" y="133" textAnchor="middle" fill="#3A7D5E" fillOpacity="0.35" fontSize="8.5" fontFamily="monospace">L</text>
                <text x="130" y="249" textAnchor="middle" fill="#3A7D5E" fillOpacity="0.35" fontSize="8.5" fontFamily="monospace">S</text>
                <text x="14" y="133" textAnchor="middle" fill="#3A7D5E" fillOpacity="0.35" fontSize="8.5" fontFamily="monospace">O</text>
              </svg>
            )}
          </div>
        )}

        {/* Barra de progresso fina no topo */}
        <div
          aria-hidden="true"
          className="relative z-10 h-0.5 w-full bg-[#3A7D5E]/12 overflow-hidden"
        >
          <div
            className="h-full bg-gradient-to-r from-[#3A7D5E] to-[#D97706] transition-all duration-700"
            style={{ width: `${Math.max(8, (etapa / ULTIMO) * 100)}%` }}
          />
        </div>

        {/* Cabeçalho leve integrado */}
        <div
          className={`relative z-10 flex shrink-0 items-center justify-between gap-3 ${
            g ? "h-16 px-8" : "h-11 px-4 sm:px-5"
          }`}
        >
          <p
            className={`font-mono font-bold uppercase tracking-[0.14em] text-brand-strong ${
              g ? "text-base" : "text-[10.5px] sm:text-xs"
            }`}
          >
            {ehPassoForm
              ? `Passo ${etapa} de ${TOTAL_PASSOS_FORM} · ${passo.rotulo}`
              : "Demonstração guiada"}
          </p>
          <span
            className={`shrink-0 rounded-full border border-[#3A7D5E]/20 bg-white/75 backdrop-blur-xs px-2.5 py-0.5 font-mono font-semibold text-brand-strong ${
              g ? "text-sm px-3 py-1" : "text-[10px]"
            }`}
          >
            EXEMPLO ILUSTRATIVO
          </span>
        </div>

        {/* Legenda do robô: balão translúcido leve EM CIMA da cena (passos 1-6) */}
        {!centro && (
          <div
            className={`relative z-10 flex shrink-0 items-center ${
              g
                ? "min-h-28 border-y border-line bg-surface-soft pl-36 pr-8"
                : "mx-4 sm:mx-5 min-h-[58px] rounded-2xl border border-[#D8E5DC] bg-white/80 backdrop-blur-sm py-2 pl-20 pr-4 shadow-2xs"
            }`}
          >
            <p
              className={`font-medium leading-snug text-ink ${
                g ? "text-3xl lg:text-4xl" : "text-sm sm:text-[15px]"
              }`}
              aria-hidden="true"
            >
              {textoVisivel}
            </p>
          </div>
        )}

        {/* Cena */}
        <div
          className={`relative z-10 min-h-0 flex-1 ${
            g ? "px-10 pb-8 pt-6" : "px-4 pb-4 pt-3 sm:px-6"
          }`}
        >
          {centro ? (
            <div
              className={`flex h-full flex-col items-center justify-end text-center ${
                g ? "gap-6 pb-4" : "gap-2.5 pb-3"
              }`}
            >
              <p
                className={`max-w-xl font-medium leading-snug text-ink text-display ${
                  g ? "max-w-4xl text-4xl lg:text-5xl font-semibold" : "text-lg sm:text-[21px]"
                }`}
                aria-hidden="true"
              >
                {textoVisivel}
              </p>
              {ehFinal && (
                <button
                  type="button"
                  onClick={onStartAnalysis}
                  className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#2E5E49] font-semibold text-white shadow-sm transition-colors hover:bg-[#244C3B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2 ${
                    g ? "min-h-14 px-8 text-xl" : "min-h-10 px-5 text-xs"
                  }`}
                >
                  Começar minha análise <ArrowRight className="size-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div
              key={passo.chave}
              className="vx-entrada h-full rounded-2xl border border-[#DCE6DF] bg-white/95 p-3 shadow-[0_14px_34px_-18px_rgba(32,62,49,0.22)]"
            >
              <Palco chave={passo.chave} reproduzindo={reproduzindo} g={g} />
            </div>
          )}
        </div>

        {/* Texto completo para leitores de tela (a digitação fica oculta) */}
        <p className="sr-only" aria-live="polite">
          {passo.fala}
        </p>

        {/* Robô */}
        <div
          className={`pointer-events-none absolute z-10 transition-all duration-700 ease-out ${posicaoRobo}`}
        >
          <Robo falando={falando} destaque={centro} />
        </div>
      </div>

      {/* Controles discretos e compactos (escondidos no modo gravação) */}
      {!g && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={iniciarOuPausar}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE0D5] bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-[#2E5E49] shadow-2xs transition-colors hover:bg-[#EBF3EE] cursor-pointer !min-h-0"
            >
              {reproduzindo ? (
                <>
                  <Pause className="size-3" /> Pausar
                </>
              ) : (
                <>
                  <Play className="size-3" />
                  {ehFinal ? "Assistir novamente" : "Reproduzir"}
                </>
              )}
            </button>
            {etapa > 0 && (
              <button
                type="button"
                onClick={() => irPara(0)}
                aria-label="Reiniciar demonstração"
                className="inline-flex size-7 items-center justify-center rounded-full border border-[#DCE4DF] bg-white/80 text-ink-soft transition-colors hover:bg-[#EBF3EE] hover:text-ink cursor-pointer !min-h-0"
              >
                <RotateCcw className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5" aria-label="Etapas da demonstração">
            {PASSOS.map((p, index) => (
              <button
                key={p.chave}
                type="button"
                title={p.rotulo}
                aria-label={`Ir para: ${p.rotulo}`}
                aria-current={etapa === index ? "step" : undefined}
                onClick={() => irPara(index)}
                className={`h-1.5 rounded-full transition-all cursor-pointer !min-h-0 ${
                  etapa === index ? "w-6 bg-[#2E5E49]" : "w-1.5 bg-[#C8D8CE] hover:bg-[#3A7D5E]/60"
                }`}
              />
            ))}
          </div>

          <span className="hidden sm:inline font-mono text-[10px] text-[#6B7570]">
            {passo.rotulo} ({etapa + 1}/{PASSOS.length})
          </span>
        </div>
      )}

      <style>{`
        @keyframes vxEntrada {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes vxBarra {
          from { width: 8%; }
          to { width: 100%; }
        }
        @keyframes vxFlutuar {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @keyframes vxPiscar {
          0%, 90%, 100% { transform: scaleY(1); }
          94% { transform: scaleY(0.08); }
        }
        @keyframes vxBoca {
          from { transform: scaleY(0.35); }
          to { transform: scaleY(1); }
        }
        @keyframes vxAcenar {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-26deg); }
        }
        .vx-entrada { animation: vxEntrada 0.45s ease-out both; }
        .vx-barra { animation: vxBarra 2.6s ease-out forwards; }
        .vx-flutuar { animation: vxFlutuar 3.2s ease-in-out infinite; }
        .vx-piscar { transform-box: fill-box; transform-origin: center; animation: vxPiscar 4.2s infinite; }
        .vx-boca { transform-box: fill-box; transform-origin: center; animation: vxBoca 0.3s ease-in-out infinite alternate; }
        .vx-acenar { transform-origin: 80px 98px; animation: vxAcenar 1.1s ease-in-out infinite; }
        .vx-planta { transform-origin: 66px 1px; animation: vxBalancar 3s ease-in-out infinite; }
        @keyframes vxBalancar {
          0%, 100% { transform: rotate(-5deg); }
          50% { transform: rotate(7deg); }
        }
        @keyframes vxOrbita {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .vx-orbita-lenta { animation: vxOrbita 42s linear infinite; }
        .vx-orbita-reversa { animation: vxOrbita 28s linear infinite reverse; }
        @media (prefers-reduced-motion: reduce) {
          .vx-entrada, .vx-flutuar, .vx-piscar, .vx-boca, .vx-acenar, .vx-planta, .vx-orbita-lenta, .vx-orbita-reversa { animation: none; }
          .vx-barra { animation: none; width: 100%; }
        }
      `}</style>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Robô fofinho                                                        */
/* ------------------------------------------------------------------ */

function Robo({ falando, destaque }: { falando: boolean; destaque: boolean }) {
  return (
    <div className={`relative size-full ${destaque ? "vx-flutuar" : ""}`}>
      {falando && (
        <span
          aria-hidden="true"
          className="absolute inset-[8%] animate-ping rounded-[38%] bg-brand/20 motion-reduce:animate-none"
        />
      )}

      <svg
        viewBox="0 -14 120 134"
        aria-hidden="true"
        className="relative size-full overflow-visible text-brand-strong drop-shadow-md"
      >
        {/* antena com o X verde e a plantinha brotando de uma perninha */}
        <line x1="60" y1="21" x2="60" y2="13" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round">
          <line x1="54" y1="1" x2="66" y2="13" />
          <line x1="66" y1="1" x2="54" y2="13" />
        </g>
        <g className="vx-planta">
          <path d="M66 1 Q67.5 -4 68 -8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="72.5" cy="-10" rx="5.5" ry="2.8" fill="#6BBF7A" transform="rotate(-30 72.5 -10)" />
          <ellipse cx="63.5" cy="-9" rx="5.5" ry="2.8" fill="#8ED39A" transform="rotate(30 63.5 -9)" />
        </g>

        {/* orelhinhas */}
        <circle cx="15" cy="54" r="7" fill="currentColor" />
        <circle cx="105" cy="54" r="7" fill="currentColor" />

        {/* corpo */}
        <rect x="37" y="86" width="46" height="26" rx="13" fill="currentColor" />
        <circle cx="60" cy="99" r="8" fill="#F4FAF4" />
        <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <line x1="56" y1="95" x2="64" y2="103" />
          <line x1="64" y1="95" x2="56" y2="103" />
        </g>

        {/* braço esquerdo */}
        <line x1="40" y1="96" x2="27" y2="102" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
        <circle cx="25" cy="103" r="6" fill="currentColor" />

        {/* braço direito (acena na apresentação) */}
        <g className={destaque ? "vx-acenar" : ""}>
          <line x1="80" y1="98" x2="96" y2="90" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
          <circle cx="98" cy="88" r="6.5" fill="currentColor" />
        </g>

        {/* cabeça */}
        <rect x="18" y="20" width="84" height="70" rx="32" fill="currentColor" />
        <ellipse cx="42" cy="29" rx="14" ry="4.5" fill="#fff" opacity="0.22" transform="rotate(-12 42 29)" />

        {/* tela do rosto */}
        <rect x="27" y="33" width="66" height="44" rx="22" fill="#F4FAF4" />

        {/* olhos que piscam */}
        <g className="vx-piscar">
          <ellipse cx="46" cy="53" rx="6" ry="8" fill="#1F3A2C" />
          <circle cx="48" cy="50" r="2.2" fill="#fff" />
        </g>
        <g className="vx-piscar">
          <ellipse cx="74" cy="53" rx="6" ry="8" fill="#1F3A2C" />
          <circle cx="76" cy="50" r="2.2" fill="#fff" />
        </g>

        {/* bochechas */}
        <circle cx="36" cy="66" r="4.5" fill="#FDA4AF" opacity="0.65" />
        <circle cx="84" cy="66" r="4.5" fill="#FDA4AF" opacity="0.65" />

        {/* boca: sorriso parado, abre e fecha quando fala */}
        {falando ? (
          <ellipse cx="60" cy="66" rx="5" ry="4.5" fill="#1F3A2C" className="vx-boca" />
        ) : (
          <path d="M53 63 Q60 71 67 63" fill="none" stroke="#1F3A2C" strokeWidth="2.6" strokeLinecap="round" />
        )}
      </svg>

      {destaque && (
        <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-surface px-3 py-0.5 text-xs font-bold text-brand-strong shadow-sm sm:text-sm">
          Vector-X
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cenas: uma por passo                                                */
/* ------------------------------------------------------------------ */

const ANALISE_PREVIEW = [
  { label: "Zona e clima", icon: <CloudSun className="size-5" /> },
  { label: "Trajetória solar", icon: <Sun className="size-5" /> },
  { label: "Entorno", icon: <Building2 className="size-5" /> },
];

function Palco({
  chave,
  reproduzindo,
  g,
}: {
  chave: string;
  reproduzindo: boolean;
  g: boolean;
}) {
  switch (chave) {
    case "dados":
      return (
        <div
          className={`mx-auto flex h-full flex-col justify-center ${
            g ? "max-w-2xl gap-4" : "max-w-md gap-2.5"
          }`}
        >
          <CampoDemo g={g} label="O que você quer avaliar?" value="Imóvel existente" icon={<Check />} />
          <CampoDemo g={g} label="Tipo de imóvel" value="Apartamento" icon={<Building2 />} />
          <CampoDemo
            g={g}
            label="Nome para identificar"
            value="Meu apartamento"
            icon={<FileText />}
            digitar={reproduzindo}
          />
          <StatusDemo
            g={g}
            busy={reproduzindo}
            text={reproduzindo ? "Preenchendo dados de exemplo" : "Dados preenchidos"}
          />
        </div>
      );

    case "endereco":
      return (
        <div
          className={`mx-auto flex h-full flex-col justify-center ${
            g ? "max-w-2xl gap-4" : "max-w-md gap-2.5"
          }`}
        >
          <div className={`grid grid-cols-3 ${g ? "gap-3" : "gap-2"}`}>
            <CampoDemo g={g} label="CEP" value="00000-000" icon={<MapPin />} />
            <CampoDemo g={g} label="Número" value="120" icon={<Building2 />} />
            <CampoDemo g={g} label="Andar" value="3" icon={<Building2 />} />
          </div>
          <CampoDemo
            g={g}
            label="Endereço"
            value="Selecione uma sugestão de endereço"
            icon={<MapPin />}
            digitar={reproduzindo}
          />
          <StatusDemo
            g={g}
            busy={reproduzindo}
            text={reproduzindo ? "Buscando o endereço" : "Endereço de exemplo"}
          />
        </div>
      );

    case "mapa":
      return (
        <div className="relative h-full min-h-[180px] overflow-hidden rounded-2xl border border-line bg-[#EAF1EA]">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "linear-gradient(28deg, transparent 46%, #fff 47%, #fff 54%, transparent 55%), linear-gradient(112deg, transparent 39%, #fff 40%, #fff 47%, transparent 48%), linear-gradient(#D2DFD3 1px, transparent 1px), linear-gradient(90deg, #D2DFD3 1px, transparent 1px)",
              backgroundSize: "100% 100%, 100% 100%, 44px 44px, 44px 44px",
            }}
          />
          <div className="absolute left-3 top-3 rounded-xl bg-white px-3 py-2 shadow-sm">
            <p className="text-[11px] font-medium uppercase tracking-wide text-ink-soft">
              Endereço selecionado
            </p>
            <p className={`mt-0.5 font-semibold text-ink ${g ? "text-base" : "text-sm"}`}>
              Imóvel de exemplo · nº 120 · 3º andar
            </p>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <MapPin
              className={`-translate-y-1 animate-bounce text-brand-strong motion-reduce:animate-none ${
                g ? "size-16" : "size-11"
              }`}
            />
            <span
              className={`rounded-full bg-white px-3 py-1 font-semibold text-ink shadow-sm ${
                g ? "text-base" : "text-sm"
              }`}
            >
              Arraste o pino até o prédio
            </span>
          </div>
          <span
            className={`absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-full bg-brand-strong font-semibold text-white shadow-sm ${
              g ? "px-5 py-2.5 text-base" : "px-4 py-2 text-sm"
            }`}
          >
            <MapPin className="size-4" />
            Confirmar local no mapa
          </span>
        </div>
      );

    case "fachada":
      return (
        <div className={`flex h-full flex-wrap items-center justify-center ${g ? "gap-14" : "gap-6 sm:gap-10"}`}>
          <div
            className={`relative flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-brand/40 bg-brand-soft/30 ${
              g ? "size-56" : "size-32 sm:size-40"
            }`}
          >
            <span className="absolute top-1.5 text-sm font-bold text-brand-strong">N</span>
            <span className="absolute right-2.5 text-sm font-bold text-ink-soft">L</span>
            <span className="absolute bottom-1.5 text-sm font-bold text-ink-soft">S</span>
            <span className="absolute left-2.5 text-sm font-bold text-ink-soft">O</span>
            <div
              className={`flex items-center justify-center rounded-2xl border border-brand/30 bg-brand-soft text-brand-strong ${
                g ? "size-20" : "size-14"
              }`}
            >
              <Building2 className={g ? "size-10" : "size-7"} />
            </div>
          </div>

          <div className={`w-full space-y-2.5 ${g ? "max-w-sm" : "max-w-[15rem]"}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
              Fachadas detectadas (exemplo)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {["Norte · 0°", "Leste · 90°"].map((fachada, index) => (
                <span
                  key={fachada}
                  className={`rounded-xl border px-3 py-2 text-center font-semibold ${
                    g ? "text-lg" : "text-sm"
                  } ${
                    index === 0
                      ? "border-brand-strong bg-brand-strong text-white"
                      : "border-line bg-surface text-ink"
                  }`}
                >
                  {fachada}
                </span>
              ))}
            </div>
            <p className={`text-ink-soft ${g ? "text-base" : "text-xs"}`}>
              Também é possível escolher Norte, Sul, Leste ou Oeste manualmente.
            </p>
          </div>
        </div>
      );

    case "analise":
      return (
        <div
          className={`mx-auto flex h-full flex-col justify-center ${
            g ? "max-w-xl gap-6" : "max-w-md gap-4"
          }`}
        >
          <div className="flex flex-col items-center text-center">
            <LoaderCircle
              className={`animate-spin text-brand-strong motion-reduce:animate-none ${
                g ? "size-12" : "size-9"
              }`}
            />
            <p className={`mt-2 font-semibold text-ink ${g ? "text-2xl" : "text-base"}`}>
              Cruzando clima, sol e entorno
            </p>
          </div>
          <div className={g ? "space-y-5" : "space-y-3"}>
            {ANALISE_PREVIEW.map(({ label, icon }, index) => (
              <div key={label} className="flex items-center gap-3">
                <div
                  className={`flex shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong ${
                    g ? "size-12" : "size-9"
                  }`}
                >
                  {icon}
                </div>
                <div className="flex-1">
                  <p className={`mb-1 font-medium text-ink ${g ? "text-base" : "text-sm"}`}>
                    {label}
                  </p>
                  <div className="h-2 overflow-hidden rounded-full bg-brand-soft">
                    <div
                      className="vx-barra h-full rounded-full bg-emerald-400"
                      style={{ animationDelay: `${index * 0.5}s`, width: "8%" }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "laudo":
      return (
        <div className="mx-auto grid h-full max-w-3xl items-center gap-4 md:grid-cols-2">
          <div className={g ? "space-y-3" : "space-y-2"}>
            <ResultadoDemo g={g} icon={<CloudSun className="size-5" />} title="Clima e zona" detail="Dados climáticos e zona bioclimática" />
            <ResultadoDemo g={g} icon={<Sun className="size-5" />} title="Carta solar" detail="Trajetória do sol na fachada escolhida" />
            <ResultadoDemo g={g} icon={<Building2 className="size-5" />} title="Cômodos e materiais" detail="Recomendações para o imóvel" />
            <ResultadoDemo g={g} icon={<Compass className="size-5" />} title="Entorno" detail="Obstruções e sombras próximas" />
          </div>

          <div className={`hidden rounded-2xl border border-line bg-white shadow-sm md:block ${g ? "p-5" : "p-4"}`}>
            <div className="flex items-center gap-3 border-b border-line pb-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
                <FileText className="size-5" />
              </div>
              <div>
                <p className={`font-bold text-ink ${g ? "text-lg" : "text-sm"}`}>Relatório bioclimático</p>
                <p className="text-xs text-ink-soft">Resumo completo em PDF</p>
              </div>
              <Check className="ml-auto size-5 text-brand-strong" />
            </div>
            <div className="mt-3 space-y-1.5">
              {[
                "01 · Capa e resumo",
                "02 · Clima e zona",
                "03 · Carta solar",
                "04 · Cômodos e materiais",
                "05 · Entorno",
              ].map((pagina) => (
                <div
                  key={pagina}
                  className={`flex items-center gap-2 rounded-lg bg-surface-soft px-3 py-1.5 font-medium text-ink ${
                    g ? "text-base" : "text-xs"
                  }`}
                >
                  <Check className="size-3.5 text-brand-strong" />
                  {pagina}
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Peças                                                               */
/* ------------------------------------------------------------------ */

function CampoDemo({
  label,
  value,
  icon,
  digitar = false,
  g,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  digitar?: boolean;
  g: boolean;
}) {
  const n = useDigitacao(value, digitar, 45);
  return (
    <div
      className={`border border-brand/50 bg-surface ring-2 ring-brand/10 ${
        g ? "rounded-2xl px-5 py-3.5" : "rounded-xl px-3 py-2"
      }`}
    >
      <p className={`font-medium uppercase tracking-wide text-ink-soft ${g ? "text-sm" : "text-[11px]"}`}>
        {label}
      </p>
      <div
        className={`mt-0.5 flex items-center gap-2 font-semibold text-ink ${
          g ? "text-lg" : "text-sm sm:text-base"
        }`}
      >
        <span className={`text-brand-strong ${g ? "[&>svg]:size-5" : "[&>svg]:size-4"}`}>{icon}</span>
        <span className="min-w-0 flex-1 truncate">
          {value.slice(0, n)}
          {digitar && n < value.length ? (
            <span
              aria-hidden="true"
              className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-brand-strong"
            />
          ) : null}
        </span>
      </div>
    </div>
  );
}

function StatusDemo({ busy, text, g }: { busy: boolean; text: string; g: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-2 rounded-xl bg-brand-soft/50 font-medium text-brand-strong ${
        g ? "px-4 py-2.5 text-base" : "px-3 py-2 text-xs sm:text-sm"
      }`}
    >
      {busy ? (
        <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
      ) : (
        <Check className="size-4" />
      )}
      {text}
    </div>
  );
}

function ResultadoDemo({
  icon,
  title,
  detail,
  g,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  g: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-line bg-surface ${
        g ? "p-4" : "p-2.5"
      }`}
    >
      <span className="text-brand-strong">{icon}</span>
      <span>
        <span className={`block font-semibold text-ink ${g ? "text-lg" : "text-sm"}`}>{title}</span>
        <span className={`block text-ink-soft ${g ? "text-base" : "text-xs"}`}>{detail}</span>
      </span>
      <Check className="ml-auto size-4 text-brand-strong" />
    </div>
  );
}
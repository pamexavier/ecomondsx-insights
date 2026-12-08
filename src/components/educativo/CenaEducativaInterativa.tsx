import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Compass,
  Droplets,
  Eye,
  Flame,
  Info,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Thermometer,
  Wind,
  X,
} from "lucide-react";
import CamadaRaioXEducativo from "@/components/educativo/CamadaRaioXEducativo";
import type {
  CasoEducativoConfig,
  CenarioId,
  DestinoPonteLab,
  IconeMetrica,
  NivelMetrica,
} from "@/data/casosEducativo";

interface CenaEducativaInterativaProps {
  caso: CasoEducativoConfig;
  onAbrirLab?: (destino: DestinoPonteLab) => void;
}

function renderIconeMetrica(icone: IconeMetrica, nivel: NivelMetrica) {
  const corPorNivel =
    nivel === "critico"
      ? "text-rose-600"
      : nivel === "alerta"
        ? "text-amber-600"
        : "text-[#255841]";

  switch (icone) {
    case "termometro":
      return <Thermometer className={`size-4 ${corPorNivel}`} />;
    case "olho":
      return <Eye className={`size-4 ${nivel === "ideal" ? "text-[#3A7D5E]" : corPorNivel}`} />;
    case "sol":
      return <Sun className="size-4 text-amber-600" />;
    case "vento":
      return <Wind className={`size-4 ${nivel === "ideal" ? "text-sky-600" : corPorNivel}`} />;
    case "gota":
      return <Droplets className={`size-4 ${nivel === "ideal" ? "text-sky-600" : corPorNivel}`} />;
    case "lua":
      return <Moon className={`size-4 ${nivel === "ideal" ? "text-indigo-600" : corPorNivel}`} />;
    case "sparkles":
      return <Sparkles className={`size-4 ${corPorNivel}`} />;
  }
}

export default function CenaEducativaInterativa({
  caso,
  onAbrirLab,
}: CenaEducativaInterativaProps) {
  const [cenario, setCenario] = useState<CenarioId>("base");
  const [modoComparar, setModoComparar] = useState(false);
  const [divisorPct, setDivisorPct] = useState(50);
  const [raioX, setRaioX] = useState(false);
  const [hotspotAtivo, setHotspotAtivo] = useState<string | null>(null);
  const [fichaTecnicaAberta, setFichaTecnicaAberta] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const palcoRef = useRef<HTMLDivElement | null>(null);
  const arrastandoRef = useRef(false);

  // Reseta estado e pré-carrega as 3 fotos quando troca de caso
  useEffect(() => {
    setCenario("base");
    setModoComparar(false);
    setDivisorPct(50);
    setRaioX(false);
    setHotspotAtivo(null);
    setFichaTecnicaAberta(false);

    (["base", "paliativo", "solucao"] as CenarioId[]).forEach((id) => {
      const img = new Image();
      img.src = caso.cenarios[id].imagem;
    });
  }, [caso]);

  const atual = caso.cenarios[cenario];
  const cenarioDepoisComparador: CenarioId = cenario === "base" ? "solucao" : cenario;
  const dadosDepoisComparador = caso.cenarios[cenarioDepoisComparador];

  function selecionarCenario(id: CenarioId) {
    setCenario(id);
    if (id === "base" && modoComparar) {
      setModoComparar(false);
    }
  }

  function alternarModoComparar() {
    if (!modoComparar) {
      if (cenario === "base") {
        setCenario("solucao");
      }
      setHotspotAtivo(null);
      setDivisorPct(50);
      setModoComparar(true);
    } else {
      setModoComparar(false);
    }
  }

  function atualizarDivisorPorClientX(clientX: number) {
    const el = palcoRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setDivisorPct(Math.max(4, Math.min(96, pct)));
  }

  return (
    <article className="overflow-hidden rounded-3xl border border-[#DCE4DF] bg-white shadow-sm">
      {/* ── CABEÇALHO EDITORIAL: A DOR REAL EM 5 SEGUNDOS ── */}
      <div className="border-b border-[#E2EAE3] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF]/70 px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#3A7D5E]/25 bg-[#EBF3EE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
            <Sparkles className="size-3.5 text-[#3A7D5E]" />
            <span>{caso.badge}</span>
          </div>
          <span className="font-mono text-[10.5px] font-medium text-[#6B7570]">
            {caso.subtituloTecnico}
          </span>
        </div>

        <h2 className="mt-3.5 max-w-4xl text-display text-2xl font-semibold leading-[1.15] text-[#18221F] sm:text-3xl md:text-[34px]">
          {caso.headline}
        </h2>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#52605B]">
          {caso.intro}{" "}
          <strong className="font-semibold text-[#18221F]">{caso.introDestaque}</strong>
        </p>

        {/* ── CONTROLES DE DECISÃO + FERRAMENTAS VISUAIS ── */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Escolha o cenário para comparar"
          >
            {(["base", "paliativo", "solucao"] as CenarioId[]).map((id) => {
              const item = caso.cenarios[id];
              const ativo = !modoComparar ? cenario === id : cenarioDepoisComparador === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  onClick={() => selecionarCenario(id)}
                  className={`group flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                    ativo
                      ? id === "base"
                        ? "border-rose-500 bg-rose-50/90 shadow-xs"
                        : id === "paliativo"
                          ? "border-amber-500 bg-amber-50/90 shadow-xs"
                          : "border-[#255841] bg-[#255841] text-white shadow-xs"
                      : "border-[#DCE4DF] bg-white hover:border-[#3A7D5E]/50 hover:bg-[#F7FAF8]"
                  }`}
                >
                  <span
                    className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg font-mono text-[10px] font-bold ${
                      ativo
                        ? id === "solucao"
                          ? "bg-white/20 text-white"
                          : id === "base"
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
                        ativo && id === "solucao" ? "text-white" : "text-[#18221F]"
                      }`}
                    >
                      {item.tituloCurto}
                    </span>
                    <span
                      className={`mt-0.5 block text-[11px] leading-tight ${
                        ativo && id === "solucao" ? "text-emerald-100" : "text-[#6B7570]"
                      }`}
                    >
                      {item.subtituloCurto}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={alternarModoComparar}
              aria-pressed={modoComparar}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                modoComparar
                  ? "border-[#255841] bg-[#255841] text-white shadow-xs"
                  : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50 hover:bg-[#F7FAF8]"
              }`}
            >
              <ArrowLeftRight className="size-3.5" />
              <span>{modoComparar ? "Comparando Antes × Depois" : "Comparar Antes × Depois"}</span>
            </button>

            <button
              type="button"
              onClick={() => setRaioX((prev) => !prev)}
              aria-pressed={raioX}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                raioX
                  ? "border-orange-600 bg-orange-600 text-white shadow-xs"
                  : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-orange-400 hover:bg-orange-50/50"
              }`}
            >
              <Flame className="size-3.5" />
              <span>{raioX ? `${caso.labelRaioX}: ligado` : `Ver ${caso.labelRaioX}`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── PALCO FOTOGRÁFICO INTERATIVO (16:9) ── */}
      <div className="bg-[#0F172A]">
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
          onClick={() => {
            if (!modoComparar && hotspotAtivo) setHotspotAtivo(null);
          }}
          className={`relative aspect-[16/9] w-full select-none overflow-hidden ${
            modoComparar ? "cursor-ew-resize touch-none" : ""
          }`}
        >
          {modoComparar ? (
            <>
              {/* Lado direito: DEPOIS (Paliativo ou Solução) */}
              <img
                src={dadosDepoisComparador.imagem}
                alt={dadosDepoisComparador.altImagem}
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
              />
              {raioX && <CamadaRaioXEducativo casoId={caso.id} cenario={cenarioDepoisComparador} />}

              {/* Lado esquerdo recortado: ANTES (Cenário base) */}
              <div
                className="absolute inset-0 z-10 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - divisorPct}% 0 0)` }}
              >
                <img
                  src={caso.cenarios.base.imagem}
                  alt={caso.cenarios.base.altImagem}
                  draggable={false}
                  className="h-full w-full object-cover"
                />
                {raioX && <CamadaRaioXEducativo casoId={caso.id} cenario="base" />}
              </div>

              {/* Linha divisória e puxador */}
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

              <input
                type="range"
                min={4}
                max={96}
                value={Math.round(divisorPct)}
                onChange={(e) => setDivisorPct(Number(e.currentTarget.value))}
                aria-label="Arraste para comparar o cenário antes e depois"
                className="sr-only"
              />

              <div className="pointer-events-none absolute top-2 left-2 z-20 rounded-full bg-rose-700/88 px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-4 sm:left-4 sm:px-3 sm:py-1 sm:text-[10px]">
                Antes<span className="hidden sm:inline"> · {caso.cenarios.base.tituloCurto}</span>
              </div>
              <div
                className={`pointer-events-none absolute top-2 right-2 z-20 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-4 sm:right-4 sm:px-3 sm:py-1 sm:text-[10px] ${
                  cenarioDepoisComparador === "solucao" ? "bg-[#255841]/90" : "bg-amber-600/90"
                }`}
              >
                Depois
                <span className="hidden sm:inline"> · {dadosDepoisComparador.tituloCurto}</span>
              </div>
            </>
          ) : (
            <>
              {/* Crossfade real empilhando as 3 cenas fotográficas */}
              {(["base", "paliativo", "solucao"] as CenarioId[]).map((id) => (
                <img
                  key={id}
                  src={caso.cenarios[id].imagem}
                  alt={caso.cenarios[id].altImagem}
                  draggable={false}
                  aria-hidden={cenario !== id}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out ${
                    cenario === id ? "opacity-100" : "pointer-events-none opacity-0"
                  }`}
                />
              ))}

              {raioX && <CamadaRaioXEducativo casoId={caso.id} cenario={cenario} />}

              <div className="pointer-events-none absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1.5 sm:top-4 sm:left-4 sm:gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider shadow-sm sm:gap-1.5 sm:px-3 sm:py-1 sm:text-[10px] ${atual.tagCor}`}
                >
                  {cenario === "solucao" ? (
                    <CheckCircle2 className="size-3 sm:size-3.5" />
                  ) : (
                    <AlertTriangle className="size-3 sm:size-3.5" />
                  )}
                  {atual.tagStatus}
                </span>
                {raioX && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-wider text-amber-200 backdrop-blur-xs sm:px-2.5 sm:py-1 sm:text-[10px]">
                    {caso.labelRaioX}
                  </span>
                )}
              </div>

              {caso.hotspotsPos.map((pos) => {
                const info = atual.hotspots[pos.id];
                if (!info) return null;
                const aberto = hotspotAtivo === pos.id;
                const corDot =
                  info.severidade === "critico"
                    ? "bg-rose-600 sm:ring-rose-300/80"
                    : info.severidade === "alerta"
                      ? "bg-amber-500 sm:ring-amber-200/80"
                      : "bg-[#255841] sm:ring-emerald-200/90";

                return (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHotspotAtivo((prev) => (prev === pos.id ? null : pos.id));
                    }}
                    aria-expanded={aberto}
                    aria-label={`Inspecionar ${pos.labelCurto}: ${info.titulo}`}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`group absolute z-20 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full p-2 text-[10.5px] font-bold text-white transition-all duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer sm:border sm:border-white/90 sm:px-2.5 sm:py-1 sm:shadow-lg ${
                      aberto
                        ? "scale-110 sm:scale-105 sm:bg-[#18221F] opacity-100"
                        : raioX
                          ? "bg-transparent sm:bg-black/50 sm:backdrop-blur-xs opacity-80 hover:opacity-100"
                          : "bg-transparent sm:bg-black/65 sm:backdrop-blur-xs"
                    }`}
                  >
                    <span className="relative flex size-2.5 shrink-0 items-center justify-center">
                      {!aberto && !hotspotAtivo && !raioX && (
                        <span
                          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-55 motion-reduce:animate-none ${corDot.split(" ")[0]}`}
                        />
                      )}
                      <span
                        className={`relative size-2.5 rounded-full border border-white/95 shadow-[0_0_6px_rgba(0,0,0,0.55)] sm:border-0 sm:ring-2 ${corDot} ${
                          aberto ? "ring-2 ring-white sm:ring-2" : ""
                        }`}
                      />
                    </span>
                    <span className="hidden sm:inline">{pos.labelCurto}</span>
                  </button>
                );
              })}

              {hotspotAtivo && atual.hotspots[hotspotAtivo] && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="animate-in fade-in-0 slide-in-from-bottom-2 duration-200 absolute inset-x-3 bottom-3 z-30 mx-auto max-w-xl rounded-2xl border border-white/25 bg-[#111827]/94 p-3.5 text-white shadow-2xl backdrop-blur-md sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[420px]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                          atual.hotspots[hotspotAtivo].severidade === "critico"
                            ? "bg-rose-500/25 text-rose-200"
                            : atual.hotspots[hotspotAtivo].severidade === "alerta"
                              ? "bg-amber-500/25 text-amber-200"
                              : "bg-emerald-500/25 text-emerald-200"
                        }`}
                      >
                        {atual.hotspots[hotspotAtivo].valor}
                      </span>
                      <h4 className="mt-1 font-sans text-xs font-bold text-white sm:text-sm">
                        {atual.hotspots[hotspotAtivo].titulo}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHotspotAtivo(null)}
                      aria-label="Fechar detalhe"
                      className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                    {atual.hotspots[hotspotAtivo].texto}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
        {/* Barra discreta fora da imagem para não obstruir o ambiente */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#131C2B] px-4 py-2 text-[11px] text-slate-300 sm:px-6">
          {modoComparar ? (
            <span className="inline-flex items-center gap-1.5">
              <ArrowLeftRight className="size-3.5 text-emerald-400" />
              <span>
                Arraste a linha divisória para comparar{" "}
                <strong className="text-white">{caso.cenarios.base.tituloCurto}</strong> ×{" "}
                <strong className="text-white">{dadosDepoisComparador.tituloCurto}</strong>
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Eye className="size-3.5 text-emerald-400" />
              <span>Toque nos pontinhos sobre a foto para inspecionar cada elemento</span>
            </span>
          )}
        </div>
      </div>

      {/* ── CORPO EXPLICATIVO: O QUE MUDA NA PRÁTICA ── */}
      <div className="space-y-6 p-5 sm:p-8">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div
            className={`rounded-2xl border p-4 sm:p-5 ${
              cenario === "base"
                ? "border-rose-200 bg-rose-50/60"
                : cenario === "paliativo"
                  ? "border-amber-200 bg-amber-50/60"
                  : "border-[#3A7D5E]/30 bg-[#EEF5EF]/75"
            }`}
          >
            <span
              className={`font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                cenario === "base"
                  ? "text-rose-700"
                  : cenario === "paliativo"
                    ? "text-amber-800"
                    : "text-[#255841]"
              }`}
            >
              O que o morador sente · {atual.tituloCurto}
            </span>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[#18221F]">
              {atual.resumoMorador}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
              <Info className="size-3.5" />
              Por que isso acontece
            </span>
            <p className="mt-2 text-xs leading-relaxed text-[#52605B] sm:text-[13px]">
              {atual.explicacaoFisica}
            </p>
          </div>
        </div>

        {/* 4 Indicadores Visuais de Impacto Imediato */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {atual.metricas.map((metrica, idx) => (
            <div key={idx} className="rounded-2xl border border-[#DCE4DF] bg-white p-4">
              <div className="flex items-center justify-between gap-2 text-[#6B7570]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  {metrica.label}
                </span>
                {renderIconeMetrica(metrica.icone, metrica.nivel)}
              </div>

              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
                <p
                  className={`font-mono text-lg font-extrabold tabular-nums ${
                    idx === 0
                      ? metrica.nivel === "critico"
                        ? "text-rose-700"
                        : metrica.nivel === "alerta"
                          ? "text-amber-700"
                          : "text-[#255841]"
                      : "text-[#18221F]"
                  }`}
                >
                  {metrica.valor}
                </p>
                {metrica.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      metrica.nivel === "ideal"
                        ? "bg-[#EBF3EE] text-[#255841]"
                        : metrica.nivel === "alerta"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {metrica.badge}
                  </span>
                )}
              </div>

              {typeof metrica.barraPct === "number" ? (
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EEF5EF]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      metrica.nivel === "ideal"
                        ? "bg-[#255841]"
                        : metrica.nivel === "alerta"
                          ? "bg-amber-500"
                          : "bg-rose-600"
                    }`}
                    style={{ width: `${metrica.barraPct}%` }}
                  />
                </div>
              ) : null}

              <p className="mt-1.5 text-[11px] leading-snug text-[#52605B]">{metrica.detalhe}</p>
            </div>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-[#6B7570]">
          <strong className="font-semibold text-[#52605B]">Nota de transparência:</strong> estudo de
          caso ilustrativo modelado com premissas físicas de referência (detalhadas na Camada
          Técnica abaixo). Não substitui medição in loco nem projeto executivo específico.
        </p>

        {/* ── CAMADA EXPANSÍVEL PARA ARQUITETOS E ENGENHEIROS ── */}
        <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8]">
          <button
            type="button"
            onClick={() => setFichaTecnicaAberta((prev) => !prev)}
            aria-expanded={fichaTecnicaAberta}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#EEF5EF]/70 cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#255841] text-white">
                <Compass className="size-4" />
              </span>
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#255841]">
                  Camada Técnica · Para Arquitetos & Engenheiros
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#18221F] sm:text-sm">
                  {caso.fichaTecnica.subtitulo}
                </p>
              </div>
            </div>
            <ChevronDown
              className={`size-5 shrink-0 text-[#255841] transition-transform duration-200 ${
                fichaTecnicaAberta ? "rotate-180" : ""
              }`}
            />
          </button>

          {fichaTecnicaAberta && (
            <div className="space-y-5 border-t border-[#DCE4DF] bg-white p-5 sm:p-6">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE4DF] font-mono text-[10px] uppercase tracking-wider text-[#6B7570]">
                      {caso.fichaTecnica.colunasTabela.map((col, idx) => (
                        <th
                          key={col}
                          className={
                            idx === 0
                              ? "py-2.5 pr-4"
                              : idx === caso.fichaTecnica.colunasTabela.length - 1
                                ? "py-2.5 pl-3"
                                : "px-3 py-2.5"
                          }
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF5EF] font-mono tabular-nums">
                    {caso.fichaTecnica.linhasTabela.map((linha) => {
                      const ativa = cenario === linha.cenarioId;
                      const bgLinha = ativa
                        ? linha.cenarioId === "base"
                          ? "bg-rose-50/70"
                          : linha.cenarioId === "paliativo"
                            ? "bg-amber-50/70"
                            : "bg-[#EEF5EF]"
                        : "";
                      const corDestaque =
                        linha.cenarioId === "base"
                          ? "text-rose-700 font-bold"
                          : linha.cenarioId === "paliativo"
                            ? "text-amber-700 font-bold"
                            : "text-[#255841] font-bold";

                      return (
                        <tr key={linha.cenarioId} className={bgLinha}>
                          {linha.celulas.map((cel, cIdx) => (
                            <td
                              key={cIdx}
                              className={
                                cIdx === 0
                                  ? `py-2.5 pr-4 font-sans font-bold ${
                                      linha.cenarioId === "solucao"
                                        ? "text-[#255841]"
                                        : "text-[#18221F]"
                                    }`
                                  : cIdx === linha.celulas.length - 1
                                    ? `py-2.5 pl-3 ${cel.destaque ? corDestaque : ""}`
                                    : `px-3 py-2.5 ${cel.destaque ? corDestaque : ""}`
                              }
                            >
                              {cel.texto}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-rose-800">
                    {caso.fichaTecnica.tituloErros}
                  </p>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#2E3532]">
                    {caso.fichaTecnica.erros.map((item) => (
                      <li key={item.titulo}>
                        <strong>{item.titulo}</strong> {item.texto}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#3A7D5E]/30 bg-[#F7FAF8] p-4">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#255841]">
                    <ShieldCheck className="size-3.5" />
                    {caso.fichaTecnica.tituloChecklist}
                  </p>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#2E3532]">
                    {caso.fichaTecnica.checklist.map((item) => (
                      <li key={item.titulo}>
                        <strong>{item.titulo}</strong> {item.texto}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EAE3] pt-3 text-[11px] text-[#6B7570]">
                <span>{caso.fichaTecnica.premissas}</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#255841]">
                  <Sparkles className="size-3" />
                  {caso.fichaTecnica.normas}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ── PONTE PARA O LABORATÓRIO INTERATIVO CORRESPONDENTE ── */}
        {onAbrirLab && (
          <div className="flex flex-col gap-3 rounded-2xl border border-[#3A7D5E]/25 bg-[#F4F7F3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                {caso.ponteLab.eyebrow}
              </p>
              <p className="mt-0.5 text-xs text-[#52605B]">{caso.ponteLab.descricao}</p>
            </div>
            <button
              type="button"
              onClick={() => onAbrirLab(caso.ponteLab.destinoTipo)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#255841] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#1D4633] cursor-pointer"
            >
              <span>{caso.ponteLab.ctaLabel}</span>
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

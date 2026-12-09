import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, ArrowRight, Lightbulb, Sparkles } from "lucide-react";

type MiniCasoHeroId = "iluminacao" | "oeste" | "sul";

const MINI_CASOS_HERO: Record<
  MiniCasoHeroId,
  {
    id: MiniCasoHeroId;
    labelAba: string;
    titulo: string;
    antesLabel: string;
    depoisLabel: string;
    imgAntes: string;
    imgDepois: string;
    altAntes: string;
    altDepois: string;
    metricas: Array<{ valor: string; label: string }>;
    nota: string;
    educativoSearch?: {
      trilha?: "inicio" | "iluminacao" | "simulador" | "fisica" | "wellness";
      fisica?: "mofo" | "parede" | "estufa" | "ventilacao" | "acustica";
    };
  }
> = {
  iluminacao: {
    id: "iluminacao",
    labelAba: "Iluminação · Reflexo na TV",
    titulo: "Spots com reflexo na TV × Iluminação em camadas (3000K)",
    antesLabel: "Antes · 120 W · Spots + reflexo",
    depoisLabel: "Depois · 56 W · Camadas 3000K",
    imgAntes: "/images/educativo/living-luz-spots.jpg",
    imgDepois: "/images/educativo/living-luz-camadas.jpg",
    altAntes:
      "Estudo de caso ilustrativo: living à noite com grade de spots LED gerando reflexo intenso na TV e sombras duras",
    altDepois:
      "Estudo de caso ilustrativo: mesmo living à noite com iluminação em camadas 3000K, sanca indireta e TV livre de reflexo",
    metricas: [
      { valor: "−53%", label: "potência instalada" },
      { valor: "UGR 15", label: "zero reflexo na TV" },
    ],
    nota: "Estudo de caso ilustrativo (living 32 m² à noite · spots de facho aberto × iluminação em camadas 3000K).",
    educativoSearch: { trilha: "iluminacao" },
  },
  oeste: {
    id: "oeste",
    labelAba: "Fachada Oeste · Sol 16h",
    titulo: "Vidro comum × Vidro seletivo + Brise",
    antesLabel: "Antes · Vidro incolor",
    depoisLabel: "Depois · Seletivo + Brise",
    imgAntes: "/images/educativo/living-oeste-base.jpg",
    imgDepois: "/images/educativo/living-oeste-solucao.jpg",
    altAntes:
      "Estudo de caso ilustrativo: living voltado a Oeste às 16h sem proteção solar externa",
    altDepois:
      "Estudo de caso ilustrativo: mesmo living com vidro espectro-seletivo e brise externo",
    metricas: [
      { valor: "−85%", label: "ganho solar estimado" },
      { valor: "9k vs 31k", label: "BTU/h de pico (ref.)" },
    ],
    nota: "Estudo de caso ilustrativo (living 52 m², 12 m² de vidro Oeste às 16h).",
  },
  sul: {
    id: "sul",
    labelAba: "Fachada Sul · Mofo 7h",
    titulo: "Parede fria × Isolamento + Ar renovado",
    antesLabel: "Antes · Sem isolante",
    depoisLabel: "Depois · Isolada + ERV",
    imgAntes: "/images/educativo/suite-mofo-base.jpg",
    imgDepois: "/images/educativo/suite-mofo-solucao.jpg",
    altAntes:
      "Estudo de caso ilustrativo: suíte voltada ao Sul no inverno com condensação no vidro e mofo",
    altDepois:
      "Estudo de caso ilustrativo: mesma suíte com isolamento térmico interno, vidro duplo e renovação de ar",
    metricas: [
      { valor: "+6,7 °C", label: "no canto frio (ISO 13788)" },
      { valor: "52% UR", label: "vs 82% UR sem ERV" },
    ],
    nota: "Estudo de caso ilustrativo (suíte Sul 28 m², manhã de inverno 7 °C externo).",
    educativoSearch: { trilha: "fisica", fisica: "mofo" },
  },
};

export function ComparadorHeroHome() {
  const [ativo, setAtivo] = useState<MiniCasoHeroId>("iluminacao");
  const [divisorPct, setDivisorPct] = useState(50);
  const [arrastando, setArrastando] = useState(false);
  const palcoRef = useRef<HTMLDivElement | null>(null);
  const arrastandoRef = useRef(false);

  const caso = MINI_CASOS_HERO[ativo];

  function atualizarPorClientX(clientX: number) {
    const el = palcoRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setDivisorPct(Math.max(6, Math.min(94, pct)));
  }

  return (
    <div className="overflow-hidden rounded-2xl sm:rounded-3xl border border-border bg-card shadow-md">
      {/* Topo discreto com troca entre 3 cenários icônicos */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/70 px-3 sm:px-4 py-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
          <Sparkles className="size-3 shrink-0" />
          Comparador interativo · Antes × Depois
        </span>
        <div className="flex max-w-full overflow-x-auto no-scrollbar rounded-lg border border-border bg-card p-0.5 gap-0.5">
          {(["iluminacao", "oeste", "sul"] as MiniCasoHeroId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setAtivo(id);
                setDivisorPct(50);
              }}
              aria-pressed={ativo === id}
              className={`whitespace-nowrap rounded-md px-2.5 sm:px-3 py-1 text-[10.5px] sm:text-[11px] font-semibold transition-colors cursor-pointer !min-h-0 ${
                ativo === id
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {MINI_CASOS_HERO[id].labelAba}
            </button>
          ))}
        </div>
      </div>

      {/* Palco comparador responsivo: adapta-se à largura e altura da tela (mobile, notebook e desktop) */}
      <div
        ref={palcoRef}
        onPointerDown={(e) => {
          arrastandoRef.current = true;
          setArrastando(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          atualizarPorClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!arrastandoRef.current) return;
          atualizarPorClientX(e.clientX);
        }}
        onPointerUp={() => {
          arrastandoRef.current = false;
          setArrastando(false);
        }}
        onPointerCancel={() => {
          arrastandoRef.current = false;
          setArrastando(false);
        }}
        className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[min(54svh,560px)] min-h-[210px] sm:min-h-[260px] cursor-ew-resize select-none touch-none overflow-hidden bg-[#18221F]"
      >
        <img
          src={caso.imgDepois}
          alt={caso.altDepois}
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - divisorPct}% 0 0)` }}
        >
          <img
            src={caso.imgAntes}
            alt={caso.altAntes}
            draggable={false}
            className="h-full w-full object-cover object-center"
          />
        </div>

        {/* Linha divisória e puxador */}
        <div
          className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-white shadow-[0_0_18px_rgba(0,0,0,0.7)]"
          style={{ left: `${divisorPct}%` }}
        >
          <div
            className={`absolute top-1/2 left-1/2 flex size-8 sm:size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#255841] text-white shadow-lg transition-transform duration-150 ${
              arrastando ? "scale-110 ring-4 ring-emerald-400/35" : ""
            }`}
          >
            <ArrowLeftRight className="size-3.5 sm:size-4" />
          </div>
        </div>

        <input
          type="range"
          min={6}
          max={94}
          value={Math.round(divisorPct)}
          onChange={(e) => setDivisorPct(Number(e.currentTarget.value))}
          aria-label="Arraste para comparar antes e depois no estudo de caso"
          className="sr-only"
        />

        <div className="pointer-events-none absolute top-2 left-2 z-20 rounded-full bg-rose-700/88 px-2.5 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-3 sm:left-3 sm:px-3 sm:py-1 sm:text-[10px]">
          Antes<span className="hidden sm:inline">{caso.antesLabel.replace("Antes", "")}</span>
        </div>
        <div className="pointer-events-none absolute top-2 right-2 z-20 rounded-full bg-[#255841]/90 px-2.5 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs sm:top-3 sm:right-3 sm:px-3 sm:py-1 sm:text-[10px]">
          Depois<span className="hidden sm:inline">{caso.depoisLabel.replace("Depois", "")}</span>
        </div>
      </div>

      {/* Dica discreta fora da imagem para não tampar o ambiente */}
      <div className="flex items-center justify-center gap-1.5 border-b border-border bg-background/70 px-3 py-1.5 text-[10.5px] font-medium text-muted-foreground">
        <ArrowLeftRight className="size-3 text-primary shrink-0" />
        <span>Arraste a linha na imagem para comparar Antes × Depois</span>
      </div>

      {/* Rodapé com métricas resumidas e ponte para o Educativo */}
      <div className="space-y-2.5 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-foreground">{caso.titulo}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{caso.nota}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {caso.metricas.map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-right"
              >
                <span className="block font-mono text-xs sm:text-sm font-extrabold text-primary tabular-nums">
                  {m.valor}
                </span>
                <span className="block text-[9.5px] leading-tight text-muted-foreground">
                  {m.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
          <span className="text-[10.5px] text-muted-foreground">
            Modelagem física de referência · varia por clima e obra
          </span>
          <Link
            to="/educativo"
            search={caso.educativoSearch}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            <span>Explorar todos os estudos no Educativo</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

const CARDS_VITRINE = [
  {
    numero: "01",
    tag: "Sol & Fachada Oeste",
    titulo: "Pele de vidro × Vidro seletivo + Brise",
    resumo: "Por que a cortina interna não barra o calor e como proteger a vista sem virar estufa.",
    imagem: "/images/educativo/living-oeste-solucao.jpg",
    destaque: "−85% ganho solar (ref.)",
  },
  {
    numero: "02",
    tag: "Inverno & Ponto de Orvalho",
    titulo: "Mofo sem infiltração na suíte Sul",
    resumo:
      "Entenda por que repintar falha quando a parede fria continua abaixo do ponto de orvalho.",
    imagem: "/images/educativo/suite-mofo-solucao.jpg",
    destaque: "Zero condensação (ISO 13788)",
  },
  {
    numero: "03",
    tag: "Inércia Térmica · 22h",
    titulo: "Quarto abafado mesmo à noite",
    resumo:
      "Como cor clara externa e isolamento térmico derrubam o calor estocado em lajes e paredes.",
    imagem: "/images/educativo/suite-noite-solucao.jpg",
    destaque: "−82% calor noturno (ref.)",
  },
  {
    numero: "04",
    tag: "Ar Interior & Luz Circadiana",
    titulo: "CO₂, VOCs e conforto visual no home office",
    resumo: "Split não renova oxigênio: compare ERV filtrado e iluminação 3000K sem ofuscamento.",
    imagem: "/images/educativo/office-ar-luz-solucao.jpg",
    destaque: "CO₂ 760 ppm · UGR 15",
  },
] as const;

export function VitrineEstudosHome() {
  return (
    <section className="mb-16 pt-12 border-t border-border">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-mono uppercase tracking-wider text-primary">
            Laboratório Educativo · Estudos de caso ilustrativos
          </span>
          <h2 className="text-display text-xl sm:text-2xl font-medium text-foreground mt-1">
            Veja na prática como cada decisão transforma conforto, saúde e consumo
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Compare cenários Antes × Depois, ligue o Raio-X térmico e teste ao vivo no Estúdio de
            Iluminação por que o excesso de spots pode gastar mais Watts e entregar menos conforto
            visual do que a iluminação em camadas.
          </p>
        </div>

        <Link
          to="/educativo"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
        >
          <Lightbulb className="size-3.5" />
          <span>Abrir Laboratório Educativo</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {CARDS_VITRINE.map((card) => (
          <Link
            key={card.numero}
            to="/educativo"
            className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#18221F]">
              <img
                src={card.imagem}
                alt={card.titulo}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
              <span className="absolute top-2.5 left-2.5 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-xs">
                {card.numero}
              </span>
              <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#255841]/92 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white shadow-xs">
                {card.destaque}
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {card.tag}
                </span>
                <h3 className="mt-1 text-sm font-bold leading-snug text-foreground group-hover:text-primary transition-colors">
                  {card.titulo}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {card.resumo}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 pt-2.5 border-t border-border/70 text-[11px] font-bold text-primary">
                Ver Antes × Depois
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground">
        *Estudos de caso ilustrativos modelados com referências normativas (ABNT NBR 15220, ISO
        13788, NBR ISO/CIE 8995-1 e WELL v2). Para diagnóstico específico do seu imóvel ou lote,
        utilize a análise por endereço.
      </p>
    </section>
  );
}

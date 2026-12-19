import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";
import {
  AREA_ESTUDO_LIVING_M2,
  calcCustoAnualRs,
  IMAGENS_LIVING,
  POTENCIA_LIVING_W,
} from "@/data/estudoLiving";

type MiniCasoHeroId = "iluminacao" | "oeste" | "sul";

type EducativoSearch = {
  trilha?: "inicio" | "iluminacao" | "simulador" | "fisica" | "wellness";
  fisica?: "mofo" | "parede" | "estufa" | "ventilacao" | "acustica";
  caso?: "living-oeste" | "suite-mofo" | "suite-noite" | "office-ar-luz";
};

const MINI_CASOS_HERO: Record<
  MiniCasoHeroId,
  {
    id: MiniCasoHeroId;
    labelAba: string;
    titulo: string;
    antesCurto: string;
    depoisCurto: string;
    imgAntes: string;
    imgDepois: string;
    altAntes: string;
    altDepois: string;
    metricas: Array<{ valor: string; label: string }>;
    nota: string;
    educativoSearch?: EducativoSearch;
  }
> = {
  iluminacao: {
    id: "iluminacao",
    labelAba: "Iluminação na TV",
    titulo: "Só spots no teto × iluminação em camadas",
    antesCurto: `Antes: 9 spots, ${POTENCIA_LIVING_W.spots} W`,
    depoisCurto: `Depois: camadas, ${POTENCIA_LIVING_W.camadas} W`,
    imgAntes: IMAGENS_LIVING.spots,
    imgDepois: IMAGENS_LIVING.camadas,
    altAntes:
      "Living à noite com 9 spots no teto: teto escuro, poças de luz no piso e pontos de reflexo na TV",
    altDepois:
      "Mesmo living à noite com luz indireta no teto, no painel da TV e sob o rack, sem reflexo direto na tela",
    metricas: [
      {
        valor: `−${Math.round((1 - POTENCIA_LIVING_W.camadas / POTENCIA_LIVING_W.spots) * 100)}%`,
        label: "potência instalada",
      },
      {
        valor: `−R$ ${calcCustoAnualRs(POTENCIA_LIVING_W.spots) - calcCustoAnualRs(POTENCIA_LIVING_W.camadas)}`,
        label: "por ano, com 5 h por dia",
      },
    ],
    nota: `Estudo ilustrativo em living de ${AREA_ESTUDO_LIVING_M2} m² à noite.`,
    educativoSearch: { trilha: "iluminacao" },
  },
  oeste: {
    id: "oeste",
    labelAba: "Fachada Oeste às 16h",
    titulo: "Vidro comum incolor × vidro seletivo com brise externo",
    antesCurto: "Antes: vidro incolor",
    depoisCurto: "Depois: seletivo e brise",
    imgAntes: "/images/educativo/living-oeste-base.jpg",
    imgDepois: "/images/educativo/living-oeste-solucao.jpg",
    altAntes: "Living voltado a Oeste às 16h sem proteção solar externa",
    altDepois: "Mesmo living com vidro espectro-seletivo e brise externo",
    metricas: [
      { valor: "−85%", label: "ganho solar estimado" },
      { valor: "9k vs 31k", label: "BTU/h de pico" },
    ],
    nota: "Estudo ilustrativo em living de 52 m² com 12 m² de vidro a Oeste.",
    educativoSearch: { trilha: "inicio", caso: "living-oeste" },
  },
  sul: {
    id: "sul",
    labelAba: "Suíte Sul no inverno",
    titulo: "Parede fria sem isolamento × isolamento interno e ar renovado",
    antesCurto: "Antes: sem isolante",
    depoisCurto: "Depois: isolada com ERV",
    imgAntes: "/images/educativo/suite-mofo-base.jpg",
    imgDepois: "/images/educativo/suite-mofo-solucao.jpg",
    altAntes: "Suíte voltada ao Sul no inverno com condensação no vidro e mofo",
    altDepois:
      "Mesma suíte com isolamento térmico interno, vidro duplo e renovação de ar",
    metricas: [
      { valor: "+6,7 °C", label: "no canto frio (ISO 13788)" },
      { valor: "52% UR", label: "ante 82% sem ERV" },
    ],
    nota: "Estudo ilustrativo em suíte Sul de 28 m² com 7 °C externos.",
    educativoSearch: { trilha: "inicio", caso: "suite-mofo" },
  },
};

export function ComparadorHeroHome() {
  const [ativo, setAtivo] = useState<MiniCasoHeroId>("iluminacao");
  const [divisorPct, setDivisorPct] = useState(50);
  const [arrastando, setArrastando] = useState(false);
  const [focoTeclado, setFocoTeclado] = useState(false);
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
    <figure className="space-y-4">
      {/* Barra de abas editorial aberta (igual Notícias e Educativo, sem moldura escura) */}
      <div className="flex flex-col justify-between gap-2 border-b border-[#DCE2DD] sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label="Cenários de comparação antes e depois"
          className="flex max-w-full items-center gap-5 overflow-x-auto no-scrollbar sm:gap-6"
        >
          {(["iluminacao", "oeste", "sul"] as MiniCasoHeroId[]).map((id) => {
            const selecionado = ativo === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selecionado}
                onClick={() => {
                  setAtivo(id);
                  setDivisorPct(50);
                }}
                className={`relative whitespace-nowrap pb-3 pt-1 text-sm font-semibold transition-colors cursor-pointer sm:!min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] rounded-xs ${
                  selecionado
                    ? "text-[#255841]"
                    : "text-[#55635D] hover:text-[#18221F]"
                }`}
              >
                {MINI_CASOS_HERO[id].labelAba}
                {selecionado && (
                  <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#255841]" />
                )}
              </button>
            );
          })}
        </div>

        <span className="hidden pb-3 text-xs text-[#55635D] md:inline">
          Arraste a divisória para comparar antes e depois
        </span>
      </div>

      {/* Palco fotográfico limpo e solto sobre o papel mineral */}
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
        className="relative aspect-[16/10] max-h-[min(58svh,540px)] min-h-[240px] w-full cursor-ew-resize select-none touch-none overflow-hidden rounded-xl border border-[#DCE2DD] bg-[#E5EAE6] sm:aspect-[16/9] sm:min-h-[340px]"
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

        {/* Linha divisória e puxador tátil claro */}
        <div
          className="pointer-events-none absolute inset-y-0 z-20 w-[2px] bg-white/95 shadow-[0_0_16px_rgba(0,0,0,0.45)]"
          style={{ left: `${divisorPct}%` }}
        >
          <div
            className={`absolute top-1/2 left-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border shadow-lg transition-all duration-150 ${
              arrastando || focoTeclado
                ? "scale-110 border-white bg-[#255841] text-white ring-4 ring-[#255841]/30"
                : "border-[#DCE2DD] bg-white text-[#18221F]"
            }`}
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
          </div>
        </div>

        <input
          type="range"
          min={6}
          max={94}
          value={Math.round(divisorPct)}
          onFocus={() => setFocoTeclado(true)}
          onBlur={() => setFocoTeclado(false)}
          onChange={(e) => setDivisorPct(Number(e.currentTarget.value))}
          aria-label="Posição da divisória entre antes e depois"
          className="sr-only"
        />

        {/* Rótulos discretos nas bordas da foto */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-md bg-[#18221F]/78 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
          <span className="sm:hidden">Antes</span>
          <span className="hidden sm:inline">{caso.antesCurto}</span>
        </div>
        <div className="pointer-events-none absolute right-3 bottom-3 z-20 rounded-md bg-[#255841]/92 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
          <span className="sm:hidden">Depois</span>
          <span className="hidden sm:inline">{caso.depoisCurto}</span>
        </div>
      </div>

      {/* Legenda editorial aberta abaixo da foto */}
      <figcaption className="flex flex-col gap-4 border-b border-[#DCE2DD] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 max-w-xl">
          <p className="text-display text-lg font-medium leading-snug text-[#18221F]">
            {caso.titulo}
          </p>
          <p className="mt-0.5 text-xs text-[#55635D]">{caso.nota}</p>
        </div>

        <div className="flex flex-wrap items-center gap-5 sm:gap-7">
          {caso.metricas.map((m) => (
            <div key={m.label} className="text-left sm:text-right">
              <span className="block font-mono text-base font-semibold tabular-nums text-[#255841]">
                {m.valor}
              </span>
              <span className="block text-xs text-[#55635D]">{m.label}</span>
            </div>
          ))}
          <Link
            to="/educativo"
            search={caso.educativoSearch}
            className="text-xs font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 transition-colors hover:decoration-[#255841]"
          >
            Testar cenário
          </Link>
        </div>
      </figcaption>
    </figure>
  );
}

const ESTUDOS_DESTAQUE: ReadonlyArray<{
  id: string;
  titulo: string;
  resumo: string;
  imagem: string;
  alt: string;
  resultado: string;
  educativoSearch: EducativoSearch;
}> = [
  {
    id: "oeste",
    titulo: "Fachada Oeste: pele de vidro ou brise externo",
    resumo:
      "Cortina interna retém o calor dentro da sala. Com vidro espectro-seletivo e brise externo, a vista permanece e o pico de carga térmica despenca.",
    imagem: "/images/educativo/living-oeste-solucao.jpg",
    alt: "Living voltado a Oeste com vidro espectro-seletivo e brise externo controlando o sol das 16h",
    resultado: "−85% ganho solar",
    educativoSearch: { trilha: "inicio", caso: "living-oeste" },
  },
  {
    id: "sul",
    titulo: "Suíte Sul: mofo de inverno sem infiltração",
    resumo:
      "Repintar não resolve quando a superfície interna cai abaixo do ponto de orvalho. Isolamento interno e renovação de ar eliminam a condensação.",
    imagem: "/images/educativo/suite-mofo-solucao.jpg",
    alt: "Suíte voltada ao Sul no inverno após isolamento térmico interno e renovação de ar",
    resultado: "Zero condensação (ISO 13788)",
    educativoSearch: { trilha: "inicio", caso: "suite-mofo" },
  },
  {
    id: "inercia",
    titulo: "Inércia térmica: quarto abafado às 22h",
    resumo:
      "Lajes e paredes escuras acumulam radiação ao longo da tarde e devolvem calor à noite. Pintura refletiva e isolamento cortam o estoque térmico.",
    imagem: "/images/educativo/suite-noite-solucao.jpg",
    alt: "Quarto à noite com conforto térmico após pintura externa clara e isolamento da cobertura",
    resultado: "−82% calor noturno",
    educativoSearch: { trilha: "inicio", caso: "suite-noite" },
  },
  {
    id: "office",
    titulo: "Home office: renovação de ar e luz sem ofuscamento",
    resumo:
      "Ar-condicionado split recircula o mesmo ar e eleva o CO₂. Combinar ERV filtrado com iluminação em camadas 3000K preserva foco e conforto visual.",
    imagem: "/images/educativo/office-ar-luz-solucao.jpg",
    alt: "Escritório residencial com ventilação filtrada e iluminação indireta de baixo ofuscamento",
    resultado: "CO₂ 760 ppm / UGR 15",
    educativoSearch: { trilha: "inicio", caso: "office-ar-luz" },
  },
];

export function VitrineEstudosHome() {
  return (
    <section className="border-t border-[#D7E0D9] py-16 sm:py-20">
      <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-display text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.02em] text-[#18221F]">
            O que muda no conforto e na conta quando o projeto respeita a física
          </h2>
          <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-[#55635D] sm:text-base">
            Quatro cenários modelados com referências normativas para visualizar o impacto de
            decisões de fachada, envoltória, ventilação e luz antes da obra.
          </p>
        </div>

        <Link
          to="/educativo"
          className="inline-flex shrink-0 items-center self-start text-sm font-semibold text-[#234B3A] underline decoration-[#234B3A]/35 underline-offset-4 transition-colors hover:decoration-[#234B3A] md:self-auto"
        >
          Abrir todos os simuladores
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2">
        {ESTUDOS_DESTAQUE.map((estudo) => (
          <Link
            key={estudo.id}
            to="/educativo"
            search={estudo.educativoSearch}
            className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-4 focus-visible:ring-offset-[#F5F6F2] rounded-xl"
          >
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#D7E0D9] bg-[#E6ECE7]">
              <img
                src={estudo.imagem}
                alt={estudo.alt}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-display text-xl font-medium leading-snug text-[#18221F] transition-colors group-hover:text-[#234B3A]">
                {estudo.titulo}
              </h3>
              <span className="font-mono text-xs font-medium text-[#234B3A]">
                {estudo.resultado}
              </span>
            </div>

            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[#55635D]">
              {estudo.resumo}
            </p>
          </Link>
        ))}
      </div>

      <p className="mt-10 max-w-3xl text-xs leading-relaxed text-[#55635D]">
        Estudos ilustrativos baseados nas normas ABNT NBR 15220, ISO 13788, NBR ISO/CIE 8995-1 e
        WELL v2.         Para avaliar seu imóvel, gere um Estudo Solar 3D pelo endereço.
      </p>
    </section>
  );
}

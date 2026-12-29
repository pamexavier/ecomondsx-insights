import { Link } from "@tanstack/react-router";

type EducativoSearch = {
  trilha?: "inicio" | "iluminacao" | "simulador" | "fisica" | "wellness";
  fisica?: "mofo" | "parede" | "estufa" | "ventilacao" | "acustica";
  caso?: "living-oeste" | "suite-mofo" | "suite-noite" | "office-ar-luz";
};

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
    imagem: "/images/educativo/living-oeste-solucao.webp",
    alt: "Living voltado a Oeste com vidro espectro-seletivo e brise externo controlando o sol das 16h",
    resultado: "−85% ganho solar",
    educativoSearch: { trilha: "inicio", caso: "living-oeste" },
  },
  {
    id: "sul",
    titulo: "Suíte Sul: mofo de inverno sem infiltração",
    resumo:
      "Repintar não resolve quando a superfície interna esfria tanto que a umidade do ar vira água. Isolar por dentro e renovar o ar resolvem.",
    imagem: "/images/educativo/suite-mofo-solucao.webp",
    alt: "Suíte voltada ao Sul no inverno após isolamento térmico interno e renovação de ar",
    resultado: "Sem água na parede (ISO 13788)",
    educativoSearch: { trilha: "inicio", caso: "suite-mofo" },
  },
  {
    id: "inercia",
    titulo: "Inércia térmica: quarto abafado às 22h",
    resumo:
      "Lajes e paredes escuras acumulam radiação ao longo da tarde e devolvem calor à noite. Pintura refletiva e isolamento cortam o estoque térmico.",
    imagem: "/images/educativo/suite-noite-solucao.webp",
    alt: "Quarto à noite com conforto térmico após pintura externa clara e isolamento da cobertura",
    resultado: "−82% calor noturno",
    educativoSearch: { trilha: "inicio", caso: "suite-noite" },
  },
  {
    id: "office",
    titulo: "Home office: renovação de ar e luz sem ofuscamento",
    resumo:
      "Ar-condicionado split recircula o mesmo ar e eleva o CO₂. Um renovador de ar com filtro (ERV) e luz suave em camadas ajudam no foco e no descanso dos olhos.",
    imagem: "/images/educativo/office-ar-luz-solucao.webp",
    alt: "Escritório residencial com ventilação filtrada e iluminação indireta de baixo ofuscamento",
    resultado: "CO₂ 760 ppm, luz sem ofuscar (UGR 15)",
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
        WELL v2. Para avaliar seu imóvel, peça um Estudo Solar 3D.
      </p>
    </section>
  );
}

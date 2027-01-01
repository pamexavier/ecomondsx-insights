import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

/** Só título e endereço: importar guiasSeo.ts aqui levaria o texto inteiro dos guias para a página. */
export const GUIAS_LINKS = [
  {
    slug: "melhor-posicao-solar-apartamento-terreno",
    texto: "Qual a melhor posição solar para apartamento ou terreno?",
  },
  {
    slug: "como-evitar-mofo-condensacao-paredes-iso-13788",
    texto: "Como evitar mofo e condensação em paredes e quartos",
  },
  {
    slug: "nbr-15220-2024-o-que-mudou-zoneamento-bioclimatico",
    texto: "O que mudou no zoneamento bioclimático com a NBR 15220-3:2024",
  },
  {
    slug: "estudo-insolacao-sombreamento-3d-predios-vizinhos",
    texto: "Como os prédios vizinhos mudam o sol do seu imóvel",
  },
] as const;

export function GuiasRelacionados() {
  return (
    <section
      aria-labelledby="guias-relacionados-titulo"
      className="space-y-4 border-t border-[#DCE2DD] pt-6"
    >
      <h2
        id="guias-relacionados-titulo"
        className="text-display text-2xl font-medium text-[#18221F]"
      >
        Guias para usar o clima a favor do projeto
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {GUIAS_LINKS.map((g) => (
          <li key={g.slug}>
            <Link
              to="/guias/$slug"
              params={{ slug: g.slug }}
              className="flex h-full items-center justify-between gap-3 rounded-xl border border-[#DCE2DD] bg-white px-4 py-3.5 text-sm font-medium leading-snug text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
            >
              <span>{g.texto}</span>
              <ArrowRight className="size-4 shrink-0 text-[#255841]" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

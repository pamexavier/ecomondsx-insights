import { useRef } from "react";
import CenaEducativaInterativa from "@/components/educativo/CenaEducativaInterativa";
import {
  CASOS_EDUCATIVOS,
  type CasoEducativoId,
  type DestinoPonteLab,
} from "@/data/casosEducativo";

interface GaleriaCasosReaisProps {
  casoAtivoId: CasoEducativoId;
  onSelectCaso: (id: CasoEducativoId) => void;
  onAbrirLab: (destino: DestinoPonteLab) => void;
  casosVisitados?: CasoEducativoId[];
}

export default function GaleriaCasosReais({
  casoAtivoId,
  onSelectCaso,
  onAbrirLab,
  casosVisitados = [],
}: GaleriaCasosReaisProps) {
  const casoAtual = CASOS_EDUCATIVOS.find((c) => c.id === casoAtivoId) ?? CASOS_EDUCATIVOS[0];
  const palcoCasoRef = useRef<HTMLDivElement | null>(null);

  const handleSelecionarCaso = (id: CasoEducativoId) => {
    onSelectCaso(id);
    window.requestAnimationFrame(() => {
      palcoCasoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <div id="casos-reais" className="space-y-6 scroll-mt-24">
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
              Estudos de caso em cena real
            </h2>
            <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-[#55635D]">
              Selecione um ambiente abaixo para comparar o erro comum contra a solução bioclimática
              com referências da ABNT NBR 15220, ISO 13788 e WELL v2.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-[#55635D]">
            {casosVisitados.length} de {CASOS_EDUCATIVOS.length} vistos
          </span>
        </div>

        <div
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          role="tablist"
          aria-label="Selecionar estudo de caso educativo"
        >
          {CASOS_EDUCATIVOS.map((item) => {
            const ativo = item.id === casoAtual.id;
            const visitado = casosVisitados.includes(item.id);

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => handleSelecionarCaso(item.id)}
                className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] ${
                  ativo
                    ? "border-[#255841] bg-[#EFECE4] shadow-xs"
                    : "border-[#DCE2DD] bg-white hover:border-[#255841]/45"
                }`}
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#E5EAE6]">
                  <img
                    src={item.cenarios.solucao.imagem}
                    alt={item.tituloCurtoNav}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-sm font-semibold ${
                        ativo ? "text-[#255841]" : "text-[#18221F] group-hover:text-[#255841]"
                      }`}
                    >
                      {item.tituloCurtoNav}
                    </p>
                    {visitado && !ativo && (
                      <span
                        className="size-1.5 shrink-0 rounded-full bg-[#3A7D5E]"
                        title="Já visitado"
                        aria-label="Já visitado"
                      />
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#55635D]">{item.subtituloNav}</p>
                </div>
                <div
                  className={`h-[3px] w-full transition-colors ${
                    ativo ? "bg-[#255841]" : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Palco Principal do Caso Selecionado */}
      <div ref={palcoCasoRef} id="palco-caso-ativo" className="scroll-mt-24">
        <CenaEducativaInterativa caso={casoAtual} onAbrirLab={onAbrirLab} />
      </div>
    </div>
  );
}

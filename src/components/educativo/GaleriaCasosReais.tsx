import { useRef } from "react";
import { CheckCircle2, Images } from "lucide-react";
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
    <div id="casos-reais" className="space-y-4 scroll-mt-24">
      {/* Cabeçalho da Galeria + Seletor Visual dos 4 Casos Reais */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
              <Images className="size-3.5 text-[#3A7D5E]" />
              <span>Estudos de Caso Ilustrativos · Cenas Fotográficas Interativas</span>
            </p>
            <h3 className="mt-0.5 text-display text-lg font-extrabold text-[#18221F] sm:text-xl">
              Explore cenários de estudo e compare o erro comum contra a solução bioclimática
            </h3>
            <p className="mt-1 text-xs text-[#52605B]">
              Cenários didáticos baseados em modelagem física normativa (ABNT NBR 15220, ISO 13788 e
              WELL v2) — valores reais variam conforme clima, orientação e especificação de cada
              obra.
            </p>
          </div>
          <span className="font-mono text-[10.5px] font-semibold text-[#52605B]">
            {casosVisitados.length}/{CASOS_EDUCATIVOS.length} casos explorados
          </span>
        </div>

        <div
          className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
          role="tablist"
          aria-label="Selecionar caso real educativo"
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
                className={`group relative overflow-hidden rounded-2xl border text-left transition-all cursor-pointer ${
                  ativo
                    ? "border-[#255841] bg-[#255841] text-white shadow-sm ring-2 ring-[#255841]/20"
                    : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#3A7D5E]/50 hover:bg-[#F7FAF8]"
                }`}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#18221F]">
                  <img
                    src={item.cenarios.solucao.imagem}
                    alt={item.tituloCurtoNav}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                  <span
                    className={`absolute top-2 left-2 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      ativo ? "bg-[#255841] text-white" : "bg-black/60 text-white backdrop-blur-xs"
                    }`}
                  >
                    {item.numero}
                  </span>
                  {visitado && (
                    <span
                      title="Explorado"
                      className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-emerald-600/90 text-white shadow-xs"
                    >
                      <CheckCircle2 className="size-3" />
                    </span>
                  )}
                </div>
                <div className="px-3 py-2.5">
                  <p
                    className={`truncate text-xs font-extrabold ${
                      ativo ? "text-white" : "text-[#18221F]"
                    }`}
                  >
                    {item.tituloCurtoNav}
                  </p>
                  <p
                    className={`mt-0.5 truncate font-mono text-[10px] ${
                      ativo ? "text-emerald-100" : "text-[#6B7570]"
                    }`}
                  >
                    {item.subtituloNav}
                  </p>
                </div>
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

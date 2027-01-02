import { useEffect, useRef, useState } from "react";
import CenaBioclimatica from "@/components/CenaBioclimatica";
import { solNaFachadaEmMarco } from "@/utils/solMarcoComodo";
import type { DadosCena } from "./cenaComodo";
import { CAMADAS_PAREDE } from "./camadasParede";

const NOME_ORIENTACAO = { N: "Norte", L: "Leste", O: "Oeste", S: "Sul" } as const;

const NIVEIS = [
  { ate: 0.25, nome: "Carga baixa", cor: "#3C7A5B" },
  { ate: 0.5, nome: "Carga moderada", cor: "#C98A1B" },
  { ate: 0.75, nome: "Carga elevada", cor: "#D5652A" },
  { ate: Infinity, nome: "Carga muito elevada", cor: "#BE3A2B" },
];

type Cena = {
  atualizar: (d: DadosCena) => void;
  redimensionar: (l: number, a: number) => void;
  destruir: () => void;
};

export default function CenaComodo3D({ calor, ...dados }: DadosCena & { calor: number }) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cenaRef = useRef<Cena | null>(null);
  const dadosRef = useRef<DadosCena>(dados);
  dadosRef.current = dados;
  const [estado, setEstado] = useState<"carregando" | "pronta" | "simples">("carregando");

  useEffect(() => {
    const caixa = caixaRef.current;
    const canvas = canvasRef.current;
    if (!caixa || !canvas) return;
    let vivo = true;
    let carregando = false;
    const medir = async () => {
      const { clientWidth: l, clientHeight: a } = caixa;
      // A aba do cômodo começa escondida: só baixa o 3D quando ela aparece.
      if (!l || !a) return;
      if (!cenaRef.current) {
        if (carregando) return;
        carregando = true;
        try {
          const { criarCenaComodo } = await import("./cenaComodo");
          if (!vivo) return;
          cenaRef.current = criarCenaComodo(canvas);
          cenaRef.current.redimensionar(caixa.clientWidth, caixa.clientHeight);
          cenaRef.current.atualizar(dadosRef.current);
          setEstado("pronta");
        } catch {
          if (vivo) setEstado("simples");
        }
        return;
      }
      cenaRef.current.redimensionar(l, a);
    };
    const obs = new ResizeObserver(() => void medir());
    obs.observe(caixa);
    const perdeu = (e: Event) => {
      e.preventDefault();
      setEstado("simples");
    };
    canvas.addEventListener("webglcontextlost", perdeu);
    return () => {
      vivo = false;
      obs.disconnect();
      canvas.removeEventListener("webglcontextlost", perdeu);
      cenaRef.current?.destruir();
      cenaRef.current = null;
    };
  }, []);

  const chave = JSON.stringify(dados);
  useEffect(() => {
    cenaRef.current?.atualizar(dadosRef.current);
  }, [chave]);

  const sol = solNaFachadaEmMarco(dados.hora, dados.orientacao);
  const nivel = NIVEIS.findIndex((n) => calor < n.ate);
  const fachada = NOME_ORIENTACAO[dados.orientacao];
  const horaInt = Math.floor(dados.hora);
  const minutos = Math.round((dados.hora - horaInt) * 60);
  const horaTxt = `${horaInt}h${minutos ? String(minutos).padStart(2, "0") : ""}`;
  const protecao =
    dados.reducaoSolarBrise >= 55
      ? ", com brise na frente da janela"
      : dados.reducaoSolarBrise > 0
        ? ", com beiral sobre a janela"
        : "";
  const frase = sol.bateNaFachada
    ? `O sol bate nesta fachada, a ${Math.round(sol.elevacaoGraus)}° do horizonte${protecao}`
    : sol.acimaDoHorizonte
      ? "O sol não bate direto nesta fachada agora"
      : "O sol está abaixo do horizonte";
  const camadas = CAMADAS_PAREDE[dados.envoltoria];
  const totalCm = camadas.reduce((s, c) => s + c.cm, 0);

  if (estado === "simples") return <CenaBioclimatica {...dados} calor={calor} />;

  return (
    <figure>
      <div ref={caixaRef} className="relative aspect-[4/3] w-full overflow-hidden bg-[#E6EDEC]">
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 size-full transition-opacity duration-500 ${estado === "pronta" ? "opacity-100" : "opacity-0"}`}
          role="img"
          aria-label={`Corte 3D do cômodo com a fachada ${fachada} às ${horaTxt}. ${frase}. ${NIVEIS[nivel].nome}.`}
        />
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2 text-[12px] font-semibold text-[#18221F]">
          <div className="rounded-lg bg-white/90 px-2.5 py-1.5 shadow-sm">
            <span className="block">{NIVEIS[nivel].nome}</span>
            <span className="mt-1 flex gap-1" aria-hidden="true">
              {NIVEIS.map((n, i) => (
                <span
                  key={n.nome}
                  className="h-1 w-6 rounded-full"
                  style={{ background: i <= nivel ? NIVEIS[nivel].cor : "#DCE2DD" }}
                />
              ))}
            </span>
          </div>
          <span className="rounded-lg bg-white/90 px-2.5 py-1.5 shadow-sm">
            Fachada {fachada} · {horaTxt}
          </span>
        </div>
      </div>

      <figcaption className="space-y-4 px-3 pt-3.5 sm:px-4">
        <p className="text-[13px] font-semibold text-foreground" aria-live="polite">
          {frase}
        </p>
        <div>
          <p className="text-xs text-muted-foreground">
            A parede por dentro ({String(totalCm).replace(".", ",")} cm), da rua para o cômodo
          </p>
          <div className="mt-1.5 flex h-7 overflow-hidden rounded-md" aria-hidden="true">
            <span className="w-1.5 shrink-0" style={{ background: dados.corParede }} />
            {camadas.map((c, i) => (
              <span key={i} style={{ flexGrow: c.cm, flexBasis: 0, background: c.cor }} />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-muted-foreground">
            {camadas.map((c, i) => (
              <li key={i} className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 rounded-[2px]"
                  style={{ background: c.cor }}
                  aria-hidden="true"
                />
                {c.nome} {String(c.cm).replace(".", ",")} cm
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Cômodo, janela e parede estão em escala. A luz segue o sol de março em Porto Alegre.
          Móveis, beiral e brise são ilustrativos.
        </p>
      </figcaption>
    </figure>
  );
}

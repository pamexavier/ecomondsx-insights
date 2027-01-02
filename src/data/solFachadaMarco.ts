import type { OrientacaoKey } from "@/data/wellness";

/**
 * Sol total (direto, do céu e refletido pelo chão) numa parede em pé, em W/m², a cada meia hora.
 * Porto Alegre, 20 de março, céu limpo, hora do relógio, sem nada na frente da parede.
 * Fonte: pvlib 0.16.2, céu limpo de Ineichen-Perez, céu isotrópico e chão com 20% de reflexão,
 * arredondado de 20 em 20 W/m². Para refazer: scripts/sol-fachada-marco.py.
 */
const PRIMEIRA_HORA = 6.5;
const CURVAS: Record<OrientacaoKey, number[]> = {
  N: [
    0, 20, 100, 160, 240, 320, 380, 440, 500, 540, 560, 580, 600, 580, 560, 540, 500, 460, 400, 320,
    260, 180, 100, 40, 0,
  ],
  L: [
    0, 180, 440, 600, 660, 680, 680, 620, 560, 480, 380, 280, 160, 140, 140, 140, 140, 120, 120,
    100, 80, 60, 40, 20, 0,
  ],
  O: [
    0, 20, 40, 60, 80, 100, 100, 120, 140, 140, 140, 140, 160, 260, 360, 460, 540, 620, 660, 680,
    680, 600, 480, 220, 0,
  ],
  S: [
    0, 20, 40, 60, 80, 100, 100, 120, 140, 140, 140, 140, 160, 140, 140, 140, 140, 120, 120, 100,
    80, 60, 40, 20, 0,
  ],
};

/** Sol na fachada a qualquer hora do dia. Entre duas meias horas, usa a linha reta. */
export function solNaFachadaMarcoWm2(hora: number, orientacao: OrientacaoKey): number {
  const curva = CURVAS[orientacao];
  const i = (hora - PRIMEIRA_HORA) * 2;
  if (!(i >= 0) || i > curva.length - 1) return 0;
  const a = Math.floor(i);
  const b = Math.min(a + 1, curva.length - 1);
  return curva[a] + (curva[b] - curva[a]) * (i - a);
}

/** Pico do dia e a hora em que ele acontece. */
export const PICO_SOL_FACHADA_MARCO: Record<OrientacaoKey, { wm2: number; hora: number }> = {
  N: { wm2: 600, hora: 12.5 },
  L: { wm2: 680, hora: 9 },
  O: { wm2: 680, hora: 16 },
  S: { wm2: 160, hora: 12.5 },
};

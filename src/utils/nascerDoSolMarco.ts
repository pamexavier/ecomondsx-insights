/** Nascer do sol em Porto Alegre em 20 de março, hora do relógio (cálculo NOAA: cerca de 6h30). */
export const NASCER_DO_SOL_MARCO_H = 6.5;

/**
 * Quanto do sol da curva arredondada já chega à fachada no começo da manhã:
 * 0 antes de o sol nascer, subindo até 1 às 8h, no mesmo ritmo do cálculo de céu limpo.
 */
export function fatorInicioDaManha(hora: number): number {
  const avanco = (hora - NASCER_DO_SOL_MARCO_H) / 1.5;
  return Math.sqrt(Math.min(1, Math.max(0, avanco)));
}

/**
 * Estudo de iluminação do living: fotos e números usados no Estúdio de iluminação do Educativo.
 */
export const IMAGENS_LIVING = {
  spots: "/images/educativo/living-luz-spots.jpeg",
  plafon: "/images/educativo/living-luz-plafon.jpeg",
  camadas: "/images/educativo/living-luz-camadas.jpeg",
} as const;

export const AREA_ESTUDO_LIVING_M2 = 16;
export const POTENCIA_LIVING_W = { spots: 90, plafon: 72, camadas: 56 } as const;

/** Tarifa de exemplo de todos os educativos. O relatório da casa tem a sua (calculosBioclimaticos.ts). */
export const TARIFA_KWH_RS = 0.92;
const HORAS_ANO = 1825; // 5 h/dia × 365 dias

export function calcCustoAnualRs(potenciaW: number): number {
  return Math.round((potenciaW / 1000) * HORAS_ANO * TARIFA_KWH_RS);
}

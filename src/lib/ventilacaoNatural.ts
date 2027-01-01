/**
 * Renovação de ar por ventilação natural (estimativa didática).
 * Fontes: BS 5925 / CIBSE AM10 (vazão por orifício e janela em uma só parede, Q = 0,025·A·v)
 * e coeficientes de pressão do AIVC para casa parcialmente protegida por vizinhos.
 */
export type EstrategiaVentilacao = "unilateral" | "cruzada" | "chamine";

export const AMBIENTE_VENTILACAO = {
  volumeM3: 45,
  /** Área livre de cada abertura, com a janela aberta. */
  areaAberturaM2: 0.6,
  /** Altura da própria janela, para a troca por temperatura em uma só parede. */
  alturaJanelaM: 1.2,
  /** Desnível entre a entrada baixa e a saída alta. */
  desnivelChamineM: 3,
} as const;

const CD = 0.6;
/** Barlavento +0,4 e sotavento −0,2: casa com vizinhos, não em campo aberto. */
const DELTA_CP = 0.6;
const G = 9.81;
const T_MEDIA_K = 300;

/** Trocas de ar por hora com a janela aberta. */
export function trocasDeArPorHora(
  estrategia: EstrategiaVentilacao,
  ventoMs: number,
  deltaTC: number,
): number {
  const { volumeM3, areaAberturaM2: a, alturaJanelaM, desnivelChamineM } = AMBIENTE_VENTILACAO;
  // Duas aberturas iguais em série: A / √2
  const areaEmSerie = a / Math.SQRT2;
  const dt = Math.max(0, deltaTC);
  const vazaoM3s =
    estrategia === "cruzada"
      ? CD * areaEmSerie * ventoMs * Math.sqrt(DELTA_CP)
      : estrategia === "chamine"
        ? CD * areaEmSerie * Math.sqrt((2 * G * desnivelChamineM * dt) / T_MEDIA_K)
        : Math.max(
            0.025 * a * ventoMs,
            ((CD * a) / 3) * Math.sqrt((G * alturaJanelaM * dt) / T_MEDIA_K),
          );
  return (vazaoM3s * 3600) / volumeM3;
}

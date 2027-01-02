import type { OrientacaoKey } from "@/data/wellness";

/** Latitude do desenho: Porto Alegre, a mesma referência do sol de março usado no simulador. */
export const LATITUDE_DESENHO_GRAUS = 30;

/** Em março, o meio-dia do sol em Porto Alegre acontece perto de 12h32 no relógio. */
const MEIO_DIA_SOLAR_H = 12.53;

const RAD = Math.PI / 180;
// Direção para onde a fachada olha, em [leste, norte].
const PARA_FORA: Record<OrientacaoKey, [number, number]> = {
  N: [0, 1],
  L: [1, 0],
  O: [-1, 0],
  S: [0, -1],
};

/**
 * Direção do sol no equinócio de março, pela hora do relógio, vista de uma fachada:
 * `fora` aponta para a rua, `cima` para o céu e `direita` para a direita de quem
 * está na rua, de frente para a fachada.
 */
export function solNaFachadaEmMarco(hora: number, orientacao: OrientacaoKey) {
  const h = (hora - MEIO_DIA_SOLAR_H) * 15 * RAD;
  const lat = LATITUDE_DESENHO_GRAUS * RAD;
  const leste = -Math.sin(h);
  const norte = Math.cos(h) * Math.sin(lat);
  const cima = Math.cos(h) * Math.cos(lat);
  const [fl, fn] = PARA_FORA[orientacao];
  const fora = leste * fl + norte * fn;
  const direita = -leste * fn + norte * fl;
  return {
    fora,
    cima,
    direita,
    elevacaoGraus: Math.asin(Math.max(-1, Math.min(1, cima))) / RAD,
    acimaDoHorizonte: cima > 0.01,
    bateNaFachada: cima > 0.01 && fora > 0.01,
  };
}

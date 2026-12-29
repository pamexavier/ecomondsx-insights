/**
 * Onda de calor atravessando a parede da fachada Oeste num dia quente de verão.
 * Resolve a condução de calor camada por camada (diferenças finitas, dia repetido até estabilizar)
 * com temperatura sol-ar por fora e o ar do quarto em temperatura fixa (26 °C no laboratório).
 * O laboratório "Parede quente à noite" e o estudo de caso 03 usam esta mesma conta.
 */
export type ParedeNoiteId =
  "concreto" | "ceramica" | "isolada" | "concretoIsolado" | "laje" | "lajeIsolada";

/** e = espessura (m), k = condutividade (W/m·K), rc = densidade × calor específico (J/m³·K) */
type Camada = { e: number; k: number; rc: number };

const REBOCO: Camada = { e: 0.025, k: 1.15, rc: 2.0e6 };
const REBOCO_LAJE: Camada = { e: 0.02, k: 1.15, rc: 2.0e6 };
const CONCRETO: Camada = { e: 0.1, k: 1.75, rc: 2.2e6 };
/** Bloco de 14 cm com furos, como camada equivalente: dá U 1,73 e 161 kJ/m²·K com os rebocos. */
const BLOCO: Camada = { e: 0.14, k: 0.384, rc: 0.436e6 };
const EPS: Camada = { e: 0.05, k: 0.04, rc: 28400 };
/** 5 cm de lã em drywall, descontados os montantes (U 0,78 sobre o concreto). */
const LA_EM_DRYWALL: Camada = { e: 0.05, k: 0.0513, rc: 40000 };
const GESSO: Camada = { e: 0.0125, k: 0.35, rc: 0.63e6 };

/** Camadas de fora para dentro. */
const CAMADAS: Record<ParedeNoiteId, Camada[]> = {
  concreto: [REBOCO, CONCRETO, REBOCO],
  ceramica: [REBOCO, BLOCO, REBOCO],
  isolada: [EPS, REBOCO, BLOCO, REBOCO],
  concretoIsolado: [REBOCO, CONCRETO, REBOCO, LA_EM_DRYWALL, GESSO],
  laje: [REBOCO_LAJE, CONCRETO, REBOCO_LAJE],
  lajeIsolada: [EPS, REBOCO_LAJE, CONCRETO, REBOCO_LAJE],
};

export const TEMP_QUARTO_C = 26;
const H_EXT = 25; // W/m²·K
/** Troca com o ar do quarto (NBR 15220-2): parede 0,13 e teto com calor descendo 0,17 m²·K/W. */
const rsi = (id: ParedeNoiteId) => (id.startsWith("laje") ? 0.17 : 0.13);

export function uDaParede(id: ParedeNoiteId): number {
  return 1 / (1 / H_EXT + rsi(id) + CAMADAS[id].reduce((r, c) => r + c.e / c.k, 0));
}

/** Ar externo num dia quente: mínima de 21 °C às 3h e máxima de 33 °C às 15h. */
export function tempExternaHora(hora: number): number {
  return 27 + 6 * Math.sin(((hora - 9) * Math.PI) / 12);
}

/** Sol na fachada Oeste (W/m²), pico de 680. */
export function irradianciaOesteHora(hora: number): number {
  if (hora < 12 || hora > 18.5) return 0;
  return 680 * Math.sin(((hora - 12) / 6.5) * Math.PI);
}

export function tempSolAr(hora: number, alpha: number): number {
  return tempExternaHora(hora) + (alpha * irradianciaOesteHora(hora)) / H_EXT;
}

/** Sol-ar sobre a laje: pico de 900 W/m² ao meio-dia, menos 4 °C que a cobertura perde para o céu. */
function tempSolArLaje(hora: number, alpha: number): number {
  const sol = hora > 6 && hora < 18 ? 900 * Math.sin(((hora - 6) / 12) * Math.PI) : 0;
  return tempExternaHora(hora) + (alpha * sol) / H_EXT - 4;
}

const memoria = new Map<string, number[]>();

/** Temperatura da face interna da parede em cada hora cheia (índice 0 a 23). */
export function faceInternaPorHora(
  id: ParedeNoiteId,
  alpha: number,
  tQuartoC = TEMP_QUARTO_C,
): number[] {
  const chave = `${id}-${alpha}-${tQuartoC}`;
  const pronta = memoria.get(chave);
  if (pronta) return pronta;

  const nos = CAMADAS[id].flatMap((c) => {
    const n = Math.max(1, Math.round(c.e / 0.0125));
    return Array.from({ length: n }, () => ({ dx: c.e / n, k: c.k, c: (c.rc * c.e) / n }));
  });
  const n = nos.length;
  const solAr = id.startsWith("laje") ? tempSolArLaje : tempSolAr;
  // Condutância entre vizinhos; as pontas incluem a troca com o ar de fora e de dentro.
  const g = Array.from({ length: n + 1 }, (_, i) => {
    const esq = i === 0 ? 1 / H_EXT : nos[i - 1].dx / 2 / nos[i - 1].k;
    const dir = i === n ? rsi(id) : nos[i].dx / 2 / nos[i].k;
    return 1 / (esq + dir);
  });

  const DT = 30;
  const PASSOS = 86400 / DT;
  const t = new Array<number>(n).fill(tQuartoC);
  const face = new Array<number>(24).fill(tQuartoC);
  for (let dia = 0; dia < 8; dia++) {
    for (let p = 0; p < PASSOS; p++) {
      const fluxo = (i: number) => {
        const antes = i === 0 ? solAr((p * DT) / 3600, alpha) : t[i - 1];
        const depois = i === n ? tQuartoC : t[i];
        return g[i] * (antes - depois);
      };
      const q = Array.from({ length: n + 1 }, (_, i) => fluxo(i));
      if (p % (3600 / DT) === 0) face[(p * DT) / 3600] = tQuartoC + q[n] * rsi(id);
      for (let i = 0; i < n; i++) t[i] += ((q[i] - q[i + 1]) * DT) / nos[i].c;
    }
  }
  memoria.set(chave, face);
  return face;
}

/** Calor (W/m²) que a face interna solta para o ar do quarto naquela hora. */
export function calorParaQuarto(id: ParedeNoiteId, alpha: number, hora: number, tQuartoC: number) {
  return (faceInternaPorHora(id, alpha, tQuartoC)[hora] - tQuartoC) / rsi(id);
}

/** Hora cheia em que a face interna fica mais quente. */
export function horaDoPico(face: number[]): number {
  return face.indexOf(Math.max(...face));
}

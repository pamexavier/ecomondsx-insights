/**
 * Dia típico de cada mês: temperatura média de cada hora, medida pela estação automática do INMET
 * (2021-2025). Os dados ficam prontos em public/dados/dia-tipico (workers/gerar_dia_tipico.py):
 * a página baixa só o arquivo da sua estação e não consulta o banco.
 */

export interface DadosDiaTipico {
  /** 12 meses × 24 horas locais (°C). `null` = mês sem leitura confiável. */
  t: (number[] | null)[];
  /** Quantos anos entraram na média de cada mês. */
  anos: number[];
}

export type Sensacao = "frio" | "fresco" | "conforto" | "calor";

export interface Periodo {
  sensacao: Sensacao;
  /** Hora de início e de fim (0 a 23); o período pode atravessar a meia-noite. */
  inicio: number;
  fim: number;
  horas: number;
}

export interface DiaTipicoMes {
  temperaturas: number[];
  faixa: { min: number; max: number };
  /** Sensação de cada intervalo de uma hora: o índice 9 é das 9h às 10h. */
  sensacoes: Sensacao[];
  periodos: Periodo[];
  horas: Record<Sensacao, number>;
  maxima: { hora: number; valor: number };
  minima: { hora: number; valor: number };
}

/**
 * Mínimo que a Organização Mundial da Saúde recomenda dentro de casa (Housing and health
 * guidelines, 2018). Entre ele e a faixa de conforto a hora é "fresca", e não fria: 21 °C numa
 * noite de verão fica abaixo da faixa, mas ninguém chama de frio.
 */
export const LIMITE_FRIO_C = 18;

const arred1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Faixa aceita por 80% das pessoas em locais ventilados por janelas: modelo adaptativo da
 * ASHRAE 55, 0,31 × média externa + 17,8 °C, ± 3,5 °C. O modelo vale para médias de 10 a 33,5 °C;
 * fora disso, usa o limite mais próximo.
 */
export function faixaDeConforto(mediaExternaC: number): { min: number; max: number } {
  const centro = 0.31 * Math.min(33.5, Math.max(10, mediaExternaC)) + 17.8;
  return { min: arred1(centro - 3.5), max: arred1(centro + 3.5) };
}

/** Junta horas seguidas com a mesma sensação, tratando o dia como um círculo. */
export function agruparPeriodos(sensacoes: Sensacao[]): Periodo[] {
  const n = sensacoes.length;
  const primeira = sensacoes.findIndex((s, h) => s !== sensacoes[(h + n - 1) % n]);
  if (primeira < 0) return [{ sensacao: sensacoes[0], inicio: 0, fim: 0, horas: n }];
  const periodos: Periodo[] = [];
  for (let k = 0; k < n; k++) {
    const h = (primeira + k) % n;
    const atual = periodos[periodos.length - 1];
    if (atual?.sensacao === sensacoes[h]) {
      atual.horas += 1;
      atual.fim = (h + 1) % n;
    } else {
      periodos.push({ sensacao: sensacoes[h], inicio: h, fim: (h + 1) % n, horas: 1 });
    }
  }
  return periodos;
}

export function classificarTemperatura(t: number, faixa: { min: number; max: number }): Sensacao {
  if (t > faixa.max) return "calor";
  if (t >= faixa.min) return "conforto";
  return t >= LIMITE_FRIO_C ? "fresco" : "frio";
}

/** `ajusteC`: correção de altitude entre a estação e a cidade, somada a todas as horas. */
export function calcularDiaTipico(curva: number[], ajusteC = 0): DiaTipicoMes {
  const temperaturas = curva.map((v) => arred1(v + ajusteC));
  const faixa = faixaDeConforto(temperaturas.reduce((a, b) => a + b, 0) / temperaturas.length);
  const sensacoes = temperaturas.map((t, h) =>
    classificarTemperatura((t + temperaturas[(h + 1) % temperaturas.length]) / 2, faixa),
  );
  const contar = (s: Sensacao) => sensacoes.filter((x) => x === s).length;
  const max = Math.max(...temperaturas);
  const min = Math.min(...temperaturas);
  return {
    temperaturas,
    faixa,
    sensacoes,
    periodos: agruparPeriodos(sensacoes),
    horas: {
      frio: contar("frio"),
      fresco: contar("fresco"),
      conforto: contar("conforto"),
      calor: contar("calor"),
    },
    maxima: { hora: temperaturas.indexOf(max), valor: max },
    minima: { hora: temperaturas.indexOf(min), valor: min },
  };
}

const ORACOES: Record<Sensacao, string> = {
  conforto: "a temperatura lá fora é confortável",
  calor: "faz calor",
  fresco: "fica fresco",
  frio: "faz frio",
};

const juntar = (itens: string[]) =>
  itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}` : itens[0];

/** "da meia-noite", "da 1h", "das 9h" / "à meia-noite", "à 1h", "às 9h" */
export function textoHora(h: number, prefixo: "da" | "à"): string {
  if (h === 0) return `${prefixo} meia-noite`;
  if (h === 1) return `${prefixo} 1h`;
  return `${prefixo}s ${h}h`;
}

/** "Em janeiro, a temperatura lá fora é confortável das 20h às 10h (14 horas). Faz calor das 10h às 20h (10 horas)." */
export function descreverDiaTipico(dia: DiaTipicoMes, mesNome: string): string {
  const mes = mesNome.toLowerCase();
  if (dia.periodos.length === 1) {
    const unica = dia.periodos[0].sensacao;
    return `Em ${mes}, ${ORACOES[unica]} o dia todo.`;
  }
  const frases = (["conforto", "calor", "fresco", "frio"] as const)
    .filter((s) => dia.horas[s] > 0)
    .map((s) => {
      const quando = juntar(
        dia.periodos
          .filter((p) => p.sensacao === s)
          .map((p) => `${textoHora(p.inicio, "da")} ${textoHora(p.fim, "à")}`),
      );
      return `${ORACOES[s]} ${quando} (${dia.horas[s]} ${dia.horas[s] === 1 ? "hora" : "horas"})`;
    });
  return frases
    .map((f, i) => (i === 0 ? `Em ${mes}, ${f}.` : `${f.charAt(0).toUpperCase()}${f.slice(1)}.`))
    .join(" ");
}

/** Dica curta para a casa, conforme o que pesa mais no mês. */
export function dicaDoDiaTipico(dia: DiaTipicoMes): string {
  const { frio, fresco, conforto, calor } = dia.horas;
  if (calor > 0 && calor >= frio) {
    return calor < 24
      ? `Abra as janelas nas horas ${juntarOu(conforto > 0, fresco > 0)} e proteja do sol as que recebem luz direta nas horas de calor.`
      : "Proteja as janelas do sol e deixe o ar circular: o vento ajuda a aliviar o calor.";
  }
  if (frio > 0) {
    return conforto > 0
      ? "Areje a casa nas horas confortáveis e deixe o sol entrar para guardar calor para a noite."
      : "Deixe o sol entrar durante o dia e vede as frestas: o calor de dentro faz falta.";
  }
  return "Com as janelas abertas, a casa aproveita a temperatura de fora quase o dia todo.";
}

const juntarOu = (confortaveis: boolean, frescas: boolean) =>
  [confortaveis && "confortáveis", frescas && "frescas"].filter(Boolean).join(" ou ");

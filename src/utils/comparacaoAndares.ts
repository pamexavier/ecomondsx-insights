import {
  QUARTEIRAO_FICTICIO,
  calcularPerfilQuarteiraoFicticio,
  type QuarteiraoFicticioSpec,
} from "@/data/exemploImovelFicticio";
import {
  calcularDuracaoSolarEstacoes,
  formatarDuracaoHorasBr,
  type PerfilHorizonteBasico,
} from "@/utils/duracaoSolar";

export interface LinhaComparacaoAndar {
  andar: number;
  /** "Térreo" ou "2º andar". */
  rotulo: string;
  alturaJanelaM: number;
  analisado: boolean;
  veraoH: number;
  equinocioH: number;
  invernoH: number;
  observacao: string;
}

export interface ResultadoComparacaoAndares {
  ehEstimativa: boolean;
  frasePrincipal: string;
  linhasAndares: LinhaComparacaoAndar[];
  notaMetodologica: string;
}

const PE_DIREITO_PADRAO_M = 3.0;

function formatarAltura(m: number): string {
  return `${m.toFixed(1).replace(".", ",")} m`;
}

/** Prédio: sobe e desce dois andares. Casa: só os andares da casa. Cobertura: só desce. */
export type TipoComparacaoAndares = "predio" | "casa" | "cobertura";

export function tipoComparacaoAndares(tipoImovel: string | null | undefined): TipoComparacaoAndares {
  const t = String(tipoImovel ?? "").trim().toLowerCase();
  if (t === "casa") return "casa";
  if (t.startsWith("cobertura")) return "cobertura";
  return "predio";
}

const rotuloAndar = (andar: number) => (andar <= 0 ? "Térreo" : `${andar}º andar`);
/** "Do térreo para o 1º andar" / "Do 1º para o 3º andar" */
const faixaAndares = (a: number, b: number) =>
  `${a <= 0 ? "Do térreo" : `Do ${a}º`} para o ${b}º andar`;
const entreAndares = (a: number, b: number) =>
  `Entre o ${a <= 0 ? "térreo" : `${a}º`} e o ${b}º andar`;

function montarListaAndares(
  andarAtual: number,
  exemploFicticio: boolean,
  tipo: TipoComparacaoAndares,
): number[] {
  const base = andarAtual;
  if (exemploFicticio) {
    return [1, 2, 3, 4, 5];
  }
  const inicio =
    tipo === "casa"
      ? 0
      : tipo === "cobertura"
        ? Math.max(0, base - 3)
        : Math.max(base === 0 ? 0 : 1, base - 2);
  const fim =
    tipo === "casa" ? Math.max(1, base) : tipo === "cobertura" ? base : Math.min(inicio + 4, base + 2);
  const lista: number[] = [];
  for (let a = inicio; a <= fim; a++) lista.push(a);
  return lista;
}

export function calcularComparacaoAndares(params: {
  lat: number;
  lng: number;
  uf?: string | null;
  azimuteFachada: number;
  andarAtual: number;
  alturaJanelaM: number;
  perfilHorizonte?: PerfilHorizonteBasico[] | null;
  exemploFicticio?: boolean;
  specFicticio?: QuarteiraoFicticioSpec;
  tipo?: TipoComparacaoAndares;
  /** Altura do obstáculo principal mostrado no relatório, para as páginas não divergirem */
  alturaObstaculoPrincipalM?: number | null;
}): ResultadoComparacaoAndares {
  const {
    lat,
    lng,
    uf,
    azimuteFachada,
    andarAtual,
    alturaJanelaM,
    perfilHorizonte,
    exemploFicticio = false,
    specFicticio = QUARTEIRAO_FICTICIO,
    tipo = "predio",
  } = params;

  // Térreo é o andar 0, como no resto do relatório
  const andarRef = Math.max(0, Math.round(Number(andarAtual) || 0));
  const altRef =
    typeof alturaJanelaM === "number" && Number.isFinite(alturaJanelaM) && alturaJanelaM > 0
      ? alturaJanelaM
      : andarRef * PE_DIREITO_PADRAO_M + 1.5;

  const andares = montarListaAndares(andarRef, exemploFicticio, tipo);
  const perfilBase = Array.isArray(perfilHorizonte) ? perfilHorizonte : [];

  // Obstáculo de referência no perfil real (para indicar quando o andar o ultrapassa)
  const obstaculoPrincipalReal = perfilBase
    .filter(
      (p) =>
        p &&
        !p.referenciaNaoEncontrada &&
        typeof p.alturaObstaculoAcimaDoSoloMetros === "number" &&
        typeof p.anguloObstrucaoGraus === "number" &&
        p.anguloObstrucaoGraus > 0,
    )
    .reduce<PerfilHorizonteBasico | null>(
      (m, p) => (!m || (p.anguloObstrucaoGraus ?? 0) > (m.anguloObstrucaoGraus ?? 0) ? p : m),
      null,
    );

  const lidos = perfilBase.filter(
    (p) => p && !p.referenciaNaoEncontrada && typeof p.anguloObstrucaoGraus === "number",
  );
  const ceuLivre = lidos.length > 0 && lidos.every((p) => (p.anguloObstrucaoGraus ?? 0) <= 0);

  const linhasAndares: LinhaComparacaoAndar[] = andares.map((andar) => {
    const alt = Math.max(
      1.5,
      Math.round((altRef + (andar - andarRef) * PE_DIREITO_PADRAO_M) * 10) / 10,
    );
    const analisado = andar === andarRef;

    const perfilAndar = exemploFicticio
      ? calcularPerfilQuarteiraoFicticio({ ...specFicticio, alturaJanelaM: alt })
      : perfilBase;

    const dur = calcularDuracaoSolarEstacoes({
      lat,
      lng,
      uf,
      azimuteFachada,
      perfilHorizonte: perfilAndar,
      alturaJanelaM: exemploFicticio ? alt : alt,
      alturaBaseM: exemploFicticio ? alt : altRef,
      passoMin: 1,
    });

    const veraoH = dur?.Verao.horasSolComVizinhos ?? 0;
    const equinocioH = dur?.Outono.horasSolComVizinhos ?? 0;
    const invernoH = dur?.Inverno.horasSolComVizinhos ?? 0;

    let observacao = "Mesmo padrão de sombra";
    if (exemploFicticio) {
      const superados: string[] = [];
      const naFrente = (cx: number, cy: number) => {
        const azObst = ((Math.atan2(cx, cy) * 180) / Math.PI + 360) % 360;
        const diff = Math.abs(((azObst - azimuteFachada + 540) % 360) - 180);
        return diff <= 90;
      };
      for (const arv of specFicticio.arvores) {
        if (naFrente(arv.cx, arv.cy) && alt >= arv.alturaM && alt - PE_DIREITO_PADRAO_M < arv.alturaM) {
          superados.push(`acima de ${arv.nome.toLowerCase()} (${formatarAltura(arv.alturaM)})`);
        }
      }
      for (const pr of specFicticio.prediosVizinhos) {
        if (naFrente(pr.cx, pr.cy) && alt >= pr.alturaM && alt - PE_DIREITO_PADRAO_M < pr.alturaM) {
          superados.push(`acima de ${pr.nome} (${formatarAltura(pr.alturaM)})`);
        }
      }
      if (analisado) {
        observacao = superados.length > 0 ? `Andar analisado · ${superados[0]}` : "Andar analisado neste relatório";
      } else if (superados.length > 0) {
        observacao = superados[0].charAt(0).toUpperCase() + superados[0].slice(1);
      } else if (andar === andares[0]) {
        observacao = "Mais próximo das copas e dos vizinhos";
      } else if (andar > andarRef) {
        observacao = "Menor bloqueio lateral dos prédios vizinhos";
      } else {
        observacao = "Maior sombra das árvores e prédios à frente";
      }
    } else {
      const altObst = Number(
        params.alturaObstaculoPrincipalM ?? obstaculoPrincipalReal?.alturaObstaculoAcimaDoSoloMetros,
      );
      if (analisado) {
        observacao = "Andar analisado neste relatório";
      } else if (Number.isFinite(altObst) && altObst > 0 && alt >= altObst) {
        observacao = `Acima do obstáculo principal medido (${formatarAltura(altObst)})`;
      } else if (ceuLivre) {
        observacao =
          andar > andarRef
            ? "Sem obstáculo medido"
            : "Pode ter sombra de vizinhos baixos (não medida)";
      } else if (andar > andarRef) {
        observacao = "Ângulo de bloqueio reduzido (estimativa)";
      } else {
        observacao = "Ângulo de bloqueio ampliado (estimativa)";
      }
    }

    return {
      andar,
      rotulo: rotuloAndar(andar),
      alturaJanelaM: alt,
      analisado,
      veraoH,
      equinocioH,
      invernoH,
      observacao,
    };
  });

  // "Bloqueio ampliado" ao lado de horas iguais confunde: diz logo que o sol é o mesmo
  const ref = linhasAndares.find((l) => l.analisado);
  if (!exemploFicticio && ref && !ceuLivre) {
    for (const l of linhasAndares) {
      const igual =
        Math.abs(l.veraoH - ref.veraoH) < 0.05 &&
        Math.abs(l.equinocioH - ref.equinocioH) < 0.05 &&
        Math.abs(l.invernoH - ref.invernoH) < 0.05;
      if (!l.analisado && igual) l.observacao = "Mesmo sol do andar analisado";
    }
  }

  // Frase principal simples (sem preço ou valor de imóvel)
  const primeiro = linhasAndares[0];
  const ultimo = linhasAndares[linhasAndares.length - 1];
  let frasePrincipal = "";
  if (primeiro && ultimo && primeiro.andar !== ultimo.andar) {
    const difInv = Math.abs(ultimo.invernoH - primeiro.invernoH);
    const difVer = Math.abs(ultimo.veraoH - primeiro.veraoH);
    if (ultimo.invernoH > 0.05 || primeiro.invernoH > 0.05) {
      if (difInv >= 0.15) {
        frasePrincipal = `${faixaAndares(primeiro.andar, ultimo.andar)}, o sol de junho passa de ${formatarDuracaoHorasBr(primeiro.invernoH)} para ${formatarDuracaoHorasBr(ultimo.invernoH)} por dia.`;
      } else {
        frasePrincipal = `${entreAndares(primeiro.andar, ultimo.andar)}, o sol de junho varia pouco (perto de ${formatarDuracaoHorasBr(ultimo.invernoH)} por dia).`;
      }
    } else if (linhasAndares.every((l) => l.veraoH < 0.05 && l.equinocioH < 0.05)) {
      frasePrincipal = "Nenhum destes andares recebe sol direto nas datas-chave, com os obstáculos medidos.";
    } else if (difVer >= 0.15) {
      frasePrincipal = `Em junho esta fachada não recebe sol direto em nenhum destes andares. Em dezembro, ${faixaAndares(primeiro.andar, ultimo.andar).replace(/^D/, "d")}, o sol passa de ${formatarDuracaoHorasBr(primeiro.veraoH)} para ${formatarDuracaoHorasBr(ultimo.veraoH)} por dia.`;
    } else {
      frasePrincipal = `${entreAndares(primeiro.andar, ultimo.andar)}, o padrão de sol direto permanece estável nas datas-chave.`;
    }
  } else if (primeiro) {
    frasePrincipal = `No ${rotuloAndar(primeiro.andar).toLowerCase()} (${formatarAltura(primeiro.alturaJanelaM)}), o sol direto é de ${formatarDuracaoHorasBr(primeiro.invernoH)} em junho e ${formatarDuracaoHorasBr(primeiro.veraoH)} em dezembro.`;
  }

  // Sem obstáculo no andar analisado, o relevo não diz a altura dos vizinhos mais baixos
  if (!exemploFicticio && ceuLivre && primeiro) {
    frasePrincipal = `No ${rotuloAndar(andarRef).toLowerCase()}, nada do que foi medido tapa o sol desta fachada. Nos andares acima, a conta é a mesma${
      primeiro.andar < andarRef
        ? "; nos de baixo, vizinhos mais baixos podem fazer sombra que esta leitura não mede"
        : ""
    }.`;
  }

  const notaMetodologica = exemploFicticio
    ? "No exemplo ilustrativo, cada andar foi recalculado diretamente sobre os volumes 3D do quarteirão (passo solar de 1 minuto, alturas de 3,0 m por pavimento). O andar destacado coincide com os números das demais páginas."
    : "Estimativa baseada no perfil de obstáculos medido no andar analisado (passo de 1 minuto, projeção de 3,0 m por pavimento). Como cada direção guarda apenas o obstáculo de maior ângulo visto do andar analisado, prédios mais altos ao fundo podem aparecer ao subir.";

  return {
    ehEstimativa: !exemploFicticio,
    frasePrincipal,
    linhasAndares,
    notaMetodologica,
  };
}

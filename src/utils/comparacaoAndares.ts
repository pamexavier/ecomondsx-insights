import {
  QUARTEIRAO_FICTICIO,
  calcularPerfilQuarteiraoFicticio,
  type QuarteiraoFicticioSpec,
} from "@/data/exemploImovelFicticio";
import {
  calcularDuracaoSolarEstacoes,
  direcaoCardinalDeAzimute,
  formatarDuracaoHorasBr,
  verificarCoberturaAngularPerfil,
  type PerfilHorizonteBasico,
} from "@/utils/duracaoSolar";

export interface LinhaComparacaoAndar {
  andar: number;
  alturaJanelaM: number;
  analisado: boolean;
  veraoH: number;
  equinocioH: number;
  invernoH: number;
  observacao: string;
}

export interface LadoComparacaoPredio {
  azimute: number;
  direcao: string;
  analisado: boolean;
  semLeitura: boolean;
  veraoH: number | null;
  equinocioH: number | null;
  invernoH: number | null;
}

export interface ResultadoComparacaoAndares {
  ehEstimativa: boolean;
  frasePrincipal: string;
  linhasAndares: LinhaComparacaoAndar[];
  ladosPredio: LadoComparacaoPredio[];
  notaMetodologica: string;
}

const PE_DIREITO_PADRAO_M = 3.0;

function formatarAltura(m: number): string {
  return `${m.toFixed(1).replace(".", ",")} m`;
}

function montarListaAndares(andarAtual: number, exemploFicticio: boolean): number[] {
  const base = Math.max(1, Math.round(Number(andarAtual) || 1));
  if (exemploFicticio) {
    return [1, 2, 3, 4, 5];
  }
  const inicio = Math.max(1, base - 2);
  const fim = Math.min(inicio + 4, base + 2);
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
  } = params;

  const andarRef = Math.max(1, Math.round(Number(andarAtual) || 1));
  const altRef =
    typeof alturaJanelaM === "number" && Number.isFinite(alturaJanelaM) && alturaJanelaM > 0
      ? alturaJanelaM
      : (andarRef - 1) * PE_DIREITO_PADRAO_M + 1.5;

  const andares = montarListaAndares(andarRef, exemploFicticio);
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
      const altObst = Number(obstaculoPrincipalReal?.alturaObstaculoAcimaDoSoloMetros);
      if (analisado) {
        observacao = "Andar analisado neste relatório";
      } else if (Number.isFinite(altObst) && altObst > 0 && alt >= altObst) {
        observacao = `Acima do obstáculo principal medido (${formatarAltura(altObst)})`;
      } else if (andar > andarRef) {
        observacao = "Ângulo de bloqueio reduzido (estimativa)";
      } else {
        observacao = "Ângulo de bloqueio ampliado (estimativa)";
      }
    }

    return {
      andar,
      alturaJanelaM: alt,
      analisado,
      veraoH,
      equinocioH,
      invernoH,
      observacao,
    };
  });

  // Frase principal simples (sem preço ou valor de imóvel)
  const primeiro = linhasAndares[0];
  const ultimo = linhasAndares[linhasAndares.length - 1];
  let frasePrincipal = "";
  if (primeiro && ultimo && primeiro.andar !== ultimo.andar) {
    const difInv = Math.abs(ultimo.invernoH - primeiro.invernoH);
    const difVer = Math.abs(ultimo.veraoH - primeiro.veraoH);
    if (ultimo.invernoH > 0.05 || primeiro.invernoH > 0.05) {
      if (difInv >= 0.15) {
        frasePrincipal = `Do ${primeiro.andar}º para o ${ultimo.andar}º andar, o sol de junho passa de ${formatarDuracaoHorasBr(primeiro.invernoH)} para ${formatarDuracaoHorasBr(ultimo.invernoH)} por dia.`;
      } else {
        frasePrincipal = `Entre o ${primeiro.andar}º e o ${ultimo.andar}º andar, o sol de junho varia pouco (perto de ${formatarDuracaoHorasBr(ultimo.invernoH)} por dia).`;
      }
    } else if (difVer >= 0.15) {
      frasePrincipal = `Em junho esta fachada não recebe sol direto em nenhum destes andares. Em dezembro, do ${primeiro.andar}º para o ${ultimo.andar}º andar, o sol passa de ${formatarDuracaoHorasBr(primeiro.veraoH)} para ${formatarDuracaoHorasBr(ultimo.veraoH)} por dia.`;
    } else {
      frasePrincipal = `Entre o ${primeiro.andar}º e o ${ultimo.andar}º andar, o padrão de sol direto permanece estável nas datas-chave.`;
    }
  } else if (primeiro) {
    frasePrincipal = `No ${primeiro.andar}º andar (${formatarAltura(primeiro.alturaJanelaM)}), o sol direto é de ${formatarDuracaoHorasBr(primeiro.invernoH)} em junho e ${formatarDuracaoHorasBr(primeiro.veraoH)} em dezembro.`;
  }

  // Os 4 lados do prédio no mesmo andar — só calcula quando houver leitura válida de obstáculos
  const perfilNoAndar = exemploFicticio
    ? calcularPerfilQuarteiraoFicticio({ ...specFicticio, alturaJanelaM: altRef })
    : perfilBase;

  const ladosPredio: LadoComparacaoPredio[] = [0, 90, 180, 270].map((offset) => {
    const az = (((azimuteFachada + offset) % 360) + 360) % 360;
    const analisado = offset === 0;
    const cob = verificarCoberturaAngularPerfil(perfilNoAndar, az);
    const temPontosValidos = perfilNoAndar.some(
      (p) => p && !p.referenciaNaoEncontrada && typeof p.azimute === "number",
    );
    const semLeitura = !analisado && (!temPontosValidos || !cob.completa);

    if (semLeitura) {
      return {
        azimute: Math.round(az),
        direcao: direcaoCardinalDeAzimute(az),
        analisado,
        semLeitura: true,
        veraoH: null,
        equinocioH: null,
        invernoH: null,
      };
    }

    const durLado = calcularDuracaoSolarEstacoes({
      lat,
      lng,
      uf,
      azimuteFachada: az,
      perfilHorizonte: perfilNoAndar,
      alturaJanelaM: altRef,
      alturaBaseM: altRef,
      passoMin: 1,
    });
    return {
      azimute: Math.round(az),
      direcao: direcaoCardinalDeAzimute(az),
      analisado,
      semLeitura: false,
      veraoH: durLado?.Verao.horasSolComVizinhos ?? null,
      equinocioH: durLado?.Outono.horasSolComVizinhos ?? null,
      invernoH: durLado?.Inverno.horasSolComVizinhos ?? null,
    };
  });

  const notaMetodologica = exemploFicticio
    ? "No exemplo ilustrativo, cada andar foi recalculado diretamente sobre os volumes 3D do quarteirão (passo solar de 1 minuto, alturas de 3,0 m por pavimento). O andar destacado coincide com os números das demais páginas."
    : "Estimativa baseada no perfil de obstáculos medido no andar analisado (passo de 1 minuto, projeção de 3,0 m por pavimento). Como cada direção guarda apenas o obstáculo de maior ângulo visto do andar analisado, prédios mais altos ao fundo podem aparecer ao subir. O serviço de relevo suporta múltiplas alturas na mesma leitura em uma próxima atualização. Nos lados sem leitura de relevo, não assumimos sol livre.";

  return {
    ehEstimativa: !exemploFicticio,
    frasePrincipal,
    linhasAndares,
    ladosPredio,
    notaMetodologica,
  };
}

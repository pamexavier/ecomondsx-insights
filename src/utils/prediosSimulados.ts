export interface PredioSimulado {
  id: string;
  /** Sem valor = prédio. Na árvore, largura e profundidade são o diâmetro da copa. */
  tipo?: "predio" | "arvore";
  nome: string;
  azimuteGraus: number; // 0 = Norte, 90 = Leste, 180 = Sul, 270 = Oeste
  distanciaMetros: number; // distância horizontal da fachada até a face frontal do prédio novo
  alturaMetros: number; // altura total do prédio acima do solo
  larguraMetros: number; // largura da fachada do prédio vizinho
  profundidadeMetros: number; // profundidade para visualização 3D
  ativo: boolean;
}

export interface GeometriaObstaculoPredio {
  anguloVerticalGraus: number;
  meiaLarguraGraus: number;
  deltaAlturaMetros: number;
}

export interface ImpactoPrediosSimulados {
  qtdAtivos: number;
  horasAntesPorEstacao: Record<string, number>;
  horasDepoisPorEstacao: Record<string, number>;
  horasPerdidasVerao: number;
  horasPerdidasInverno: number;
  horasPerdidasTotal: number;
  percentualAntes: number | null;
  percentualDepois: number | null;
}

const norm360 = (g: number) => ((g % 360) + 360) % 360;

export function diffAngularGraus(a: number, b: number): number {
  const d = Math.abs(norm360(a) - norm360(b));
  return d > 180 ? 360 - d : d;
}

/**
 * Trigonometria exata de obstrução solar de uma edificação vizinha
 * vista a partir da janela na altura `alturaJanelaMetros`.
 */
export function calcularGeometriaPredio(
  predio: PredioSimulado,
  alturaJanelaMetros: number,
): GeometriaObstaculoPredio {
  const dist = Math.max(1, Number(predio.distanciaMetros) || 1);
  const alt = Math.max(0, Number(predio.alturaMetros) || 0);
  const larg = Math.max(2, Number(predio.larguraMetros) || 12);
  const hJan = Math.max(0, Number(alturaJanelaMetros) || 0);

  const deltaAlturaMetros = Math.max(0, alt - hJan);
  const anguloVerticalGraus = (Math.atan2(deltaAlturaMetros, dist) * 180) / Math.PI;
  const meiaLarguraGraus = (Math.atan2(larg / 2, dist) * 180) / Math.PI;

  return {
    anguloVerticalGraus: Number(anguloVerticalGraus.toFixed(2)),
    meiaLarguraGraus: Number(meiaLarguraGraus.toFixed(2)),
    deltaAlturaMetros: Number(deltaAlturaMetros.toFixed(2)),
  };
}

/**
 * Mescla o perfil real de horizonte (DSM) com os prédios simulados ativos.
 * Preserva o maior ângulo de obstrução em cada azimute (princípio físico do horizonte) e
 * acrescenta um ponto por item, com a largura exata dele. A conta do sol usa esse ponto: só com
 * as direções do mapa (de 10 em 10°), um item estreito sumia ou ficava mais largo do que é.
 * Sem mapa, devolve só os itens inseridos: as outras direções continuam sem leitura.
 */
export function mesclarPerfilComPredios(
  perfilBase: any[],
  predios: PredioSimulado[],
  alturaJanelaMetros: number,
  observador?: { x?: number; y?: number } | null,
): any[] {
  const ativos = (predios || []).filter((p) => p.ativo);
  if (ativos.length === 0) return perfilBase || [];

  const ox = Number(observador?.x);
  const oy = Number(observador?.y);
  const baseX = Number.isFinite(ox) ? ox : 0;
  const baseY = Number.isFinite(oy) ? oy : 0;

  const base = Array.isArray(perfilBase) ? perfilBase : [];

  const geomAtivos = ativos.map((predio) => ({
    predio,
    geom: calcularGeometriaPredio(predio, alturaJanelaMetros),
  }));

  const comItens = base.map((item) => {
    const az = Number(item?.azimute);
    if (!Number.isFinite(az)) return item;

    let melhorAng = item?.referenciaNaoEncontrada
      ? -1
      : Number(item?.anguloObstrucaoGraus) || 0;
    let vencedor: { predio: PredioSimulado; geom: GeometriaObstaculoPredio } | null = null;

    for (const par of geomAtivos) {
      const distAng = diffAngularGraus(az, par.predio.azimuteGraus);
      if (distAng <= par.geom.meiaLarguraGraus && par.geom.anguloVerticalGraus > melhorAng) {
        melhorAng = par.geom.anguloVerticalGraus;
        vencedor = par;
      }
    }

    if (!vencedor) return item;

    // Distância geométrica até a face plana do prédio no ângulo `distAng`: d / cos(distAng)
    const distAngRad =
      (diffAngularGraus(az, vencedor.predio.azimuteGraus) * Math.PI) / 180;
    const distNoRaio =
      vencedor.predio.distanciaMetros / Math.max(0.5, Math.cos(distAngRad));
    const azRad = (az * Math.PI) / 180;
    const px = Number((baseX + Math.sin(azRad) * distNoRaio).toFixed(2));
    const py = Number((baseY + Math.cos(azRad) * distNoRaio).toFixed(2));

    return {
      ...item,
      referenciaNaoEncontrada: false,
      anguloObstrucaoGraus: vencedor.geom.anguloVerticalGraus,
      distanciaObstaculoMetros: Number(distNoRaio.toFixed(1)),
      alturaObstaculoAcimaDoSoloMetros: vencedor.predio.alturaMetros,
      simulado: true,
      semInserido: item,
      nomeSimulado: vencedor.predio.nome,
      ponto: {
        ...(item?.ponto || {}),
        x: px,
        y: py,
        mascara: vencedor.predio.tipo === "arvore" ? 0 : 1, // 1 = edificação, 0 = vegetação
        simulado: true,
      },
    };
  });

  const exatos = geomAtivos.map(({ predio, geom }) => {
    const azimute = norm360(Number(predio.azimuteGraus) || 0);
    const d = Math.max(1, Number(predio.distanciaMetros) || 1);
    return {
      azimute,
      anguloObstrucaoGraus: geom.anguloVerticalGraus,
      meiaLarguraGraus: geom.meiaLarguraGraus,
      distanciaObstaculoMetros: d,
      alturaObstaculoAcimaDoSoloMetros: predio.alturaMetros,
      referenciaNaoEncontrada: false,
      simulado: true,
      nomeSimulado: predio.nome,
      ponto: {
        x: Number((baseX + Math.sin((azimute * Math.PI) / 180) * d).toFixed(2)),
        y: Number((baseY + Math.cos((azimute * Math.PI) / 180) * d).toFixed(2)),
        mascara: predio.tipo === "arvore" ? 0 : 1,
        simulado: true,
      },
    };
  });
  return [...comItens, ...exatos];
}

function ehSolDireto(status?: string): boolean {
  return status === "Pleno Sol" || status === "Meia Sombra";
}

const ESTACOES = ["Verao", "Outono", "Inverno", "Primavera"] as const;

/**
 * Recalcula a classificação horária (Verão/Outono/Inverno/Primavera) aplicando
 * os prédios simulados ativos somente nos horários em que havia sol direto.
 * Horários já sombreados (atrás da fachada) ou já bloqueados pelo DSM permanecem inalterados.
 */
export function recalcularSolarComPredios(
  calculoBase: any,
  predios: PredioSimulado[],
  alturaJanelaMetros: number,
  percentualBase?: number | null,
): { calculo: any; impacto: ImpactoPrediosSimulados } {
  const ativos = (predios || []).filter((p) => p.ativo);

  const contarSol = (calc: any) => {
    const map: Record<string, number> = {};
    for (const est of ESTACOES) {
      const obj = calc?.[est] || {};
      map[est] = Object.values(obj).filter(
        (d: any) => Number(d?.elevacao) > 0 && ehSolDireto(d?.status),
      ).length;
    }
    return map;
  };

  const horasAntes = contarSol(calculoBase);

  if (!calculoBase || ativos.length === 0) {
    return {
      calculo: calculoBase,
      impacto: {
        qtdAtivos: 0,
        horasAntesPorEstacao: horasAntes,
        horasDepoisPorEstacao: horasAntes,
        horasPerdidasVerao: 0,
        horasPerdidasInverno: 0,
        horasPerdidasTotal: 0,
        percentualAntes: typeof percentualBase === "number" ? percentualBase : null,
        percentualDepois: typeof percentualBase === "number" ? percentualBase : null,
      },
    };
  }

  const geomAtivos = ativos.map((predio) => ({
    predio,
    geom: calcularGeometriaPredio(predio, alturaJanelaMetros),
  }));

  const novoCalc: Record<string, any> = { ...calculoBase };
  let totalSolAntes = 0;
  let totalSolDepois = 0;

  for (const est of ESTACOES) {
    const objEst = calculoBase[est];
    if (!objEst || typeof objEst !== "object") continue;

    const novoEst: Record<string, any> = {};
    for (const [horaKey, dado] of Object.entries<any>(objEst)) {
      const elev = Number(dado?.elevacao) || 0;
      const az = Number(dado?.azimute);
      const eraSol = elev > 0 && ehSolDireto(dado?.status);

      if (eraSol) totalSolAntes += 1;

      if (eraSol && Number.isFinite(az)) {
        const bloqueador = geomAtivos.find(
          ({ predio, geom }) =>
            diffAngularGraus(az, predio.azimuteGraus) <= geom.meiaLarguraGraus &&
            elev <= geom.anguloVerticalGraus,
        );

        if (bloqueador) {
          novoEst[horaKey] = {
            ...dado,
            status: `Obstruído (${bloqueador.predio.nome})`,
            bloqueadoPorSimulado: bloqueador.predio.nome,
          };
          continue;
        }
      }

      if (eraSol) totalSolDepois += 1;
      novoEst[horaKey] = dado;
    }
    novoCalc[est] = novoEst;
  }

  const horasDepois = contarSol(novoCalc);
  const horasPerdidasVerao = Math.max(0, (horasAntes.Verao ?? 0) - (horasDepois.Verao ?? 0));
  const horasPerdidasInverno = Math.max(
    0,
    (horasAntes.Inverno ?? 0) - (horasDepois.Inverno ?? 0),
  );
  const horasPerdidasTotal = Math.max(0, totalSolAntes - totalSolDepois);

  const percentualAntes =
    typeof percentualBase === "number" && Number.isFinite(percentualBase)
      ? percentualBase
      : null;
  const percentualDepois =
    percentualAntes != null
      ? totalSolAntes > 0
        ? Math.round((percentualAntes * totalSolDepois) / totalSolAntes)
        : percentualAntes
      : null;

  return {
    calculo: novoCalc,
    impacto: {
      qtdAtivos: ativos.length,
      horasAntesPorEstacao: horasAntes,
      horasDepoisPorEstacao: horasDepois,
      horasPerdidasVerao,
      horasPerdidasInverno,
      horasPerdidasTotal,
      percentualAntes,
      percentualDepois,
    },
  };
}

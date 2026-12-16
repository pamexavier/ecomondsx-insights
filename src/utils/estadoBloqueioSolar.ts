export type EstadoBloqueioSolar = "sol" | "bloqueado" | "sem";

type AmostraBloqueioSolar = {
  status?: unknown;
  obstruidoReal?: unknown;
  incidenciaFachada?: unknown;
  azimute?: unknown;
  elevacao?: unknown;
};

type PerfilHorizonteSolar = {
  referenciaNaoEncontrada?: boolean;
  azimute?: number;
  distanciaObstaculoMetros?: number;
  alturaObstaculoAcimaDoSoloMetros?: number;
  anguloObstrucaoGraus?: number;
};

const diferencaAngular = (a: number, b: number) =>
  Math.abs(((a - b + 540) % 360) - 180);

export function obterEstadoBloqueioSolar(
  amostra: AmostraBloqueioSolar | null | undefined,
): EstadoBloqueioSolar {
  if (!amostra || amostra.incidenciaFachada === false) return "sem";

  const status = typeof amostra.status === "string" ? amostra.status.toLowerCase() : "";
  if (
    amostra.obstruidoReal === true ||
    status.includes("obstru") ||
    status.includes("vegeta")
  ) {
    return "bloqueado";
  }

  if (amostra.status === "Pleno Sol" || amostra.status === "Meia Sombra") {
    return "sol";
  }

  return "sem";
}

export function obterEstadoBloqueioSolarNaAltura(
  amostra: AmostraBloqueioSolar | null | undefined,
  opcoes: {
    azimuteFachada: number;
    alturaJanela: number;
    alturaBase: number;
    perfilHorizonte?: PerfilHorizonteSolar[] | null;
  },
): EstadoBloqueioSolar {
  const azimuteSol = Number(amostra?.azimute);
  const elevacaoSol = Number(amostra?.elevacao);
  if (!Number.isFinite(elevacaoSol) || elevacaoSol <= 0) return "sem";

  const temStatusBackend =
    amostra?.status !== undefined ||
    amostra?.obstruidoReal !== undefined ||
    amostra?.incidenciaFachada !== undefined;
  if (temStatusBackend && Math.abs(opcoes.alturaJanela - opcoes.alturaBase) < 0.25) {
    return obterEstadoBloqueioSolar(amostra);
  }

  if (!Number.isFinite(azimuteSol)) {
    return temStatusBackend ? obterEstadoBloqueioSolar(amostra) : "sem";
  }

  const diferencaFachada = diferencaAngular(
    azimuteSol,
    opcoes.azimuteFachada,
  );
  if (diferencaFachada >= 90) return "sem";

  const cosTheta =
    Math.cos((elevacaoSol * Math.PI) / 180) *
    Math.cos((diferencaFachada * Math.PI) / 180);
  const angulo3D =
    (Math.acos(Math.max(-1, Math.min(1, cosTheta))) * 180) / Math.PI;
  if (angulo3D > 85) return "sem";

  let melhorPerfil: PerfilHorizonteSolar | null = null;
  let melhorDiferenca = 8.5;
  for (const perfil of opcoes.perfilHorizonte ?? []) {
    if (
      perfil?.referenciaNaoEncontrada ||
      typeof perfil?.azimute !== "number"
    ) {
      continue;
    }
    const diferenca = diferencaAngular(perfil.azimute, azimuteSol);
    if (diferenca < melhorDiferenca) {
      melhorDiferenca = diferenca;
      melhorPerfil = perfil;
    }
  }

  if (!melhorPerfil) return "sol";

  const distancia = Number(melhorPerfil.distanciaObstaculoMetros) || 0;
  const alturaObstaculo = Number(
    melhorPerfil.alturaObstaculoAcimaDoSoloMetros,
  );
  let anguloObstrucao = Math.max(
    0,
    Number(melhorPerfil.anguloObstrucaoGraus) || 0,
  );
  if (distancia > 0 && Number.isFinite(alturaObstaculo)) {
    const diferencaAltura = alturaObstaculo - opcoes.alturaJanela;
    anguloObstrucao =
      diferencaAltura > 0
        ? (Math.atan(diferencaAltura / distancia) * 180) / Math.PI
        : 0;
  } else if (distancia > 0 && anguloObstrucao > 0) {
    const alturaEstimada =
      opcoes.alturaBase +
      Math.tan((anguloObstrucao * Math.PI) / 180) * distancia;
    const diferencaAltura = alturaEstimada - opcoes.alturaJanela;
    anguloObstrucao =
      diferencaAltura > 0
        ? (Math.atan(diferencaAltura / distancia) * 180) / Math.PI
        : 0;
  }

  return elevacaoSol <= anguloObstrucao ? "bloqueado" : "sol";
}

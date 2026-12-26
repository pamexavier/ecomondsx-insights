import { obstruidoPeloPerfil } from "@/utils/duracaoSolar";

export type EstadoBloqueioSolar = "sol" | "bloqueado" | "rasante" | "sem";

type AmostraBloqueioSolar = {
  status?: unknown;
  obstruidoReal?: unknown;
  incidenciaFachada?: unknown;
  azimute?: unknown;
  elevacao?: unknown;
  anguloIncidencia3D?: unknown;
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
  azimuteFachada?: number | null,
): EstadoBloqueioSolar {
  if (!amostra) return "sem";

  const elev = Number(amostra.elevacao);
  const az = Number(amostra.azimute);
  const temAzFachada = typeof azimuteFachada === "number" && Number.isFinite(azimuteFachada);

  if (amostra.incidenciaFachada === false) {
    if (Number.isFinite(elev) && elev > 0 && Number.isFinite(az) && temAzFachada) {
      const delta = diferencaAngular(az, azimuteFachada);
      if (delta < 90) return "rasante";
    }
    return "sem";
  }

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

  if (Number.isFinite(elev) && elev > 0 && Number.isFinite(az) && temAzFachada) {
    const delta = diferencaAngular(az, azimuteFachada);
    if (delta < 90) return "rasante";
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
    return obterEstadoBloqueioSolar(amostra, opcoes.azimuteFachada);
  }

  if (!Number.isFinite(azimuteSol)) {
    return temStatusBackend ? obterEstadoBloqueioSolar(amostra, opcoes.azimuteFachada) : "sem";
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
  if (angulo3D > 85) return "rasante";

  if (
    obstruidoPeloPerfil(
      azimuteSol,
      elevacaoSol,
      opcoes.perfilHorizonte,
      opcoes.alturaJanela,
      opcoes.alturaBase,
    )
  ) {
    return "bloqueado";
  }

  return "sol";
}

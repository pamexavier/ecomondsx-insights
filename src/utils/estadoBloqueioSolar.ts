export type EstadoBloqueioSolar = "sol" | "bloqueado" | "sem";

type AmostraBloqueioSolar = {
  status?: unknown;
  obstruidoReal?: unknown;
  incidenciaFachada?: unknown;
};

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

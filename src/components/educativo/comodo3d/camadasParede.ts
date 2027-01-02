import type { EnvoltoriaKey } from "@/data/wellness";

export type CamadaParede = { nome: string; cm: number; cor: string };

/** Camadas de fora para dentro. A soma é a espessura que o simulador mostra. */
export const CAMADAS_PAREDE: Record<EnvoltoriaKey, CamadaParede[]> = {
  concreto: [
    { nome: "Argamassa", cm: 2.5, cor: "#C9C3B6" },
    { nome: "Concreto", cm: 10, cor: "#7E8885" },
    { nome: "Argamassa", cm: 2.5, cor: "#C9C3B6" },
  ],
  ceramica: [
    { nome: "Argamassa", cm: 2.5, cor: "#C9C3B6" },
    { nome: "Bloco cerâmico", cm: 14, cor: "#C2714F" },
    { nome: "Argamassa", cm: 2.5, cor: "#C9C3B6" },
  ],
  termica: [
    { nome: "Acabamento fino", cm: 0.5, cor: "#8D938F" },
    { nome: "Isolante (EPS)", cm: 5, cor: "#F2DDA0" },
    { nome: "Argamassa", cm: 2.5, cor: "#C9C3B6" },
    { nome: "Bloco cerâmico", cm: 14, cor: "#C2714F" },
    { nome: "Argamassa", cm: 2.5, cor: "#C9C3B6" },
  ],
};

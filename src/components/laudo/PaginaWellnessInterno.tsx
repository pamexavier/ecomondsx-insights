import { CheckCircle2, Cloud, Eye, Moon, SlidersHorizontal, Sun, Thermometer, Wind } from "lucide-react";
import {
  CONSTANTES_AR,
  CONSTANTES_LUZ,
  TIPOS_COMODO,
  VIDROS,
  type OrientacaoKey,
  type TipoVidroKey,
} from "@/data/wellness";
import {
  avaliarOfuscamentoQualitativo,
  co2NoTempo,
  fatorLuzDiaMedio,
  iluminanciaMedia,
} from "@/lib/wellness";
import { type ExtremosMediosClima, referenciaClimaticaDaZona } from "@/lib/climaBrasil";
import type { contextoLuzFachada, PosicaoJanelaParede } from "@/utils/solComodo";
import {
  LaudoPageFooter,
  LaudoPageHeader,
  LaudoTopBar,
  type MarcaLaudoConfig,
} from "@/components/laudo/LaudoChrome";

export type AmbienteWellnessKey = "quarto" | "sala" | "escritorio";
export type VentilacaoWellnessKey = "fechado" | "cruzada" | "erv";
export type PaletaWellnessKey = "clara" | "media" | "escura";

export interface ConfirmacaoMedidasComodo {
  larguraM: boolean;
  comprimentoM: boolean;
  peDireitoM: boolean;
  larguraJanelaM: boolean;
  peitorilM: boolean;
  topoJanelaM: boolean;
}

export interface ConfigWellnessInterno {
  ativo: boolean;
  modoBase: "referencia" | "projeto";
  tipoComodo: AmbienteWellnessKey;
  comprimentoM: number;
  larguraM: number;
  peDireitoM: number;
  percentualVidro: number;
  larguraJanelaM?: number;
  peitorilM?: number;
  topoJanelaM?: number;
  posicaoJanela?: PosicaoJanelaParede;
  confirmacaoMedidas?: ConfirmacaoMedidasComodo;
  tipoVidro: TipoVidroKey;
  ventilacao: VentilacaoWellnessKey;
  paleta: PaletaWellnessKey;
  ocupantes: number;
}

export function todasMedidasConfirmadas(config: ConfigWellnessInterno): boolean {
  const c = config.confirmacaoMedidas;
  if (!c) return false;
  return Boolean(
    c.larguraM &&
      c.comprimentoM &&
      c.peDireitoM &&
      c.larguraJanelaM &&
      c.peitorilM &&
      c.topoJanelaM,
  );
}

export interface AmbienteWellnessConfigurado {
  id: string;
  nome: string;
  config: ConfigWellnessInterno;
}

export interface ResumoWellnessParecer {
  ambienteNome: string;
  modoBase: "referencia" | "projeto";
  vidroAtualNome: string;
  reducaoPerdaInvernoPct: number;
  co2FinalPpm: number;
  vazaoRecomendadaM3h: number;
  iluminanciaNaturalLux: number;
  ofuscamentoNivel: "Baixo" | "Médio" | "Alto";
  tituloAcao: string;
  detalheAcao: string;
  normaAcao: string;
}

const REFLETANCIA_POR_PALETA: Record<PaletaWellnessKey, number> = {
  clara: 0.6,
  media: 0.5,
  escura: 0.35,
};

const ACH_POR_VENTILACAO: Record<VentilacaoWellnessKey, number> = {
  fechado: 0.35,
  cruzada: 1.8,
  erv: 2.0,
};

export function criarConfigWellnessPadrao(
  tipoComodo: AmbienteWellnessKey = "quarto",
  ativo = false,
): ConfigWellnessInterno {
  const preset = TIPOS_COMODO[tipoComodo];
  const larguraJanelaM = tipoComodo === "sala" ? 2.2 : 1.5;
  const peitorilM = 0.9;
  const topoJanelaM = 2.1;
  const areaFachada = preset.larguraPadraoM * preset.peDireitoPadraoM;
  const areaVidro = larguraJanelaM * (topoJanelaM - peitorilM);
  return {
    ativo,
    modoBase: "referencia",
    tipoComodo,
    comprimentoM: preset.comprimentoPadraoM,
    larguraM: preset.larguraPadraoM,
    peDireitoM: preset.peDireitoPadraoM,
    percentualVidro: Math.round((areaVidro / Math.max(1, areaFachada)) * 100),
    larguraJanelaM,
    peitorilM,
    topoJanelaM,
    posicaoJanela: "centro",
    confirmacaoMedidas: {
      larguraM: false,
      comprimentoM: false,
      peDireitoM: false,
      larguraJanelaM: false,
      peitorilM: false,
      topoJanelaM: false,
    },
    tipoVidro: "comum",
    ventilacao: "fechado",
    paleta: "media",
    ocupantes: preset.ocupantesPadrao,
  };
}

export function obterMedidasJanela(config: ConfigWellnessInterno): {
  larguraJanelaM: number;
  peitorilM: number;
  topoJanelaM: number;
  posicaoJanela: PosicaoJanelaParede;
  areaVidroM2: number;
  medidasSupostas: boolean;
} {
  const pd = Math.max(2.3, config.peDireitoM);
  const larg = Math.max(2, config.larguraM);
  const temMedidasExplic =
    typeof config.larguraJanelaM === "number" &&
    config.larguraJanelaM > 0 &&
    typeof config.peitorilM === "number" &&
    config.peitorilM >= 0 &&
    typeof config.topoJanelaM === "number" &&
    config.topoJanelaM > config.peitorilM;
  const peitorilM = temMedidasExplic ? Number(config.peitorilM) : 0.9;
  const topoJanelaM = temMedidasExplic
    ? Math.min(pd, Number(config.topoJanelaM))
    : Math.min(pd, 2.1);
  const alturaVidro = Math.max(0.3, topoJanelaM - peitorilM);
  const larguraJanelaM = temMedidasExplic
    ? Math.min(larg, Number(config.larguraJanelaM))
    : Math.min(
        larg,
        Math.max(0.6, ((larg * pd * (config.percentualVidro / 100)) / alturaVidro)),
      );
  const areaVidroM2 = Math.max(0.4, Math.round(larguraJanelaM * alturaVidro * 100) / 100);
  return {
    larguraJanelaM: Math.round(larguraJanelaM * 100) / 100,
    peitorilM: Math.round(peitorilM * 100) / 100,
    topoJanelaM: Math.round(topoJanelaM * 100) / 100,
    posicaoJanela: config.posicaoJanela ?? "centro",
    areaVidroM2,
    medidasSupostas: !todasMedidasConfirmadas(config) || !temMedidasExplic,
  };
}

function orientacaoParaChave(fachada?: string): OrientacaoKey {
  const f = (fachada || "").toLowerCase();
  if (
    f.includes("oeste") ||
    f.includes("poente") ||
    f.includes("noroeste") ||
    f.includes("sudoeste")
  ) {
    return "O";
  }
  if (
    f.includes("leste") ||
    f.includes("nascente") ||
    f.includes("nordeste") ||
    f.includes("sudeste")
  ) {
    return "L";
  }
  if (f.includes("sul")) return "S";
  return "N";
}

/** Resumo dos cômodos para o plano de ação, com os mesmos números das páginas de cada cômodo. */
export function juntarResumosWellness(resumos: ResumoWellnessParecer[]): ResumoWellnessParecer | null {
  if (resumos.length <= 1) return resumos[0] ?? null;
  return {
    ...resumos[0],
    ambienteNome: `${resumos.length} cômodos`,
    tituloAcao: `Conforto interno & Wellness (${resumos.length} cômodos)`,
    detalheAcao: resumos
      .map(
        (r) =>
          `${r.ambienteNome}: luz natural ${r.iluminanciaNaturalLux} lux, CO₂ ${r.co2FinalPpm.toLocaleString("pt-BR")} ppm e renovação recomendada de ${r.vazaoRecomendadaM3h} m³/h.`,
      )
      .join(" "),
    normaAcao: "WELL v2 · NBR 15575-1 · NBR 17037",
  };
}

export function calcularDiagnosticoWellnessInterno(params: {
  config: ConfigWellnessInterno;
  fachada: string;
  zonaCodigo?: string;
  anguloObstrucaoDsmGraus?: number | null;
  pontoOrvalhoC?: number;
  chuvaAnualMm?: number | null;
  estacaoInmetNome?: string | null;
  /** Extremos médios da estação INMET da cidade (mín. do mês mais frio / máx. do mês mais quente). */
  extremosClima?: ExtremosMediosClima | null;
  /** Duração máxima diária real de sol direto (h/dia), já com azimute real e obstáculos. */
  horasSolDiretoMaxDia?: number | null;
  /** Irradiância solar de pico no verão na fachada (W/m²) calculada pela geometria solar (Meinel + difusa). */
  irradianciaPicoFachadaWm2?: number | null;
  /** Fonte/descrição da irradiância de pico utilizada. */
  fonteIrradianciaPico?: string | null;
  /** Temperatura externa compatível com o horário do pico solar de verão (°C). */
  tempExternaPicoVeraoC?: number | null;
}) {
  const { config, fachada, zonaCodigo, anguloObstrucaoDsmGraus, chuvaAnualMm, estacaoInmetNome } =
    params;
  const pontoOrvalhoC = params.pontoOrvalhoC ?? 14.8;
  // Temperaturas externas de cálculo, em ordem de preferência: estação INMET da cidade →
  // mediana INMET da subzona → referência genérica. Cada caso fica rotulado em fonteTemperaturas.
  const refZona = zonaCodigo ? referenciaClimaticaDaZona(zonaCodigo) : null;
  const extremos = params.extremosClima ?? refZona;
  const tempProjInvernoC = extremos?.minInvernoC ?? 12.0;
  const tempProjVeraoC = extremos?.maxVeraoC ?? 31.5;
  const fonteTemperaturas = params.extremosClima
    ? `INMET${estacaoInmetNome ? ` ${estacaoInmetNome}` : ""}`
    : refZona
      ? `mediana INMET Zona ${zonaCodigo?.toUpperCase()}`
      : "referência genérica";

  const comp = Math.max(2, config.comprimentoM);
  const larg = Math.max(2, config.larguraM);
  const pd = Math.max(2.3, config.peDireitoM);
  const areaPisoM2 = comp * larg;
  const volumeM3 = areaPisoM2 * pd;
  const medidasJanela = obterMedidasJanela(config);
  const areaVidroM2 = medidasJanela.areaVidroM2;

  const vidroAtual = VIDROS[config.tipoVidro];
  const vidroRefLowE = VIDROS.lowE;

  // 1. Vidro: inverno (T_int = 20 °C, mesma condição do cálculo de orvalho) e verão (condução compatível com o horário + radiação de pico de verão)
  const tempInternaInvernoC = 20;
  const deltaTInv = Math.max(0, tempInternaInvernoC - tempProjInvernoC);
  const tempVeraoUsadaC =
    typeof params.tempExternaPicoVeraoC === "number" && Number.isFinite(params.tempExternaPicoVeraoC)
      ? params.tempExternaPicoVeraoC
      : tempProjVeraoC;
  const deltaTVer = Math.max(0, tempVeraoUsadaC - 24);
  const orientChave = orientacaoParaChave(fachada);
  const horasSolMax =
    typeof params.horasSolDiretoMaxDia === "number" && Number.isFinite(params.horasSolDiretoMaxDia)
      ? params.horasSolDiretoMaxDia
      : null;
  const temSolDiretoFachada = horasSolMax != null ? horasSolMax >= 0.5 : orientChave !== "S";
  const irradianciaCalculada =
    typeof params.irradianciaPicoFachadaWm2 === "number" &&
    Number.isFinite(params.irradianciaPicoFachadaWm2) &&
    params.irradianciaPicoFachadaWm2 > 0
      ? Math.round(params.irradianciaPicoFachadaWm2)
      : null;
  const radiacaoPicoWm2 =
    irradianciaCalculada ??
    (orientChave === "O"
      ? 650
      : orientChave === "L"
        ? 550
        : orientChave === "N"
          ? 450
          : 180);
  const fonteIrradianciaPico =
    irradianciaCalculada != null
      ? params.fonteIrradianciaPico ||
        "céu claro (modelo Meinel, projetado na fachada com obstáculos DSM + difusa vertical)"
      : "referência didática por orientação";

  const perdaInvernoAtualW = Math.round(vidroAtual.u * areaVidroM2 * deltaTInv);
  const perdaInvernoLowEW = Math.round(vidroRefLowE.u * areaVidroM2 * deltaTInv);
  const reducaoPerdaInvernoPct =
    perdaInvernoAtualW > 0
      ? Math.round(((perdaInvernoAtualW - perdaInvernoLowEW) / perdaInvernoAtualW) * 100)
      : 0;

  const ganhoVeraoAtualW = Math.round(
    areaVidroM2 * (vidroAtual.fs * radiacaoPicoWm2 + vidroAtual.u * deltaTVer),
  );
  const ganhoVeraoLowEW = Math.round(
    areaVidroM2 * (vidroRefLowE.fs * radiacaoPicoWm2 + vidroRefLowE.u * deltaTVer),
  );
  const reducaoGanhoVeraoPct =
    ganhoVeraoAtualW > 0
      ? Math.round(((ganhoVeraoAtualW - ganhoVeraoLowEW) / ganhoVeraoAtualW) * 100)
      : 0;

  const tempSupVidroAtualC = Number((tempInternaInvernoC - 0.13 * vidroAtual.u * deltaTInv).toFixed(1));
  const tempSupVidroLowEC = Number((tempInternaInvernoC - 0.13 * vidroRefLowE.u * deltaTInv).toFixed(1));
  const vidroCondensaInverno = deltaTInv >= 6 && tempSupVidroAtualC <= pontoOrvalhoC;

  // 2. Qualidade do ar interno (CO₂ em 8h — Persily & de Jonge 2017 · NBR 17037:2023 · WELL v2)
  const geracaoLh = config.tipoComodo === "quarto" ? 12 : 18;
  const achAtual = ACH_POR_VENTILACAO[config.ventilacao];
  const ocup = Math.max(1, config.ocupantes);
  const co2FinalPpm = Math.round(
    co2NoTempo(8, {
      volumeM3,
      ach: achAtual,
      ocupantes: ocup,
      geracaoPorPessoaLh: geracaoLh,
    }),
  );

  // Vazão necessária para estabilizar exatamente na meta WELL v1 (800 ppm, com C_ext = 420 ppm)
  const deltaWellPpm =
    CONSTANTES_AR.faixasDidaticasCo2Ppm.valor.atencao - CONSTANTES_AR.co2ExternoPpm.valor;
  const vazaoRecomendadaM3h = Math.ceil((ocup * geracaoLh * 1000) / Math.max(100, deltaWellPpm));
  const achRecomendado = Number((vazaoRecomendadaM3h / volumeM3).toFixed(2));
  const limiarWell = CONSTANTES_AR.faixasDidaticasCo2Ppm.valor.atencao;
  const limiarNbr17037 = CONSTANTES_AR.faixasDidaticasCo2Ppm.valor.alerta;

  const statusCo2: "otimo" | "atencao" | "critico" =
    co2FinalPpm <= limiarWell ? "otimo" : co2FinalPpm <= limiarNbr17037 ? "atencao" : "critico";

  // 3. Iluminação Natural (BRE / Lynes usando obstrução real do DSM!) + Circadiana (WELL v2 L03)
  const obsGraus =
    typeof anguloObstrucaoDsmGraus === "number" && Number.isFinite(anguloObstrucaoDsmGraus)
      ? Math.max(0, Math.min(75, anguloObstrucaoDsmGraus))
      : 0;
  const anguloCeuUsado = Math.max(15, 90 - obsGraus);
  const refletancia = REFLETANCIA_POR_PALETA[config.paleta];

  const fldPct = fatorLuzDiaMedio({
    comprimentoM: comp,
    larguraM: larg,
    peDireitoM: pd,
    areaVidroM2,
    tvVidro: vidroAtual.tv,
    anguloCeuGraus: anguloCeuUsado,
    refletanciaMedia: refletancia,
  });
  const iluminanciaNaturalLux = Math.round(iluminanciaMedia(fldPct));

  const nivelNbr15575: "Superior" | "Intermediário" | "Mínimo" | "Abaixo do mínimo" =
    iluminanciaNaturalLux >= CONSTANTES_LUZ.faixasDidaticasLuzNaturalLux.valor.elevado
      ? "Superior"
      : iluminanciaNaturalLux >= CONSTANTES_LUZ.faixasDidaticasLuzNaturalLux.valor.intermediario
        ? "Intermediário"
        : iluminanciaNaturalLux >= CONSTANTES_LUZ.faixasDidaticasLuzNaturalLux.valor.basico
          ? "Mínimo"
          : "Abaixo do mínimo";

  const ofuscamento = avaliarOfuscamentoQualitativo({
    orientacao: orientChave,
    percentualVidro: config.percentualVidro,
    reducaoSolarBrise: 0,
    posicaoJanelas: "centro",
    tvVidro: vidroAtual.tv,
    horasSolDiretoMaxDia: horasSolMax,
  });

  // 3b. Cenários de Luz Natural para Projeto Luminotécnico (NBR 15215 · NBR 8995-1)
  const metaLuxNbr8995 =
    config.tipoComodo === "escritorio" ? 500 : config.tipoComodo === "sala" ? 200 : 150;
  const luxNublado = iluminanciaNaturalLux; // CIE Overcast Sky (10.000 lux × FLD)
  const complementoArtificialLux = Math.max(0, metaLuxNbr8995 - luxNublado);

  // Dia ensolarado (CIE Clear Sky): difusa ~15.000 lux × FLD + pico de sol direto perto da janela (110 lm/W)
  const luxCeuClaroDifuso = Math.round(fldPct * 150);
  const fatorPenetracaoJanela = 0.22; // estimativa conservadora a ~1,5 m da abertura
  const luxSolDiretoPico = temSolDiretoFachada
    ? Math.max(
        luxCeuClaroDifuso,
        Math.round((radiacaoPicoWm2 * 110 * vidroAtual.tv * fatorPenetracaoJanela) / 100) * 100,
      )
    : null;
  const alertaOfuscamentoDireto = Boolean(luxSolDiretoPico && luxSolDiretoPico >= 1000);

  // Média real da cidade: Autonomia de Luz Natural estimada (ALNE 300 lux · % das horas úteis diurnas)
  const zonaLetra = (zonaCodigo || "").toUpperCase().slice(-1);
  const fracCeuClaro =
    typeof chuvaAnualMm === "number" && Number.isFinite(chuvaAnualMm) && chuvaAnualMm > 0
      ? Math.max(0.42, Math.min(0.82, 0.82 - (chuvaAnualMm - 600) / 4200))
      : zonaLetra === "B"
        ? 0.74
        : 0.56;
  const autonomiaNublado = Math.min(1, luxNublado / 300);
  const autonomiaClaro = Math.min(1, (luxCeuClaroDifuso * 1.15) / 300);
  const autonomiaAlne300Pct = Math.round(
    Math.max(
      8,
      Math.min(95, (autonomiaNublado * (1 - fracCeuClaro) + autonomiaClaro * fracCeuClaro) * 100),
    ),
  );

  const cenariosLuzNatural = {
    metaLuxNbr8995,
    luxNublado,
    complementoArtificialLux,
    luxCeuClaroDifuso,
    luxSolDiretoPico,
    alertaOfuscamentoDireto,
    autonomiaAlne300Pct,
    fracCeuClaroPct: Math.round(fracCeuClaro * 100),
    estacaoInmetNome: estacaoInmetNome || null,
  };

  const ambienteNome =
    config.tipoComodo === "quarto"
      ? "Suíte / Dormitório"
      : config.tipoComodo === "escritorio"
        ? "Home Office / Studio"
        : "Sala / Living";

  const prescricaoCircadiana =
    config.tipoComodo === "escritorio"
      ? {
          diurna: `500 lux horizontais na mesa (NBR 8995-1 · UGR ≤ 19, Ra ≥ 90) + ≥ 250 melanopic EDI verticais (4.000–5.000K) das 09h às 15h.`,
          noturna: `Transição suave após 18h30 para 2.700K caso haja uso eventual à noite.`,
        }
      : config.tipoComodo === "quarto"
        ? {
            diurna: `Abertura total para luz natural matinal (≥ 250 m-EDI) ao acordar para ancorar o ritmo circadiano.`,
            noturna: `Cena quente 2.200–2.700K indireta e baixa (≤ 10 melanopic EDI na altura dos olhos) após 19h para preservar a melatonina.`,
          }
        : {
            diurna: `Integrar luz natural lateral (sem ofuscamento) com luz geral neutra (3.000–4.000K, Ra ≥ 90) durante o dia.`,
            noturna: `Dimerização automatizada para 2.400–2.700K ao entardecer com iluminação indireta de baixa intensidade.`,
          };

  // Resumo para P4 no Parecer Final
  const precisaErv = statusCo2 !== "otimo" && (deltaTInv >= 8 || config.ventilacao === "fechado");
  const resumoParecer: ResumoWellnessParecer = {
    ambienteNome,
    modoBase: config.modoBase,
    vidroAtualNome: vidroAtual.nome,
    reducaoPerdaInvernoPct,
    co2FinalPpm,
    vazaoRecomendadaM3h,
    iluminanciaNaturalLux,
    ofuscamentoNivel: ofuscamento.nivel,
    tituloAcao: `Conforto interno & Wellness em ${ambienteNome} (Vidro, QAI e Luz Circadiana)`,
    detalheAcao: `${
      config.tipoVidro !== "lowE"
        ? `Migrar de ${vidroAtual.nome.toLowerCase()} para duplo insulado Low-E reduz em ${
            deltaTInv >= 8
              ? `${reducaoPerdaInvernoPct}% a perda de inverno`
              : `${reducaoGanhoVeraoPct}% o ganho solar de pico`
          }. `
        : `Vidro Low-E especificado favorece alto desempenho termo-lumínico. `
    }${
      precisaErv
        ? `CO₂ estimado em ${co2FinalPpm.toLocaleString("pt-BR")} ppm (8h): prever renovação de ${vazaoRecomendadaM3h} m³/h (ERV silencioso + MERV 13) para operar ≤ 800 ppm (WELL v1). `
        : `Manter taxa de renovação ≥ ${vazaoRecomendadaM3h} m³/h para sustentar CO₂ ≤ 800 ppm (WELL v1). `
    }Luz natural estimada em ${iluminanciaNaturalLux} lux (${nivelNbr15575} · NBR 15575-1); integrar cena circadiana WELL v2 L03.`,
    normaAcao: "WELL v1 (CO₂) · WELL v2 (L03) · NBR 17037 · EN 410",
  };

  return {
    ambienteNome,
    areaPisoM2,
    volumeM3,
    areaVidroM2,
    tempProjInvernoC,
    tempProjVeraoC,
    fonteTemperaturas,
    deltaTInv,
    vidroAtual,
    vidroRefLowE,
    perdaInvernoAtualW,
    perdaInvernoLowEW,
    reducaoPerdaInvernoPct,
    ganhoVeraoAtualW,
    ganhoVeraoLowEW,
    reducaoGanhoVeraoPct,
    tempSupVidroAtualC,
    tempSupVidroLowEC,
    vidroCondensaInverno,
    pontoOrvalhoC,
    co2FinalPpm,
    statusCo2,
    limiarWell,
    limiarNbr17037,
    vazaoRecomendadaM3h,
    achRecomendado,
    geracaoLh,
    achAtual,
    anguloCeuUsado,
    usouObstrucaoDsm: obsGraus > 0,
    fldPct,
    iluminanciaNaturalLux,
    nivelNbr15575,
    ofuscamento,
    cenariosLuzNatural,
    prescricaoCircadiana,
    radiacaoPicoWm2,
    fonteIrradianciaPico,
    resumoParecer,
  };
}

export function PainelConfigWellnessInterno({
  ambientes,
  ambienteSelecionadoId,
  nomeAmbiente,
  config,
  onChange,
  onSelecionarAmbiente,
  onAdicionarAmbiente,
  onAlterarNome,
  onRemoverAmbiente,
  fachada,
  zonaCodigo,
  contextoLuz,
  pontoOrvalhoC,
  chuvaAnualMm,
  estacaoInmetNome,
  extremosClima,
  onAbrirLaudo,
}: {
  ambientes: AmbienteWellnessConfigurado[];
  ambienteSelecionadoId: string;
  nomeAmbiente: string;
  config: ConfigWellnessInterno;
  onChange: (novo: ConfigWellnessInterno) => void;
  onSelecionarAmbiente: (id: string) => void;
  onAdicionarAmbiente: () => void;
  onAlterarNome: (nome: string) => void;
  onRemoverAmbiente: () => void;
  fachada: string;
  zonaCodigo?: string;
  contextoLuz: ReturnType<typeof contextoLuzFachada>["diagnostico"];
  pontoOrvalhoC?: number;
  chuvaAnualMm?: number | null;
  estacaoInmetNome?: string | null;
  extremosClima?: ExtremosMediosClima | null;
  onAbrirLaudo?: () => void;
}) {
  const diagnostico = calcularDiagnosticoWellnessInterno({
    config,
    fachada,
    zonaCodigo,
    ...contextoLuz,
    pontoOrvalhoC,
    chuvaAnualMm,
    estacaoInmetNome,
    extremosClima,
  });
  const selecionarAmbiente = (tipo: AmbienteWellnessKey) => {
    const preset = TIPOS_COMODO[tipo];
    onChange({
      ...config,
      tipoComodo: tipo,
      comprimentoM: preset.comprimentoPadraoM,
      larguraM: preset.larguraPadraoM,
      peDireitoM: preset.peDireitoPadraoM,
      percentualVidro: preset.percentualVidroPadrao,
      ocupantes: preset.ocupantesPadrao,
    });
  };

  if (ambientes.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE4DF] bg-white p-5 shadow-2xs print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
              Módulo 2 · Opcional no Relatório A4
            </p>
            <h3 className="text-sm font-bold text-[#14261E]">
              Diagnóstico de Wellness &amp; Ambiente Interno
            </h3>
          </div>
          <button
            type="button"
            onClick={onAdicionarAmbiente}
            className="rounded-full border border-[#255841] bg-[#255841] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            + Adicionar cômodo
          </button>
        </div>
        <p className="mt-4 border-t border-[#E7EDE9] pt-4 text-xs text-[#52605B]">
          Nenhum cômodo cadastrado. Adicione um ambiente para configurar suas medidas e visualizar
          as estimativas.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4 shadow-2xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-[#EBF3EE] text-[#255841]">
            <SlidersHorizontal className="size-4" />
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
              Módulo 2 · Opcional no Relatório A4
            </p>
            <h3 className="text-sm font-bold text-[#14261E]">
              Diagnóstico de Wellness &amp; Ambiente Interno
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!config.ativo && !todasMedidasConfirmadas(config)}
            onClick={() => {
              if (config.ativo) {
                onAbrirLaudo?.();
              } else if (todasMedidasConfirmadas(config)) {
                onChange({ ...config, ativo: true, modoBase: "projeto" });
              }
            }}
            title={
              !config.ativo && !todasMedidasConfirmadas(config)
                ? "Confirme largura, profundidade, pé-direito e medidas da janela antes de adicionar ao Relatório A4."
                : undefined
            }
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              !config.ativo && !todasMedidasConfirmadas(config)
                ? "border-[#DCE4DF] bg-[#F3F5F4] text-[#7D8C86] cursor-not-allowed"
                : "border-[#255841] bg-[#255841] text-white cursor-pointer"
            }`}
          >
            {config.ativo ? "Ver no Relatório A4" : "Adicionar ao Relatório A4"}
          </button>
          {config.ativo && (
            <button
              type="button"
              onClick={() => onChange({ ...config, ativo: false })}
              className="rounded-full border border-[#A83246]/35 bg-[#FFF7F8] px-3 py-1.5 text-xs font-semibold text-[#882236] cursor-pointer"
            >
              Remover do relatório
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-[#E7EDE9] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#14261E]">Cômodos desta análise</p>
          <button
            type="button"
            onClick={onAdicionarAmbiente}
            className="rounded-full border border-[#255841]/35 bg-[#EBF3EE] px-3 py-1.5 text-xs font-bold text-[#255841] cursor-pointer hover:bg-[#DDEBE2]"
          >
            + Adicionar cômodo
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {ambientes.map((ambiente, index) => {
            const selecionado = ambiente.id === ambienteSelecionadoId;
            return (
              <button
                key={ambiente.id}
                type="button"
                onClick={() => onSelecionarAmbiente(ambiente.id)}
                className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  selecionado
                    ? "border-[#255841] bg-[#255841] text-white"
                    : "border-[#DCE4DF] bg-[#FAFBF9] text-[#18221F] hover:border-[#255841]/50"
                }`}
              >
                <span className="block text-xs font-bold">
                  {index + 1}. {ambiente.nome || `Cômodo ${index + 1}`}
                </span>
                <span
                  className={`mt-0.5 block text-[10px] ${
                    selecionado ? "text-white/75" : "text-[#52605B]"
                  }`}
                >
                  {ambiente.config.ativo ? "Incluído no Relatório A4" : "Somente na análise"}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block min-w-[220px] flex-1 space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Nome do cômodo selecionado</span>
            <input
              type="text"
              value={nomeAmbiente}
              onChange={(event) => onAlterarNome(event.target.value)}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 text-xs"
            />
          </label>
          <button
            type="button"
            onClick={onRemoverAmbiente}
            className="rounded-full border border-[#A83246]/35 bg-[#FFF7F8] px-3 py-1.5 text-xs font-semibold text-[#882236] cursor-pointer"
          >
            Excluir cômodo
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-[#E7EDE9] pt-4">
        {/* Origem das medidas (Transparência técnica) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#18221F]">
            <SlidersHorizontal className="size-3.5 text-[#255841]" />
            {todasMedidasConfirmadas(config)
              ? "Medidas reais confirmadas (pronto para o Relatório A4)"
              : "Simulação em tela com medidas padrão (confirme as 6 medidas para adicionar ao Relatório A4)"}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Ambiente prioritário</span>
            <select
              value={config.tipoComodo}
              onChange={(e) => selecionarAmbiente(e.target.value as AmbienteWellnessKey)}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 text-xs font-medium text-[#18221F]"
            >
              <option value="quarto">Suíte / Dormitório</option>
              <option value="escritorio">Home Office / Studio</option>
              <option value="sala">Sala / Living</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Vidro previsto (EN 410/673)</span>
            <select
              value={config.tipoVidro}
              onChange={(e) => onChange({ ...config, tipoVidro: e.target.value as TipoVidroKey })}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 text-xs font-medium text-[#18221F]"
            >
              {(Object.keys(VIDROS) as TipoVidroKey[]).map((k) => (
                <option key={k} value={k}>
                  {VIDROS[k].nome} (U={VIDROS[k].u})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Ventilação prevista</span>
            <select
              value={config.ventilacao}
              onChange={(e) =>
                onChange({ ...config, ventilacao: e.target.value as VentilacaoWellnessKey })
              }
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 text-xs font-medium text-[#18221F]"
            >
              <option value="fechado">Fechado / AC sem renovação (0,35 ACH)</option>
              <option value="cruzada">Ventilação natural cruzada (1,8 ACH)</option>
              <option value="erv">Renovação mecânica ERV (2,0 ACH)</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Paleta de interiores</span>
            <select
              value={config.paleta}
              onChange={(e) => onChange({ ...config, paleta: e.target.value as PaletaWellnessKey })}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 text-xs font-medium text-[#18221F]"
            >
              <option value="clara">Clara (refletância ~0,60)</option>
              <option value="media">Média (refletância ~0,50)</option>
              <option value="escura">Escura / Grafite (refletância ~0,35)</option>
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Larg. fachada (m)</span>
            <input
              type="number"
              min={2}
              max={20}
              step={0.1}
              value={config.larguraM}
              onChange={(e) => {
                const proxConf: ConfirmacaoMedidasComodo = {
                  larguraM: true,
                  comprimentoM: Boolean(config.confirmacaoMedidas?.comprimentoM),
                  peDireitoM: Boolean(config.confirmacaoMedidas?.peDireitoM),
                  larguraJanelaM: Boolean(config.confirmacaoMedidas?.larguraJanelaM),
                  peitorilM: Boolean(config.confirmacaoMedidas?.peitorilM),
                  topoJanelaM: Boolean(config.confirmacaoMedidas?.topoJanelaM),
                };
                const prox = {
                  ...config,
                  larguraM: Number(e.target.value) || 3,
                  confirmacaoMedidas: proxConf,
                };
                onChange({
                  ...prox,
                  modoBase: todasMedidasConfirmadas(prox) ? "projeto" : "referencia",
                });
              }}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Profundidade (m)</span>
            <input
              type="number"
              min={2}
              max={20}
              step={0.1}
              value={config.comprimentoM}
              onChange={(e) => {
                const proxConf: ConfirmacaoMedidasComodo = {
                  larguraM: Boolean(config.confirmacaoMedidas?.larguraM),
                  comprimentoM: true,
                  peDireitoM: Boolean(config.confirmacaoMedidas?.peDireitoM),
                  larguraJanelaM: Boolean(config.confirmacaoMedidas?.larguraJanelaM),
                  peitorilM: Boolean(config.confirmacaoMedidas?.peitorilM),
                  topoJanelaM: Boolean(config.confirmacaoMedidas?.topoJanelaM),
                };
                const prox = {
                  ...config,
                  comprimentoM: Number(e.target.value) || 3,
                  confirmacaoMedidas: proxConf,
                };
                onChange({
                  ...prox,
                  modoBase: todasMedidasConfirmadas(prox) ? "projeto" : "referencia",
                });
              }}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Pé-direito (m)</span>
            <input
              type="number"
              min={2.3}
              max={6}
              step={0.1}
              value={config.peDireitoM}
              onChange={(e) => {
                const proxConf: ConfirmacaoMedidasComodo = {
                  larguraM: Boolean(config.confirmacaoMedidas?.larguraM),
                  comprimentoM: Boolean(config.confirmacaoMedidas?.comprimentoM),
                  peDireitoM: true,
                  larguraJanelaM: Boolean(config.confirmacaoMedidas?.larguraJanelaM),
                  peitorilM: Boolean(config.confirmacaoMedidas?.peitorilM),
                  topoJanelaM: Boolean(config.confirmacaoMedidas?.topoJanelaM),
                };
                const prox = {
                  ...config,
                  peDireitoM: Number(e.target.value) || 2.8,
                  confirmacaoMedidas: proxConf,
                };
                onChange({
                  ...prox,
                  modoBase: todasMedidasConfirmadas(prox) ? "projeto" : "referencia",
                });
              }}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Ocupantes</span>
            <input
              type="number"
              min={1}
              max={12}
              step={1}
              value={config.ocupantes}
              onChange={(e) =>
                onChange({ ...config, ocupantes: Math.max(1, Number(e.target.value) || 1) })
              }
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 font-mono text-xs"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-4 pt-1">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Larg. janela (m)</span>
            <input
              type="number"
              min={0.4}
              max={12}
              step={0.05}
              value={config.larguraJanelaM ?? 1.5}
              onChange={(e) => {
                const largJ = Math.max(0.4, Number(e.target.value) || 1.5);
                const peit = config.peitorilM ?? 0.9;
                const topo = config.topoJanelaM ?? 2.1;
                const pctV = Math.round(
                  ((largJ * Math.max(0.3, topo - peit)) / Math.max(1, config.larguraM * config.peDireitoM)) * 100,
                );
                const proxConf: ConfirmacaoMedidasComodo = {
                  larguraM: Boolean(config.confirmacaoMedidas?.larguraM),
                  comprimentoM: Boolean(config.confirmacaoMedidas?.comprimentoM),
                  peDireitoM: Boolean(config.confirmacaoMedidas?.peDireitoM),
                  larguraJanelaM: true,
                  peitorilM: Boolean(config.confirmacaoMedidas?.peitorilM),
                  topoJanelaM: Boolean(config.confirmacaoMedidas?.topoJanelaM),
                };
                const prox = {
                  ...config,
                  larguraJanelaM: largJ,
                  percentualVidro: Math.max(5, Math.min(95, pctV)),
                  confirmacaoMedidas: proxConf,
                };
                onChange({
                  ...prox,
                  modoBase: todasMedidasConfirmadas(prox) ? "projeto" : "referencia",
                });
              }}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Peitoril (m)</span>
            <input
              type="number"
              min={0}
              max={2}
              step={0.05}
              value={config.peitorilM ?? 0.9}
              onChange={(e) => {
                const peit = Math.max(0, Number(e.target.value) || 0);
                const largJ = config.larguraJanelaM ?? 1.5;
                const topo = Math.max(peit + 0.3, config.topoJanelaM ?? 2.1);
                const pctV = Math.round(
                  ((largJ * (topo - peit)) / Math.max(1, config.larguraM * config.peDireitoM)) * 100,
                );
                const proxConf: ConfirmacaoMedidasComodo = {
                  larguraM: Boolean(config.confirmacaoMedidas?.larguraM),
                  comprimentoM: Boolean(config.confirmacaoMedidas?.comprimentoM),
                  peDireitoM: Boolean(config.confirmacaoMedidas?.peDireitoM),
                  larguraJanelaM: Boolean(config.confirmacaoMedidas?.larguraJanelaM),
                  peitorilM: true,
                  topoJanelaM: Boolean(config.confirmacaoMedidas?.topoJanelaM),
                };
                const prox = {
                  ...config,
                  peitorilM: peit,
                  topoJanelaM: topo,
                  percentualVidro: Math.max(5, Math.min(95, pctV)),
                  confirmacaoMedidas: proxConf,
                };
                onChange({
                  ...prox,
                  modoBase: todasMedidasConfirmadas(prox) ? "projeto" : "referencia",
                });
              }}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Topo janela (m)</span>
            <input
              type="number"
              min={0.8}
              max={5}
              step={0.05}
              value={config.topoJanelaM ?? 2.1}
              onChange={(e) => {
                const peit = config.peitorilM ?? 0.9;
                const topo = Math.max(peit + 0.3, Math.min(config.peDireitoM, Number(e.target.value) || 2.1));
                const largJ = config.larguraJanelaM ?? 1.5;
                const pctV = Math.round(
                  ((largJ * (topo - peit)) / Math.max(1, config.larguraM * config.peDireitoM)) * 100,
                );
                const proxConf: ConfirmacaoMedidasComodo = {
                  larguraM: Boolean(config.confirmacaoMedidas?.larguraM),
                  comprimentoM: Boolean(config.confirmacaoMedidas?.comprimentoM),
                  peDireitoM: Boolean(config.confirmacaoMedidas?.peDireitoM),
                  larguraJanelaM: Boolean(config.confirmacaoMedidas?.larguraJanelaM),
                  peitorilM: Boolean(config.confirmacaoMedidas?.peitorilM),
                  topoJanelaM: true,
                };
                const prox = {
                  ...config,
                  topoJanelaM: topo,
                  percentualVidro: Math.max(5, Math.min(95, pctV)),
                  confirmacaoMedidas: proxConf,
                };
                onChange({
                  ...prox,
                  modoBase: todasMedidasConfirmadas(prox) ? "projeto" : "referencia",
                });
              }}
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#52605B]">Posição na parede</span>
            <select
              value={config.posicaoJanela ?? "centro"}
              onChange={(e) =>
                onChange({
                  ...config,
                  posicaoJanela: e.target.value as PosicaoJanelaParede,
                })
              }
              className="w-full rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1.5 text-xs font-medium text-[#18221F]"
            >
              <option value="centro">Centro (padrão)</option>
              <option value="esquerda">Esquerda</option>
              <option value="direita">Direita</option>
            </select>
          </label>
        </div>
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] text-[#52605B]">
            Área de vidro calculada:{" "}
            <strong className="font-mono text-[#18221F]">
              {diagnostico.areaVidroM2.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²
            </strong>
          </p>
          <label className="flex items-start gap-2 rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-3 py-2 text-[11px] text-[#18221F] cursor-pointer">
            <input
              type="checkbox"
              checked={todasMedidasConfirmadas(config)}
              onChange={(e) => {
                const ok = e.target.checked;
                onChange({
                  ...config,
                  modoBase: ok ? "projeto" : "referencia",
                  ativo: ok ? config.ativo : false,
                  confirmacaoMedidas: {
                    larguraM: ok,
                    comprimentoM: ok,
                    peDireitoM: ok,
                    larguraJanelaM: ok,
                    peitorilM: ok,
                    topoJanelaM: ok,
                  },
                });
              }}
              className="mt-0.5 rounded border-[#255841] text-[#255841]"
            />
            <span>
              <strong>Confirmo que largura, profundidade, pé-direito e medidas da janela são reais</strong>{" "}
              (do imóvel ou projeto). Se não souber, deixe desmarcado: o relatório completo sai sem a seção do cômodo.
            </span>
          </label>
        </div>
      </div>

      <section className="mt-5 space-y-3 border-t border-[#E7EDE9] pt-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
              Medições estimadas do ambiente
            </p>
            <h4 className="text-sm font-bold text-[#14261E]">
              {nomeAmbiente || diagnostico.ambienteNome} · Fachada {fachada || "não informada"}
            </h4>
          </div>
          <span className="text-[10px] text-[#52605B]">
            {config.modoBase === "projeto"
              ? "Base: medidas informadas do projeto"
              : "Base: cômodo-tipo de referência"}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#DCE4DF] border-t-4 border-t-[#255841] bg-[#F7FAF8] p-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#255841]">
              Luz natural · NBR 15575-1
            </span>
            <strong className="mt-2 block font-mono text-2xl font-black text-[#18221F]">
              {diagnostico.iluminanciaNaturalLux.toLocaleString("pt-BR")} lux
            </strong>
            <p className="mt-1 text-xs text-[#52605B]">
              FLD {diagnostico.fldPct.toFixed(2).replace(".", ",")}% · {diagnostico.nivelNbr15575}
            </p>
            <p className="mt-2 border-t border-[#DCE4DF] pt-2 text-xs text-[#52605B]">
              Céu visível: {Math.round(diagnostico.anguloCeuUsado)}° · Ofuscamento:{" "}
              {diagnostico.ofuscamento.nivel}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] border-t-4 border-t-[#2E5A72] bg-[#F2F7FA] p-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#1E4458]">
              Qualidade do ar · WELL v2
            </span>
            <strong className="mt-2 block font-mono text-2xl font-black text-[#18221F]">
              {diagnostico.co2FinalPpm.toLocaleString("pt-BR")} ppm
            </strong>
            <p className="mt-1 text-xs text-[#52605B]">
              CO₂ estimado em 8h · {diagnostico.achAtual} ACH
            </p>
            <p className="mt-2 border-t border-[#DCE4DF] pt-2 text-xs text-[#52605B]">
              Renovação recomendada: {diagnostico.vazaoRecomendadaM3h} m³/h
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] border-t-4 border-t-[#C58B2B] bg-[#FCF8EF] p-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#7A5416]">
              Esquadria e vidro
            </span>
            <strong className="mt-2 block text-sm font-black text-[#18221F]">
              {diagnostico.vidroAtual.nome}
            </strong>
            <p className="mt-1 text-xs text-[#52605B]">
              U={diagnostico.vidroAtual.u} · FS={diagnostico.vidroAtual.fs} · Tv=
              {diagnostico.vidroAtual.tv}
            </p>
            <p className="mt-2 border-t border-[#E8DCC2] pt-2 text-xs text-[#52605B]">
              Área envidraçada: {diagnostico.areaVidroM2.toFixed(1).replace(".", ",")} m²
              {" · "}perda de inverno: {diagnostico.perdaInvernoAtualW} W
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] border-t-4 border-t-[#8B6AA8] bg-[#F8F5FA] p-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#63477D]">
              Dimensões do cômodo
            </span>
            <strong className="mt-2 block font-mono text-xl font-black text-[#18221F]">
              {diagnostico.areaPisoM2.toFixed(1).replace(".", ",")} m²
            </strong>
            <p className="mt-1 text-xs text-[#52605B]">
              Piso · {diagnostico.volumeM3.toFixed(1).replace(".", ",")} m³ de volume
            </p>
            <p className="mt-2 border-t border-[#E4D9EB] pt-2 text-xs text-[#52605B]">
              {config.comprimentoM.toLocaleString("pt-BR")} ×{" "}
              {config.larguraM.toLocaleString("pt-BR")} ×{" "}
              {config.peDireitoM.toLocaleString("pt-BR")} m · {config.ocupantes} ocupante(s)
            </p>
          </div>
        </div>
        {/* Cenários de Luz Natural para Projeto Luminotécnico (NBR 15215 / INI-C) */}
        <div className="rounded-2xl border border-[#DCE4DF] bg-[#FAFBF9] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                Cenários de Luz Natural · Base para Projeto Luminotécnico
              </p>
              <p className="text-xs text-[#52605B]">
                Quanto entra de luz natural em dia nublado, em dia ensolarado e na média real da cidade (NBR 15215 · INI-C).
              </p>
            </div>
            <span className="rounded-full bg-white border border-[#DCE4DF] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#255841]">
              Meta NBR 8995-1: {diagnostico.cenariosLuzNatural.metaLuxNbr8995} lux
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-[#DCE4DF] bg-white p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#18221F]">
                <Cloud className="size-3.5 text-[#52605B]" />
                Dia Nublado (Céu Encoberto)
              </p>
              <strong className="mt-1.5 block font-mono text-xl font-black text-[#14261E]">
                {diagnostico.cenariosLuzNatural.luxNublado.toLocaleString("pt-BR")} lux
              </strong>
              <p className="mt-1 text-[11px] leading-snug text-[#52605B]">
                {diagnostico.cenariosLuzNatural.complementoArtificialLux > 0
                  ? `Pior cenário: a luz artificial precisa entregar os ${diagnostico.cenariosLuzNatural.metaLuxNbr8995} lux completos (faltam ~${diagnostico.cenariosLuzNatural.complementoArtificialLux} lux).`
                  : `Mesmo em dias nublados, a luz natural já atinge a meta do ambiente (${diagnostico.cenariosLuzNatural.metaLuxNbr8995} lux).`}
              </p>
            </div>

            <div className="rounded-xl border border-[#E8DCC2] bg-[#FCF9F2] p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#7A5416]">
                <Sun className="size-3.5 text-[#C58B2B]" />
                Dia Ensolarado (Céu Claro)
              </p>
              <strong className="mt-1.5 block font-mono text-xl font-black text-[#14261E]">
                {diagnostico.cenariosLuzNatural.luxCeuClaroDifuso.toLocaleString("pt-BR")} lux
                <span className="ml-1 text-[11px] font-normal text-[#52605B]">difuso</span>
              </strong>
              <p className="mt-1 text-[11px] leading-snug text-[#52605B]">
                {diagnostico.cenariosLuzNatural.luxSolDiretoPico
                  ? "Quando o sol bate na mesa ou na tela, ofusca. Prever persiana ou brise."
                  : "Fachada sem sol direto prolongado: luz difusa suave e sem ofuscamento em telas."}
              </p>
            </div>

            <div className="rounded-xl border border-[#C8D9E2] bg-[#F2F7FA] p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E4458]">
                <Eye className="size-3.5 text-[#2E5A72]" />
                Autonomia Real (ALNE 300 lux)
              </p>
              <strong className="mt-1.5 block font-mono text-xl font-black text-[#1E4458]">
                ~{diagnostico.cenariosLuzNatural.autonomiaAlne300Pct}% do dia
              </strong>
              <p className="mt-1 text-[11px] leading-snug text-[#2A495A]">
                Horas úteis estimadas com ≥ 300 lux naturais sem acender lâmpadas
                {diagnostico.cenariosLuzNatural.estacaoInmetNome
                  ? ` (clima ${diagnostico.cenariosLuzNatural.estacaoInmetNome}).`
                  : "."}
              </p>
            </div>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-[#52605B]">
          Estimativas calculadas a partir das dimensões, percentual de vidro, tipo de vidro,
          ventilação e paleta configurados acima. Ao incluir no relatório, estas medições e
          recomendações também entram na página de Interior &amp; Wellness do PDF.
        </p>
      </section>
    </div>
  );
}

interface PaginaWellnessInternoProps {
  ambienteId: string;
  nomeAmbiente: string;
  config: ConfigWellnessInterno;
  fachada: string;
  zonaCodigo?: string;
  anguloObstrucaoDsmGraus?: number | null;
  pontoOrvalhoC?: number;
  chuvaAnualMm?: number | null;
  estacaoInmetNome?: string | null;
  extremosClima?: ExtremosMediosClima | null;
  paginaAtual: number;
  totalPaginas: number;
  marcaLaudo?: MarcaLaudoConfig;
  codigoLaudo: string;
}

export default function PaginaWellnessInterno(props: PaginaWellnessInternoProps) {
  const d = calcularDiagnosticoWellnessInterno({
    config: props.config,
    fachada: props.fachada,
    zonaCodigo: props.zonaCodigo,
    anguloObstrucaoDsmGraus: props.anguloObstrucaoDsmGraus,
    pontoOrvalhoC: props.pontoOrvalhoC,
    chuvaAnualMm: props.chuvaAnualMm,
    estacaoInmetNome: props.estacaoInmetNome,
    extremosClima: props.extremosClima,
  });

  const barraCo2Pct = Math.min(100, Math.round((d.co2FinalPpm / 2200) * 100));

  return (
    <div
      id={`pdf-page-wellness-${props.ambienteId}`}
      className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 pt-6 pb-5 flex flex-col justify-between"
    >
      <LaudoTopBar />

      <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 py-1">
        <LaudoPageHeader
          secao="WELLNESS & DESEMPENHO DO AMBIENTE INTERNO"
          titulo={`${props.nomeAmbiente} · Fachada ${props.fachada} (Zona ${props.zonaCodigo || "—"})`}
          paginaAtual={props.paginaAtual}
          totalPaginas={props.totalPaginas}
          marcaLaudo={props.marcaLaudo}
          codigoLaudo={props.codigoLaudo}
          compacto
        />

        {/* Selo de transparência das dimensões */}
        <div
          className={`rounded-lg border px-3 py-1.5 text-[8.2px] flex items-center justify-between gap-2 ${
            props.config.modoBase === "projeto"
              ? "border-[#3A7D5E]/35 bg-[#EBF3EE] text-[#14261E]"
              : "border-[#DFC99B] bg-[#FBF6EC] text-[#5C4114]"
          }`}
        >
          <span>
            <strong>
              {props.config.modoBase === "projeto"
                ? "Base: Dimensões informadas do projeto"
                : "Base: Cômodo-tipo de referência (estudo preliminar — confirmar com planta executiva)"}
            </strong>{" "}
            · {props.config.comprimentoM.toFixed(1).replace(".", ",")} ×{" "}
            {props.config.larguraM.toFixed(1).replace(".", ",")} ×{" "}
            {props.config.peDireitoM.toFixed(1).replace(".", ",")} m (
            {d.volumeM3.toFixed(1).replace(".", ",")} m³) ·{" "}
            {d.areaVidroM2.toFixed(1).replace(".", ",")} m² de vidro ({props.config.percentualVidro}
            %) · {props.config.ocupantes} ocupante(s).
          </span>
          <span className="shrink-0 font-mono text-[7.5px] font-bold uppercase">
            {d.usouObstrucaoDsm ? `DSM θ=${Math.round(d.anguloCeuUsado)}°` : "Céu θ=90°"}
          </span>
        </div>

        {/* BLOCO A — ENVOLTÓRIA ENVIDRAÇADA */}
        <section className="rounded-xl border border-[#DCE4DF] bg-[#FAFBF9] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[8.5px] font-mono font-bold uppercase tracking-[0.14em] text-[#255841] flex items-center gap-1.5">
              <Thermometer className="size-3" />
              1. Envoltória Envidraçada · Previsto vs. Low-E Seletivo (EN 410 / EN 673)
            </p>
            <span className="font-mono text-[7.5px] text-[#52605B]">
              T_inv {d.tempProjInvernoC.toFixed(1).replace(".", ",")} °C · T_ver{" "}
              {d.tempProjVeraoC.toFixed(1).replace(".", ",")} °C ({d.fonteTemperaturas})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-[8.3px]">
            <div className="rounded-lg border border-[#DCE4DF] bg-white p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#14261E]">Previsto: {d.vidroAtual.nome}</span>
                <span className="font-mono text-[7.5px] text-[#52605B]">
                  U={d.vidroAtual.u} · FS={d.vidroAtual.fs} · Tv={d.vidroAtual.tv}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded bg-[#FAFBF9] p-1.5">
                  <span className="block text-[7px] text-[#52605B]">Perda inverno</span>
                  <strong className="font-mono text-[9.5px] text-[#14261E]">
                    {d.perdaInvernoAtualW} W
                  </strong>
                </div>
                <div className="rounded bg-[#FAFBF9] p-1.5">
                  <span className="block text-[7px] text-[#52605B]">Pico verão</span>
                  <strong className="font-mono text-[9.5px] text-[#14261E]">
                    {d.ganhoVeraoAtualW} W
                  </strong>
                </div>
                <div className="rounded bg-[#FAFBF9] p-1.5">
                  <span className="block text-[7px] text-[#52605B]">Face int. vidro</span>
                  <strong
                    className={`font-mono text-[9.5px] ${
                      d.vidroCondensaInverno ? "text-[#A83246]" : "text-[#14261E]"
                    }`}
                  >
                    {d.tempSupVidroAtualC.toFixed(1).replace(".", ",")} °C
                  </strong>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#3A7D5E]/40 bg-[#EBF3EE]/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#14261E]">
                  Ref. Alto Padrão: Insulado Low-E SKN 165
                </span>
                <span className="font-mono text-[7.5px] text-[#255841]">
                  U={d.vidroRefLowE.u} · FS={d.vidroRefLowE.fs} · Tv={d.vidroRefLowE.tv}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded bg-white/80 p-1.5">
                  <span className="block text-[7px] text-[#52605B]">Perda inverno</span>
                  <strong className="font-mono text-[9.5px] text-[#255841]">
                    {d.perdaInvernoLowEW} W (−{d.reducaoPerdaInvernoPct}%)
                  </strong>
                </div>
                <div className="rounded bg-white/80 p-1.5">
                  <span className="block text-[7px] text-[#52605B]">Pico verão</span>
                  <strong className="font-mono text-[9.5px] text-[#255841]">
                    {d.ganhoVeraoLowEW} W (−{d.reducaoGanhoVeraoPct}%)
                  </strong>
                </div>
                <div className="rounded bg-white/80 p-1.5">
                  <span className="block text-[7px] text-[#52605B]">Face int. vidro</span>
                  <strong className="font-mono text-[9.5px] text-[#255841]">
                    {d.tempSupVidroLowEC.toFixed(1).replace(".", ",")} °C
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[8px] leading-snug text-[#52605B]">
            {d.vidroCondensaInverno
              ? `Alerta higrotérmico no vidro: a face interna estimada (${d.tempSupVidroAtualC.toFixed(1).replace(".", ",")} °C) cai abaixo do ponto de orvalho (${d.pontoOrvalhoC.toFixed(1).replace(".", ",")} °C) em noites de projeto, gerando condensação (“suor”) e desconforto radiante. Vidro duplo insulado elimina o fenômeno.`
              : `No verão, o ganho de pico pela abertura (${d.ganhoVeraoAtualW} W) pode ser reduzido em ${d.reducaoGanhoVeraoPct}% com vidro Low-E seletivo combinado a proteção solar externa (brise/beiral).`}
          </p>
        </section>

        {/* BLOCO B — QUALIDADE DO AR INTERNO (CO₂) */}
        <section className="rounded-xl border border-[#DCE4DF] bg-[#FAFBF9] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[8.5px] font-mono font-bold uppercase tracking-[0.14em] text-[#255841] flex items-center gap-1.5">
              <Wind className="size-3" />
              2. Qualidade do Ar Interno · CO₂ &amp; Renovação (ABNT NBR 17037:2023 · WELL v2)
            </p>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[7.5px] font-bold ${
                d.statusCo2 === "otimo"
                  ? "bg-[#EBF3EE] text-[#255841]"
                  : d.statusCo2 === "atencao"
                    ? "bg-[#FBF6EC] text-[#8A6728]"
                    : "bg-[#FDF2F4] text-[#882236]"
              }`}
            >
              {d.statusCo2 === "otimo"
                ? "CONFORME WELL v1 (≤ 800 ppm)"
                : d.statusCo2 === "atencao"
                  ? "DENTRO NBR 17037 · ACIMA WELL"
                  : "ACIMA NBR 17037 (Δ > 700 ppm)"}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[8.3px]">
            <div className="rounded-lg border border-[#DCE4DF] bg-white p-2">
              <span className="block text-[7.3px] text-[#52605B]">
                CO₂ estimado após 8h ({d.achAtual} ACH)
              </span>
              <strong
                className={`font-mono text-sm font-bold ${
                  d.statusCo2 === "otimo"
                    ? "text-[#255841]"
                    : d.statusCo2 === "atencao"
                      ? "text-[#8A6728]"
                      : "text-[#A83246]"
                }`}
              >
                {d.co2FinalPpm.toLocaleString("pt-BR")} ppm
              </strong>
              <div className="mt-1 h-1.5 w-full rounded-full bg-[#E6ECE8] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    d.statusCo2 === "otimo"
                      ? "bg-[#255841]"
                      : d.statusCo2 === "atencao"
                        ? "bg-[#C58B2B]"
                        : "bg-[#A83246]"
                  }`}
                  style={{ width: `${barraCo2Pct}%` }}
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#3A7D5E]/35 bg-[#EBF3EE]/70 p-2">
              <span className="block text-[7.3px] text-[#255841]">
                Vazão recomendada (meta WELL 800 ppm)
              </span>
              <strong className="font-mono text-sm font-bold text-[#14261E]">
                {d.vazaoRecomendadaM3h} m³/h
              </strong>
              <span className="block font-mono text-[7.2px] text-[#52605B]">
                ≈ {d.achRecomendado.toFixed(2).replace(".", ",")} ACH · G={d.geracaoLh} L/h/p
              </span>
            </div>

            <div className="rounded-lg border border-[#DCE4DF] bg-white p-2 text-[7.8px] leading-snug text-[#52605B]">
              <strong className="text-[#14261E] block mb-0.5">Prescrição prática:</strong>
              {d.deltaTInv >= 8 || props.config.ventilacao === "fechado"
                ? `Prever ERV entálpico silencioso (< 25 dBA) com filtragem MERV 13 / F7 para renovar ${d.vazaoRecomendadaM3h} m³/h sem perda térmica.`
                : `Garantir aberturas de ventilação cruzada efetiva ou renovação dedicada de ${d.vazaoRecomendadaM3h} m³/h durante uso prolongado.`}
            </div>
          </div>
        </section>

        {/* BLOCO C — LUZ NATURAL & CIRCADIANA */}
        <section className="rounded-xl border border-[#DCE4DF] bg-[#FAFBF9] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[8.5px] font-mono font-bold uppercase tracking-[0.14em] text-[#255841] flex items-center gap-1.5">
              <Eye className="size-3" />
              3. Iluminação Natural (NBR 15215 / 15575) &amp; Ritmo Circadiano (WELL v2 L03)
            </p>
            <span className="font-mono text-[7.5px] font-semibold text-[#255841]">
              FLD {d.fldPct.toFixed(2).replace(".", ",")}% · NBR 15575: {d.nivelNbr15575} · Ofuscamento: {d.ofuscamento.nivel}
            </span>
          </div>

          {/* 3 Cenários de Luz Natural: Nublado · Ensolarado · Autonomia Real */}
          <div className="grid grid-cols-3 gap-2 text-[8px]">
            <div className="rounded-lg border border-[#DCE4DF] bg-white p-2">
              <span className="block text-[7.1px] font-semibold text-[#52605B]">
                Dia Nublado (10 klux · CIE Overcast)
              </span>
              <strong className="font-mono text-[13px] font-bold text-[#14261E]">
                {d.cenariosLuzNatural.luxNublado.toLocaleString("pt-BR")} lux
              </strong>
              <span className="mt-0.5 block text-[7.1px] leading-snug text-[#52605B]">
                {d.cenariosLuzNatural.complementoArtificialLux > 0
                  ? `Meta ${d.cenariosLuzNatural.metaLuxNbr8995} lux: prever luz artificial completa.`
                  : `Atende a meta (${d.cenariosLuzNatural.metaLuxNbr8995} lux) mesmo nublado.`}
              </span>
            </div>

            <div className="rounded-lg border border-[#E8DCC2] bg-[#FCF9F2] p-2">
              <span className="block text-[7.1px] font-semibold text-[#7A5416]">
                Dia Ensolarado (Céu Claro + Sol Direto)
              </span>
              <strong className="font-mono text-[13px] font-bold text-[#14261E]">
                {d.cenariosLuzNatural.luxCeuClaroDifuso.toLocaleString("pt-BR")} lux
                <span className="ml-1 font-sans text-[7px] font-normal text-[#52605B]">difuso</span>
              </strong>
              <span className="mt-0.5 block text-[7.1px] leading-snug text-[#5E4822]">
                {d.cenariosLuzNatural.luxSolDiretoPico
                  ? "Quando o sol bate na mesa ou na tela, ofusca. Prever persiana ou brise."
                  : "Sem sol direto prolongado · luz difusa confortável."}
              </span>
            </div>

            <div className="rounded-lg border border-[#C8D9E2] bg-[#F2F7FA] p-2">
              <span className="block text-[7.1px] font-semibold text-[#1E4458]">
                Autonomia Natural (ALNE 300 lux)
              </span>
              <strong className="font-mono text-[13px] font-bold text-[#1E4458]">
                ~{d.cenariosLuzNatural.autonomiaAlne300Pct}% do dia
              </strong>
              <span className="mt-0.5 block text-[7.1px] leading-snug text-[#2A495A]">
                {d.usouObstrucaoDsm
                  ? `Horas úteis ≥ 300 lx · céu DSM θ = ${Math.round(d.anguloCeuUsado)}°.`
                  : "Horas úteis estimadas ≥ 300 lx sem lâmpadas."}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[8.2px]">
            <div className="rounded-lg border border-[#C8D9E2] bg-[#F2F7FA] p-2">
              <p className="font-semibold text-[#1E4458] flex items-center gap-1 text-[7.8px]">
                <Sun className="size-3 text-[#2E5A72]" />
                Cena Diurna (WELL v2 L03)
              </p>
              <p className="mt-0.5 text-[7.5px] leading-snug text-[#2A495A]">
                {d.prescricaoCircadiana.diurna}
              </p>
            </div>

            <div className="rounded-lg border border-[#E3D2AE] bg-[#FBF7EE] p-2">
              <p className="font-semibold text-[#5C4114] flex items-center gap-1 text-[7.8px]">
                <Moon className="size-3 text-[#8A6728]" />
                Cena Noturna (Melatonina)
              </p>
              <p className="mt-0.5 text-[7.5px] leading-snug text-[#5E4822]">
                {d.prescricaoCircadiana.noturna}
              </p>
            </div>
          </div>

          <p className="text-[7.4px] leading-snug text-[#52605B] flex items-start gap-1.5">
            <CheckCircle2 className="size-3 shrink-0 mt-0.5 text-[#255841]" />
            <span>
              <strong>Nota metodológica:</strong> cálculos baseados em EN 410/673, balanço de massa
              CO₂ (ABNT NBR 17037:2023), BRE/Lynes (1979) para céu encoberto (CIE Overcast · NBR
              15215), estimativa solar direta (INI-C / IES LM-83) e série INMET local.
            </span>
          </p>
        </section>
      </div>

      <LaudoPageFooter
        notaEsquerda="Módulo 2 · Wellness & Ambiente Interno (EN 410/673 · NBR 17037 · NBR 15575 · WELL v2)"
        marcaLaudo={props.marcaLaudo}
        codigoLaudo={props.codigoLaudo}
      />
    </div>
  );
}

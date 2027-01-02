import { createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy, useEffect, useState } from "react";
import { ArrowLeft, Award, CheckCircle2, Images, TrendingDown } from "lucide-react";
import { TARIFA_KWH_RS } from "@/data/estudoLiving";
import { fatorInicioDaManha } from "@/utils/nascerDoSolMarco";
import { formatarMoeda } from "@/utils/calculosBioclimaticos";
import {
  TIPOS_COMODO,
  VIDROS,
  type CorTintaKey,
  type EnvoltoriaKey,
  type OrientacaoKey,
  type PosicaoJanelaKey,
  type TipoComodoKey,
  type TipoVidroKey,
} from "@/data/wellness";
import CenaBioclimatica from "@/components/CenaBioclimatica";
import GaleriaCasosReais from "@/components/educativo/GaleriaCasosReais";
import EstudioIluminacaoVisual from "@/components/educativo/EstudioIluminacaoVisual";
import FisicaCondensacaoLab from "@/components/educativo/fisica/FisicaCondensacaoLab";
import FisicaInerciaLab from "@/components/educativo/fisica/FisicaInerciaLab";
import FisicaEspectroVidroLab from "@/components/educativo/fisica/FisicaEspectroVidroLab";
import FisicaVentilacaoLab from "@/components/educativo/fisica/FisicaVentilacaoLab";
import FisicaAcusticaLab from "@/components/educativo/fisica/FisicaAcusticaLab";
import type { CasoEducativoId, DestinoPonteLab } from "@/data/casosEducativo";
import PlantaDemoEducativo, {
  type AmbienteDemo,
  type ResultadoAmbienteDemo,
} from "@/components/PlantaDemoEducativo";

const TrilhaWellness = lazy(() => import("@/components/wellness/TrilhaWellness"));

const FATOR_CARGA_PADRAO = 0.5;

/** Pico de sol na parede em céu limpo, valores arredondados para março (pvlib, Porto Alegre e São Paulo). */
const ORIENTACOES: Record<
  OrientacaoKey,
  {
    nome: string;
    irradianciaReferenciaWm2: number;
    horaPico: number;
    anguloSolarRelativo: string;
    dicaPratica: string;
  }
> = {
  N: {
    nome: "Norte",
    irradianciaReferenciaWm2: 550,
    horaPico: 12,
    anguloSolarRelativo: "Sol alto no céu ao longo do dia (Hemisfério Sul)",
    dicaPratica: "Um beiral simples acima da janela já bloqueia grande parte do sol do meio-dia.",
  },
  L: {
    nome: "Leste",
    irradianciaReferenciaWm2: 680,
    horaPico: 8,
    anguloSolarRelativo: "Sol tão forte quanto o do Oeste, mas pela manhã, com o ar externo mais ameno",
    dicaPratica: "Recebe de manhã o mesmo sol que o Oeste recebe à tarde, mas com o ar da rua ainda fresco — boa face para quartos.",
  },
  O: {
    nome: "Oeste",
    irradianciaReferenciaWm2: 680,
    horaPico: 16,
    anguloSolarRelativo: "Sol baixo e forte da tarde somado ao ar externo no pico de calor",
    dicaPratica:
      "É a fachada mais crítica no verão: pede proteção solar externa (brise, toldo ou vegetação).",
  },
  S: {
    nome: "Sul",
    irradianciaReferenciaWm2: 220,
    horaPico: 12,
    anguloSolarRelativo: "Predomínio de luz difusa e quase sem sol direto",
    dicaPratica:
      "Esquenta pouco no verão, mas no inverno fica mais fria e exige atenção à umidade e mofo.",
  },
};

function temperaturaArNaHora(hora: number, tMinC: number, tMaxC: number) {
  const horaNormalizada = ((hora % 24) + 24) % 24;
  const faseDeAquecimento = horaNormalizada >= 5 && horaNormalizada < 15;
  const fracaoDoCiclo = faseDeAquecimento
    ? (horaNormalizada - 5) / 10
    : horaNormalizada >= 15
      ? (horaNormalizada - 15) / 14
      : (horaNormalizada + 24 - 15) / 14;
  const progresso = faseDeAquecimento
    ? (1 - Math.cos(Math.PI * fracaoDoCiclo)) / 2
    : (1 + Math.cos(Math.PI * fracaoDoCiclo)) / 2;

  return tMinC + (tMaxC - tMinC) * progresso;
}

const ENVOLTORIAS: Record<
  EnvoltoriaKey,
  {
    nome: string;
    espessuraLabel: string;
    detalhe: string;
    explicacaoPratica: string;
    transmitancia: string;
    u: number;
  }
> = {
  concreto: {
    nome: "Concreto maciço rebocado (15 cm)",
    espessuraLabel: "15 cm total",
    detalhe: "Concreto de 10 cm + 2,5 cm de argamassa em cada face, sem isolamento",
    explicacaoPratica: "Deixa o calor passar muito rápido — como uma parede fina sem barreira.",
    transmitancia: "U = 3,70 W/(m²·K)",
    u: 3.7,
  },
  ceramica: {
    nome: "Bloco cerâmico + reboco (19 cm)",
    espessuraLabel: "19 cm total",
    detalhe: "Bloco cerâmico furado de 14 cm + 2,5 cm de argamassa em cada face",
    explicacaoPratica: "Os furos de ar no tijolo barram cerca de metade do calor frente ao concreto.",
    transmitancia: "U = 1,73 W/(m²·K)",
    u: 1.73,
  },
  termica: {
    nome: "Bloco + isolante (24,5 cm)",
    espessuraLabel: "24,5 cm total",
    detalhe:
      "O mesmo bloco rebocado + 5 cm de EPS por fora, com acabamento fino (sistema SATE)",
    explicacaoPratica: "Age como uma caixa térmica: passa quase 7× menos calor que no concreto.",
    transmitancia: "U = 0,55 W/(m²·K)",
    u: 0.55,
  },
};

const CORES_TINTA: Record<
  CorTintaKey,
  {
    nome: string;
    alpha: number;
    hex: string;
    explicacaoPratica: string;
  }
> = {
  branca: {
    nome: "Branco Neve",
    alpha: 0.2,
    hex: "#E2E8F0",
    explicacaoPratica: "Reflete 80% do sol (como camiseta branca ao meio-dia).",
  },
  terracota: {
    nome: "Terracota Natural",
    alpha: 0.55,
    hex: "#C26D4A",
    explicacaoPratica: "Absorve 55% do sol — aquecimento intermediário.",
  },
  grafite: {
    nome: "Grafite Escuro",
    alpha: 0.85,
    hex: "#334155",
    explicacaoPratica: "Absorve 85% do sol (como camiseta preta no sol forte).",
  },
};

type ParametrosSimulacao = {
  corTinta: CorTintaKey;
  comprimentoM: number;
  larguraM: number;
  larguraFachadaM: number;
  peDireitoM: number;
  uParede: number;
  temperaturaExternaC: number;
  irradianciaVerticalWm2: number;
  areaVidroInformadaM2: number;
  uVidro: number;
  fatorSolarVidro: number;
  reducaoSolarBrise: number;
  renovacoesArHora: number;
  ocupantes: number;
  ganhosInternosWm2: number;
  setpointC: number;
  horasOperacaoDia: number;
  cop: number;
  fatorCarga: number;
};

function calcularSimulacao({
  corTinta,
  comprimentoM,
  larguraM,
  larguraFachadaM,
  peDireitoM,
  uParede,
  temperaturaExternaC,
  irradianciaVerticalWm2,
  areaVidroInformadaM2,
  uVidro,
  fatorSolarVidro,
  reducaoSolarBrise,
  renovacoesArHora,
  ocupantes,
  ganhosInternosWm2,
  setpointC,
  horasOperacaoDia,
  cop,
  fatorCarga,
}: ParametrosSimulacao) {
  const cor = CORES_TINTA[corTinta];
  const hExt = 25;
  const areaPisoM2 = comprimentoM * larguraM;
  const volumeM3 = areaPisoM2 * peDireitoM;
  const areaFachadaM2 = larguraFachadaM * peDireitoM;
  const areaVidroM2 = Math.max(0, Math.min(areaFachadaM2 * 0.85, areaVidroInformadaM2));
  const areaOpacaM2 = Math.max(0, areaFachadaM2 - areaVidroM2);

  const diferencaTemperaturaC = Math.max(0, temperaturaExternaC - setpointC);
  const elevacaoSolArC = (cor.alpha * irradianciaVerticalWm2) / hExt;
  const temperaturaSolArC = temperaturaExternaC + elevacaoSolArC;
  const deltaTSolArEfetivo = Math.max(0, temperaturaSolArC - setpointC);

  const cargaConducaoParedeW = uParede * areaOpacaM2 * diferencaTemperaturaC;
  const cargaTotalParedeSolArW = uParede * areaOpacaM2 * deltaTSolArEfetivo;
  const reducaoSolarParede = reducaoSolarBrise * 0.5;
  const ganhoSolarParedeW =
    Math.max(0, cargaTotalParedeSolArW - cargaConducaoParedeW) * (1 - reducaoSolarParede / 100);

  const cargaVidroConducaoW = uVidro * areaVidroM2 * diferencaTemperaturaC;
  const ganhoSolarVidroW =
    areaVidroM2 * irradianciaVerticalWm2 * fatorSolarVidro * (1 - reducaoSolarBrise / 100);

  const fatorCalorVolumetricoAr = 1200 / 3600;
  const cargaRenovacaoArW =
    fatorCalorVolumetricoAr * renovacoesArHora * volumeM3 * diferencaTemperaturaC;

  const cargaOcupantesW = ocupantes * 75;
  const cargaEquipamentosIluminacaoW = areaPisoM2 * ganhosInternosWm2;
  const cargaInternaW = cargaOcupantesW + cargaEquipamentosIluminacaoW;

  const cargaSensibleTotalW =
    cargaConducaoParedeW +
    ganhoSolarParedeW +
    cargaVidroConducaoW +
    ganhoSolarVidroW +
    cargaRenovacaoArW +
    cargaInternaW;

  const densidadeCargaWm2 = areaPisoM2 > 0 ? cargaSensibleTotalW / areaPisoM2 : 0;
  const capacidadeTermicaBtuH = cargaSensibleTotalW * 3.41214;
  const consumoMensalEstimadoKwh =
    (cargaSensibleTotalW / 1000 / cop) * horasOperacaoDia * 30 * fatorCarga;

  return {
    areaPisoM2,
    volumeM3,
    areaFachadaM2,
    areaVidroM2,
    areaOpacaM2,
    temperaturaSolArC,
    cargaConducaoParedeW,
    ganhoSolarParedeW,
    cargaVidroConducaoW,
    ganhoSolarVidroW,
    cargaRenovacaoArW,
    cargaInternaW,
    cargaSensibleTotalW,
    densidadeCargaWm2,
    capacidadeTermicaBtuH,
    consumoMensalEstimadoKwh,
  };
}

function NumberControl({
  label,
  value,
  min,
  max,
  step,
  unit,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between gap-3 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="shrink-0 text-[10px] text-muted-foreground">{unit}</span>
      </span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => {
          const input = event.currentTarget;
          if (input.value !== "" && input.validity.valid) {
            onChange(input.valueAsNumber);
          }
        }}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm tabular-nums text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        aria-label={label}
      />
      {hint && <span className="block text-[10px] leading-snug text-muted-foreground">{hint}</span>}
    </label>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   LISTA LIMPA DE ORIENTAÇÕES PRÁTICAS + MODAL EM 2 COLUNAS (ZERO POLUIÇÃO)
═══════════════════════════════════════════════════════════════════════════ */

type GuiaPraticoItem = {
  id: string;
  selo: string;
  botaoCurto: string;
  titulo: string;
  resumo: string;
  passos: { titulo: string; detalhe: string }[];
  dicaOuro: string;
};

function ListaOrientacoesPraticas({
  tituloSecao,
  itens,
}: {
  tituloSecao: string;
  itens: GuiaPraticoItem[];
}) {
  const [ativoId, setAtivoId] = useState<string | null>(null);
  const itemAtivo = itens.find((item) => item.id === ativoId) ?? null;

  useEffect(() => {
    if (!ativoId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAtivoId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ativoId]);

  const colsClass = itens.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3";

  return (
    <>
      <div className="mx-auto w-full max-w-5xl border-t border-[#DCE2DD] pt-6 print:hidden">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-display text-lg font-medium text-[#18221F]">{tituloSecao}</h4>
          <span className="font-mono text-xs text-[#55635D]">
            {itens.length} guias práticos
          </span>
        </div>

        <div className={`grid gap-3 ${colsClass}`}>
          {itens.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAtivoId(item.id)}
              className="group flex w-full flex-col justify-between rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] px-4 py-3.5 text-left transition-colors hover:border-[#255841] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] cursor-pointer"
            >
              <div className="min-w-0">
                <span className="block font-mono text-[11px] font-medium text-[#C86D51]">
                  {item.selo}
                </span>
                <span className="mt-1 block text-sm font-medium leading-snug text-[#18221F] group-hover:text-[#255841]">
                  {item.botaoCurto}
                </span>
              </div>
              <span className="mt-3 text-xs font-semibold text-[#255841]">Ler guia</span>
            </button>
          ))}
        </div>
      </div>

      {/* Modal em 2 colunas (desktop) / empilhado (mobile) — zero scroll horizontal */}
      {itemAtivo && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#18221F]/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`guia-titulo-${itemAtivo.id}`}
          onClick={() => setAtivoId(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-[#DCE2DD] bg-white shadow-2xl sm:rounded-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#DCE2DD] bg-[#F5F6F2] px-4 py-3 sm:px-6">
              <span className="font-mono text-xs font-medium text-[#255841]">
                Guia prático — {itemAtivo.selo}
              </span>
              <button
                type="button"
                onClick={() => setAtivoId(null)}
                className="rounded-lg border border-[#DCE2DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#55635D] transition-colors hover:border-[#255841] hover:text-[#18221F] cursor-pointer"
                aria-label="Fechar guia"
              >
                Fechar
              </button>
            </div>

            <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[220px_1fr] md:overflow-hidden">
              <aside className="border-b border-[#DCE2DD] bg-[#F5F6F2]/70 p-3 md:overflow-y-auto md:border-r md:border-b-0">
                <p className="mb-2 px-1.5 text-xs font-semibold text-[#55635D]">
                  Tópicos deste tema
                </p>
                <div className="grid grid-cols-1 gap-1">
                  {itens.map((tab) => {
                    const ativa = tab.id === itemAtivo.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAtivoId(tab.id)}
                        className={`rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                          ativa
                            ? "bg-[#255841] text-white"
                            : "text-[#18221F]/85 hover:bg-[#EFECE4] hover:text-[#18221F]"
                        }`}
                      >
                        <span
                          className={`block font-mono text-[10.5px] ${
                            ativa ? "text-[#DCECE2]" : "text-[#55635D]"
                          }`}
                        >
                          {tab.selo}
                        </span>
                        <span className="mt-0.5 block text-xs font-medium leading-snug">
                          {tab.botaoCurto}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              <div className="space-y-4 p-4 sm:p-6 md:overflow-y-auto">
                <div>
                  <h4
                    id={`guia-titulo-${itemAtivo.id}`}
                    className="text-display text-xl font-medium leading-snug text-[#18221F]"
                  >
                    {itemAtivo.titulo}
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#55635D]">
                    {itemAtivo.resumo}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {itemAtivo.passos.map((passo, index) => (
                    <div
                      key={passo.titulo}
                      className="rounded-xl border border-border bg-background/60 p-3.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-primary/12 font-mono text-[10px] font-bold text-primary">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-foreground">
                            {passo.titulo}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {passo.detalhe}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-xs leading-relaxed text-foreground">
                  <span className="mb-1 block font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-primary">
                    Síntese prática
                  </span>
                  {itemAtivo.dicaOuro}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="hidden print:grid print:grid-cols-2 print:gap-2">
        {itens.map((item) => (
          <div key={item.id} className="rounded-xl border border-border p-2.5 text-[10px]">
            <p className="font-bold">{item.titulo}</p>
            <p className="mt-1">{item.resumo}</p>
          </div>
        ))}
      </div>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   CENAS ANIMADAS INTERATIVAS — FÍSICA DESCOMPLICADA
═══════════════════════════════════════════════════════════════════════════ */

const GUIAS_MOFO: GuiaPraticoItem[] = [
  {
    id: "mofo-desumidificador",
    selo: "Solução p/ parede suando",
    botaoCurto: "Desumidificador resolve a parede suando?",
    titulo: "Sim! Como o desumidificador elétrico faz a parede parar de 'suar'",
    resumo:
      "Em semanas frias e chuvosas (muito comuns no Sul do Brasil), abrir a janela seca pouco: o ar de fora também está quase saturado, ainda mais se a casa não é aquecida. O desumidificador elétrico ataca diretamente a umidade do ar interno e derruba o ponto de orvalho.",
    passos: [
      {
        titulo: "A física simples por trás (abaixa o ponto de orvalho)",
        detalhe:
          "Num quarto a 21 °C com 75% de umidade, o vapor vira água em qualquer parede abaixo de 16 °C. Ao ligar o desumidificador e baixar a umidade para 50%, o ponto de orvalho cai para ~10 °C — a parede de 14 °C para de suar na hora, mesmo sem obra!",
      },
      {
        titulo: "Desumidificador elétrico vs. potinho descartável",
        detalhe:
          "Os potinhos de mercado (cloreto de cálcio) servem apenas para espaços minúsculos e fechados como dentro de uma gaveta ou sapateira. Para secar um quarto inteiro e evitar mofo nas paredes, é preciso um desumidificador elétrico (com compressor ou dessecante) de 10 a 20 litros/dia.",
      },
      {
        titulo: "Modo 'Dry' do ar-condicionado também ajuda",
        detalhe:
          "Se você já tem ar-condicionado split no quarto, a função 'Dry' (desumidificar) retira bastante umidade em dias chuvosos — só cuide para não deixar o quarto gelado demais no inverno.",
      },
      {
        titulo: "Meta ideal de umidade: entre 45% e 55%",
        detalhe:
          "Regule o desumidificador para desligar perto de 50% de umidade relativa. Assim você evita mofo e ácaros sem ressecar a garganta e os olhos.",
      },
    ],
    dicaOuro:
      "Em regiões úmidas e chuvosas no inverno, o desumidificador elétrico é a solução sem obra mais eficaz contra parede 'suando' — retire água do ar antes que ela condense na parede fria.",
  },
  {
    id: "mofo-sem-obra",
    selo: "Hábitos sem obra",
    botaoCurto: "Não posso fazer obra. O que faço?",
    titulo: "Como frear o mofo hoje mesmo sem reforma",
    resumo:
      "Mesmo sem mexer na parede, você corta o mofo atacando o excesso de vapor no ar e os cantos abafados onde o ar não circula.",
    passos: [
      {
        titulo: "Afaste guarda-roupas e camas 5 cm da parede externa",
        detalhe:
          "Quando o móvel fica colado na parede fria, cria-se uma câmara gelada e sem vento. Só desencostar 5 cm já muda o microclima daquele canto.",
      },
      {
        titulo: "Regra dos 15 minutos em dias secos (após banho ou acordar)",
        detalhe:
          "Um banho quente joga cerca de 1 litro de vapor no ar. Em dias sem chuva, abrir janelas opostas por 10 a 15 minutos troca o ar úmido sem esfriar a casa inteira.",
      },
      {
        titulo: "Não seque roupas em quarto fechado",
        detalhe:
          "Uma máquina de roupas secando no varal interno libera de 2 a 3 litros de água direto no ar. Se estiver chovendo, use um desumidificador elétrico junto ao varal.",
      },
      {
        titulo: "Limpeza certa (evite só pintar por cima)",
        detalhe:
          "Tinta antimofo sozinha não segura parede molhada. Limpe os focos com pano úmido e vinagre branco ou água sanitária diluída (com janela aberta) e mantenha a umidade controlada.",
      },
    ],
    dicaOuro:
      "Mofo precisa de 3 fatores juntos: parede fria + umidade alta + ar parado. Controlando a umidade (ventilação em dia seco ou desumidificador na chuva) e afastando móveis, ele para de voltar.",
  },
  {
    id: "mofo-isolar-sem-quebrar",
    selo: "Reforma seca",
    botaoCurto: "Isolar sem quebrar a parede",
    titulo: "Como aquecer a parede fria sem demolir nada",
    resumo:
      "Você não precisa quebrar tijolo nem mexer na fachada do prédio: basta aplicar uma camada isolante fina pelo lado de dentro para que o vapor não encoste no concreto gelado.",
    passos: [
      {
        titulo: "Placas de EPS (isopor técnico) ou XPS coladas por dentro",
        detalhe:
          "Placas rígidas de 2 a 4 cm são coladas diretamente sobre a parede existente com argamassa própria, tela e acabamento. O quarto perde só ~4 cm e a parede deixa de suar.",
      },
      {
        titulo: "Parede seca (drywall fino + lã de PET)",
        detalhe:
          "Estrutura fina rente à parede fria, preenchida com lã de PET reciclada (não solta pó nem coça) e fechada com placa de gesso acartonado.",
      },
      {
        titulo: "Revestimento de cortiça natural",
        detalhe:
          "Material isolante cheio de microbolhas de ar. Em paredes frias sem infiltração de chuva, deixa a superfície bem mais morna ao toque.",
      },
    ],
    dicaOuro:
      "Antes de isolar, confirme se a umidade vem do ar interno (condensação) e não de vazamento ou infiltração externa — infiltração exige impermeabilização primeiro.",
  },
  {
    id: "mofo-exemplos",
    selo: "No dia a dia",
    botaoCurto: "Outros exemplos do mesmo efeito",
    titulo: "Onde mais você vê o ponto de orvalho acontecer",
    resumo:
      "Ponto de orvalho é a temperatura em que o vapor invisível do ar não consegue mais ficar gasoso e vira gotículas de água.",
    passos: [
      {
        titulo: "Copo de bebida gelada na mesa",
        detalhe:
          "O líquido não vazou. O vapor quente da cozinha encostou no vidro frio e virou água na casca externa.",
      },
      {
        titulo: "Espelho do banheiro embaçando no banho",
        detalhe:
          "O espelho está mais frio que o vapor do chuveiro e fica coberto de microgotículas em segundos — o mesmo que acontece devagar na parede fria.",
      },
      {
        titulo: "Para-brisa do carro embaçando na chuva",
        detalhe:
          "O vidro esfria com a chuva e a umidade da respiração condensa nele. Quando você liga o ar-condicionado do carro (que desumidifica o ar), o vidro limpa na hora.",
      },
    ],
    dicaOuro:
      "Gotículas nos vidros das janelas pela manhã no inverno são aviso direto de que a umidade interna está alta — hora de ventilar ou ligar o desumidificador.",
  },
];

const GUIAS_PAREDE: GuiaPraticoItem[] = [
  {
    id: "parede-o-que-e-isolante",
    selo: "Sem jargão",
    botaoCurto: "O que é isolante térmico na prática?",
    titulo: "O que realmente é um isolante térmico na construção",
    resumo:
      "O segredo do isolamento não é peso — é prender ar parado em milhares de microbolhas, igual a uma caixa térmica na praia.",
    passos: [
      {
        titulo: "EPS (isopor técnico para obra)",
        detalhe:
          "Leve, acessível e com aditivo antichamas. Pode ser colado sobre a parede existente e receber reboco ou gesso.",
      },
      {
        titulo: "Lã de PET (feita de garrafas recicladas)",
        detalhe:
          "Muito usada em reformas internas com drywall: não solta poeira, não causa coceira e ainda melhora o isolamento acústico.",
      },
      {
        titulo: "Lã de rocha / lã de vidro e cortiça",
        detalhe:
          "A lã de rocha entrega ótimo conforto térmico e acústico; a cortiça natural pode ficar até aparente como revestimento decorativo.",
      },
    ],
    dicaOuro:
      "Concreto é pesado mas conduz calor rápido. Apenas 5 cm de isolante leve seguram mais calor que 25 cm de concreto maciço.",
  },
  {
    id: "parede-fora-ou-dentro",
    selo: "Casa vs. Prédio",
    botaoCurto: "Preciso quebrar? Por fora ou por dentro?",
    titulo: "Por fora ou por dentro: como isolar sem demolir",
    resumo:
      "Não precisa quebrar tijolo. O lado da instalação depende se você pode alterar a fachada (casa) ou apenas o interior (apartamento).",
    passos: [
      {
        titulo: "Pelo lado de fora (ideal para casas e obra nova)",
        detalhe:
          "Barra o sol antes de aquecer a alvenaria, evita acúmulo de calor para a noite e não reduz área interna.",
      },
      {
        titulo: "Pelo lado de dentro (ideal para apartamentos)",
        detalhe:
          "Aplica-se placa isolante colada ou drywall fino (4–5 cm) com lã de PET direto sobre a parede atual — reforma seca, rápida e sem alterar a fachada.",
      },
      {
        titulo: "Por qual parede começar?",
        detalhe:
          "Priorize a parede Oeste (sol da tarde) ou a laje do último andar — são os pontos que mais irradiam calor à noite.",
      },
    ],
    dicaOuro:
      "Perder 5 cm numa parede de 4 metros custa apenas 0,2 m² de piso e transforma o conforto térmico na hora de dormir.",
  },
  {
    id: "parede-sem-obra",
    selo: "Sem reforma",
    botaoCurto: "Não posso fazer obra nenhuma!",
    titulo: "Atalhos físicos para aliviar a parede quente sem obra",
    resumo:
      "Em imóveis alugados ou sem orçamento para reforma, três ações simples já trazem alívio real:",
    passos: [
      {
        titulo: "Pintar a face externa de branco (se tiver acesso)",
        detalhe:
          "Uma parede grafite ao sol chega a 56 °C; pintada de branco fica perto de 38 °C — cerca de 18 °C a menos na casca externa.",
      },
      {
        titulo: "Fazer sombra antes do sol tocar o tijolo",
        detalhe:
          "Vasos altos, trepadeiras em treliça ou toldo na face Oeste impedem a parede de acumular calor para a noite.",
      },
      {
        titulo: "Barreira inteligente pelo lado de dentro",
        detalhe:
          "Estante cheia de livros ou painel ripado na parede que pega sol forte funcionam como camada extra de atraso térmico.",
      },
    ],
    dicaOuro:
      "Assim que o ar externo refrescar à noite (após 20h), abra duas janelas opostas para lavar o calor acumulado das paredes.",
  },
];

const GUIAS_VIDRO: GuiaPraticoItem[] = [
  {
    id: "vidro-apartamento",
    selo: "Sem alterar fachada",
    botaoCurto: "Moro em prédio e não posso pôr brise",
    titulo: "Como reduzir o efeito estufa em apartamentos ou aluguel",
    resumo:
      "Quando o condomínio não permite instalar toldo ou brise externo, combine duas barreiras internas para devolver o máximo de radiação antes de virar calor.",
    passos: [
      {
        titulo: "Película térmica de controle solar (nanocerâmica)",
        detalhe:
          "Películas nanocerâmicas claras barram grande parte do infravermelho (calor) mantendo a visão da rua e sem mudar a cor da fachada.",
      },
      {
        titulo: "Cortina ou persiana com face externa branca",
        detalhe:
          "Cortina escura absorve o sol e vira um aquecedor atrás do vidro. Face branca voltada para a rua reflete parte da radiação de volta.",
      },
      {
        titulo: "Feche a cortina antes do sol bater",
        detalhe:
          "Em janelas Oeste, feche por volta das 13h antes que piso e móveis aqueçam, e reabra quando o sol baixar.",
      },
    ],
    dicaOuro:
      "Teste rápido: num dia de sol, ponha a mão entre o vidro e uma cortina escura — você sente imediatamente o bolsão de ar quente preso ali.",
  },
  {
    id: "vidro-sombrinha",
    selo: "Analogia",
    botaoCurto: "Sombrinha vs. Óculos escuros",
    titulo: "Por que barrar o sol fora funciona muito melhor que cortina",
    resumo:
      "A luz solar atravessa o vidro comum facilmente. Ao aquecer sofá ou cortina, vira calor em ondas longas que o vidro dificulta sair.",
    passos: [
      {
        titulo: "Cortina interna = Óculos escuros no sol",
        detalhe:
          "Alivia o incômodo nos olhos, mas o calor já entrou no ambiente e sobe aquecendo o ar da sala inteira.",
      },
      {
        titulo: "Brise, beiral ou toldo externo = Sombrinha",
        detalhe:
          "Intercepta o raio solar fora do vidro — o calor se dissipa no ar aberto com o vento sem entrar em casa.",
      },
      {
        titulo: "Luz natural preservada",
        detalhe:
          "Brises bem angulados bloqueiam o sol direto (calor e ofuscamento) deixando a claridade difusa do céu entrar.",
      },
    ],
    dicaOuro:
      "No sol direto da tarde, 1 m² de janela comum deixa entrar tanto calor do sol quanto cerca de 7 m² de parede de concreto escura ou 22 m² de bloco cerâmico terracota.",
  },
  {
    id: "vidro-fator-solar",
    selo: "Guia de compra",
    botaoCurto: "O que olhar ao comprar vidro (FS)?",
    titulo: "Como escolher o vidro certo na obra ou reforma",
    resumo:
      "Espessura em milímetros quase não muda o calor solar. Olhe estes dois números na especificação:",
    passos: [
      {
        titulo: "Fator Solar (FS) — quanto menor, mais fresco",
        detalhe:
          "Vidro comum incolor tem FS = 0,85 (85% do calor do sol entra). Vidros de controle solar vão de 0,28 a 0,64, conforme o produto: peça a ficha técnica. O simulador usa um de 0,43.",
      },
      {
        titulo: "Transmissão Luminosa (TL) — quanto maior, mais claro",
        detalhe:
          "Um vidro duplo Low-E combina FS baixo (0,29 a 0,37) com TL alta (0,60 a 0,70): entra luz natural com cerca de um terço do calor do sol.",
      },
      {
        titulo: "Vidro duplo (insulado)",
        detalhe:
          "Duas chapas com câmara de ar selada reduzem trocas de calor por condução e melhoram muito o isolamento acústico.",
      },
    ],
    dicaOuro:
      "Com orçamento enxuto, priorize sombreamento externo ou vidro de controle solar nas faces Oeste e Norte.",
  },
];

/* ── Metadados dos 5 laboratórios da Trilha Física Descomplicada ── */
type TemaFisicaId = "mofo" | "parede" | "estufa" | "ventilacao" | "acustica";

const TEMAS_FISICA: Array<{
  id: TemaFisicaId;
  numero: string;
  etiqueta: string;
  titulo: string;
  resumoCard: string;
  headline: string;
  intro: string;
  imagemThumb: string;
}> = [
  {
    id: "mofo",
    numero: "01",
    etiqueta: "Condensação · ISO 13788",
    titulo: "Mofo & Ponto de Orvalho",
    resumoCard: "Simule frio externo, umidade e isolamento na fórmula de Magnus ao vivo.",
    headline: 'A parede não precisa ter vazamento para mofar — ela "sua" igual a um copo gelado.',
    intro:
      "Ajuste a temperatura externa, a umidade do quarto e o tipo de parede para ver o ponto de orvalho e as gotículas reagirem em tempo real.",
    imagemThumb: "/images/educativo/suite-mofo-base.webp",
  },
  {
    id: "parede",
    numero: "02",
    etiqueta: "Inércia · NBR 15220",
    titulo: "Parede quente à noite",
    resumoCard: "Relógio 24h mostrando a onda de calor viajando pela parede até as 22h.",
    headline: "Por que o quarto continua abafado às 22h se lá fora já esfriou?",
    intro:
      "Deslize o relógio do dia e mude a cor da fachada para visualizar o atraso térmico entre concreto, bloco cerâmico e parede isolada.",
    imagemThumb: "/images/educativo/suite-noite-base.webp",
  },
  {
    id: "estufa",
    numero: "03",
    etiqueta: "Espectro · EN 410",
    titulo: "Os 3 raios do sol no vidro",
    resumoCard: "Separe UV, Luz Visível e Infravermelho para ter sala clara e fresca.",
    headline: "Como um vidro transparente consegue deixar a luz entrar e barrar o calor?",
    intro:
      "Compare vidro incolor, cortina interna, vidro espectro-seletivo e brise externo vendo o que acontece separadamente com UV, luz visível e infravermelho.",
    imagemThumb: "/images/educativo/living-oeste-solucao.webp",
  },
  {
    id: "ventilacao",
    numero: "04",
    etiqueta: "Aerodinâmica · ASHRAE 55",
    titulo: "Ventilação cruzada & chaminé",
    resumoCard: "Por que abrir 1 janela só quase não refresca — pressão, sucção e ar quente.",
    headline: "Por que o quarto continua abafado mesmo com a janela totalmente aberta?",
    intro:
      "Teste janela unilateral, ventilação cruzada e efeito chaminé alterando a brisa externa e a diferença térmica.",
    imagemThumb: "/images/educativo/office-ar-luz-solucao.webp",
  },
  {
    id: "acustica",
    numero: "05",
    etiqueta: "Acústica · NBR 10152",
    titulo: "Acústica real & frestas",
    resumoCard: "Como uma fresta de 2 mm joga fora um vidro acústico caro — e a escala dB.",
    headline: "Por que o barulho da rua continua entrando mesmo com vidro grosso?",
    intro:
      "Compare vidro comum, laminado acústico e vidro duplo — e teste o impacto imediato de uma fresta de apenas 2 mm na esquadria.",
    imagemThumb: "/images/educativo/suite-mofo-solucao.webp",
  },
];

type MissaoId = "quarto-oeste" | "sala-panoramica" | "reforma-sem-obra";

const MISSOES_EDUCATIVAS: Array<{
  id: MissaoId;
  numero: string;
  titulo: string;
  objetivo: string;
  regra: string;
  dica: string;
}> = [
  {
    id: "quarto-oeste",
    numero: "01",
    titulo: "Quarto Oeste fervendo (16h)",
    objetivo: "Reduza a carga térmica em pelo menos 45% frente ao cenário inicial.",
    regra: "Manter pelo menos 30% de vidro na fachada.",
    dica: "Combine cor clara, isolamento ou proteção solar externa (vidro seletivo + brise).",
  },
  {
    id: "sala-panoramica",
    numero: "02",
    titulo: "Sala panorâmica envidraçada",
    objetivo: "Traga a carga por área para 85 W/m² ou menos.",
    regra: "Manter pelo menos 40% de vidro na fachada.",
    dica: "Em fachadas Oeste com muito vidro, Fator Solar baixo e brise externo derrubam o pico.",
  },
  {
    id: "reforma-sem-obra",
    numero: "03",
    titulo: "Reforma sem obra na parede",
    objetivo: "Reduza pelo menos 35% da carga térmica inicial.",
    regra: "Manter a parede em Concreto maciço rebocado (15 cm).",
    dica: "Sem quebrar alvenaria: pintura externa branca + vidro de controle solar + brise.",
  },
];

/* ── Componente Principal: Simulador Mobile-First + Física Progressiva + Wellness ── */
const TRILHAS_EDUCATIVO_VALIDAS = [
  "inicio",
  "iluminacao",
  "simulador",
  "fisica",
  "wellness",
] as const;
type TrilhaEducativoId = (typeof TRILHAS_EDUCATIVO_VALIDAS)[number];

/** Para onde cada laboratório leva: só destinos que tratam do mesmo assunto. */
const PRATICA_FISICA: Record<
  TemaFisicaId,
  { caso?: CasoEducativoId; botaoSimulador?: string; texto: string }
> = {
  mofo: { caso: "suite-mofo", texto: "Veja o impacto em um estudo de caso fotográfico." },
  parede: {
    caso: "suite-noite",
    botaoSimulador: "Testar no simulador",
    texto: "Veja o impacto em um estudo de caso fotográfico ou teste no simulador de cômodo.",
  },
  estufa: {
    caso: "living-oeste",
    botaoSimulador: "Testar no simulador",
    texto: "Veja o impacto em um estudo de caso fotográfico ou teste no simulador de cômodo.",
  },
  ventilacao: {
    caso: "office-ar-luz",
    botaoSimulador: "Testar no simulador de ar",
    texto: "Veja o impacto em um estudo de caso fotográfico ou teste no simulador de ar.",
  },
  acustica: {
    botaoSimulador: "Ver na planta",
    texto: "Na planta do apartamento, escolha “Acústica” em “Mostrar na planta”.",
  },
};

const TEMAS_FISICA_VALIDOS: TemaFisicaId[] = [
  "mofo",
  "parede",
  "estufa",
  "ventilacao",
  "acustica",
];

const CASOS_EDUCATIVO_VALIDOS: CasoEducativoId[] = [
  "living-oeste",
  "suite-mofo",
  "suite-noite",
  "office-ar-luz",
];

function LaboratorioInterativo() {
  const search = Route.useSearch();
  const trilhaInicial: TrilhaEducativoId =
    search.caso && !search.trilha
      ? "inicio"
      : (search.trilha ?? (search.fisica ? "fisica" : "inicio"));
  const fenomenoInicial: TemaFisicaId | null =
    search.fisica ?? (trilhaInicial === "fisica" ? "mofo" : null);
  const casoInicial: CasoEducativoId = search.caso ?? "living-oeste";

  const [hora, setHora] = useState(16);
  const [modoPainel, setModoPainel] = useState<"planta" | "comodo">("planta");
  const [trilhaAtiva, setTrilhaAtiva] = useState<TrilhaEducativoId>(trilhaInicial);
  const [fenomenoAtivo, setFenomenoAtivo] = useState<TemaFisicaId | null>(fenomenoInicial);
  const [explorados, setExplorados] = useState<string[]>(() =>
    fenomenoInicial ? [fenomenoInicial] : trilhaInicial !== "inicio" ? [trilhaInicial] : [],
  );
  const [casoRealAtivo, setCasoRealAtivo] = useState<CasoEducativoId>(casoInicial);
  const [casosVisitados, setCasosVisitados] = useState<CasoEducativoId[]>(() =>
    casoInicial === "living-oeste" ? ["living-oeste"] : ["living-oeste", casoInicial],
  );
  const [missaoAtiva, setMissaoAtiva] = useState<MissaoId | null>(null);
  const [missoesConcluidas, setMissoesConcluidas] = useState<MissaoId[]>([]);
  const [historicoInterno, setHistoricoInterno] = useState<
    Array<{
      destino: "inicio" | "iluminacao" | "planta" | "comodo" | "fisica" | "wellness";
      fenomeno?: TemaFisicaId | null;
      label: string;
    }>
  >([]);

  const rotuloDestino = (
    dest: "inicio" | "iluminacao" | "planta" | "comodo" | "fisica" | "wellness",
    fen?: TemaFisicaId | null,
  ) => {
    if (dest === "inicio") return "Estudos de Caso";
    if (dest === "iluminacao") return "Iluminação";
    if (dest === "planta") return "Planta 2D/3D";
    if (dest === "comodo") return "Simulador de Cômodo";
    if (dest === "wellness") return "Wellness";
    if (fen) {
      const tema = TEMAS_FISICA.find((t) => t.id === fen);
      return tema ? `Física (${tema.titulo})` : "Física (5 Labs)";
    }
    return "Física (5 Labs)";
  };

  const registrarOrigemAtual = (
    proximoDestino: "inicio" | "iluminacao" | "planta" | "comodo" | "fisica" | "wellness",
  ) => {
    const atual: "inicio" | "iluminacao" | "planta" | "comodo" | "fisica" | "wellness" =
      trilhaAtiva === "inicio"
        ? "inicio"
        : trilhaAtiva === "simulador"
          ? modoPainel
          : trilhaAtiva;
    if (atual === proximoDestino) return;
    setHistoricoInterno((prev) => [
      ...prev.slice(-8),
      { destino: atual, fenomeno: fenomenoAtivo, label: rotuloDestino(atual, fenomenoAtivo) },
    ]);
  };

  const marcarExplorado = (chave: string) => {
    setExplorados((prev) => (prev.includes(chave) ? prev : [...prev, chave]));
  };

  const selecionarCasoReal = (id: CasoEducativoId, irParaGaleria = false) => {
    setCasoRealAtivo(id);
    setCasosVisitados((prev) => (prev.includes(id) ? prev : [...prev, id]));
    if (irParaGaleria) {
      registrarOrigemAtual("inicio");
      setTrilhaAtiva("inicio");
      setFenomenoAtivo(null);
      window.setTimeout(() => {
        document.getElementById("casos-reais")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 60);
    }
  };

  const abrirLabDoCaso = (destino: DestinoPonteLab) => {
    if (destino === "missao-sala") {
      iniciarMissao("sala-panoramica");
      return;
    }
    if (destino === "fisica-mofo") {
      registrarOrigemAtual("fisica");
      setTrilhaAtiva("fisica");
      setFenomenoAtivo("mofo");
      marcarExplorado("mofo");
      return;
    }
    if (destino === "fisica-parede") {
      registrarOrigemAtual("fisica");
      setTrilhaAtiva("fisica");
      setFenomenoAtivo("parede");
      marcarExplorado("parede");
      return;
    }
    abrirDestino("wellness");
  };

  const abrirDestino = (
    destino: "inicio" | "iluminacao" | "planta" | "comodo" | "fisica" | "wellness",
    opcoes?: { registrarHistorico?: boolean; fenomeno?: TemaFisicaId | null },
  ) => {
    if (opcoes?.registrarHistorico !== false) {
      registrarOrigemAtual(destino);
    }
    if (destino === "inicio") {
      setTrilhaAtiva("inicio");
      setFenomenoAtivo(null);
      return;
    }
    if (destino === "iluminacao") {
      setTrilhaAtiva("iluminacao");
      marcarExplorado("iluminacao");
      return;
    }
    if (destino === "planta") {
      setTrilhaAtiva("simulador");
      setModoPainel("planta");
      marcarExplorado("planta");
      return;
    }
    if (destino === "comodo") {
      setTrilhaAtiva("simulador");
      setModoPainel("comodo");
      marcarExplorado("comodo");
      return;
    }
    if (destino === "fisica") {
      setTrilhaAtiva("fisica");
      if (opcoes?.fenomeno !== undefined) {
        setFenomenoAtivo(opcoes.fenomeno);
        if (opcoes.fenomeno) marcarExplorado(opcoes.fenomeno);
        return;
      }
      setFenomenoAtivo((atual) => {
        const alvo = atual ?? "mofo";
        marcarExplorado(alvo);
        return alvo;
      });
      return;
    }
    setTrilhaAtiva("wellness");
    marcarExplorado("wellness");
  };

  const voltarInterno = () => {
    const ultimo = historicoInterno[historicoInterno.length - 1];
    if (ultimo) {
      setHistoricoInterno((prev) => prev.slice(0, -1));
      abrirDestino(ultimo.destino, {
        registrarHistorico: false,
        fenomeno: ultimo.fenomeno,
      });
    } else {
      abrirDestino("inicio", { registrarHistorico: false });
    }
    document.getElementById("laboratorio-3d")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  useEffect(() => {
    if (!search.trilha && !search.fisica && !search.caso) return;
    const proxTrilha: TrilhaEducativoId =
      search.caso && !search.trilha
        ? "inicio"
        : (search.trilha ?? (search.fisica ? "fisica" : "inicio"));
    setTrilhaAtiva(proxTrilha);
    if (search.caso) {
      setCasoRealAtivo(search.caso);
      setCasosVisitados((prev) => (prev.includes(search.caso!) ? prev : [...prev, search.caso!]));
    }
    if (proxTrilha === "fisica") {
      const alvo = search.fisica ?? "mofo";
      setFenomenoAtivo(alvo);
      marcarExplorado(alvo);
    } else if (proxTrilha !== "inicio") {
      marcarExplorado(proxTrilha);
    }
    if (search.caso && proxTrilha === "inicio") {
      window.setTimeout(() => {
        document.getElementById("palco-caso-ativo")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 90);
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [search.trilha, search.fisica, search.caso]);

  useEffect(() => {
    if (window.location.hash !== "#laboratorio-3d") return;
    setTrilhaAtiva("simulador");
    const timer = window.setTimeout(() => {
      document.getElementById("laboratorio-3d")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);

  const [abaAjusteAtiva, setAbaAjusteAtiva] = useState<
    "dimensoes" | "envoltoria" | "hvac" | "memoria"
  >("dimensoes");

  const [tipoComodo, setTipoComodo] = useState<TipoComodoKey>("sala");
  const [orientacao, setOrientacao] = useState<OrientacaoKey>("O");
  const [modoSimulador, setModoSimulador] = useState<"simples" | "especialista">("simples");
  const [condicaoClimatica, setCondicaoClimatica] = useState<"amena" | "quente">("quente");
  const [percentualVidroSimples, setPercentualVidroSimples] = useState(
    TIPOS_COMODO.sala.percentualVidroPadrao,
  );
  const [tipoVidro, setTipoVidro] = useState<TipoVidroKey>("comum");
  const [posicaoJanelas, setPosicaoJanelas] = useState<PosicaoJanelaKey>(
    TIPOS_COMODO.sala.posicaoJanelasPadrao,
  );
  const [envoltoria, setEnvoltoria] = useState<EnvoltoriaKey>("concreto");
  const [corTinta, setCorTinta] = useState<CorTintaKey>("grafite");
  const [comprimentoM, setComprimentoM] = useState(TIPOS_COMODO.sala.comprimentoPadraoM);
  const [larguraM, setLarguraM] = useState(TIPOS_COMODO.sala.larguraPadraoM);
  const [ladoFachada, setLadoFachada] = useState<"comprimento" | "largura">("largura");
  const [peDireitoM, setPeDireitoM] = useState(TIPOS_COMODO.sala.peDireitoPadraoM);
  const [uParede, setUParede] = useState(3.7);
  const [temperaturaExternaC, setTemperaturaExternaC] = useState(33);
  const [irradianciaVerticalWm2, setIrradianciaVerticalWm2] = useState(
    ORIENTACOES.O.irradianciaReferenciaWm2,
  );
  const [areaVidroInformadaM2, setAreaVidroInformadaM2] = useState(5.0);
  const [uVidro, setUVidro] = useState<number>(VIDROS.comum.u);
  const [fatorSolarVidro, setFatorSolarVidro] = useState<number>(VIDROS.comum.fs);
  const [reducaoSolarBrise, setReducaoSolarBrise] = useState(0);
  const [renovacoesArHora, setRenovacoesArHora] = useState(TIPOS_COMODO.sala.renovacoesArPadraoAch);
  const [ocupantes, setOcupantes] = useState(TIPOS_COMODO.sala.ocupantesPadrao);
  const [ganhosInternosWm2, setGanhosInternosWm2] = useState(
    TIPOS_COMODO.sala.ganhosInternosPadraoWm2,
  );
  const [setpointC, setSetpointC] = useState(24);
  const [horasOperacaoDia, setHorasOperacaoDia] = useState(TIPOS_COMODO.sala.horasOperacaoPadrao);
  const [cop, setCop] = useState(3.2);
  const [fatorCarga, setFatorCarga] = useState(FATOR_CARGA_PADRAO);
  const [cenarioBase, setCenarioBase] = useState<{
    cargaW: number;
    btuH: number;
    energiaKwh: number;
    descricao: string;
  } | null>(null);

  function irradianciaNaHora(horaAtual: number, o: OrientacaoKey, fator = 1) {
    if (horaAtual < 6 || horaAtual > 18) return 0;
    const { irradianciaReferenciaWm2: ref, horaPico } = ORIENTACOES[o];
    return (
      ref *
      fator *
      fatorInicioDaManha(horaAtual) *
      Math.exp(-(((horaAtual - horaPico) / 3) ** 2))
    );
  }

  function selecionarTipoComodo(novoTipo: TipoComodoKey) {
    const preset = TIPOS_COMODO[novoTipo];
    setTipoComodo(novoTipo);
    setComprimentoM(preset.comprimentoPadraoM);
    setLarguraM(preset.larguraPadraoM);
    setPeDireitoM(preset.peDireitoPadraoM);
    setPercentualVidroSimples(preset.percentualVidroPadrao);
    setPosicaoJanelas(preset.posicaoJanelasPadrao);
    setOcupantes(preset.ocupantesPadrao);
    setGanhosInternosWm2(preset.ganhosInternosPadraoWm2);
    setRenovacoesArHora(preset.renovacoesArPadraoAch);
    setHorasOperacaoDia(preset.horasOperacaoPadrao);

    const novaLarguraFachada =
      ladoFachada === "largura" ? preset.larguraPadraoM : preset.comprimentoPadraoM;
    const novaAreaFachada = novaLarguraFachada * preset.peDireitoPadraoM;
    setAreaVidroInformadaM2(
      Number(((novaAreaFachada * preset.percentualVidroPadrao) / 100).toFixed(1)),
    );
  }

  function selecionarTipoVidro(novoVidro: TipoVidroKey) {
    setTipoVidro(novoVidro);
    setUVidro(VIDROS[novoVidro].u);
    setFatorSolarVidro(VIDROS[novoVidro].fs);
  }

  function testarFenomenoNoSimulador(tema: TemaFisicaId) {
    if (tema === "ventilacao") {
      abrirDestino("wellness");
      document.getElementById("laboratorio-3d")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (tema === "acustica") {
      abrirDestino("planta");
      document.getElementById("laboratorio-3d")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (tema === "parede") {
      selecionarTipoComodo("quarto");
      setOrientacao("O");
      setCondicaoClimatica("quente");
      setEnvoltoria("concreto");
      setUParede(ENVOLTORIAS.concreto.u);
      setCorTinta("grafite");
      setReducaoSolarBrise(0);
      setHora(16);
    } else {
      selecionarTipoComodo("sala");
      setOrientacao("O");
      setCondicaoClimatica("quente");
      selecionarTipoVidro("comum");
      setPercentualVidroSimples(55);
      setReducaoSolarBrise(0);
      setHora(16);
    }
    setAbaAjusteAtiva("envoltoria");
    abrirDestino("comodo");
    document.getElementById("laboratorio-3d")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function iniciarMissao(id: MissaoId) {
    const presetConfig =
      id === "quarto-oeste"
        ? {
            comodo: "quarto" as TipoComodoKey,
            ori: "O" as OrientacaoKey,
            env: "concreto" as EnvoltoriaKey,
            cor: "grafite" as CorTintaKey,
            vidro: "comum" as TipoVidroKey,
            pctVidro: 35,
            brise: 0,
            horaAlvo: 16,
            descBase: "Missão 01 · Quarto Oeste original",
          }
        : id === "sala-panoramica"
          ? {
              comodo: "sala" as TipoComodoKey,
              ori: "O" as OrientacaoKey,
              env: "ceramica" as EnvoltoriaKey,
              cor: "terracota" as CorTintaKey,
              vidro: "comum" as TipoVidroKey,
              pctVidro: 50,
              brise: 0,
              horaAlvo: 16,
              descBase: "Missão 02 · Sala panorâmica original",
            }
          : {
              comodo: "escritorio" as TipoComodoKey,
              ori: "O" as OrientacaoKey,
              env: "concreto" as EnvoltoriaKey,
              cor: "grafite" as CorTintaKey,
              vidro: "comum" as TipoVidroKey,
              pctVidro: 35,
              brise: 0,
              horaAlvo: 16,
              descBase: "Missão 03 · Escritório concreto original",
            };

    const pComodo = TIPOS_COMODO[presetConfig.comodo];
    const pEnv = ENVOLTORIAS[presetConfig.env];
    const pVidro = VIDROS[presetConfig.vidro];

    setModoSimulador("simples");
    selecionarTipoComodo(presetConfig.comodo);
    setOrientacao(presetConfig.ori);
    setCondicaoClimatica("quente");
    setEnvoltoria(presetConfig.env);
    setUParede(pEnv.u);
    setCorTinta(presetConfig.cor);
    selecionarTipoVidro(presetConfig.vidro);
    setPercentualVidroSimples(presetConfig.pctVidro);
    setReducaoSolarBrise(presetConfig.brise);
    setHora(presetConfig.horaAlvo);

    const larguraFach = ladoFachada === "largura" ? pComodo.larguraPadraoM : pComodo.comprimentoPadraoM;
    const areaVidroIni = (larguraFach * pComodo.peDireitoPadraoM * presetConfig.pctVidro) / 100;
    const tempBase = temperaturaArNaHora(presetConfig.horaAlvo, 22, 34);
    const irrBase = Math.round(irradianciaNaHora(presetConfig.horaAlvo, presetConfig.ori, 1));
    const simBase = calcularSimulacao({
      corTinta: presetConfig.cor,
      comprimentoM: pComodo.comprimentoPadraoM,
      larguraM: pComodo.larguraPadraoM,
      larguraFachadaM: larguraFach,
      peDireitoM: pComodo.peDireitoPadraoM,
      uParede: pEnv.u,
      temperaturaExternaC: tempBase,
      irradianciaVerticalWm2: irrBase,
      areaVidroInformadaM2: areaVidroIni,
      uVidro: pVidro.u,
      fatorSolarVidro: pVidro.fs,
      reducaoSolarBrise: presetConfig.brise,
      renovacoesArHora: pComodo.renovacoesArPadraoAch,
      ocupantes: pComodo.ocupantesPadrao,
      ganhosInternosWm2: pComodo.ganhosInternosPadraoWm2,
      setpointC,
      horasOperacaoDia: pComodo.horasOperacaoPadrao,
      cop,
      fatorCarga,
    });

    setCenarioBase({
      cargaW: simBase.cargaSensibleTotalW,
      btuH: simBase.capacidadeTermicaBtuH,
      energiaKwh: simBase.consumoMensalEstimadoKwh,
      descricao: presetConfig.descBase,
    });
    setMissaoAtiva(id);
    setAbaAjusteAtiva("envoltoria");
    abrirDestino("comodo");
    document.getElementById("laboratorio-3d")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const dadosComodo = TIPOS_COMODO[tipoComodo];
  const dadosOri = ORIENTACOES[orientacao];
  const dadosEnv = ENVOLTORIAS[envoltoria];
  const dadosCor = CORES_TINTA[corTinta];

  const larguraFachadaM = ladoFachada === "largura" ? larguraM : comprimentoM;
  const profundidadeComodoM = ladoFachada === "largura" ? comprimentoM : larguraM;
  const areaPisoM2 = comprimentoM * larguraM;
  const areaFachadaM2 = larguraFachadaM * peDireitoM;
  const areaVidroM2 =
    modoSimulador === "simples"
      ? areaFachadaM2 * (percentualVidroSimples / 100)
      : areaVidroInformadaM2;
  const percentualVidroEfetivo =
    areaFachadaM2 > 0 ? (areaVidroM2 / areaFachadaM2) * 100 : percentualVidroSimples;

  const temperaturaMinimaModelo = condicaoClimatica === "quente" ? 24 : 21;
  const temperaturaMaximaModelo = condicaoClimatica === "quente" ? 34 : 29;
  const temperaturaModelo =
    modoSimulador === "simples"
      ? temperaturaArNaHora(hora, temperaturaMinimaModelo, temperaturaMaximaModelo)
      : temperaturaExternaC;

  const irradianciaModelo =
    modoSimulador === "simples"
      ? Math.round(irradianciaNaHora(hora, orientacao, condicaoClimatica === "quente" ? 1 : 0.75))
      : irradianciaVerticalWm2;
  const fatorCargaModelo = modoSimulador === "especialista" ? fatorCarga : FATOR_CARGA_PADRAO;
  const horarioConsiderado =
    modoSimulador === "simples" ? `${Math.floor(hora)}h` : "horário manual";

  const simulacaoValida = areaVidroM2 <= areaFachadaM2 * 0.8 + 0.01;
  const simulacao = simulacaoValida
    ? calcularSimulacao({
        corTinta,
        comprimentoM,
        larguraM,
        larguraFachadaM,
        peDireitoM,
        uParede,
        temperaturaExternaC: temperaturaModelo,
        irradianciaVerticalWm2: irradianciaModelo,
        areaVidroInformadaM2: areaVidroM2,
        uVidro,
        fatorSolarVidro,
        reducaoSolarBrise,
        renovacoesArHora,
        ocupantes,
        ganhosInternosWm2,
        setpointC,
        horasOperacaoDia,
        cop,
        fatorCarga: fatorCargaModelo,
      })
    : null;

  const cargaConducaoParedeW = simulacao?.cargaConducaoParedeW ?? 0;
  const ganhoSolarParedeW = simulacao?.ganhoSolarParedeW ?? 0;
  const cargaVidroConducaoW = simulacao?.cargaVidroConducaoW ?? 0;
  const ganhoSolarVidroW = simulacao?.ganhoSolarVidroW ?? 0;
  const cargaRenovacaoArW = simulacao?.cargaRenovacaoArW ?? 0;
  const cargaInternaW = simulacao?.cargaInternaW ?? 0;
  const cargaSensibleTotalW = simulacao?.cargaSensibleTotalW ?? 0;
  const temperaturaSolArC = simulacao?.temperaturaSolArC ?? temperaturaModelo;
  const densidadeCargaWm2 = simulacao?.densidadeCargaWm2 ?? 0;
  const capacidadeTermicaBtuH = simulacao?.capacidadeTermicaBtuH ?? 0;
  const consumoMensalEstimadoKwh = simulacao?.consumoMensalEstimadoKwh ?? 0;

  function estimarAmbienteDemo(ambiente: AmbienteDemo): ResultadoAmbienteDemo {
    const setores: OrientacaoKey[] = ["N", "L", "S", "O"];
    const setor = Math.round((((ambiente.azimute % 360) + 360) % 360) / 90) % 4;
    const orientacaoAmbiente = setores[setor] ?? "N";
    const referencia = TIPOS_COMODO[ambiente.tipo];
    const estimativa = calcularSimulacao({
      corTinta: ambiente.cor,
      comprimentoM: ambiente.comprimentoM,
      larguraM: ambiente.larguraM,
      larguraFachadaM: ambiente.comprimentoM,
      peDireitoM: ambiente.peDireitoM,
      uParede: ENVOLTORIAS[ambiente.envoltoria].u,
      temperaturaExternaC: temperaturaArNaHora(
        hora,
        condicaoClimatica === "quente" ? 24 : 21,
        condicaoClimatica === "quente" ? 34 : 29,
      ),
      irradianciaVerticalWm2: irradianciaNaHora(
        hora,
        orientacaoAmbiente,
        condicaoClimatica === "quente" ? 1 : 0.75,
      ),
      areaVidroInformadaM2:
        ambiente.comprimentoM * ambiente.peDireitoM * (ambiente.percentualVidro / 100),
      uVidro: VIDROS[ambiente.vidro].u,
      fatorSolarVidro: VIDROS[ambiente.vidro].fs,
      reducaoSolarBrise: ambiente.brise,
      renovacoesArHora: referencia.renovacoesArPadraoAch,
      ocupantes: referencia.ocupantesPadrao,
      ganhosInternosWm2: referencia.ganhosInternosPadraoWm2,
      setpointC: 24,
      horasOperacaoDia: referencia.horasOperacaoPadrao,
      cop: 3.2,
      fatorCarga: FATOR_CARGA_PADRAO,
    });
    return {
      areaPisoM2: estimativa.areaPisoM2,
      cargaSensibleTotalW: estimativa.cargaSensibleTotalW,
      densidadeCargaWm2: estimativa.densidadeCargaWm2,
      capacidadeTermicaBtuH: estimativa.capacidadeTermicaBtuH,
      consumoMensalEstimadoKwh: estimativa.consumoMensalEstimadoKwh,
    };
  }

  const ganhoSolarTotalW = ganhoSolarParedeW + ganhoSolarVidroW;

  const diagnosticoVilao = (() => {
    if (!simulacao || cargaSensibleTotalW <= 1) return null;
    const grupos = [
      {
        id: "sol-vidro",
        titulo: "Sol direto entrando pelas janelas",
        valor: ganhoSolarVidroW,
        dica:
          reducaoSolarBrise < 40
            ? "Compare opções de proteção solar externa e de vidro. O efeito real depende da orientação, da geometria e das condições locais."
            : "A área envidraçada e o fator solar ainda influenciam o resultado; compare alternativas de vidro e sombreamento.",
      },
      {
        id: "parede",
        titulo: `Calor atravessando a parede (${dadosEnv.nome})`,
        valor: cargaConducaoParedeW + ganhoSolarParedeW,
        dica:
          corTinta !== "branca"
            ? "Compare um acabamento externo mais refletivo e diferentes soluções de isolamento; o efeito depende da composição da parede."
            : "Com o acabamento claro, compare soluções de isolamento e a composição completa da parede.",
      },
      {
        id: "vidro-conducao",
        titulo: "Calor do ar externo passando pelo vidro",
        valor: cargaVidroConducaoW,
        dica: "Vidros duplos/insulados reduzem bastante a troca de calor com o ar quente da rua.",
      },
      {
        id: "ventilacao",
        titulo: "Ar quente da rua entrando na ventilação",
        valor: cargaRenovacaoArW,
        dica: "Quando o ar externo estiver mais quente, evite ventilação natural prolongada; mantenha a renovação de ar necessária.",
      },
      {
        id: "internas",
        titulo: "Pessoas, iluminação e eletrônicos internos",
        valor: cargaInternaW,
        dica: "Pessoas, iluminação e equipamentos compõem esta parcela. Reduzir usos simultâneos pode diminuir os ganhos internos.",
      },
    ];

    const maior = grupos.reduce((acc, item) => (item.valor > acc.valor ? item : acc), grupos[0]);
    const percentual = Math.round((maior.valor / cargaSensibleTotalW) * 100);
    return { ...maior, percentual };
  })();

  const rotulosSimples: Record<string, string> = {
    "Condução na parede": "Calor conduzido pela parede",
    "Sol absorvido pela parede": "Sol aquecendo a parede externa",
    "Condução no vidro": "Calor do ar passando pelo vidro",
    "Sol pelo vidro": "Sol entrando direto pelas janelas",
    "Renovação de ar": "Ar quente da rua (ventilação)",
    "Cargas internas": "Pessoas, luzes e aparelhos",
  };

  function trocarModo(novo: "simples" | "especialista") {
    setModoSimulador(novo);
    if (novo === "simples") {
      setUVidro(VIDROS[tipoVidro].u);
      setFatorSolarVidro(VIDROS[tipoVidro].fs);
      if (abaAjusteAtiva === "hvac") {
        setAbaAjusteAtiva("envoltoria");
      }
    } else {
      setAreaVidroInformadaM2(Number(((areaFachadaM2 * percentualVidroSimples) / 100).toFixed(1)));
    }
  }

  const { caso: casoDoFenomeno, botaoSimulador } = PRATICA_FISICA[fenomenoAtivo ?? "mofo"];
  const temaFisicaSelecionado = TEMAS_FISICA.find((t) => t.id === fenomenoAtivo) ?? null;
  const indiceTemaFisica = temaFisicaSelecionado
    ? TEMAS_FISICA.findIndex((t) => t.id === temaFisicaSelecionado.id)
    : -1;
  const proximoTemaFisica =
    indiceTemaFisica >= 0 ? TEMAS_FISICA[(indiceTemaFisica + 1) % TEMAS_FISICA.length] : null;
  const proximaEtapaMobile =
    abaAjusteAtiva === "dimensoes"
      ? { id: "envoltoria" as const, label: "Continuar para Fachada" }
      : abaAjusteAtiva === "envoltoria" && modoSimulador === "especialista"
        ? { id: "hvac" as const, label: "Continuar para Ar e energia" }
        : abaAjusteAtiva === "hvac"
          ? { id: "memoria" as const, label: "Continuar para Cargas térmicas" }
          : null;

  const statusMissao = (() => {
    if (!missaoAtiva || !simulacao || !cenarioBase) return null;
    const info = MISSOES_EDUCATIVAS.find((m) => m.id === missaoAtiva)!;
    const reducaoPct =
      cenarioBase.cargaW > 0
        ? Math.round(((cenarioBase.cargaW - simulacao.cargaSensibleTotalW) / cenarioBase.cargaW) * 100)
        : 0;

    if (missaoAtiva === "quarto-oeste") {
      const regraOk = percentualVidroEfetivo >= 29.5;
      const progresso = Math.max(0, Math.min(100, Math.round((reducaoPct / 45) * 100)));
      const metaOk = reducaoPct >= 45;
      return {
        info,
        regraOk,
        metaOk,
        concluida: regraOk && metaOk,
        progresso,
        leitura: `Redução atual: ${reducaoPct > 0 ? `−${reducaoPct}%` : `${Math.abs(reducaoPct)}%`} (meta: −45%)`,
      };
    }
    if (missaoAtiva === "sala-panoramica") {
      const regraOk = percentualVidroEfetivo >= 39.5;
      const metaOk = densidadeCargaWm2 <= 85;
      const baseDens = cenarioBase.cargaW / Math.max(1, areaPisoM2);
      const progresso =
        metaOk
          ? 100
          : Math.max(
              0,
              Math.min(
                99,
                Math.round(((baseDens - densidadeCargaWm2) / Math.max(1, baseDens - 85)) * 100),
              ),
            );
      return {
        info,
        regraOk,
        metaOk,
        concluida: regraOk && metaOk,
        progresso,
        leitura: `Densidade atual: ${densidadeCargaWm2.toFixed(1).replace(".", ",")} W/m² (meta: ≤ 85 W/m²)`,
      };
    }
    const regraOk = envoltoria === "concreto";
    const metaOk = reducaoPct >= 35;
    const progresso = Math.max(0, Math.min(100, Math.round((reducaoPct / 35) * 100)));
    return {
      info,
      regraOk,
      metaOk,
      concluida: regraOk && metaOk,
      progresso,
      leitura: `Redução atual: ${reducaoPct > 0 ? `−${reducaoPct}%` : `${Math.abs(reducaoPct)}%`} (meta: −35%)`,
    };
  })();

  useEffect(() => {
    if (!statusMissao?.concluida || !missaoAtiva) return;
    setMissoesConcluidas((prev) => (prev.includes(missaoAtiva) ? prev : [...prev, missaoAtiva]));
  }, [statusMissao?.concluida, missaoAtiva]);

  const destinoAtual: "inicio" | "iluminacao" | "planta" | "comodo" | "fisica" | "wellness" =
    trilhaAtiva === "inicio"
      ? "inicio"
      : trilhaAtiva === "simulador"
        ? modoPainel
        : trilhaAtiva;

  return (
    <section id="laboratorio-3d" className="scroll-mt-24">
      {/* Cabeçalho de Caderno — mesma assinatura editorial de Notícias */}
      <header className="border-b-2 border-[#18221F] pb-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h1 className="text-display text-4xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
              Educativo &amp; Laboratórios
            </h1>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#4A5853]">
            Estudos fotográficos comparativos, planta de exemplo em 2D e 3D e simuladores de conforto
            térmico, ar interior, acústica e iluminação.
          </p>
        </div>
      </header>

      {/* Barra de Navegação Editorial com sublinhado verde-floresta (igual Notícias) */}
      <nav
        aria-label="Ferramentas do Espaço Educativo"
        className="sticky top-[57px] z-30 mb-6 flex flex-col justify-between gap-3 border-b border-[#DCE2DD] bg-[#F5F6F2]/95 pt-3 backdrop-blur-md lg:flex-row lg:items-center"
      >
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar sm:gap-6">
          {(
            [
              { id: "inicio", label: "Estudos de Caso" },
              { id: "iluminacao", label: "Iluminação" },
              { id: "planta", label: "Planta 2D/3D" },
              { id: "comodo", label: "Simulador de Cômodo" },
              { id: "fisica", label: "Física (5 Labs)" },
              { id: "wellness", label: "Wellness" },
            ] as const
          ).map((tab) => {
            const ativo = destinoAtual === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  abrirDestino(tab.id);
                  document
                    .getElementById("laboratorio-3d")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                aria-pressed={ativo}
                className={`relative whitespace-nowrap pb-3 pt-1 text-sm font-semibold transition-colors cursor-pointer sm:!min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] rounded-xs ${
                  ativo ? "text-[#255841]" : "text-[#55635D] hover:text-[#18221F]"
                }`}
              >
                {tab.label}
                {ativo && (
                  <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#255841]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="hidden shrink-0 items-center gap-4 pb-3 text-xs text-[#55635D] lg:flex">
          <button
            type="button"
            onClick={() => iniciarMissao("quarto-oeste")}
            className="font-semibold text-[#C86D51] underline decoration-[#C86D51]/40 underline-offset-4 transition-colors hover:decoration-[#C86D51] cursor-pointer sm:!min-h-0"
          >
            Modo desafio ({missoesConcluidas.length}/3)
          </button>
          <span className="font-mono text-xs text-[#55635D]">
            {explorados.length}/9 explorados
          </span>
        </div>
      </nav>

      {/* Retorno contextual dentro das trilhas/simuladores do Educativo */}
      {trilhaAtiva !== "inicio" && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={voltarInterno}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2DD] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#255841] transition-colors hover:border-[#255841] hover:bg-[#EFECE4] cursor-pointer sm:!min-h-0"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>
              Voltar para{" "}
              {historicoInterno[historicoInterno.length - 1]?.label ?? "Estudos de Caso"}
            </span>
          </button>

          {trilhaAtiva === "fisica" && temaFisicaSelecionado && (
            <button
              type="button"
              onClick={() => setFenomenoAtivo(null)}
              className="text-xs font-semibold text-[#55635D] underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#18221F] hover:decoration-[#18221F] cursor-pointer sm:!min-h-0"
            >
              Ver lista dos 5 laboratórios
            </button>
          )}
        </div>
      )}

      {trilhaAtiva === "inicio" && (
        <div className="space-y-14">
          {/* Galeria de 4 Casos Reais Fotográficos Interativos logo no topo (protagonista) */}
          <GaleriaCasosReais
            casoAtivoId={casoRealAtivo}
            onSelectCaso={(id) => selecionarCasoReal(id)}
            onAbrirLab={abrirLabDoCaso}
            casosVisitados={casosVisitados}
          />

          {/* Cadernos e Simuladores Interativos — paleta editorial unificada */}
          <div className="border-t border-[#DCE2DD] pt-12">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                  Simuladores e cadernos práticos
                </h2>
                <p className="mt-1.5 max-w-[64ch] text-sm leading-relaxed text-[#55635D]">
                  Aprofunde cada decisão de projeto com ferramentas interativas de iluminação,
                  planta de exemplo, carga térmica, física construtiva e qualidade do ar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => iniciarMissao("quarto-oeste")}
                className="inline-flex shrink-0 items-center self-start rounded-full border border-[#DCE2DD] bg-[#EFECE4] px-4 py-2 text-xs font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841] cursor-pointer sm:self-auto"
              >
                Iniciar desafios de projeto ({missoesConcluidas.length}/3)
              </button>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  {
                    id: "iluminacao",
                    title: "Estúdio de iluminação",
                    description:
                      "Compare 90 W de spots e 72 W de painéis contra 56 W de iluminação em camadas e teste o degradê de 2200K a 6500K ao vivo.",
                    meta: "Living à noite · 16 m²",
                    feito: explorados.includes("iluminacao"),
                    preview: (
                      <svg viewBox="0 0 220 76" className="h-16 w-full" aria-hidden="true">
                        <rect x="6" y="8" width="208" height="60" rx="8" fill="#EFECE4" stroke="#DCE2DD" />
                        <defs>
                          <linearGradient id="kelvinPreview" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#D98A4E" />
                            <stop offset="50%" stopColor="#F4DFB8" />
                            <stop offset="100%" stopColor="#DCE8F2" />
                          </linearGradient>
                        </defs>
                        <rect x="20" y="22" width="180" height="10" rx="5" fill="url(#kelvinPreview)" stroke="#C6D3C9" />
                        <circle cx="88" cy="27" r="6" fill="#255841" stroke="#FFFFFF" strokeWidth="2" />
                        <rect x="24" y="42" width="52" height="16" rx="3" fill="#FFFFFF" stroke="#255841" strokeWidth="1.2" />
                        <rect x="86" y="42" width="110" height="16" rx="3" fill="#FFFFFF" stroke="#DCE2DD" strokeWidth="1.2" />
                        <line x1="96" y1="50" x2="184" y2="50" stroke="#255841" strokeWidth="2" strokeDasharray="4 4" />
                      </svg>
                    ),
                  },
                  {
                    id: "planta",
                    title: "Planta interativa 2D/3D",
                    description:
                      "Inspecione um apartamento modelo de 11 ambientes em camadas (térmica, ar, luz, acústica e água) e compare Projeto Base × Wellness.",
                    meta: "11 ambientes · 7 RFIs",
                    feito: explorados.includes("planta"),
                    preview: (
                      <svg viewBox="0 0 220 76" className="h-16 w-full" aria-hidden="true">
                        <rect x="6" y="8" width="208" height="60" rx="8" fill="#F5F6F2" stroke="#DCE2DD" />
                        <rect x="18" y="16" width="54" height="44" fill="#FFFFFF" stroke="#255841" strokeWidth="1.4" />
                        <rect x="72" y="16" width="38" height="22" fill="#EBF1EC" stroke="#255841" strokeWidth="1.1" />
                        <rect x="72" y="38" width="38" height="22" fill="#FFFFFF" stroke="#255841" strokeWidth="1.1" />
                        <rect x="110" y="16" width="88" height="44" fill="#FFFFFF" stroke="#255841" strokeWidth="1.4" />
                        <line x1="198" y1="16" x2="198" y2="60" stroke="#255841" strokeWidth="3.5" />
                        <circle cx="154" cy="36" r="4.5" fill="#C86D51" />
                        <circle cx="44" cy="36" r="4" fill="#255841" />
                      </svg>
                    ),
                  },
                  {
                    id: "comodo",
                    title: "Simulador bioclimático de cômodo",
                    description:
                      "Altere orientação solar, espessura da parede, cor externa, vidro e brise para ver o corte arquitetônico e a carga térmica reagirem ao vivo.",
                    meta: "Corte ao vivo · BTU/h e kWh",
                    feito: explorados.includes("comodo"),
                    preview: (
                      <svg viewBox="0 0 220 76" className="h-16 w-full" aria-hidden="true">
                        <rect x="6" y="8" width="208" height="60" rx="8" fill="#F5F6F2" stroke="#DCE2DD" />
                        <path d="M 24 58 Q 110 10 196 58" fill="none" stroke="#8D9B94" strokeDasharray="3 3" strokeWidth="1" />
                        <circle cx="52" cy="24" r="6.5" fill="#C86D51" />
                        <polygon points="58,28 84,38 118,58 84,54" fill="#EFECE4" />
                        <rect x="78" y="32" width="64" height="28" fill="#FFFFFF" stroke="#18221F" strokeWidth="1.5" />
                        <rect x="74" y="28" width="72" height="5" fill="#255841" />
                        <rect x="77" y="39" width="4" height="14" fill="#3A7D5E" />
                      </svg>
                    ),
                  },
                  {
                    id: "fisica",
                    title: "Física descomplicada",
                    description:
                      "Cinco laboratórios interativos: mofo e ponto de orvalho, onda de calor 24h, espectro solar no vidro, ventilação cruzada e acústica.",
                    meta: "5 laboratórios normativos",
                    feito: ["mofo", "parede", "estufa", "ventilacao", "acustica"].some((k) =>
                      explorados.includes(k),
                    ),
                    preview: (
                      <svg viewBox="0 0 220 76" className="h-16 w-full" aria-hidden="true">
                        <rect x="6" y="8" width="208" height="60" rx="8" fill="#F5F6F2" stroke="#DCE2DD" />
                        <rect x="96" y="16" width="16" height="44" rx="2" fill="#8D9B94" />
                        <rect x="112" y="16" width="8" height="44" rx="1" fill="#EFECE4" stroke="#C6D3C9" />
                        <path d="M 38 30 C 48 22 58 38 68 30 S 82 24 88 30" fill="none" stroke="#C86D51" strokeWidth="2" strokeLinecap="round" />
                        <path d="M 38 46 C 48 38 58 54 68 46 S 82 40 88 46" fill="none" stroke="#C86D51" strokeWidth="2" strokeLinecap="round" />
                        <path d="M 132 38 H 180" stroke="#255841" strokeWidth="2" strokeDasharray="4 3" />
                        <circle cx="182" cy="38" r="4" fill="#255841" />
                      </svg>
                    ),
                  },
                  {
                    id: "wellness",
                    title: "Trilha Wellness (ar, VOCs e luz)",
                    description:
                      "Guias visuais e 3 simuladores dedicados sobre renovação de ar e CO₂, diluição de compostos orgânicos (VOCs) e luz natural.",
                    meta: "CO₂ · VOCs · Luz natural",
                    feito: explorados.includes("wellness"),
                    preview: (
                      <svg viewBox="0 0 220 76" className="h-16 w-full" aria-hidden="true">
                        <rect x="6" y="8" width="208" height="60" rx="8" fill="#F5F6F2" stroke="#DCE2DD" />
                        <path d="M 24 44 Q 56 26 88 42 T 152 38 T 196 30" fill="none" stroke="#255841" strokeWidth="2" strokeLinecap="round" />
                        <path d="M 24 54 Q 60 40 96 52 T 164 48 T 196 42" fill="none" stroke="#C86D51" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
                        <circle cx="56" cy="34" r="3.5" fill="#255841" />
                        <circle cx="122" cy="40" r="3.5" fill="#C86D51" />
                        <circle cx="176" cy="34" r="3.5" fill="#255841" />
                      </svg>
                    ),
                  },
                ] as const
              ).map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => abrirDestino(card.id)}
                  className="group flex flex-col justify-between rounded-xl border border-[#DCE2DD] bg-white p-5 text-left transition-colors hover:border-[#255841] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] cursor-pointer"
                >
                  <div>
                    <div className="overflow-hidden rounded-lg">{card.preview}</div>
                    <div className="mt-4 flex items-baseline justify-between gap-2">
                      <h3 className="text-display text-xl font-medium leading-snug text-[#18221F] transition-colors group-hover:text-[#255841]">
                        {card.title}
                      </h3>
                      {card.feito && (
                        <span className="shrink-0 font-mono text-[11px] font-medium text-[#255841]">
                          Visto
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#55635D]">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#EAEDE8] pt-3 text-xs">
                    <span className="font-mono text-[#55635D]">{card.meta}</span>
                    <span className="font-semibold text-[#255841]">Abrir</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {trilhaAtiva === "iluminacao" && (
        <div className="space-y-6">
          <EstudioIluminacaoVisual />
          <div className="flex flex-col gap-4 rounded-xl border border-[#DCE2DD] bg-[#EFECE4] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#18221F]">
                Quer aprofundar na luz natural e no cálculo de lúmens?
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#4A5853]">
                Abra a Trilha Wellness para calcular Fator de Luz do Dia (BRE), alcance útil pela
                janela e densidade de potência de iluminação (W/m²).
              </p>
            </div>
            <button
              type="button"
              onClick={() => abrirDestino("wellness")}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#255841] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4633] cursor-pointer"
            >
              Abrir Trilha Wellness
            </button>
          </div>
        </div>
      )}

      {trilhaAtiva === "wellness" && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-xl border border-[#DCE2DD] bg-[#EFECE4] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#18221F]">
                Veja ar interior e iluminação em cena real
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#4A5853]">
                Compare ar viciado (CO₂/VOCs) e luz fria 6500K contra ERV filtrado e luz 3000K no
                estudo de caso do home office.
              </p>
            </div>
            <button
              type="button"
              onClick={() => selecionarCasoReal("office-ar-luz", true)}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#255841] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4633] cursor-pointer"
            >
              Ver estudo do Home Office
            </button>
          </div>
          <Suspense
            fallback={
              <div className="mt-4 rounded-3xl border border-border bg-card p-6 text-xs text-muted-foreground">
                Carregando trilha Wellness e simuladores...
              </div>
            }
          >
            <TrilhaWellness
            tipoComodo={tipoComodo}
            onSelectTipoComodo={selecionarTipoComodo}
            comprimentoM={comprimentoM}
            larguraM={larguraM}
            peDireitoM={peDireitoM}
            larguraFachadaM={larguraFachadaM}
            profundidadeComodoM={profundidadeComodoM}
            areaVidroM2={areaVidroM2}
            percentualVidro={percentualVidroEfetivo}
            tipoVidro={tipoVidro}
            onChangeTipoVidro={selecionarTipoVidro}
            orientacao={orientacao}
            reducaoSolarBrise={reducaoSolarBrise}
            posicaoJanelas={posicaoJanelas}
            ocupantes={ocupantes}
            onChangeOcupantes={setOcupantes}
            ach={renovacoesArHora}
            onChangeAch={setRenovacoesArHora}
            ganhosInternosWm2={ganhosInternosWm2}
            onAplicarGanhoInternoNoTermico={setGanhosInternosWm2}
            modoSimulador={modoSimulador}
            temperaturaExternaC={temperaturaModelo}
            setpointC={setpointC}
          />
          </Suspense>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TRILHA 01: SIMULADOR BIOCLIMÁTICO (ZERO SOBREPOSIÇÃO NO CELULAR)
      ══════════════════════════════════════════════════════════════════ */}
      {trilhaAtiva === "simulador" && (
        <div className="space-y-4">
          <div className={modoPainel === "planta" ? "space-y-4" : "hidden"}>
            <PlantaDemoEducativo
              estimar={estimarAmbienteDemo}
              hora={hora}
              onChangeHora={setHora}
              clima={condicaoClimatica}
              onChangeClima={setCondicaoClimatica}
            />
          </div>

          <div className={modoPainel === "comodo" ? "space-y-4" : "hidden"}>
          {/* Barra editorial de Desafios Práticos (Modo Missão) */}
          <div className="rounded-xl border border-[#DCE2DD] bg-[#EFECE4] p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <p className="text-sm font-semibold text-[#18221F]">
                    Desafios práticos de projeto
                  </p>
                  <span className="font-mono text-xs text-[#255841]">
                    {missoesConcluidas.length}/3 resolvidos
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#4A5853]">
                  Escolha uma missão real para testar decisões de fachada e ver a economia ao vivo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {MISSOES_EDUCATIVAS.map((m) => {
                  const ativa = missaoAtiva === m.id;
                  const feita = missoesConcluidas.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => iniciarMissao(m.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:!min-h-0 ${
                        ativa
                          ? "border-[#255841] bg-[#255841] text-white font-semibold"
                          : feita
                            ? "border-[#255841]/35 bg-[#EBF1EC] text-[#255841] hover:bg-[#DCECE2]"
                            : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]"
                      }`}
                    >
                      {feita && <CheckCircle2 className="size-3.5 shrink-0" />}
                      <span>{m.titulo.split(" (")[0]}</span>
                    </button>
                  );
                })}
                {missaoAtiva && (
                  <button
                    type="button"
                    onClick={() => setMissaoAtiva(null)}
                    className="rounded-full border border-[#DCE2DD] bg-white px-3 py-1.5 text-xs font-medium text-[#55635D] hover:text-[#18221F] cursor-pointer sm:!min-h-0"
                  >
                    Modo livre
                  </button>
                )}
              </div>
            </div>

            {statusMissao && (
              <div
                className={`mt-3.5 rounded-xl border p-3.5 transition-colors ${
                  statusMissao.concluida
                    ? "border-[#255841]/40 bg-[#EBF1EC]"
                    : !statusMissao.regraOk
                      ? "border-[#C86D51]/50 bg-[#FDF5F1]"
                      : "border-[#DCE2DD] bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#18221F]">
                        {statusMissao.info.titulo}
                      </span>
                      {statusMissao.concluida ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#255841] px-2.5 py-0.5 text-xs font-medium text-white">
                          <Award className="size-3" /> Concluída
                        </span>
                      ) : !statusMissao.regraOk ? (
                        <span className="rounded-full bg-[#F7E1D7] px-2.5 py-0.5 text-xs font-medium text-[#8C3B22]">
                          Atenção à regra: {statusMissao.info.regra}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#EBF1EC] px-2.5 py-0.5 text-xs font-medium text-[#255841]">
                          Regra respeitada
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A5853]">
                      <strong className="text-[#18221F]">Meta:</strong> {statusMissao.info.objetivo}{" "}
                      <span className="text-[#55635D]">— Dica: {statusMissao.info.dica}</span>
                    </p>
                  </div>

                  {statusMissao.concluida && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = MISSOES_EDUCATIVAS.findIndex((x) => x.id === missaoAtiva);
                        const prox = MISSOES_EDUCATIVAS[(idx + 1) % MISSOES_EDUCATIVAS.length];
                        iniciarMissao(prox.id);
                      }}
                      className="inline-flex shrink-0 items-center rounded-lg bg-[#255841] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4633] cursor-pointer"
                    >
                      Próximo desafio
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#DCE2DD]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        statusMissao.concluida
                          ? "bg-[#255841]"
                          : !statusMissao.regraOk
                            ? "bg-[#C86D51]"
                            : "bg-[#3A7D5E]"
                      }`}
                      style={{ width: `${statusMissao.progresso}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#18221F] tabular-nums">
                    {statusMissao.leitura}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                Análise bioclimática do cômodo
              </h2>
              <p className="mt-1 text-xs text-[#55635D]">
                {comprimentoM.toFixed(1).replace(".", ",")} ×{" "}
                {larguraM.toFixed(1).replace(".", ",")} m ({areaPisoM2.toFixed(1).replace(".", ",")}{" "}
                m²) — fachada {dadosOri.nome} (estimativa educativa)
              </p>
            </div>

            <div className="flex flex-col items-start gap-1 sm:items-end">
              <div
                className="inline-flex w-fit rounded-xl border border-border bg-muted/50 p-1"
                role="group"
                aria-label="Nível de detalhe do simulador"
              >
                {[
                  { k: "simples" as const, l: "Guiado" },
                  { k: "especialista" as const, l: "Avançado" },
                ].map((modo) => (
                  <button
                    key={modo.k}
                    type="button"
                    onClick={() => trocarModo(modo.k)}
                    aria-pressed={modoSimulador === modo.k}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                      modoSimulador === modo.k
                        ? "bg-card text-foreground shadow-xs ring-1 ring-border/70"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {modo.l}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground sm:text-right">
                {modoSimulador === "simples"
                  ? "Parâmetros padrão para uma primeira análise."
                  : "Parâmetros térmicos e de operação editáveis."}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-3 text-xs leading-relaxed text-foreground lg:hidden">
            <p className="font-semibold">Como começar</p>
            <ol className="mt-2 grid gap-1.5 text-muted-foreground">
              <li><strong className="text-foreground">01 · Ambiente:</strong> escolha o cômodo e informe medidas e clima.</li>
              <li><strong className="text-foreground">02 · Fachada:</strong> descreva parede, janela e proteção solar.</li>
              {modoSimulador === "especialista" ? (
                <>
                  <li><strong className="text-foreground">03 · Ar e energia:</strong> ajuste as premissas avançadas.</li>
                  <li><strong className="text-foreground">04 · Cargas térmicas:</strong> confira a composição da estimativa.</li>
                </>
              ) : (
                <li><strong className="text-foreground">03 · Cargas térmicas:</strong> etapa opcional para entender a estimativa.</li>
              )}
            </ol>
            <p className="mt-1.5 text-muted-foreground">Depois, use o botão abaixo para ver o desenho e os resultados.</p>
          </div>

          {/* IMPORTANTE: sticky APENAS no desktop (lg:sticky). No celular rola livre sem nunca cobrir o formulário! */}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start">
            <div
              id="simulador-preview"
              className="order-2 scroll-mt-24 lg:order-1 lg:sticky lg:top-20 lg:self-start"
            >
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <CenaBioclimatica
                  hora={hora}
                  orientacao={orientacao}
                  tipoComodo={tipoComodo}
                  corParede={dadosCor.hex}
                  envoltoria={envoltoria}
                  percentualVidro={percentualVidroEfetivo}
                  reducaoSolarBrise={reducaoSolarBrise}
                  intensidadeSolar={Math.min(1, irradianciaModelo / 700)}
                  calor={Math.min(1, Math.max(0, (densidadeCargaWm2 - 40) / 120))}
                />

                <div className="space-y-2 px-3 pt-3 sm:px-4">
                  <div className="flex flex-wrap gap-1.5" aria-label="Legenda do desenho">
                    {[
                      { label: "Sol e horário", color: "bg-amber-400" },
                      { label: "Parede e isolamento", color: "bg-orange-400" },
                      { label: "Janela e brise", color: "bg-sky-400" },
                    ].map((item) => (
                      <span
                        key={item.label}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[10px] font-medium text-muted-foreground"
                      >
                        <span className={`size-1.5 rounded-full ${item.color}`} aria-hidden="true" />
                        {item.label}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    As cores indicam incidência solar e carga térmica estimada; o esquema é ilustrativo e não está em escala.
                  </p>
                </div>

                <div className="space-y-3 p-3.5 sm:p-4">
                  {/* Cabeçalho do resultado + atalho no mobile para ir editar */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                        Resultado ao vivo · {dadosComodo.nome}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {`${horarioConsiderado} · Externo ${temperaturaModelo.toFixed(1).replace(".", ",")} °C · Alvo interno ${setpointC} °C · Sol ${irradianciaModelo} W/m²`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById("simulador-controles")?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        })
                      }
                      className="shrink-0 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-[11px] font-bold text-primary lg:hidden cursor-pointer"
                    >
                      Alterar dados ↓
                    </button>
                  </div>

                  {/* Slider de hora em 1 linha limpa (sem quebra esquisita no celular) */}
                  <label className="block space-y-1">
                    <span className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        Hora do dia:{" "}
                        <span className="font-mono text-primary">
                          {String(Math.floor(hora)).padStart(2, "0")}h
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Sol na fachada: {irradianciaModelo} W/m²
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      step={0.5}
                      value={hora}
                      onChange={(event) => setHora(Number(event.currentTarget.value))}
                      className="w-full accent-primary"
                      aria-label="Hora do dia"
                    />
                    <span className="block text-[11px] leading-relaxed text-muted-foreground">
                      Sol arredondado para um dia de céu limpo em março. Muda com o mês e a cidade: no alto verão, o
                      Norte recebe menos, e o Leste e o Oeste, mais.
                    </span>
                  </label>

                  {/* 4 indicadores limpos */}
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        label: "Carga sensível estimada",
                        value: simulacao ? `${Math.round(cargaSensibleTotalW)} W` : "—",
                        sub: simulacao
                          ? `${Math.round(capacidadeTermicaBtuH).toLocaleString("pt-BR")} BTU/h`
                          : "",
                        color: "text-orange-600",
                      },
                      {
                        label: "Carga por área",
                        value: simulacao
                          ? `${densidadeCargaWm2.toFixed(1).replace(".", ",")} W/m²`
                          : "—",
                        sub: `${areaPisoM2.toFixed(1).replace(".", ",")} m²`,
                        color: "text-emerald-700",
                      },
                      {
                        label: "Calor vindo só do sol",
                        value: simulacao ? `${Math.round(ganhoSolarTotalW)} W` : "—",
                        sub: `Fachada ${dadosOri.nome}`,
                        color: "text-amber-600",
                      },
                      {
                        label: "Energia estimada (AC)",
                        value: simulacao ? `${consumoMensalEstimadoKwh.toFixed(0)} kWh/mês` : "—",
                        sub: `${horasOperacaoDia}h/dia`,
                        color: "text-sky-700",
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-border bg-background/60 px-2.5 py-2"
                      >
                        <span className="block text-[10px] text-muted-foreground">
                          {item.label}
                        </span>
                        <span
                          className={`mt-0.5 block font-mono text-sm font-bold tabular-nums ${item.color}`}
                        >
                          {item.value}
                        </span>
                        {item.sub && (
                          <span className="block font-mono text-[9.5px] text-muted-foreground">
                            {item.sub}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] leading-relaxed text-sky-950">
                    <p className="font-semibold">Estimativa educativa, não dimensionamento de equipamento.</p>
                    <p className="mt-0.5 text-sky-900/90">
                      O resultado representa o calor estimado que altera a temperatura do ambiente, sob as
                      premissas escolhidas. O valor em BTU/h é uma conversão dessa estimativa, não a seleção
                      de um aparelho.
                    </p>
                  </div>

                  {diagnosticoVilao && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-snug text-amber-950">
                      <p className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-amber-800">
                        Principal contribuição estimada ({diagnosticoVilao.percentual}%)
                      </p>
                      <p className="mt-0.5 font-semibold">{diagnosticoVilao.titulo}</p>
                      <p className="mt-0.5 text-amber-900/90">{diagnosticoVilao.dica}</p>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => selecionarTipoComodo(tipoComodo)}
                      className="flex-1 rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-semibold text-foreground hover:border-primary/50 cursor-pointer"
                    >
                      Restaurar padrão
                    </button>
                    <button
                      type="button"
                      disabled={!simulacao}
                      onClick={() => {
                        if (simulacao) {
                          setCenarioBase({
                            cargaW: simulacao.cargaSensibleTotalW,
                            btuH: simulacao.capacidadeTermicaBtuH,
                            energiaKwh: simulacao.consumoMensalEstimadoKwh,
                            descricao: `${dadosComodo.nome} · ${dadosEnv.nome} · ${dadosCor.nome}`,
                          });
                        }
                      }}
                      className="flex-1 rounded-lg bg-[#255841] px-2.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4633] disabled:opacity-50 cursor-pointer"
                    >
                      {cenarioBase ? "Atualizar base A" : "Fixar cenário A"}
                    </button>
                    {cenarioBase && (
                      <button
                        type="button"
                        onClick={() => setCenarioBase(null)}
                        className="rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>

                  {cenarioBase && simulacao && (() => {
                    const diffW = simulacao.cargaSensibleTotalW - cenarioBase.cargaW;
                    const pctW =
                      cenarioBase.cargaW > 0 ? Math.round((-diffW / cenarioBase.cargaW) * 100) : 0;
                    const diffKwhMes = simulacao.consumoMensalEstimadoKwh - cenarioBase.energiaKwh;
                    const economiaReaisAno = -diffKwhMes * 12 * TARIFA_KWH_RS;
                    const melhorou = diffW <= -10;
                    const piorou = diffW >= 10;

                    return (
                      <div
                        className={`rounded-xl border p-3 space-y-2 ${
                          melhorou
                            ? "border-[#3A7D5E]/35 bg-[#EBF3EE]/80"
                            : piorou
                              ? "border-rose-200 bg-rose-50/70"
                              : "border-[#DCE4DF] bg-[#F7FAF8]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#255841]">
                            <TrendingDown className="size-3" /> Comparativo Antes (A) × Agora (B)
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-black ${
                              melhorou
                                ? "bg-[#255841] text-white"
                                : piorou
                                  ? "bg-rose-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {pctW > 0 ? `−${pctW}% carga` : pctW < 0 ? `+${Math.abs(pctW)}% carga` : "Sem variação"}
                          </span>
                        </div>

                        <p className="text-[10.5px] text-[#52605B] truncate">
                          Base A: <strong className="text-[#18221F]">{cenarioBase.descricao}</strong>
                        </p>

                        <div className="grid grid-cols-3 gap-1.5 text-center">
                          <div className="rounded-lg bg-white/90 border border-[#DCE4DF] px-2 py-1.5">
                            <span className="block text-[9px] text-[#7A8883]">Diferença (W)</span>
                            <strong
                              className={`font-mono text-xs font-black tabular-nums ${
                                melhorou ? "text-[#255841]" : piorou ? "text-rose-700" : "text-[#18221F]"
                              }`}
                            >
                              {diffW > 0 ? "+" : ""}
                              {Math.round(diffW)} W
                            </strong>
                          </div>
                          <div className="rounded-lg bg-white/90 border border-[#DCE4DF] px-2 py-1.5">
                            <span className="block text-[9px] text-[#7A8883]">BTU/h (A → B)</span>
                            <strong className="font-mono text-[10.5px] font-black text-[#18221F] tabular-nums">
                              {Math.round(cenarioBase.btuH / 1000)}k → {Math.round(simulacao.capacidadeTermicaBtuH / 1000)}k
                            </strong>
                          </div>
                          <div className="rounded-lg bg-white/90 border border-[#DCE4DF] px-2 py-1.5">
                            <span className="block text-[9px] text-[#7A8883]">Impacto/ano*</span>
                            <strong
                              className={`font-mono text-[11px] font-black tabular-nums ${
                                economiaReaisAno > 5
                                  ? "text-[#255841]"
                                  : economiaReaisAno < -5
                                    ? "text-rose-700"
                                    : "text-[#18221F]"
                              }`}
                            >
                              {economiaReaisAno >= 0
                                ? `−${formatarMoeda(economiaReaisAno)}`
                                : `+${formatarMoeda(Math.abs(economiaReaisAno))}`}
                            </strong>
                          </div>
                        </div>

                        <p className="text-[9px] text-[#7A8883]">
                          *Estimativa educativa ({diffKwhMes > 0 ? "+" : ""}
                          {diffKwhMes.toFixed(1).replace(".", ",")} kWh/mês × tarifa de exemplo R${" "}
                          {TARIFA_KWH_RS.toFixed(2).replace(".", ",")}/kWh).
                        </p>
                      </div>
                    );
                  })()}

                  <details className="border-t border-border pt-2 text-[11px] text-muted-foreground">
                    <summary className="cursor-pointer font-semibold text-foreground hover:text-primary">
                      Entender os valores técnicos (U, α, FS e T_sol-ar)
                    </summary>
                    <div className="mt-2 space-y-1.5 leading-relaxed">
                      <p>
                        <strong>U da parede ({uParede.toFixed(2).replace(".", ",")} W/m²·K):</strong>{" "}
                        mede quanto calor atravessa a parede ({dadosEnv.espessuraLabel}). Quanto{" "}
                        <strong>menor</strong>, melhor o isolamento.
                      </p>
                      <p>
                        <strong>α da tinta ({dadosCor.alpha.toFixed(2).replace(".", ",")}):</strong>{" "}
                        fração do sol absorvida pela cor externa ({Math.round(dadosCor.alpha * 100)}
                        %).
                      </p>
                      <p>
                        <strong>FS do vidro ({fatorSolarVidro.toFixed(2).replace(".", ",")}):</strong>{" "}
                        percentual do calor solar que entra pelo vidro (
                        {Math.round(fatorSolarVidro * 100)}%).
                      </p>
                      <p>
                        <strong>
                          T_sol-ar ({temperaturaSolArC.toFixed(1).replace(".", ",")} °C):
                        </strong>{" "}
                        temperatura equivalente na face externa ao somar ar quente + sol na tinta.
                      </p>
                      <p className="pt-1 opacity-80">{dadosComodo.notaTecnica}</p>
                      <p className="border-t border-border pt-2">
                        <strong>Escopo da estimativa:</strong> o modelo simplifica a exposição solar e considera
                        uma fachada. Não calcula a contribuição de cobertura, piso, ambientes vizinhos, umidade
                        e carga latente, nem a inércia térmica completa da construção.
                      </p>
                    </div>
                  </details>
                </div>
              </div>
            </div>

            {/* COLUNA DE CONTROLES — SEMPRE 100% VISÍVEL E ACESSÍVEL */}
            <div
              id="simulador-controles"
              className="order-1 scroll-mt-24 space-y-3 lg:order-2"
            >

              <div>
                <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Etapas da análise
                </p>
                <div
                  className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/50 p-1 sm:flex sm:flex-wrap"
                  role="tablist"
                  aria-label="Seções de ajuste do simulador"
                >
                  {[
                    { id: "dimensoes" as const, ordem: "01", titulo: "Ambiente" },
                    { id: "envoltoria" as const, ordem: "02", titulo: "Fachada" },
                    ...(modoSimulador === "especialista"
                      ? [{ id: "hvac" as const, ordem: "03", titulo: "Ar e energia" }]
                      : []),
                    {
                      id: "memoria" as const,
                      ordem: modoSimulador === "especialista" ? "04" : "03",
                      titulo: "Cargas térmicas",
                    },
                  ].map((aba) => (
                    <button
                      key={aba.id}
                      type="button"
                      role="tab"
                      aria-selected={abaAjusteAtiva === aba.id}
                      onClick={() => setAbaAjusteAtiva(aba.id)}
                      className={`rounded-lg px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                        abaAjusteAtiva === aba.id
                          ? "bg-card text-foreground shadow-xs ring-1 ring-border/70"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span className="mr-1.5 font-mono text-[9px] text-primary">{aba.ordem}</span>
                      {aba.titulo}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  {abaAjusteAtiva === "dimensoes"
                    ? "Informe o tipo de ambiente, as dimensões e as condições externas."
                    : abaAjusteAtiva === "envoltoria"
                      ? "Descreva a fachada, as aberturas e as proteções solares."
                      : abaAjusteAtiva === "hvac"
                        ? "Ajuste ventilação, cargas internas e premissas de operação."
                        : "Veja como cada parcela contribui para a carga estimada."}
                </p>
              </div>

              {/* Painel 1: Dimensões, Orientação e Clima */}
              {abaAjusteAtiva === "dimensoes" && (
                <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Ambiente, medidas e clima
                    </h3>
                    <span className="font-mono text-xs text-muted-foreground">
                      {areaPisoM2.toFixed(1).replace(".", ",")} m² ·{" "}
                      {(areaPisoM2 * peDireitoM).toFixed(1).replace(".", ",")} m³
                    </span>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-foreground">Que tipo de ambiente você quer analisar?</p>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label="Tipo de ambiente">
                      {(Object.keys(TIPOS_COMODO) as TipoComodoKey[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => selecionarTipoComodo(key)}
                          aria-pressed={tipoComodo === key}
                          className={`min-h-10 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            tipoComodo === key
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-background text-muted-foreground hover:border-primary/40"
                          }`}
                        >
                          {TIPOS_COMODO[key].nome}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <NumberControl
                      label="Comprimento"
                      value={comprimentoM}
                      min={1.2}
                      max={30}
                      step={0.1}
                      unit="m"
                      onChange={setComprimentoM}
                    />
                    <NumberControl
                      label="Largura"
                      value={larguraM}
                      min={1.2}
                      max={30}
                      step={0.1}
                      unit="m"
                      onChange={setLarguraM}
                    />
                    <NumberControl
                      label="Pé-direito (altura)"
                      value={peDireitoM}
                      min={2.2}
                      max={10}
                      step={0.1}
                      unit="m"
                      onChange={setPeDireitoM}
                    />
                  </div>

                  {modoSimulador === "simples" ? (
                    <div className="grid gap-4 sm:grid-cols-2 pt-1">
                      <div>
                        <p className="mb-2 text-xs font-medium text-foreground">
                          Como está o dia lá fora?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            {
                              key: "amena" as const,
                              label: "Dia ameno (29 °C)",
                              detail: `Pico ~${temperaturaArNaHora(dadosOri.horaPico, 21, 29).toFixed(1).replace(".", ",")} °C`,
                            },
                            {
                              key: "quente" as const,
                              label: "Dia quente (34 °C)",
                              detail: `Pico ~${temperaturaArNaHora(dadosOri.horaPico, 24, 34).toFixed(1).replace(".", ",")} °C`,
                            },
                          ].map((item) => (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => setCondicaoClimatica(item.key)}
                              aria-pressed={condicaoClimatica === item.key}
                              className={`rounded-xl border p-2.5 text-left cursor-pointer ${
                                condicaoClimatica === item.key
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-background hover:border-primary/40"
                              }`}
                            >
                              <span className="block text-xs font-semibold text-foreground">
                                {item.label}
                              </span>
                              <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                                {item.detail}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <NumberControl
                          label="Pessoas no cômodo"
                          value={ocupantes}
                          min={0}
                          max={30}
                          step={1}
                          unit="pessoas"
                          hint="~75 W por pessoa."
                          onChange={setOcupantes}
                        />
                        <NumberControl
                          label="Uso do ar (h/dia)"
                          value={horasOperacaoDia}
                          min={0}
                          max={24}
                          step={1}
                          unit="h/dia"
                          hint="Para kWh/mês."
                          onChange={setHorasOperacaoDia}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 pt-1">
                      <NumberControl
                        label="Temperatura externa do ar"
                        value={temperaturaExternaC}
                        min={-10}
                        max={50}
                        step={0.5}
                        unit="°C"
                        onChange={setTemperaturaExternaC}
                      />
                      <NumberControl
                        label={`Irradiância vertical (${dadosOri.nome})`}
                        value={irradianciaVerticalWm2}
                        min={0}
                        max={1200}
                        step={10}
                        unit="W/m²"
                        onChange={setIrradianciaVerticalWm2}
                      />
                    </div>
                  )}
                </section>
              )}

              {/* Painel 2: Parede, Cor e Janelas */}
              {abaAjusteAtiva === "envoltoria" && (
                <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Parede externa, cor e janelas
                    </h3>
                    <span className="font-mono text-xs text-muted-foreground">
                      Vidro: {areaVidroM2.toFixed(1).replace(".", ",")} m² (
                      {Math.round(percentualVidroEfetivo)}%)
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-2 text-xs font-medium text-foreground">Qual lado do cômodo dá para a rua?</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { key: "largura" as const, label: `Largura (${larguraM.toFixed(1).replace(".", ",")} m)` },
                          { key: "comprimento" as const, label: `Comprimento (${comprimentoM.toFixed(1).replace(".", ",")} m)` },
                        ].map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setLadoFachada(item.key)}
                            aria-pressed={ladoFachada === item.key}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              ladoFachada === item.key
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-background text-muted-foreground hover:border-primary/40"
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-medium text-foreground">Para que lado a janela está voltada?</p>
                      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Orientação solar da fachada">
                        {(Object.keys(ORIENTACOES) as OrientacaoKey[]).map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setOrientacao(key);
                              setIrradianciaVerticalWm2(ORIENTACOES[key].irradianciaReferenciaWm2);
                            }}
                            aria-pressed={orientacao === key}
                            className={`min-h-10 rounded-lg border px-1.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              orientacao === key
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-background text-muted-foreground hover:border-primary/40"
                            }`}
                          >
                            {ORIENTACOES[key].nome}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                        <strong className="text-foreground">{dadosOri.nome}:</strong> {dadosOri.dicaPratica}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-5 lg:grid-cols-2">
                    <div className="space-y-3">
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          1. Material e espessura da parede
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          A transmitância (<strong>U</strong>) depende do material e da{" "}
                          <strong>espessura</strong>: quanto menor o U, menos calor atravessa.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {(Object.keys(ENVOLTORIAS) as EnvoltoriaKey[]).map((key) => {
                          const item = ENVOLTORIAS[key];
                          const ativo = envoltoria === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setEnvoltoria(key);
                                setUParede(item.u);
                              }}
                              aria-pressed={ativo}
                              className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                ativo
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-background hover:border-primary/40"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-foreground">
                                  {item.nome}
                                </span>
                                <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                                  {item.transmitancia}
                                </span>
                              </div>
                              <span className="mt-0.5 block text-[10.5px] text-muted-foreground">
                                {item.detalhe}
                              </span>
                              <span className="mt-1 block text-[10.5px] font-medium text-foreground/85">
                                → {item.explicacaoPratica}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-1">
                        <p className="mb-1.5 text-xs font-semibold text-foreground">
                          2. Cor da tinta externa
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {(Object.keys(CORES_TINTA) as CorTintaKey[]).map((key) => {
                            const item = CORES_TINTA[key];
                            const ativo = corTinta === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setCorTinta(key)}
                                aria-pressed={ativo}
                                className={`flex min-w-0 items-center gap-2 rounded-lg border p-2 text-left cursor-pointer ${
                                  ativo
                                    ? "border-primary bg-primary/10"
                                    : "border-border bg-background hover:border-primary/40"
                                }`}
                              >
                                <span
                                  className="size-4 shrink-0 rounded-full border border-black/20"
                                  style={{ backgroundColor: item.hex }}
                                />
                                <span className="min-w-0">
                                  <span className="block truncate text-[10px] font-semibold text-foreground">
                                    {item.nome}
                                  </span>
                                  <span className="block font-mono text-[9px] text-muted-foreground">
                                    {Math.round(item.alpha * 100)}% sol
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          {dadosCor.explicacaoPratica}
                        </p>
                      </div>
                    </div>

                    {modoSimulador === "simples" ? (
                      <div className="space-y-3.5">
                        <div>
                          <p className="text-xs font-semibold text-foreground">
                            3. Janelas, proteção solar e vidro
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Sem sombra externa, janelas costumam ser a maior porta de entrada do
                            calor.
                          </p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block space-y-1">
                            <span className="block text-xs text-muted-foreground">
                              Tamanho da área de vidro
                            </span>
                            <select
                              value={percentualVidroSimples}
                              onChange={(event) =>
                                setPercentualVidroSimples(Number(event.currentTarget.value))
                              }
                              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                            >
                              <option value={12}>Pequena (banheiro) · 12%</option>
                              <option value={25}>Padrão de quarto · 25%</option>
                              <option value={30}>Média de sala · 30%</option>
                              <option value={35}>Ampla (escritório) · 35%</option>
                              <option value={50}>Bastante vidro · 50%</option>
                              <option value={70}>Pano de vidro · 70%</option>
                            </select>
                          </label>
                          <label className="block space-y-1">
                            <span className="block text-xs text-muted-foreground">
                              Posição na parede
                            </span>
                            <select
                              value={posicaoJanelas}
                              onChange={(event) =>
                                setPosicaoJanelas(event.currentTarget.value as PosicaoJanelaKey)
                              }
                              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                            >
                              <option value="centro">Centralizadas (meia altura)</option>
                              <option value="altas">Altas (próximas ao teto)</option>
                              <option value="baixas">Peitoril baixo / porta-janela</option>
                              <option value="distribuidas">Distribuídas</option>
                            </select>
                          </label>
                        </div>

                        <div>
                          <p className="mb-1.5 text-xs text-muted-foreground">
                            Proteção solar do lado de fora
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { label: "Sem sombra", sub: "0%", value: 0 },
                              { label: "Beiral", sub: "-40% sol", value: 40 },
                              { label: "Brise", sub: "-70% sol", value: 70 },
                            ].map((item) => (
                              <button
                                key={item.label}
                                type="button"
                                onClick={() => setReducaoSolarBrise(item.value)}
                                aria-pressed={reducaoSolarBrise === item.value}
                                className={`rounded-lg border px-2 py-2 text-center cursor-pointer ${
                                  reducaoSolarBrise === item.value
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border bg-background text-muted-foreground hover:border-primary/40"
                                }`}
                              >
                                <span className="block text-xs font-bold">{item.label}</span>
                                <span className="block font-mono text-[10px] opacity-80">
                                  {item.sub}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="mb-1.5 text-xs text-muted-foreground">
                            Tipo de vidro (quanto menor o FS, menos calor solar entra)
                          </p>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                            {(Object.keys(VIDROS) as TipoVidroKey[]).map((tipo) => {
                              const vidro = VIDROS[tipo];
                              const ativo = tipoVidro === tipo;
                              return (
                                <button
                                  key={tipo}
                                  type="button"
                                  onClick={() => selecionarTipoVidro(tipo)}
                                  aria-pressed={ativo}
                                  className={`rounded-lg border px-2.5 py-2 text-left text-xs cursor-pointer ${
                                    ativo
                                      ? "border-primary bg-primary/10 text-primary"
                                      : "border-border bg-background text-muted-foreground hover:border-primary/40"
                                  }`}
                                >
                                  <span className="block font-bold">{vidro.nome}</span>
                                  <span className="mt-0.5 block text-[10px]">
                                    Entra <strong>{Math.round(vidro.fs * 100)}%</strong> do sol
                                  </span>
                                  <span className="mt-0.5 block font-mono text-[9.5px] opacity-75">
                                    U={vidro.u} · FS={vidro.fs}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <NumberControl
                          label="Transmitância da parede (U)"
                          value={uParede}
                          min={0.15}
                          max={6}
                          step={0.05}
                          unit="W/(m²·K)"
                          hint={`Preset atual: ${dadosEnv.espessuraLabel}`}
                          onChange={setUParede}
                        />
                        <NumberControl
                          label="Área total das janelas"
                          value={areaVidroInformadaM2}
                          min={0}
                          max={Number((areaFachadaM2 * 0.8).toFixed(1))}
                          step={0.1}
                          unit="m²"
                          onChange={setAreaVidroInformadaM2}
                        />
                        <NumberControl
                          label="Transmitância do vidro (U)"
                          value={uVidro}
                          min={0.5}
                          max={7}
                          step={0.1}
                          unit="W/(m²·K)"
                          onChange={setUVidro}
                        />
                        <NumberControl
                          label="Fator solar do vidro (FS / g)"
                          value={fatorSolarVidro}
                          min={0.05}
                          max={0.95}
                          step={0.01}
                          unit="adim."
                          onChange={setFatorSolarVidro}
                        />
                        <NumberControl
                          label="Bloqueio solar por brise/beiral"
                          value={reducaoSolarBrise}
                          min={0}
                          max={95}
                          step={5}
                          unit="%"
                          onChange={setReducaoSolarBrise}
                        />
                        <label className="block space-y-1.5">
                          <span className="block text-xs text-muted-foreground">
                            Posição das janelas
                          </span>
                          <select
                            value={posicaoJanelas}
                            onChange={(event) =>
                              setPosicaoJanelas(event.currentTarget.value as PosicaoJanelaKey)
                            }
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                          >
                            <option value="centro">Centralizadas</option>
                            <option value="altas">Altas (junto ao teto)</option>
                            <option value="baixas">Baixas (peitoril baixo)</option>
                            <option value="distribuidas">Distribuídas</option>
                          </select>
                        </label>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Painel 3: HVAC (Modo Engenharia) */}
              {abaAjusteAtiva === "hvac" && modoSimulador === "especialista" && (
                <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Renovação de ar, cargas internas e eficiência do HVAC
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    <NumberControl
                      label="Renovação de ar"
                      value={renovacoesArHora}
                      min={0}
                      max={15}
                      step={0.1}
                      unit="ACH"
                      onChange={setRenovacoesArHora}
                    />
                    <NumberControl
                      label="Ocupantes (75 W/p)"
                      value={ocupantes}
                      min={0}
                      max={100}
                      step={1}
                      unit="pessoas"
                      onChange={setOcupantes}
                    />
                    <NumberControl
                      label="Luz e equipamentos"
                      value={ganhosInternosWm2}
                      min={0}
                      max={120}
                      step={1}
                      unit="W/m²"
                      onChange={setGanhosInternosWm2}
                    />
                    <NumberControl
                      label="Setpoint interno"
                      value={setpointC}
                      min={18}
                      max={28}
                      step={0.5}
                      unit="°C"
                      onChange={setSetpointC}
                    />
                    <NumberControl
                      label="Operação diária"
                      value={horasOperacaoDia}
                      min={0}
                      max={24}
                      step={1}
                      unit="h/dia"
                      onChange={setHorasOperacaoDia}
                    />
                    <NumberControl
                      label="Eficiência (COP)"
                      value={cop}
                      min={1.5}
                      max={6.5}
                      step={0.1}
                      unit="W/W"
                      onChange={setCop}
                    />
                    <NumberControl
                      label="Fator de carga mensal"
                      value={fatorCarga}
                      min={0.1}
                      max={1}
                      step={0.05}
                      unit="0 a 1"
                      hint="Média parcial frente ao pico."
                      onChange={setFatorCarga}
                    />
                  </div>
                </section>
              )}

              {/* Painel 4: De onde vem cada watt */}
              {abaAjusteAtiva === "memoria" && (
                <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs">
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-mono text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                        Decomposição térmica · Regime estacionário
                      </p>
                      <h3 className="mt-1 text-display text-lg font-bold text-foreground">
                        De onde vem cada watt no cômodo ({dadosComodo.nome})
                      </h3>
                    </div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {`Piso: ${areaPisoM2.toFixed(1)} m² · Fachada: ${areaFachadaM2.toFixed(1)} m² · Vidro: ${areaVidroM2.toFixed(1)} m²`}
                    </p>
                  </div>
                  {simulacao ? (
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        {
                          label: "Condução na parede",
                          value: cargaConducaoParedeW,
                          explicacao: `Calor do ar externo passando pela parede (${dadosEnv.espessuraLabel}).`,
                          formula: `U (${uParede}) × A_opaca (${simulacao.areaOpacaM2.toFixed(1)} m²) × ΔT (${Math.max(0, temperaturaModelo - setpointC).toFixed(1)} K)`,
                        },
                        {
                          label: "Sol absorvido pela parede",
                          value: ganhoSolarParedeW,
                          explicacao: `Extra de calor gerado pelo sol batendo na tinta ${dadosCor.nome}.`,
                          formula: `U (${uParede}) × A_opaca (${simulacao.areaOpacaM2.toFixed(1)} m²) × [α (${dadosCor.alpha}) × I (${irradianciaModelo}) / 25] × (1 - 0,5 × ${reducaoSolarBrise}%)`,
                        },
                        {
                          label: "Condução no vidro",
                          value: cargaVidroConducaoW,
                          explicacao: "Calor conduzido pelo vidro só pela diferença de temperatura.",
                          formula: `U_vid (${uVidro}) × A_vid (${areaVidroM2.toFixed(1)} m²) × ΔT (${Math.max(0, temperaturaModelo - setpointC).toFixed(1)} K)`,
                        },
                        {
                          label: "Sol pelo vidro",
                          value: ganhoSolarVidroW,
                          explicacao: "Radiação solar atravessando o vidro direto para dentro.",
                          formula: `A_vid (${areaVidroM2.toFixed(1)} m²) × I (${irradianciaModelo}) × FS (${fatorSolarVidro}) × (1 - ${reducaoSolarBrise}%)`,
                        },
                        {
                          label: "Renovação de ar",
                          value: cargaRenovacaoArW,
                          explicacao: "Calor trazido pelo ar externo que renova o ambiente.",
                          formula: `0,333 × ACH (${renovacoesArHora}) × Vol (${simulacao.volumeM3.toFixed(1)} m³) × ΔT (${Math.max(0, temperaturaModelo - setpointC).toFixed(1)} K)`,
                        },
                        {
                          label: "Cargas internas",
                          value: cargaInternaW,
                          explicacao: "Calor gerado dentro do cômodo por pessoas, luzes e aparelhos.",
                          formula: `${ocupantes} p × 75 W + ${areaPisoM2.toFixed(1)} m² × ${ganhosInternosWm2} W/m²`,
                        },
                      ].map((parcela) => {
                        const percentualTotal =
                          cargaSensibleTotalW > 0
                            ? Math.round((parcela.value / cargaSensibleTotalW) * 100)
                            : 0;
                        return (
                          <article
                            key={parcela.label}
                            className="rounded-xl border border-border bg-background/60 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-foreground">
                                {modoSimulador === "simples"
                                  ? rotulosSimples[parcela.label]
                                  : parcela.label}
                              </p>
                              <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                                {percentualTotal}%
                              </span>
                            </div>
                            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-primary">
                              {parcela.value.toFixed(0)} W
                            </p>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${Math.min(100, percentualTotal)}%` }}
                              />
                            </div>
                            <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                              {parcela.explicacao}
                            </p>
                            {modoSimulador === "especialista" && (
                              <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-muted-foreground/80">
                                {parcela.formula}
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-700">
                      A área das janelas deve respeitar o limite de 80% da área da fachada.
                    </p>
                  )}
                </section>
              )}
              {proximaEtapaMobile ? (
                <button
                  type="button"
                  onClick={() => setAbaAjusteAtiva(proximaEtapaMobile.id)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:hidden"
                >
                  {proximaEtapaMobile.label} <span aria-hidden="true">↓</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById("simulador-preview")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:hidden"
                >
                  Ver desenho e resultados <span aria-hidden="true">↓</span>
                </button>
              )}
            </div>
          </div>
          <details className="group rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <span>
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  Guia de decisão
                </span>
                <span className="mt-1 block text-sm font-bold text-foreground sm:text-base">
                  Erros comuns ao avaliar conforto térmico
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  Quatro verificações rápidas antes de escolher uma solução.
                </span>
              </span>
              <span aria-hidden="true" className="mt-1 text-sm text-primary transition-transform group-open:rotate-180">
                ⌄
              </span>
            </summary>
            <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
              {[
                {
                  erro: "Dimensionar o ar-condicionado só pela área do cômodo",
                  risco: "Orientação, vidro, sombreamento, ocupação e clima também alteram a carga. Uma regra única de W ou BTU por m² pode errar para cima ou para baixo.",
                  acao: "Use a estimativa apenas para comparar cenários. Para comprar ou especificar um equipamento, peça um cálculo de carga térmica completo.",
                },
                {
                  erro: "Contar com a cortina interna para bloquear o sol",
                  risco: "A radiação já atravessou o vidro; parte do calor fica dentro do ambiente.",
                  acao: "Quando possível, priorize sombra externa — como brise, toldo ou vegetação adequada — e avalie o fator solar do vidro.",
                },
                {
                  erro: "Manter a janela aberta nas horas mais quentes",
                  risco: "Se o ar externo estiver mais quente, a ventilação pode aumentar o calor interno.",
                  acao: "Ventile nos períodos mais amenos, sem deixar de atender às necessidades de renovação do ar e de segurança do ambiente.",
                },
                {
                  erro: "Assumir que todo mofo é condensação — ou todo mofo é vazamento",
                  risco: "Condensação, infiltração, vazamento e outras fontes de umidade podem produzir sinais parecidos, mas exigem correções diferentes.",
                  acao: "Observe quando e onde a umidade aparece. Corrija a fonte; se o problema persistir ou se espalhar, procure avaliação técnica.",
                },
              ].map((item, index) => (
                <article key={item.erro} className="rounded-xl border border-border bg-background/60 p-3.5">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-primary">
                    Verificação {String(index + 1).padStart(2, "0")}
                  </p>
                  <h3 className="mt-1 text-xs font-bold leading-snug text-foreground sm:text-sm">{item.erro}</h3>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                    <strong className="text-foreground">Por que importa: </strong>{item.risco}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                    <strong className="text-foreground">O que fazer: </strong>{item.acao}
                  </p>
                </article>
              ))}
            </div>
          </details>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TRILHA 02: FÍSICA DESCOMPLICADA — COM NAVEGAÇÃO RÁPIDA E PONTE PRÁTICA
      ══════════════════════════════════════════════════════════════════ */}
      {trilhaAtiva === "fisica" && (
        <div className="space-y-6">
          {!temaFisicaSelecionado ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                  Física descomplicada
                </h2>
                <p className="mt-1.5 max-w-[62ch] text-sm leading-relaxed text-[#55635D]">
                  Escolha um fenômeno abaixo para abrir a simulação interativa e entender como agir
                  no projeto.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {TEMAS_FISICA.map((tema) => (
                  <button
                    key={tema.id}
                    type="button"
                    onClick={() => {
                      setFenomenoAtivo(tema.id);
                      marcarExplorado(tema.id);
                    }}
                    className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[#DCE2DD] bg-white text-left transition-colors hover:border-[#255841] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] cursor-pointer"
                  >
                    <div>
                      <div className="aspect-[16/9] w-full overflow-hidden bg-[#E5EAE6]">
                        <img
                          src={tema.imagemThumb}
                          alt={tema.titulo}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="p-5">
                        <span className="font-mono text-xs text-[#C86D51]">{tema.etiqueta}</span>
                        <h3 className="mt-1 text-display text-xl font-medium text-[#18221F] transition-colors group-hover:text-[#255841]">
                          {tema.titulo}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#55635D]">
                          {tema.resumoCard}
                        </p>
                      </div>
                    </div>
                    <span className="mx-5 mb-4 border-t border-[#EAEDE8] pt-3 text-xs font-semibold text-[#255841]">
                      Abrir laboratório
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 rounded-2xl border border-[#DCE2DD] bg-white p-5 sm:p-7">
              {/* Sub-abas editoriais limpas entre os 5 laboratórios de física */}
              <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 border-b border-[#DCE2DD] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
                  {TEMAS_FISICA.map((tema) => {
                    const ativo = tema.id === fenomenoAtivo;
                    const lido = explorados.includes(tema.id);
                    return (
                      <button
                        key={tema.id}
                        type="button"
                        onClick={() => {
                          setFenomenoAtivo(tema.id);
                          marcarExplorado(tema.id);
                        }}
                        aria-pressed={ativo}
                        className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap pb-3 pt-1 text-sm font-semibold transition-colors cursor-pointer sm:!min-h-0 ${
                          ativo ? "text-[#255841]" : "text-[#55635D] hover:text-[#18221F]"
                        }`}
                      >
                        <span>{tema.titulo}</span>
                        {lido && !ativo && (
                          <span className="size-1.5 rounded-full bg-[#3A7D5E]" aria-hidden="true" />
                        )}
                        {ativo && (
                          <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#255841]" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="hidden shrink-0 pb-3 font-mono text-xs text-[#55635D] md:inline">
                  {temaFisicaSelecionado.etiqueta}
                </span>
              </div>

              <div className="mx-auto w-full max-w-5xl">
                <h3 className="text-display text-2xl font-medium leading-snug text-[#18221F] sm:text-3xl">
                  {temaFisicaSelecionado.headline}
                </h3>
                <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-[#55635D]">
                  {temaFisicaSelecionado.intro}
                </p>
              </div>

              {fenomenoAtivo === "mofo" && (
                <div className="space-y-4">
                  <FisicaCondensacaoLab />
                  <ListaOrientacoesPraticas
                    tituloSecao="Dúvidas práticas sobre umidade e mofo (toque para ler)"
                    itens={GUIAS_MOFO}
                  />
                </div>
              )}
              {fenomenoAtivo === "parede" && (
                <div className="space-y-4">
                  <FisicaInerciaLab />
                  <ListaOrientacoesPraticas
                    tituloSecao="Dúvidas práticas sobre paredes e isolamento (toque para ler)"
                    itens={GUIAS_PAREDE}
                  />
                </div>
              )}
              {fenomenoAtivo === "estufa" && (
                <div className="space-y-4">
                  <FisicaEspectroVidroLab />
                  <ListaOrientacoesPraticas
                    tituloSecao="Dúvidas práticas sobre janelas e sol (toque para ler)"
                    itens={GUIAS_VIDRO}
                  />
                </div>
              )}
              {fenomenoAtivo === "ventilacao" && <FisicaVentilacaoLab />}
              {fenomenoAtivo === "acustica" && <FisicaAcusticaLab />}

              {/* Ponte Teoria → Prática em tom areia editorial */}
              <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 rounded-xl border border-[#DCE2DD] bg-[#EFECE4] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#18221F]">
                    Aplicar esse fenômeno na prática
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#4A5853]">
                    {PRATICA_FISICA[fenomenoAtivo ?? "mofo"].texto}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {casoDoFenomeno && (
                    <button
                      type="button"
                      onClick={() => selecionarCasoReal(casoDoFenomeno, true)}
                      className="inline-flex items-center rounded-lg border border-[#255841]/35 bg-white px-3.5 py-2 text-xs font-semibold text-[#255841] transition-colors hover:border-[#255841] cursor-pointer"
                    >
                      Ver estudo de caso
                    </button>
                  )}
                  {fenomenoAtivo && botaoSimulador && (
                    <button
                      type="button"
                      onClick={() => testarFenomenoNoSimulador(fenomenoAtivo)}
                      className="inline-flex items-center rounded-lg bg-[#255841] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4633] cursor-pointer"
                    >
                      {botaoSimulador}
                    </button>
                  )}
                  {proximoTemaFisica && (
                    <button
                      type="button"
                      onClick={() => {
                        setFenomenoAtivo(proximoTemaFisica.id);
                        marcarExplorado(proximoTemaFisica.id);
                      }}
                      className="inline-flex items-center rounded-lg border border-[#DCE2DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841] cursor-pointer"
                    >
                      Próximo: {proximoTemaFisica.titulo}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function EducativoPage() {
  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] selection:bg-[#255841] selection:text-white">
      <main className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-8">
        <LaboratorioInterativo />
      </main>
    </div>
  );
}

export interface EducativoSearch {
  trilha?: TrilhaEducativoId;
  fisica?: TemaFisicaId;
  caso?: CasoEducativoId;
}

export const Route = createFileRoute("/educativo")({
  head: () => ({
    meta: [
      {
        title:
          "Laboratórios de Física Construtiva, Conforto Térmico, Luz e Mofo | Vector-X EcomindsX",
      },
      {
        name: "description",
        content:
          "Simuladores interativos gratuitos de arquitetura bioclimática: condensação e mofo (ISO 13788), inércia térmica, vidros solares, ventilação cruzada, acústica e iluminação natural.",
      },
      { property: "og:url", content: "https://vector.ecomindsx.com.br/educativo" },
      {
        property: "og:title",
        content: "Laboratórios Interativos de Conforto Térmico e Arquitetura Bioclimática | Vector-X",
      },
      {
        property: "og:description",
        content:
          "Teste na prática soluções contra calor excessivo, mofo, ruído e iluminação deficiente em simuladores interativos da EcomindsX.",
      },
    ],
    links: [{ rel: "canonical", href: "https://vector.ecomindsx.com.br/educativo" }],
  }),
  validateSearch: (search: Record<string, unknown>): EducativoSearch => {
    const trilhaRaw = typeof search.trilha === "string" ? search.trilha : undefined;
    const fisicaRaw = typeof search.fisica === "string" ? search.fisica : undefined;
    const casoRaw = typeof search.caso === "string" ? search.caso : undefined;
    const trilha = TRILHAS_EDUCATIVO_VALIDAS.includes(trilhaRaw as TrilhaEducativoId)
      ? (trilhaRaw as TrilhaEducativoId)
      : undefined;
    const fisica = TEMAS_FISICA_VALIDOS.includes(fisicaRaw as TemaFisicaId)
      ? (fisicaRaw as TemaFisicaId)
      : undefined;
    const caso = CASOS_EDUCATIVO_VALIDOS.includes(casoRaw as CasoEducativoId)
      ? (casoRaw as CasoEducativoId)
      : undefined;
    return {
      ...(trilha ? { trilha } : {}),
      ...(fisica ? { fisica } : {}),
      ...(caso ? { caso } : {}),
    };
  },
  component: EducativoPage,
});

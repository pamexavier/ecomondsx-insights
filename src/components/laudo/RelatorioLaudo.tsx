import { useLayoutEffect, useEffect, useRef, type ReactNode, type RefObject } from "react";
import ecomindsxLogo from "@/assets/ecomindsx-logo.png";
import type { CapturaSimulador3D } from "@/components/SimuladorSombreamento3D";
import type { MarcaLaudoConfig } from "@/components/laudo/LaudoChrome";
import {
  calcularDiagnosticoWellnessInterno,
  obterMedidasJanela,
  type AmbienteWellnessConfigurado,
  type ResumoWellnessParecer,
} from "@/components/laudo/PaginaWellnessInterno";
import {
  grupoFachada,
  MEDIDAS_UMIDADE,
  montarMateriais,
  montarPlanoAcao,
  PERFIL_FACHADA,
  type RiscoUmidade,
} from "@/components/laudo/conteudoLaudo";
import {
  CartaSolar,
  COR_BLOQUEIO,
  COR_ESTACAO,
  equinociosCoincidem,
  GraficoBarras,
  GraficoSolMensal,
  GraficoTemperatura,
  HorasDeSol,
  PlantaEntorno,
  PlantaSolComodo,
  ReguaUmidade,
  type EstacaoSolar,
  type EstadoHora,
} from "@/components/laudo/GraficosLaudo";
import type { EntornoMaquete } from "@/utils/entornoMaquete";
import {
  avaliarRepresentatividadeEstacao,
  descreverFonteDados,
  formatarChuvaAnual,
  formatarDistanciaComAlvo,
  formatarNumeroBr,
  notasDadosEstimados,
  periodoDadosEstacao,
  type EstacaoInmetResumo,
  type ExtremosMediosClima,
} from "@/lib/climaBrasil";
import { formatarMoedaEstimativa, formatarNumero } from "@/utils/calculosBioclimaticos";
import {
  areaPoligonoM2,
  calcularDuracaoSolarEstacoes,
  calcularIncidenciaFachada,
  calcularPerdaPorSetor,
  classificarOrigemObstaculo,
  descreverSolSulVerao,
  formatarDuracaoHorasBr,
  formatarMinutosHHMM,
  LIMITE_INCIDENCIA_VECTORX_GRAUS,
  verificarCoberturaAngularPerfil,
} from "@/utils/duracaoSolar";
import {
  calcularAnaliseSolComodo,
  calcularSolMensalDia15,
} from "@/utils/solComodo";
import type { PredioSimulado } from "@/utils/prediosSimulados";
import "./relatorio-laudo.css";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const ESTACOES: [string, string][] = [
  ["Verao", "Verão"],
  ["Outono", "Outono"],
  ["Inverno", "Inverno"],
  ["Primavera", "Primavera"],
];

export type PaginaListada = { id: string; nome: string };

/** Páginas do relatório, na ordem. Fonte única da numeração, do sumário e do menu. */
export function listarPaginasLaudo(p: {
  temClima: boolean;
  temEntorno: boolean;
  temVista3D: boolean;
  ambientes: AmbienteWellnessConfigurado[];
  telhadoCompartilhado?: boolean;
  incluirPotencialCondominio?: boolean;
  incluirAnexoTecnico?: boolean;
}): PaginaListada[] {
  const mostrarRecursos = !p.telhadoCompartilhado || Boolean(p.incluirPotencialCondominio);
  const comAnexo = p.incluirAnexoTecnico !== false;
  if (p.ambientes.length > 0) {
    const principais: PaginaListada[] = [
      { id: "laudo-sol-mensal", nome: "1. Bate sol aqui? Quando?" },
      { id: "laudo-sol-comodo", nome: "2. Até onde o sol entra no cômodo?" },
      { id: "laudo-luz-comodo", nome: "3. O cômodo fica claro sem acender a luz?" },
    ];
    if (!comAnexo) return principais;
    return [
      ...principais,
      { id: "laudo-zona", nome: "Anexo: Clima e zona bioclimática" },
      ...(p.temClima
        ? [
            { id: "laudo-ano", nome: "Anexo: O ano mês a mês" },
            { id: "laudo-umidade", nome: "Anexo: Umidade e mofo" },
          ]
        : []),
      { id: "laudo-carta", nome: "Anexo: Carta solar" },
      ...(p.temEntorno ? [{ id: "laudo-entorno", nome: "Anexo: Entorno" }] : []),
      ...(p.temVista3D ? [{ id: "laudo-3d", nome: "Anexo: Vista 3D" }] : []),
      { id: "laudo-comodos", nome: "Anexo: Materiais" },
      ...p.ambientes.map((a) => ({ id: `laudo-ar-${a.id}`, nome: `Anexo: ${a.nome} (vidro e ar)` })),
      ...(mostrarRecursos
        ? [
            {
              id: "laudo-recursos",
              nome: p.telhadoCompartilhado ? "Anexo: Potencial do condomínio" : "Anexo: Energia e água",
            },
          ]
        : []),
      { id: "laudo-plano", nome: "Anexo: Plano de ação" },
      { id: "laudo-normas", nome: "Anexo: Normas e checklist" },
    ];
  }
  return [
    { id: "laudo-capa", nome: "Resumo" },
    { id: "laudo-zona", nome: "Clima e zona bioclimática" },
    ...(p.temClima
      ? [
          { id: "laudo-ano", nome: "O ano mês a mês" },
          { id: "laudo-umidade", nome: "Umidade e mofo" },
        ]
      : []),
    { id: "laudo-carta", nome: "Carta solar" },
    { id: "laudo-horas", nome: "Sol hora a hora" },
    ...(p.temEntorno ? [{ id: "laudo-entorno", nome: "Entorno" }] : []),
    ...(p.temVista3D ? [{ id: "laudo-3d", nome: "Vista 3D" }] : []),
    { id: "laudo-comodos", nome: "Cômodos e materiais" },
    ...(mostrarRecursos
      ? [
          {
            id: "laudo-recursos",
            nome: p.telhadoCompartilhado ? "Potencial do condomínio" : "Energia e água",
          },
        ]
      : []),
    { id: "laudo-plano", nome: "Plano de ação" },
    { id: "laudo-normas", nome: "Normas e checklist" },
  ];
}

type Setor = {
  direcao: string;
  pico: any;
  afetaFachada: boolean;
  atrasDaFachada: boolean;
  bloqueio: { horas: string[] } | null;
};

export type RelatorioLaudoProps = {
  containerRef: RefObject<HTMLDivElement | null>;
  /** Força o A4 também no celular, para gerar o PDF. */
  modoA4: boolean;
  paginas: PaginaListada[];
  nomeProjeto: string;
  endereco: string;
  cidade: string;
  uf: string;
  municipioSlug?: string | null;
  altitudeMunicipioM?: number | null;
  codigoLaudo: string;
  marca?: MarcaLaudoConfig;
  dados: any;
  zona: string;
  zonaCodigo?: string;
  fachadaInformada: string;
  rotuloFachada: string;
  azimuteFachada: number;
  azimuteInformado: number;
  andar: number;
  alturaJanelaM: number;
  /** Contornos dos vizinhos, usados só quando não há imagem de satélite. */
  entornoPlanta: EntornoMaquete | null;
  clima: { estacao: EstacaoInmetResumo; distanciaKm: number } | null;
  risco: RiscoUmidade | null;
  extremos: ExtremosMediosClima | null;
  calculoSolar: any;
  percentualSol?: number | null;
  relevoReal: boolean;
  perfil: any[];
  setores: Setor[];
  direcaoPrincipal?: string;
  obstrucao: {
    direcao: string;
    anguloObstrucaoGraus: number | null;
    distanciaMetros?: number | null;
    alturaMetros?: number | null;
  } | null;
  /** Mapa com foto aérea ou fluxo solar; sem ele, desenha a planta. */
  mapaAereo: ReactNode | null;
  mapaBruto: any;
  raioEntornoM: number;
  lat?: number | null;
  lng?: number | null;
  anoRelevo: number | null;
  mesRelevo?: number | null;
  relevoAntigo: boolean;
  coberturaMascara?: number | null;
  cotaBaseM?: number | null;
  prediosSimulados: PredioSimulado[];
  resumoPredios?: string | null;
  vista3D: CapturaSimulador3D | null;
  ambientes: AmbienteWellnessConfigurado[];
  resumoWellness?: ResumoWellnessParecer | null;
  telhadoCompartilhado: boolean;
  incluirPotencialCondominio?: boolean;
  areaTelhado: any;
  chuvaMm?: number | null;
  radiacaoDiariaWhM2?: number | null;
  tempAnualLabeeeC?: number | null;
  umidadeAnualLabeeePct?: number | null;
  fotovoltaico: any;
  economiaSolar: any;
  economiaAgua: any;
  fluxoSolar: any;
};

const n0 = (v: number) => formatarNumero(v, 0);
const n1 = (v: number) => formatarNumero(v, 1);
const valido = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const positivo = (v: unknown): number | null => (valido(v) && v > 0 ? v : null);
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const listar = (l: string[]) =>
  l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;
const horarios = (n: number) => `${n} ${n === 1 ? "horário" : "horários"}`;

function estadoHora(d: any, azimuteFachada: number): EstadoHora {
  const elev = Number(d?.elevacao);
  if (!(elev > 0)) return "noite";
  const s = String(d?.status || "").toLowerCase();
  if (s === "pleno sol" || s === "meia sombra") return "sol";
  if (s.includes("obstru") || s.includes("vegeta")) return "bloqueado";
  if (s.includes("rasante")) return "rasante";
  const az = Number(d?.azimute);
  if (Number.isFinite(az)) {
    const inc = calcularIncidenciaFachada(elev, az, azimuteFachada);
    if (inc.rasante) return "rasante";
  }
  return "sem";
}

const lerEstacoes = (
  calculo: any,
  azimuteFachada: number,
  duracoesPorChave?: Map<string, number>,
): EstacaoSolar[] =>
  ESTACOES.map(([chave, nome]) => ({
    chave,
    nome,
    duracaoHoras: duracoesPorChave?.get(chave),
    horas: Object.entries(calculo?.[chave] ?? {})
      .map(([h, d]: [string, any]) => ({
        hora: parseFloat(h),
        estado: estadoHora(d, azimuteFachada),
        azimute: Number(d?.azimute) || 0,
        elevacao: Number(d?.elevacao) || 0,
      }))
      .filter((h) => Number.isFinite(h.hora))
      .sort((a, b) => a.hora - b.hora),
  }));

/* ───────────── Blocos ───────────── */

function Numeros({ itens, largo }: { itens: [string, ReactNode, ReactNode?][]; largo?: boolean }) {
  return (
    <div
      className={`num${largo ? " largo" : ""}`}
      style={{ ["--n" as string]: itens.length }}
    >
      {itens.map(([titulo, valor, texto]) => (
        <div key={titulo}>
          <h3>{titulo}</h3>
          <strong>{valor}</strong>
          {texto && <p>{texto}</p>}
        </div>
      ))}
    </div>
  );
}

function Tabela({
  cabecalho,
  linhas,
  className = "",
}: {
  cabecalho: ReactNode[];
  linhas: ReactNode[][];
  className?: string;
}) {
  return (
    <table className={`t ${className}`}>
      <thead>
        <tr>
          {cabecalho.map((c, i) => (
            <th key={i}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, i) => (
          <tr key={i}>
            {l.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const Secao = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="sec">
    <h3 className="h">{titulo}</h3>
    {children}
  </section>
);

const Lista = ({ itens }: { itens: string[] }) => (
  <ul>
    {itens.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);

const Duo = ({ itens }: { itens: [string, ReactNode][] }) => (
  <div className="duo">
    {itens.map(([t, x]) => (
      <div key={t}>
        <h3>{t}</h3>
        <p>{x}</p>
      </div>
    ))}
  </div>
);

// Vai dentro da página: na captura do PDF, os textos de um SVG só enxergam estilos que estejam junto dela.
const CSS_GRAFICOS = `
.pdf-page svg:not(.mapa *) text { font: 11px "Plus Jakarta Sans", sans-serif; fill: #52605b }
.pdf-page svg:not(.mapa *) .b { font-weight: 700; fill: #18221f }
.pdf-page svg:not(.mapa *) .g { font-weight: 700; font-size: 14px; fill: #18221f }
.pdf-page svg:not(.mapa *) .halo { paint-order: stroke; stroke: #fff; stroke-width: 4px }`;

const TAMANHOS = [1, 0.95, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7];

/** Folha A4. Se o conteúdo não couber, reduz letra e espaços juntos em vez de cortar. */
function Folha({ id, className = "", children }: { id: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const ajustar = () => {
    const folha = ref.current;
    const miolo = folha?.querySelector<HTMLElement>(".miolo");
    if (!folha || !miolo) return;
    for (const f of TAMANHOS) {
      folha.style.setProperty("--f", String(f));
      if (miolo.scrollHeight <= miolo.clientHeight + 1) return;
    }
  };
  useLayoutEffect(ajustar);
  useEffect(() => {
    let vivo = true;
    document.fonts?.ready.then(() => vivo && ajustar());
    window.addEventListener("resize", ajustar);
    return () => {
      vivo = false;
      window.removeEventListener("resize", ajustar);
    };
  }, []);
  return (
    <section ref={ref} id={id} className={`pdf-page ${className}`} onLoad={ajustar}>
      <style>{CSS_GRAFICOS}</style>
      {children}
    </section>
  );
}

/* ───────────── Relatório ───────────── */

export default function RelatorioLaudo(p: RelatorioLaudoProps) {
  const data = new Date().toLocaleDateString("pt-BR");
  const total = p.paginas.length;
  const tem = (id: string) => p.paginas.some((x) => x.id === id);
  const numero = (id: string) => p.paginas.findIndex((x) => x.id === id) + 1;

  const nomeMarca = p.marca?.nomeEscritorio?.trim() || "";
  const registro = p.marca?.registroProfissional?.trim() || "";
  const logo = p.marca?.logoDataUrl || "";
  const propria = Boolean(nomeMarca || logo);

  const topo = (texto: string) => (
    <header className="topo">
      {(logo || !propria) && (
        <img src={logo || ecomindsxLogo} alt={nomeMarca || "Vector-X by EcomindsX"} />
      )}
      <b>{propria ? nomeMarca || "Estudo bioclimático" : "Vector-X"}</b>
      <span>{propria ? registro : "por EcomindsX"}</span>
      <span className="fim">{texto}</span>
    </header>
  );
  const pe = (id: string, fonte: string) => (
    <footer className="pe">
      <span>{fonte}</span>
      <span>
        {p.codigoLaudo}, {data}
      </span>
      <span>
        {numero(id)} de {total}
      </span>
    </footer>
  );
  const pagina = (id: string, titulo: string, lead: ReactNode, corpo: ReactNode, fonte: string) =>
    tem(id) && (
      <Folha key={id} id={id}>
        {topo(p.nomeProjeto)}
        <div className="miolo">
          <h1>{titulo}</h1>
          {lead && <p className="lead">{lead}</p>}
          {corpo}
        </div>
        {pe(id, fonte)}
      </Folha>
    );

  /* Sol */
  const duracoesEstacoes =
    valido(p.lat) && valido(p.lng)
      ? calcularDuracaoSolarEstacoes({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
          passoMin: 1,
        })
      : null;
  const duracoesPorChave = duracoesEstacoes
    ? new Map(
        Object.values(duracoesEstacoes).map((d) => [d.chave, d.horasSolComVizinhos]),
      )
    : undefined;
  const estacoes = lerEstacoes(p.calculoSolar, p.azimuteFachada, duracoesPorChave);
  const horasSol = (e: EstacaoSolar) => e.horas.filter((h) => h.estado === "sol");
  const porEstacao = estacoes.map((e) => horasSol(e).length);
  const duracoesLista = duracoesEstacoes
    ? Object.values(duracoesEstacoes).map((d) => d.horasSolComVizinhos)
    : porEstacao;
  const minDur = Math.min(...duracoesLista);
  const maxDur = Math.max(...duracoesLista);
  const temDuracaoContinua = Boolean(duracoesEstacoes);
  const durVerao = duracoesPorChave?.get("Verao") ?? porEstacao[0] ?? 0;
  const durOutono = duracoesPorChave?.get("Outono") ?? porEstacao[1] ?? 0;
  const durInverno = duracoesPorChave?.get("Inverno") ?? porEstacao[2] ?? 0;
  const durPrimavera = duracoesPorChave?.get("Primavera") ?? porEstacao[3] ?? 0;
  const somaSolContinuo = duracoesEstacoes
    ? Object.values(duracoesEstacoes).reduce((s, d) => s + d.horasSolComVizinhos, 0)
    : null;
  const somaDiurnasContinuo = duracoesEstacoes
    ? Object.values(duracoesEstacoes).reduce((s, d) => s + d.horasDiurnas, 0)
    : null;
  const percentualSolContinuo =
    somaSolContinuo != null && somaDiurnasContinuo && somaDiurnasContinuo > 0
      ? Math.round((somaSolContinuo / somaDiurnasContinuo) * 1000) / 10
      : null;
  const todosIntervalos = duracoesEstacoes
    ? Object.values(duracoesEstacoes).flatMap((d) => d.intervalosComVizinhos)
    : [];
  const primeiraMinReal = todosIntervalos.length
    ? Math.min(...todosIntervalos.map((i) => i.inicioMin))
    : null;
  const ultimaMinReal = todosIntervalos.length
    ? Math.max(...todosIntervalos.map((i) => i.fimMin))
    : null;
  const todas = estacoes.flatMap((e) => horasSol(e).map((h) => h.hora));
  const primeira = todas.length ? Math.min(...todas) : null;
  const ultima = todas.length ? Math.max(...todas) : null;
  const turno =
    primeira == null || ultima == null
      ? "nenhum"
      : ultima <= 12
        ? "manhã"
        : primeira >= 12
          ? "tarde"
          : "dia";
  const semSol = estacoes
    .filter((e, i) => (duracoesEstacoes ? (e.duracaoHoras ?? 0) < 0.1 : porEstacao[i] === 0))
    .map((e) => e.nome.toLowerCase());
  const bloqueadas = estacoes.map((e) => e.horas.filter((h) => h.estado === "bloqueado").length);
  const maxBloqueadas = Math.max(...bloqueadas);
  const minBloqueadas = Math.min(...bloqueadas);
  const coberturaPerfil = verificarCoberturaAngularPerfil(
    Array.isArray(p.perfil) ? p.perfil : null,
    p.azimuteFachada,
  );
  const perdaPorSetor =
    valido(p.lat) && valido(p.lng)
      ? calcularPerdaPorSetor({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
          passoMin: 1,
        })
      : {};
  const poligonoReal = p.mapaBruto?.poligonoXY;
  const areaPoligono = areaPoligonoM2(poligonoReal);
  const alertaPoligonoIncompativel =
    p.telhadoCompartilhado && areaPoligono != null && areaPoligono > 2500
      ? `O contorno detectado no mapa tem cerca de ${n0(areaPoligono)} m² — área compatível com um lote ou conjunto inteiro, não com um bloco residencial isolado. Obstáculos dentro desse contorno podem pertencer à própria edificação ou conjunto.`
      : null;
  const bloqueadasHoras = duracoesEstacoes
    ? Object.values(duracoesEstacoes).map((d) => d.horasBloqueado)
    : null;
  const maxBloqHoras = bloqueadasHoras ? Math.max(...bloqueadasHoras) : null;
  const minBloqHoras = bloqueadasHoras ? Math.min(...bloqueadasHoras) : null;
  const temRasante = estacoes.some((e) => e.horas.some((h) => h.estado === "rasante"));
  const fachada = p.rotuloFachada.toLowerCase();
  const fachadaCurta = fachada.replace(/\s*\(.*\)$/, "");
  const grupo = grupoFachada(p.azimuteFachada);
  const perfil = PERFIL_FACHADA[grupo];
  const solCurtoNoVerao =
    grupo === "norte" && durVerao <= 4.5 && Math.max(durOutono, durInverno, durPrimavera) >= 6;

  const andarTexto =
    p.andar > 0
      ? `${p.andar}º andar (cerca de ${n1(p.alturaJanelaM)} m)`
      : `Térreo (cerca de ${n1(p.alturaJanelaM)} m)`;

  const fraseSolManchete = solCurtoNoVerao
    ? "Sol longo no outono, inverno e primavera; sol alto e rasante no verão"
    : {
        manhã: "Sol direto pela manhã",
        tarde: "Sol direto à tarde",
        dia: "Sol direto em vários períodos do dia",
        nenhum: "Luz difusa, sem sol direto",
      }[turno];

  const manchete = [
    fraseSolManchete,
    p.risco
      ? { alto: "com atenção à umidade no inverno", moderado: "com cuidado com a umidade no inverno", baixo: "com baixo risco de parede fria" }[
          p.risco.nivel
        ]
      : "",
  ]
    .filter(Boolean)
    .join(", ");

  const estacao = p.clima?.estacao ?? null;
  const mediaTempInmet =
    estacao?.meses?.length
      ? estacao.meses.reduce((s, m) => s + m.tempMedia, 0) / estacao.meses.length
      : null;
  const mesesUmidadeInmet = estacao?.meses?.filter((m) => m.umidadePct != null) ?? [];
  const mediaUmidadeInmet =
    mesesUmidadeInmet.length > 0
      ? mesesUmidadeInmet.reduce((s, m) => s + Number(m.umidadePct), 0) / mesesUmidadeInmet.length
      : null;

  const textoDuracaoFaixa =
    maxDur < 0.1
      ? "Nenhum"
      : temDuracaoContinua
        ? Math.abs(maxDur - minDur) < 0.15
          ? formatarDuracaoHorasBr(maxDur)
          : `${n1(minDur)} a ${formatarDuracaoHorasBr(maxDur)}`
        : minDur === maxDur
          ? horarios(maxDur)
          : `${minDur} a ${horarios(maxDur)}`;

  const textoEquinocios =
    Math.abs(Math.round(durOutono * 10) - Math.round(durPrimavera * 10)) >= 1
      ? `${n1(Math.min(durOutono, durPrimavera))} a ${formatarDuracaoHorasBr(Math.max(durOutono, durPrimavera))}`
      : formatarDuracaoHorasBr(durOutono);

  const sulComSolVerao = grupo === "sul" && durVerao >= 1.5;
  const descSulVerao =
    sulComSolVerao && duracoesEstacoes ? descreverSolSulVerao(duracoesEstacoes) : null;
  const emPeriodoSulVerao = descSulVerao?.emPeriodo ?? "nas manhãs";
  const perfilTextoDinamico = descSulVerao
    ? descSulVerao.resumoCompleto
    : sulComSolVerao
      ? `Sol direto no verão (cerca de ${formatarDuracaoHorasBr(durVerao)}).`
      : perfil.perfil;
  const ideaisDinamico = sulComSolVerao
    ? [
        `Home office ou estúdio (com proteção ${emPeriodoSulVerao} de verão)`,
        "Cozinha e área técnica",
        "Closet, banheiros e lavabo",
      ]
    : perfil.ideais;
  const motivoIdeaisDinamico = sulComSolVerao
    ? `Luz difusa na maior parte do ano; ${emPeriodoSulVerao} de verão, prever proteção contra ofuscamento em telas e ganho térmico.`
    : perfil.motivoIdeais;

  const resumoCapa = [
    `Imóvel na Zona Bioclimática ${p.zona}, fachada ${fachada}.`,
    maxDur >= 0.1
      ? solCurtoNoVerao
        ? `Recebe cerca de ${formatarDuracaoHorasBr(durInverno)} de sol direto no inverno e cerca de ${textoEquinocios} nos equinócios, mas apenas ${formatarDuracaoHorasBr(durVerao)} no verão (sol alto e rasante pelo critério de ${LIMITE_INCIDENCIA_VECTORX_GRAUS}°).`
        : descSulVerao
          ? `Recebe cerca de ${formatarDuracaoHorasBr(durVerao)} de sol direto ${descSulVerao.emPeriodo} de verão, ${descSulVerao.fraseEquinocios} e ${descSulVerao.fraseInverno}.`
          : `Duração estimada de sol direto entre ${textoDuracaoFaixa} por dia, conforme a estação.`
      : "A fachada recebe luz difusa ao longo do ano, sem incidência solar direta prolongada.",
    p.risco
      ? p.risco.mesesRiscoMofo > 0
        ? `Pela ISO 13788, paredes sem isolamento têm risco de bolor em ${p.risco.mesesRiscoMofo} de 12 meses.`
        : "Baixo risco de bolor por parede fria na simulação ISO 13788."
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const resumoFachadaDinamico: [string, string, string][] = sulComSolVerao
    ? [
        [
          "Sol",
          `${textoDuracaoFaixa}/dia`,
          descSulVerao?.resumoCurto ?? "Sol direto no verão, variando conforme a estação.",
        ],
        [
          "Ambientes",
          "Trabalho e apoio",
          `Home office ou estúdio (com proteção ${emPeriodoSulVerao} de verão), cozinha, closet e lavabo.`,
        ],
        [
          "Proteção",
          "Isolamento e controle",
          "Parede de baixa transmitância (EPS ou bloco celular), esquadria estanque e cortina ou brise para o verão.",
        ],
      ]
    : [
        [
          "Sol",
          maxDur >= 0.1 ? `${textoDuracaoFaixa}/dia` : "Luz difusa",
          solCurtoNoVerao
            ? "Mais longo no outono, inverno e primavera; mais alto e rasante no verão."
            : perfil.resumo[0][2],
        ],
        perfil.resumo[1],
        perfil.resumo[2],
      ];
  const temRecursos = tem("laudo-recursos");

  const acoes = montarPlanoAcao({
    azimute: p.azimuteFachada,
    rotuloFachada: fachada,
    zona: p.zona,
    percentualInsolacao: percentualSolContinuo ?? p.percentualSol,
    risco: p.risco,
    desafioInverno: p.dados?.desafio_inverno,
    desafioVerao: p.dados?.desafio_verao,
    potencialFotovoltaico: p.fotovoltaico,
    telhadoCompartilhado: p.telhadoCompartilhado,
    economiaSolar: p.economiaSolar,
    economiaAgua: p.economiaAgua,
    wellness: p.resumoWellness,
  });

  const avisoPredios = p.resumoPredios && (
    <p className="aviso">
      <b>Cenário simulado com prédio adicionado manualmente:</b> {p.resumoPredios}. O sol, a carta
      solar e o entorno deste relatório consideram esse cenário.
    </p>
  );

  /* ── Capa ── */
  const capa = (
    <Folha key="laudo-capa" id="laudo-capa" className="capa">
      <div className="cc">
        {topo(p.cidade && p.uf ? `${p.cidade}, ${p.uf}` : "")}
        <div className="miolo">
          <h1>{p.nomeProjeto}</h1>
          <p className="end">
            {p.endereco}. {andarTexto}, fachada {fachada}. Zona Bioclimática {p.zona}.
          </p>
          <h2>{manchete}</h2>
          <Numeros
            itens={[
              ["Zona bioclimática", p.zona, "ABNT NBR 15220-3:2024"],
              [
                "Sol direto",
                textoDuracaoFaixa,
                maxDur < 0.1 ? "a fachada recebe luz difusa" : "por dia, conforme a estação",
              ],
              p.risco
                ? [
                    "Risco de bolor",
                    p.risco.mesesRiscoMofo === 0
                      ? "Nenhum mês"
                      : `${p.risco.mesesRiscoMofo} ${p.risco.mesesRiscoMofo === 1 ? "mês" : "meses"}`,
                    "do ano, em paredes sem isolamento",
                  ]
                : ["Fachada", maiuscula(fachadaCurta), `azimute de ${Math.round(p.azimuteFachada)}°`],
            ]}
          />
          <h2>Resumo para decidir</h2>
          <p className="lead">{resumoCapa}</p>
          <Numeros itens={resumoFachadaDinamico} />
          <Secao titulo="Prioridades">
            <ol>
              {acoes.map((a) => (
                <li key={a.titulo}>
                  <b>{a.titulo}</b>
                </li>
              ))}
            </ol>
          </Secao>
          <Secao titulo="Neste relatório">
            <div className="sum">
              {p.paginas.slice(1).map((x) => (
                <a key={x.id} href={`#${x.id}`}>
                  {x.nome}
                  <span>{numero(x.id)}</span>
                </a>
              ))}
            </div>
          </Secao>
          {avisoPredios}
          <p className="nota">
            {p.relevoAntigo && p.anoRelevo && (
              <>
                <b>Data do relevo: {p.anoRelevo}.</b> Obras ou árvores posteriores devem ser confirmadas
                no Simulador 3D Real e em vistoria.{" "}
              </>
            )}
            {temRecursos
              ? "Estudo preliminar de apoio à decisão: áreas, implantação, sombreamentos recentes e premissas tarifárias devem ser confirmados em vistoria e projeto executivo."
              : "Estudo preliminar de apoio à decisão: áreas, implantação e sombreamentos recentes devem ser confirmados em vistoria e projeto executivo."}
          </p>
        </div>
        {pe("laudo-capa", [
      `${p.relevoReal ? "Trajetória solar e relevo por satélite" : "Trajetória solar calculada"}${
        p.anoRelevo
          ? `${p.relevoReal ? "" : ", relevo"} de ${p.mesRelevo ? `${String(p.mesRelevo).padStart(2, "0")}/` : ""}${p.anoRelevo}`
          : ""
      }`,
      valido(p.coberturaMascara) ? `Máscara do prédio: ${Math.round(p.coberturaMascara * 100)}%` : "",
      valido(p.cotaBaseM) ? `Cota do terreno: ${n0(p.cotaBaseM)} m` : "",
    ]
      .filter(Boolean)
      .join(". "))}
      </div>
    </Folha>
  );

  /* ── Zona ── */
  const diretrizes = (detalhadas: any, simples: any, texto: string): [string, string][] =>
    (Array.isArray(detalhadas) && detalhadas.length
      ? detalhadas.map((d: any) => [d.diretriz, d.detalhamento || ""] as [string, string])
      : (Array.isArray(simples) ? simples : []).map((d: string) => [d, texto] as [string, string])
    ).slice(0, 4);
  const conforto = diretrizes(
    p.dados?.diretrizes_conforto_detalhadas,
    p.dados?.estrategias_conforto,
    "Estratégia passiva recomendada para esta subzona.",
  );
  const resiliencia = diretrizes(
    p.dados?.diretrizes_resiliencia_detalhadas,
    p.dados?.estrategias_resiliencia,
    "Medida de resiliência física para o clima regional.",
  );
  const faixaTemp: [string, ReactNode, ReactNode] = p.extremos
    ? [
        "Mínima e máxima",
        `${n0(p.extremos.minInvernoC)} a ${n0(p.extremos.maxVeraoC)} °C`,
        `inverno e verão, INMET${estacao ? ` ${estacao.nome}` : ""}`,
      ]
    : p.dados?.temp_bulbo_seco_min != null && p.dados?.temp_bulbo_seco_max != null
      ? [
          "Faixa da subzona",
          `${n0(Number(p.dados.temp_bulbo_seco_min))} a ${n0(Number(p.dados.temp_bulbo_seco_max))} °C`,
          "critério NBR 15220",
        ]
      : ["Faixa da subzona", "Ver norma", "critério NBR 15220"];
  const doDado = (v: unknown, casas: number, unidade: string) =>
    v != null && v !== "" && Number.isFinite(Number(v))
      ? `${formatarNumero(Number(v), casas)}${unidade}`
      : "Sem dado";
  const tempMediaExibida =
    mediaTempInmet != null
      ? `${n1(mediaTempInmet)} °C`
      : doDado(p.dados?.temp_media ?? p.dados?.temperatura_media, 1, " °C");
  const umidadeMediaExibida =
    mediaUmidadeInmet != null
      ? `${n0(mediaUmidadeInmet)}%`
      : doDado(p.dados?.umidade_media, 0, "%");
  const radiacaoKwhDia = positivo(p.radiacaoDiariaWhM2) ? Number(p.radiacaoDiariaWhM2) / 1000 : null;
  const diferencaFonteLabeee =
    estacao &&
    ((valido(p.tempAnualLabeeeC) && mediaTempInmet != null && Math.abs(p.tempAnualLabeeeC - mediaTempInmet) >= 0.05) ||
      (valido(p.umidadeAnualLabeeePct) &&
        mediaUmidadeInmet != null &&
        Math.abs(p.umidadeAnualLabeeePct - mediaUmidadeInmet) >= 0.5));
  const zona = pagina(
    "laudo-zona",
    `Zona Bioclimática ${p.zona}`,
    p.dados?.resumo_climatico ||
      `${p.cidade} fica na Zona Bioclimática ${p.zona}${p.dados?.caracteristica ? ` (${p.dados.caracteristica})` : ""}.`,
    <>
      <Numeros
        itens={[
          [
            "Temperatura média",
            tempMediaExibida,
            estacao ? `média dos 12 meses, ${periodoDadosEstacao(estacao)}` : "média anual",
          ],
          faixaTemp,
          [
            "Umidade relativa",
            umidadeMediaExibida,
            estacao ? "média dos 12 meses, INMET" : "média anual do ar",
          ],
          radiacaoKwhDia != null
            ? [
                "Irradiação solar",
                `${formatarNumero(radiacaoKwhDia, 2)} kWh/m²·dia`,
                "média diária horizontal (LabEEE/UFSC)",
              ]
            : ["Radiação global", doDado(p.dados?.radiacao_media, 0, " W/m²"), "no plano horizontal"],
        ]}
      />
      {(p.dados?.desafio_inverno || p.dados?.desafio_verao) && (
        <Duo
          itens={[
            ["O que o inverno pede", p.dados?.desafio_inverno || "Sem exigência específica."],
            ["O que o verão pede", p.dados?.desafio_verao || "Sem exigência específica."],
          ]}
        />
      )}
      {conforto.length > 0 && (
        <Secao titulo="Estratégias de conforto térmico">
          <Tabela className="d2" cabecalho={["Estratégia", "Aplicação"]} linhas={conforto} />
        </Secao>
      )}
      {resiliencia.length > 0 && (
        <Secao titulo="Resiliência climática">
          <Tabela className="d2" cabecalho={["Medida", "Aplicação"]} linhas={resiliencia} />
        </Secao>
      )}
      <p className="nota">
        As diretrizes são referências para a subzona climática e devem ser compatibilizadas com
        implantação, orientação real dos vãos, ventilação, uso e requisitos do projeto.
        {diferencaFonteLabeee && (
          <>
            {" "}
            As médias anuais acima refletem a tabela mensal da estação INMET ({periodoDadosEstacao(estacao!)}).
            Na página climática da cidade, o resumo de referência usa a base LabEEE/UFSC (
            {valido(p.tempAnualLabeeeC) ? `${n1(p.tempAnualLabeeeC)} °C` : ""}
            {valido(p.tempAnualLabeeeC) && valido(p.umidadeAnualLabeeePct) ? " e " : ""}
            {valido(p.umidadeAnualLabeeePct) ? `${n0(p.umidadeAnualLabeeePct)}% UR` : ""}), o que
            explica pequenas variações entre séries climáticas.
          </>
        )}
      </p>
    </>,
    radiacaoKwhDia != null
      ? "ABNT NBR 15220-3:2024, INMET e LabEEE/UFSC"
      : "ABNT NBR 15220-3:2024 e INMET",
  );

  /* ── Ano e umidade ── */
  let ano: ReactNode = null;
  let umidade: ReactNode = null;
  if (p.clima && p.risco) {
    const est = p.clima.estacao;
    const meses = est.meses;
    const quente = meses.reduce((a, m) => (m.tempMax > a.tempMax ? m : a), meses[0]);
    const frio = meses.reduce((a, m) => (m.tempMin < a.tempMin ? m : a), meses[0]);
    const chuvosos = meses.filter((m) => m.chuvaMm != null);
    const chuvoso = chuvosos.length
      ? chuvosos.reduce((a, m) => ((m.chuvaMm ?? 0) > (a.chuvaMm ?? 0) ? m : a), chuvosos[0])
      : null;
    const aviso = avaliarRepresentatividadeEstacao(
      p.clima.distanciaKm,
      p.altitudeMunicipioM,
      est.altitude,
    ).aviso;
    const rotulos = meses.map((m) => m.mesCurto);
    ano = pagina(
      "laudo-ano",
      "O ano mês a mês",
      `${quente.mesNome} tem as máximas mais altas e ${frio.mesNome.toLowerCase()} tem as mínimas mais baixas.${
        chuvoso ? ` O mês que mais chove é ${chuvoso.mesNome.toLowerCase()}.` : ""
      }`,
      <>
        <Numeros
          itens={[
            ["Pico de calor", `${n1(quente.tempMax)} °C`, quente.mesNome.toLowerCase()],
            ["Mês mais frio", `${n1(frio.tempMin)} °C`, frio.mesNome.toLowerCase()],
            ["Chuva no ano", `${formatarChuvaAnual(est)} mm`, "acumulada"],
            [
              "Mês mais chuvoso",
              chuvoso ? `${formatarNumeroBr(chuvoso.chuvaMm, 1)} mm` : "Sem dado",
              chuvoso?.mesNome.toLowerCase(),
            ],
          ]}
        />
        {aviso && (
          <p className="aviso">
            <b>Atenção:</b> {aviso}
          </p>
        )}
        <Secao titulo="Temperatura (°C)">
          <GraficoTemperatura meses={meses} />
        </Secao>
        <Secao titulo="Chuva (mm)">
          <GraficoBarras
            valores={meses.map((m) => m.chuvaMm)}
            rotulos={rotulos}
            cor="#2F6DB5"
            destaques={chuvoso ? [meses.indexOf(chuvoso)] : []}
            descricao="Chuva média por mês, em milímetros"
          />
        </Secao>
        <div className="rolar">
          <Tabela
            className="mes"
            cabecalho={["", ...meses.map((m) => `${m.mesCurto}${m.temperaturaEstimada ? "*" : ""}`)]}
            linhas={[
              ["Máxima (°C)", ...meses.map((m) => n1(m.tempMax))],
              ["Média (°C)", ...meses.map((m) => n1(m.tempMedia))],
              ["Mínima (°C)", ...meses.map((m) => n1(m.tempMin))],
              ["Umidade (%)", ...meses.map((m) => formatarNumeroBr(m.umidadePct, 0))],
              [
                "Chuva (mm)",
                ...meses.map((m) => `${formatarNumeroBr(m.chuvaMm, 1)}${m.chuvaEstimada ? "†" : ""}`),
              ],
            ]}
          />
        </div>
        <p className="nota">
          {descreverFonteDados(
            est,
            typeof p.lat === "number" &&
              typeof p.lng === "number" &&
              Number.isFinite(p.lat) &&
              Number.isFinite(p.lng) &&
              (p.lat !== 0 || p.lng !== 0)
              ? { lat: p.lat, lng: p.lng, alvo: "imovel" }
              : null,
          )}{" "}
          Estação automática de apoio: {est.nome} ({est.codigoWmo}),{" "}
          {formatarDistanciaComAlvo(
            p.clima.distanciaKm,
            typeof p.lat === "number" &&
              typeof p.lng === "number" &&
              Number.isFinite(p.lat) &&
              Number.isFinite(p.lng) &&
              (p.lat !== 0 || p.lng !== 0)
              ? "imovel"
              : "cidade",
          )}
          {est.altitude != null ? `, altitude de ${n0(est.altitude)} m` : ""}.{" "}
          {notasDadosEstimados(est).join(" ")}
        </p>
      </>,
      `${periodoDadosEstacao(est)}. Vento e orvalho: INMET 2021–2025`,
    );

    const r = p.risco;
    const mes = r.mesMaisFrio.mesNome.toLowerCase();
    umidade = pagina(
      "laudo-umidade",
      "Umidade e mofo",
      r.nivel === "alto"
        ? `O risco é alto. Em ${mes}, um canto de parede sem isolamento pode ficar frio o bastante para ${
            r.tempCantoFrioC < r.pontoOrvalhoC ? "o ar deixar água nele" : "criar bolor"
          }.`
        : r.nivel === "moderado"
          ? `O risco é moderado. Em ${mes}, cantos frios sem isolamento ficam abaixo do limite para bolor${
              r.tempCantoFrioC > r.pontoOrvalhoC ? ", mesmo sem a parede suar" : ""
            }.`
          : `${
              r.paredeNaoEsfria
                ? `A parede não esfria o bastante para mofar, nem em ${mes}.`
                : "O risco de bolor por parede fria é baixo."
            } O cuidado principal é ventilar para a umidade do ar não ficar parada.`,
      <>
        <Numeros
          itens={[
            ["Canto sem isolante", `${n1(r.tempCantoFrioC)} °C`, `em ${mes}, com mínima média ${r.ajusteAltitudeC ? "estimada " : ""}de ${n1(r.mesMaisFrio.tempMin)} °C`],
            ["Ponto de orvalho", `${n1(r.pontoOrvalhoC)} °C`, "abaixo disso, a água condensa"],
            ["Limite para bolor", `${n1(r.tempCriticaMofoC)} °C`, "com 80% de umidade na superfície"],
            ["Meses com risco de bolor", `${r.mesesRiscoMofo} de 12`, "no ano"],
          ]}
        />
        <Secao titulo="O canto da parede comparado aos limites">
          <ReguaUmidade canto={r.tempCantoFrioC} orvalho={r.pontoOrvalhoC} bolor={r.tempCriticaMofoC} />
        </Secao>
        <Secao titulo="Como prevenir">
          <Lista itens={MEDIDAS_UMIDADE[r.nivel]} />
        </Secao>
        <Secao titulo="Premissas do cálculo">
          <p>
            Simulação higrotérmica conforme ISO 13788:2012 (limiar de mofo a 80% UR) e Magnus-Tetens
            (orvalho a 100% UR). Considera dormitório fechado a 20 °C e 72% UR interna, em parede
            externa de concreto sem isolamento (U = 3,70 W/m²·K, Rsi = 0,25 m²·K/W), frente às mínimas
            mensais da estação INMET{" "}
            {est.normal9120?.temperatura
              ? `${est.normal9120.codigo} (Normal 1991–2020)`
              : `${est.codigoWmo} (2021–2025)`}
            {r.ajusteAltitudeC
              ? `, ajustadas em ${r.ajusteAltitudeC > 0 ? "+" : "−"}${n1(Math.abs(r.ajusteAltitudeC))} °C pela diferença de altitude entre o município e a estação (0,6 °C a cada 100 m)`
              : ""}
            .
          </p>
        </Secao>
      </>,
      `ISO 13788:2012 e ${periodoDadosEstacao(est)}`,
    );
  }

  /* ── Carta solar ── */
  const temSolar = estacoes.some((e) => e.horas.length > 0);
  const nomeObst = p.obstrucao?.direcao.toLowerCase();
  const carta = pagina(
    "laudo-carta",
    "O caminho do sol",
    temSolar
      ? `${
          turno === "nenhum"
            ? "Nenhum dos horários avaliados tem sol direto na fachada."
            : `${
                turno === "manhã"
                  ? "O sol direto chega de manhã"
                  : turno === "tarde"
                    ? "O sol direto chega à tarde"
                    : "O sol direto aparece em vários momentos do dia"
              }${
                semSol.length
                  ? `, mas não ${listar(semSol.map((s) => (s === "primavera" ? "na primavera" : `no ${s}`)))}.`
                  : " em todas as estações."
              }`
        }${
          percentualSolContinuo != null
            ? ` Nas 4 datas-chave, ${n1(percentualSolContinuo)}% do tempo diurno tem sol direto (em passo de 1 minuto${valido(p.percentualSol) ? `; na grade de horas cheias: ${n1(p.percentualSol)}%` : ""}).`
            : valido(p.percentualSol)
              ? ` No ano, ${n1(p.percentualSol)}% dos horários diurnos avaliados têm sol direto.`
              : ""
        }`
      : "Dados solares indisponíveis para esta análise.",
    temSolar && (
      <>
        {Math.abs(((p.azimuteFachada - p.azimuteInformado + 540) % 360) - 180) >= 5 && (
          <p className="base">
            Orientação informada: {p.fachadaInformada}. Orientação confirmada para o cálculo:{" "}
            <b>{Math.round(p.azimuteFachada)}°</b>.
          </p>
        )}
        <div className="cs">
          <CartaSolar estacoes={estacoes} azimuteFachada={p.azimuteFachada} perfil={p.perfil} />
          <div>
            <h3>Como ler</h3>
            <p>
              O centro é o céu acima da casa e a borda é o horizonte. A parte verde é o que a janela
              enxerga. A faixa cinza é o céu tapado por prédios ou árvores.
            </p>
            {(
              [
                [COR_ESTACAO.Verao, "Verão"],
                [
                  COR_ESTACAO.Outono,
                  equinociosCoincidem(estacoes)
                    ? "Outono e primavera (mesmo caminho)"
                    : "Outono (linha cheia) e primavera (tracejada)",
                ],
                [COR_ESTACAO.Inverno, "Inverno"],
              ] as const
            ).map(([cor, t]) => (
              <p key={t} className="lg">
                <i style={{ background: cor }} />
                {t}
              </p>
            ))}
            <p className="lg">
              <i style={{ background: COR_BLOQUEIO, borderRadius: 0 }} />
              Bloqueado por obstáculo
            </p>
            <p className="lg">
              <i style={{ border: "0.5mm dashed #B4690E", background: "#FEF3C7" }} />
              Sol rasante (&gt; {LIMITE_INCIDENCIA_VECTORX_GRAUS}°)
            </p>
            <p className="lg">
              <i style={{ border: "0.5mm solid #7A8883" }} />
              Atrás da fachada
            </p>
          </div>
        </div>
        <Numeros
          itens={estacoes.map((e, i) => [
            e.nome,
            e.duracaoHoras != null ? formatarDuracaoHorasBr(e.duracaoHoras) : horarios(porEstacao[i]),
            "de sol direto",
          ])}
        />
        {temRasante && (
          <p className="nota">
            Pelo critério adotado pelo Vector-X, sol muito rasante (ângulo de incidência acima de{" "}
            {LIMITE_INCIDENCIA_VECTORX_GRAUS}° em relação à perpendicular da janela) é sinalizado
            como &ldquo;Sol rasante&rdquo; e não entra na contagem de sol direto.
          </p>
        )}
        {!coberturaPerfil.completa && coberturaPerfil.aviso && (
          <p className="aviso">{coberturaPerfil.aviso}</p>
        )}
        {p.obstrucao ? (
          <Secao titulo={`Maior obstrução solar: ${nomeObst}`}>
            <p>
              {p.obstrucao.distanciaMetros != null && `Obstáculo a ${n0(p.obstrucao.distanciaMetros)} m`}
              {p.obstrucao.alturaMetros != null &&
                `, com ${n1(p.obstrucao.alturaMetros)} m de altura sobre o terreno`}
              {p.obstrucao.distanciaMetros != null && ". "}
              {p.obstrucao.anguloObstrucaoGraus != null &&
                `Ângulo de obstrução: ${n1(p.obstrucao.anguloObstrucaoGraus)}°.`}
            </p>
          </Secao>
        ) : (
          <p className="nota">Nenhum obstáculo bloqueia o sol desta fachada nos horários avaliados.</p>
        )}
      </>
    ),
    `Geometria solar estereográfica${p.relevoReal ? " e máscara de obstrução do relevo (DSM)" : ""}`,
  );

  /* ── Hora a hora ── */
  const faixa = (e: EstacaoSolar, deHora: number, ateHora: number) => {
    const durEst = duracoesEstacoes?.[e.chave as keyof typeof duracoesEstacoes];
    const iniTurno = deHora * 60;
    const fimTurno = (ateHora + 1) * 60;
    if (durEst) {
      const trechos = durEst.intervalosComVizinhos
        .map((iv) => ({
          ini: Math.max(iv.inicioMin, iniTurno),
          fim: Math.min(iv.fimMin, fimTurno),
        }))
        .filter((iv) => iv.fim - iv.ini >= 5);
      if (trechos.length > 0) {
        return trechos
          .map((t) => `${formatarMinutosHHMM(t.ini)}–${formatarMinutosHHMM(t.fim)}`)
          .join(", ");
      }
    }
    const l = e.horas.filter((h) => h.hora >= deHora && h.hora <= ateHora);
    const s = l.filter((h) => h.estado === "sol").map((h) => h.hora);
    const b = l.filter((h) => h.estado === "bloqueado").map((h) => `${h.hora}h`);
    const r = l.filter((h) => h.estado === "rasante");
    if (s.length) return s.length === 1 ? `${s[0]}h` : `${s[0]}h–${s[s.length - 1]}h`;
    if (b.length) return `Bloqueado (${b.join(", ")})`;
    if (r.length) return "Sol rasante";
    return "Luz difusa";
  };
  const intervalosVisiveisTodos = todosIntervalos.filter((iv) => iv.fimMin - iv.inicioMin >= 5);
  const manhaVisiveis = intervalosVisiveisTodos.filter((iv) => iv.fimMin <= 12 * 60 + 30);
  const tardeVisiveis = intervalosVisiveisTodos.filter((iv) => iv.inicioMin >= 15 * 60);
  const meioDiaVisiveis = intervalosVisiveisTodos.filter(
    (iv) => iv.fimMin > 12 * 60 + 30 && iv.inicioMin < 15 * 60,
  );
  const doisPeriodosSeparados =
    manhaVisiveis.length > 0 && tardeVisiveis.length > 0 && meioDiaVisiveis.length === 0;
  const leadHoras = doisPeriodosSeparados
    ? `O sol direto entra na fachada ${fachadaCurta} em dois períodos, de manhã (${formatarMinutosHHMM(Math.min(...manhaVisiveis.map((i) => i.inicioMin)))}–${formatarMinutosHHMM(Math.max(...manhaVisiveis.map((i) => i.fimMin)))}) e no fim da tarde (${formatarMinutosHHMM(Math.min(...tardeVisiveis.map((i) => i.inicioMin)))}–${formatarMinutosHHMM(Math.max(...tardeVisiveis.map((i) => i.fimMin)))}), conforme a estação.`
    : intervalosVisiveisTodos.length > 0
      ? `O sol direto entra na fachada ${fachadaCurta} entre ${formatarMinutosHHMM(Math.min(...intervalosVisiveisTodos.map((i) => i.inicioMin)))} e ${formatarMinutosHHMM(Math.max(...intervalosVisiveisTodos.map((i) => i.fimMin)))}, conforme a estação.`
      : primeiraMinReal != null && ultimaMinReal != null
        ? `O sol direto entra na fachada ${fachadaCurta} entre ${formatarMinutosHHMM(primeiraMinReal)} e ${formatarMinutosHHMM(ultimaMinReal)}, conforme a estação.`
        : primeira == null
          ? `A fachada ${fachadaCurta} não recebe sol direto nos horários avaliados: a luz é difusa o dia todo.`
          : primeira === ultima
            ? `O sol bate na fachada ${fachadaCurta} por volta das ${primeira}h.`
            : `O sol bate na fachada ${fachadaCurta} entre ${primeira}h e ${ultima}h, conforme a estação.`;
  const horas = pagina(
    "laudo-horas",
    "Quando o sol entra",
    leadHoras,
    <>
      <Secao titulo={`Sol direto na fachada, janela a ${n1(p.alturaJanelaM)} m`}>
        <HorasDeSol estacoes={estacoes} />
      </Secao>
      <Secao titulo="Por turno do dia">
        <div className="rolar">
          <Tabela
            cabecalho={["Estação", "Manhã (6h–10h)", "Meio-dia (11h–14h)", "Tarde (15h–18h)", "Resumo"]}
            linhas={estacoes.map((e) => {
              const s = horasSol(e).map((h) => h.hora);
              const durEst = duracoesEstacoes?.[e.chave as keyof typeof duracoesEstacoes];
              const durTexto =
                e.duracaoHoras != null ? formatarDuracaoHorasBr(e.duracaoHoras) : horarios(s.length);
              const ivsTexto = durEst
                ? durEst.intervalosComVizinhos.filter((iv) => iv.fimMin - iv.inicioMin >= 5)
                : [];
              const resumoEstacao =
                ivsTexto.length > 0
                  ? `${ivsTexto.map((iv) => `${iv.inicioTexto}–${iv.fimTexto}`).join(", ")} (${durTexto})`
                  : s.length
                    ? `${s.length === 1 ? `${s[0]}h` : `${s[0]}h a ${s[s.length - 1]}h`} (${durTexto})`
                    : e.duracaoHoras && e.duracaoHoras >= 0.1
                      ? durTexto
                      : "Só luz difusa";
              return [
                e.nome,
                faixa(e, 6, 10),
                faixa(e, 11, 14),
                faixa(e, 15, 18),
                resumoEstacao,
              ];
            })}
          />
        </div>
      </Secao>
      <Duo
        itens={[
          [
            "O que bloqueia o sol",
            (() => {
              const semBloqueio = maxBloqHoras != null ? maxBloqHoras < 0.05 : maxBloqueadas === 0;
              if (semBloqueio) {
                return "Nenhum obstáculo mapeado bloqueia o sol desta fachada nos horários avaliados.";
              }
              const principalSetor = p.setores.find(
                (s) => p.direcaoPrincipal && s.direcao === p.direcaoPrincipal,
              );
              const origemPrin = classificarOrigemObstaculo(
                principalSetor?.pico?.ponto,
                poligonoReal,
                principalSetor?.pico?.ponto?.mascara,
              );
              const sujeito =
                origemPrin.codigo === "vizinho" ? "Os vizinhos tiram" : "Os obstáculos tiram";
              const detalheOrigem =
                origemPrin.codigo === "proprio_predio"
                  ? " (dentro do contorno do próprio prédio ou conjunto)"
                  : "";
              return `${
                p.obstrucao?.distanciaMetros != null
                  ? `O principal obstáculo está a ${n0(p.obstrucao.distanciaMetros)} m, na direção ${nomeObst}${detalheOrigem}. `
                  : ""
              }${sujeito} ${
                maxBloqHoras != null && minBloqHoras != null
                  ? Math.abs(maxBloqHoras - minBloqHoras) < 0.1
                    ? formatarDuracaoHorasBr(maxBloqHoras)
                    : `de ${minBloqHoras < 0.05 ? "0" : n1(minBloqHoras)} a ${formatarDuracaoHorasBr(maxBloqHoras)}`
                  : minBloqueadas === maxBloqueadas
                    ? horarios(maxBloqueadas)
                    : `de ${minBloqueadas} a ${horarios(maxBloqueadas)}`
              } de sol por dia, conforme a estação.`;
            })(),
          ],
          ["O que isso muda", perfilTextoDinamico],
        ]}
      />
    </>,
    p.relevoReal ? "Trajetória solar (passo 1 min) e relevo por satélite (DSM)" : "Trajetória solar calculada (passo 1 min)",
  );

  /* ── Entorno ── */
  const formatarPerdaMin = (min: number) =>
    min >= 60 ? formatarDuracaoHorasBr(min / 60) : `${Math.round(min)} min`;
  const lidosBase = p.setores.filter((s) => s.pico || s.bloqueio?.horas?.length);
  const lidos = lidosBase.map((s) => {
    const perda = perdaPorSetor[s.direcao] ?? null;
    const afetaPorDuracao = Boolean(perda && perda.totalMinutos >= 1);
    const afetaReal = Boolean(s.afetaFachada || afetaPorDuracao);
    const origem = classificarOrigemObstaculo(
      s.pico?.ponto,
      poligonoReal,
      s.pico?.ponto?.mascara,
    );
    return { ...s, perda, afetaReal, origem };
  });
  const afetam = lidos.filter((s) => s.afetaReal).length;
  const livres = lidos.length - afetam;
  const principal = lidos.find((s) => p.direcaoPrincipal && s.direcao === p.direcaoPrincipal);
  const semLeitura = p.setores
    .filter((s) => !lidosBase.includes(s))
    .map((s) => s.direcao.toLowerCase());
  const maiorTexto = principal?.pico
    ? `${principal.direcao}, ${n1(principal.pico.anguloObstrucaoGraus)}°`
    : afetam
      ? `${lidos.find((s) => s.afetaReal)!.direcao}, confirmado`
      : "Sem bloqueio";
  // "às 06h (Verão)" → "verão 6h"
  const horasBloqueio = (lista: string[]) => {
    const porEst = new Map<string, string[]>();
    for (const h of lista) {
      const m = h.match(/(\d+)h\s*\((.+)\)/);
      if (m) porEst.set(m[2].toLowerCase(), [...(porEst.get(m[2].toLowerCase()) ?? []), `${Number(m[1])}h`]);
    }
    return [...porEst].map(([e, h]) => `${e} ${h.join(", ")}`).join("; ");
  };
  const numerosEntorno: [string, ReactNode][] = [
    ["Com obstrução solar", `${afetam} de ${lidos.length}`],
    ["Sem interferência", `${livres} de ${lidos.length}`],
    ["Maior obstrução", maiorTexto],
  ];
  const coord = valido(p.lat) && valido(p.lng);
  const alcanceSombraM = Math.max(
    80,
    ...lidos.map((s) => Number(s.pico?.distanciaObstaculoMetros) || 0),
  );
  const entorno = pagina(
    "laudo-entorno",
    "O que existe em volta",
    `${
      afetam === 0
        ? `Das ${lidos.length} direções com leitura, nenhuma bloqueia o sol da fachada.`
        : `Das ${lidos.length} direções com leitura, ${afetam} ${afetam === 1 ? "interfere" : "interferem"} no sol.`
    }${
      principal?.pico?.distanciaObstaculoMetros != null
        ? ` O obstáculo que mais pesa está na direção ${principal.direcao.toLowerCase()}, a ${n0(principal.pico.distanciaObstaculoMetros)} m.`
        : ""
    }`,
    <>
      {p.mapaAereo ? (
        <>
          <div className="mapa">{p.mapaAereo}</div>
          <Numeros itens={numerosEntorno} />
        </>
      ) : (
        coord && (
          <div className="cs">
            <PlantaEntorno
              entorno={p.entornoPlanta}
              lat={Number(p.lat)}
              lng={Number(p.lng)}
              raioM={alcanceSombraM}
              poligonoXY={p.mapaBruto?.poligonoXY}
              observador={p.mapaBruto?.observador}
              predios={p.prediosSimulados}
              alvos={lidos
                .filter((s) => s.pico?.distanciaObstaculoMetros != null)
                .map((s) => ({
                  azimute: s.pico.azimute,
                  distancia: s.pico.distanciaObstaculoMetros,
                  x: s.pico.ponto?.x,
                  y: s.pico.ponto?.y,
                  cor: s === principal ? "#A83246" : s.afetaReal ? "#B4690E" : "#52605B",
                }))}
            />
            <div>
              <h3>
                Mapa (raio de {n0(p.raioEntornoM)} m) e sombra (até {n0(alcanceSombraM)} m)
              </h3>
              <p>
                Em laranja, o imóvel. As linhas apontam o obstáculo mais alto em cada direção; em
                vermelho, o que mais pesa no sol.
              </p>
              <div className="mini">
                {numerosEntorno.map(([t, v]) => (
                  <div key={t}>
                    <h3>{t}</h3>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}
      {!coberturaPerfil.completa && coberturaPerfil.aviso && (
        <p className="aviso">{coberturaPerfil.aviso}</p>
      )}
      {alertaPoligonoIncompativel && <p className="aviso">{alertaPoligonoIncompativel}</p>}
      <div className="rolar">
        <Tabela
          className="ent"
          cabecalho={["Direção", "Ângulo", "Distância", "Altura", "Origem", "Efeito no sol"]}
          linhas={[
            ...lidos.map((s) => {
              const forte = (x: ReactNode) => (s === principal ? <b>{x}</b> : x);
              const textoPerda =
                s.perda && s.perda.totalMinutos >= 1
                  ? `Bloqueia: ${Object.entries(s.perda.porEstacao)
                      .map(([est, min]) => `${est} (${formatarPerdaMin(min)})`)
                      .join("; ")}`
                  : null;
              return [
                forte(s.direcao),
                forte(s.pico ? `${n1(s.pico.anguloObstrucaoGraus)}°` : "–"),
                forte(s.pico?.distanciaObstaculoMetros != null ? `${n0(s.pico.distanciaObstaculoMetros)}\u00a0m` : "–"),
                forte(
                  s.pico?.alturaObstaculoAcimaDoSoloMetros != null
                    ? `${n1(s.pico.alturaObstaculoAcimaDoSoloMetros)}\u00a0m`
                    : "–",
                ),
                s.origem.rotulo,
                forte(
                  textoPerda
                    ? textoPerda
                    : s.bloqueio?.horas?.length && s.afetaReal
                      ? `Bloqueia: ${horasBloqueio(s.bloqueio.horas)}`
                      : s === principal
                        ? "Bloqueia o sol"
                        : s.afetaReal
                          ? "Intercepta a trajetória"
                          : "Sem interferência",
                ),
              ];
            }),
            ...(semLeitura.length
              ? [[maiuscula(listar(semLeitura)), "Sem dado", "–", "–", "–", "Sem leitura válida"]]
              : []),
          ]}
        />
      </div>
      <p className="nota">
        Obstáculos analisados até {n0(alcanceSombraM)} m (raio do mapa: {n0(p.raioEntornoM)} m).
        Prédios altos além dessa distância podem não aparecer. A altura é medida acima do terreno;
        sem essa medição, o relatório não usa a cota de elevação no lugar.
        {p.relevoAntigo &&
          ` Edificações ou árvores alteradas desde ${p.anoRelevo} não aparecem: confira no Simulador 3D Real e em vistoria.`}
        {!p.mapaAereo && p.entornoPlanta && " © OpenStreetMap contributors."}
      </p>
    </>,
    `Relevo por satélite (DSM)${p.anoRelevo ? ` de ${p.anoRelevo}` : ""}, obstáculos analisados até ${n0(alcanceSombraM)} m`,
  );

  /* ── Vista 3D ── */
  const v = p.vista3D;
  const vista = v
    ? pagina(
        "laudo-3d",
        "Vista 3D do imóvel",
        v.modoVisual === "dsm"
          ? v.mapaFluxoSolar
            ? "Relevo em 3D com o mapa de fluxo solar anual."
            : v.texturaSatelite
              ? "Relevo em 3D com foto aérea."
              : "Relevo em 3D (modelo digital de superfície)."
          : v.fonteMaquete === "dsm"
            ? "Maquete simplificada a partir do relevo."
            : "Maquete do entorno com mapa aberto e alturas do relevo.",
        <>
          <img className="foto" src={v.dataUrl} alt="Vista capturada do Simulador Solar 3D" />
          <Numeros
            itens={[
              ["Estação e horário", `${v.estacao}, ${String(v.hora).replace(/:00$/, "")}h`],
              ["Fachada e janela", `${v.azimute}°, ${n1(v.alturaJanelaM)} m`],
              [
                "Posição do sol",
                v.azimuteSolar != null ? `Az. ${n0(v.azimuteSolar)}°` : "Sem dado",
                v.elevacaoSolar != null ? `elevação de ${n1(v.elevacaoSolar)}°` : undefined,
              ],
              ["Na janela", v.statusLabel],
            ]}
          />
          {v.entornoParcial && (
            <p className="aviso">
              <b>Entorno parcial:</b> nem todos os prédios vizinhos aparecem nesta imagem. Confira no
              local.
            </p>
          )}
          <Secao titulo="Sobre esta imagem">
            <p>
              Registro do Estúdio Solar 3D para a fachada {v.orientacao.toLowerCase()} ({v.azimute}
              °), com janela simulada a {n1(v.alturaJanelaM)} m do solo.{" "}
              {v.modoVisual === "maquete"
                ? v.fonteMaquete === "dsm"
                  ? "Os volumes representam pontos de obstáculo do relevo, com geometria simplificada. A condição da janela segue o cálculo solar do relevo, não a imagem."
                  : "Os volumes usam contornos do OpenStreetMap e alturas do relevo quando há amostras; alturas sem medição são estimadas. A condição da janela segue o cálculo solar do relevo, não a imagem. © OpenStreetMap contributors."
                : "A projeção de sombra reflete a posição solar calculada e os obstáculos mapeados no modelo digital de superfície (DSM)."}
            </p>
          </Secao>
        </>,
        "Estúdio Solar 3D Vector-X",
      )
    : null;

  /* ── Cômodos e materiais ── */
  const comodos = pagina(
    "laudo-comodos",
    "Cômodos e materiais",
    perfilTextoDinamico,
    <>
      <div className="num largo" style={{ ["--n" as string]: 3 }}>
        {(
          [
            ["Combinam com a fachada", ideaisDinamico, motivoIdeaisDinamico],
            ["Pedem proteção solar", perfil.ressalva, perfil.motivoRessalva],
            ["Exigem controle térmico", perfil.evitar, perfil.motivoEvitar],
          ] as const
        ).map(([t, itens, motivo]) => (
          <div key={t}>
            <h3>{t}</h3>
            <Lista itens={itens} />
            <p>{motivo}</p>
          </div>
        ))}
      </div>
      <Secao titulo={`Materiais recomendados para a Zona ${p.zona}, fachada ${fachadaCurta}`}>
        <div className="rolar">
          <Tabela
            className="ma"
            cabecalho={["Elemento", "Especificação", "Desempenho", "Por quê"]}
            linhas={montarMateriais(p.dados, p.azimuteFachada, {
              temSolVerao: sulComSolVerao,
              periodoSolVerao: descSulVerao?.periodo,
            }).map((m) => [
              <b key="c">{m.categoria}</b>,
              m.nome,
              m.especificacao,
              m.beneficio,
            ])}
          />
        </div>
      </Secao>
      <p className="nota">
        Orientações preliminares baseadas na orientação da fachada e nos dados climáticos
        disponíveis. Confirme dimensões, desempenho e especificações no projeto arquitetônico e em
        avaliação técnica do imóvel.
      </p>
    </>,
    "NBR 15575 e NBR 15220",
  );

  /* ── Interiores ── */
  const interiores = p.ambientes.map((a) => {
    const c = a.config;
    const d = calcularDiagnosticoWellnessInterno({
      config: c,
      fachada: p.rotuloFachada,
      zonaCodigo: p.zonaCodigo,
      anguloObstrucaoDsmGraus: p.obstrucao?.anguloObstrucaoGraus ?? null,
      pontoOrvalhoC: p.risco?.pontoOrvalhoC,
      chuvaAnualMm: estacao?.chuvaAnualMm ?? null,
      estacaoInmetNome: estacao?.nome ?? null,
      extremosClima: p.extremos,
      horasSolDiretoMaxDia: maxDur,
    });
    const luz = d.cenariosLuzNatural;
    const base = (
      <p className="base">
        {c.modoBase === "projeto"
          ? "Dimensões informadas do projeto"
          : "Cômodo-tipo de referência, a confirmar com a planta executiva"}
        : {n1(c.comprimentoM)} × {n1(c.larguraM)} × {n1(c.peDireitoM)} m ({n1(d.volumeM3)} m³),{" "}
        {n1(d.areaVidroM2)} m² de vidro ({c.percentualVidro}%), {c.ocupantes}{" "}
        {c.ocupantes === 1 ? "ocupante" : "ocupantes"}.
      </p>
    );
    const dec = (x: number) => formatarNumero(x, 2);
    return [
      pagina(
        `laudo-ar-${a.id}`,
        `${a.nome}: vidro e ar`,
        `${
          d.vidroCondensaInverno
            ? "O vidro previsto pode suar no inverno"
            : "O vidro previsto não deve suar nas noites de projeto"
        }${d.vidroCondensaInverno === (d.statusCo2 !== "otimo") ? ", e" : ", mas"} ${
          d.statusCo2 === "otimo"
            ? "a ventilação prevista mantém o ar em boa faixa."
            : d.statusCo2 === "atencao"
              ? "o ar passa da meta de conforto após 8 horas de uso."
              : "o ar fica carregado após 8 horas de uso."
        }`,
        <>
          {base}
          <Secao titulo="Vidro previsto e alternativa">
            <div className="rolar">
              <Tabela
                className="vi"
                cabecalho={["", `${d.vidroAtual.nome} (previsto)`, "Insulado Low-E SKN 165 (alto padrão)"]}
                linhas={[
                  [
                    "Perda de calor no inverno",
                    `${n0(d.perdaInvernoAtualW)} W`,
                    <>
                      <b>{n0(d.perdaInvernoLowEW)} W</b>
                      {d.reducaoPerdaInvernoPct > 0 && ` (${d.reducaoPerdaInvernoPct}% menor)`}
                    </>,
                  ],
                  [
                    "Pico de calor no verão",
                    `${n0(d.ganhoVeraoAtualW)} W`,
                    <>
                      <b>{n0(d.ganhoVeraoLowEW)} W</b>
                      {d.reducaoGanhoVeraoPct > 0 && ` (${d.reducaoGanhoVeraoPct}% menor)`}
                    </>,
                  ],
                  ["Face interna do vidro", `${n1(d.tempSupVidroAtualC)} °C`, <b key="f">{n1(d.tempSupVidroLowEC)} °C</b>],
                  ["Transmitância U (W/m²·K)", n1(d.vidroAtual.u), n1(d.vidroRefLowE.u)],
                  ["Fator solar (FS)", dec(d.vidroAtual.fs), dec(d.vidroRefLowE.fs)],
                  ["Transmissão de luz (Tv)", dec(d.vidroAtual.tv), dec(d.vidroRefLowE.tv)],
                ]}
              />
            </div>
            <p className="base">
              {d.vidroCondensaInverno
                ? `A face interna estimada (${n1(d.tempSupVidroAtualC)} °C) cai abaixo do ponto de orvalho (${n1(d.pontoOrvalhoC)} °C) em noites de projeto: o vidro condensa e causa desconforto radiante. O vidro duplo insulado elimina o fenômeno.`
                : d.reducaoGanhoVeraoPct > 0
                  ? `No verão, o ganho de pico pela abertura (${n0(d.ganhoVeraoAtualW)} W) pode ser reduzido em ${d.reducaoGanhoVeraoPct}% com vidro Low-E seletivo combinado a proteção solar externa (brise ou beiral).`
                  : "O vidro previsto já está no nível da alternativa. Proteção solar externa (brise ou beiral) reduz ainda mais o ganho no verão."}
            </p>
          </Secao>
          <Secao titulo="Qualidade do ar">
            <Numeros
              itens={[
                [
                  "CO₂ após 8 horas",
                  `${n0(d.co2FinalPpm)} ppm`,
                  d.statusCo2 === "otimo"
                    ? "dentro da meta WELL v2 (até 800 ppm)"
                    : d.statusCo2 === "atencao"
                      ? "dentro da NBR 17037, acima da meta WELL"
                      : "acima do limite da NBR 17037 (Δ acima de 700 ppm)",
                ],
                ["Renovação adotada", `${dec(d.achAtual)} ACH`, "trocas de ar por hora"],
                [
                  "Vazão recomendada",
                  `${d.vazaoRecomendadaM3h} m³/h`,
                  `${dec(d.achRecomendado)} ACH, para a meta WELL de 800 ppm`,
                ],
              ]}
            />
          </Secao>
          <p className="base">
            <b>Na prática:</b>{" "}
            {d.deltaTInv >= 8 || c.ventilacao === "fechado"
              ? `prever ERV entálpico silencioso (menos de 25 dBA), com filtragem MERV 13 / F7, para renovar ${d.vazaoRecomendadaM3h} m³/h sem perda térmica.`
              : `prever ventilação cruzada efetiva ou renovação dedicada de ${d.vazaoRecomendadaM3h} m³/h durante uso prolongado.`}{" "}
            Geração adotada: {d.geracaoLh} L/h por pessoa.
          </p>
        </>,
        `EN 410, EN 673, NBR 17037:2023, WELL v2. Projeto: ${n1(d.tempProjInvernoC)} °C e ${n1(d.tempProjVeraoC)} °C (${d.fonteTemperaturas})`,
      ),
      pagina(
        `laudo-luz-${a.id}`,
        `${a.nome}: luz natural`,
        `${
          luz.complementoArtificialLux > 0
            ? "Em dia nublado, o cômodo precisa de luz artificial para chegar à meta."
            : "O cômodo atinge a meta de luz mesmo em dia nublado."
        }${luz.alertaOfuscamentoDireto ? " Com sol direto, precisa de brise ou persiana." : ""}`,
        <>
          {base}
          <Numeros
            itens={[
              [
                "Dia nublado (média)",
                `${n0(luz.luxNublado)} lux`,
                luz.complementoArtificialLux > 0
                  ? `meta de ${luz.metaLuxNbr8995} lux: faltam ${n0(luz.complementoArtificialLux)} lux`
                  : `atende à meta de ${luz.metaLuxNbr8995} lux`,
              ],
              ["Dia ensolarado (difusa)", `${n0(luz.luxCeuClaroDifuso)} lux`, "média estimada no cômodo"],
              ["Fator de luz diurna (FLD)", `${dec(d.fldPct)}%`, "média do cômodo (BRE/Lynes)"],
            ]}
          />
          <Secao titulo="Desempenho">
            <Tabela
              className="d2"
              cabecalho={["Indicador", "Resultado"]}
              linhas={[
                ["Fator de luz diurna (FLD médio)", `${dec(d.fldPct)}% (média do cômodo, não o valor na mesa ou no fundo)`],
                ["Risco de ofuscamento", d.ofuscamento.nivel],
                [
                  "Sol direto na janela",
                  luz.luxSolDiretoPico
                    ? `Cerca de ${n0(luz.luxSolDiretoPico)} lux. ${luz.alertaOfuscamentoDireto ? "Acima de 1.000 lux, usar brise ou persiana." : "Sem ofuscamento."}`
                    : "Sem sol direto prolongado; luz difusa confortável.",
                ],
                [
                  "Céu visível considerado",
                  d.usouObstrucaoDsm
                    ? `${Math.round(d.anguloCeuUsado)}°, conforme o relevo do entorno`
                    : "90°, sem obstrução",
                ],
              ]}
            />
          </Secao>
          <Secao titulo="Luz e sono">
            <Duo
              itens={[
                ["Durante o dia", d.prescricaoCircadiana.diurna],
                ["À noite", d.prescricaoCircadiana.noturna],
              ]}
            />
          </Secao>
          <Secao titulo="Como calculamos">
            <p>
              EN 410 e 673 para o vidro, balanço de massa de CO₂ (ABNT NBR 17037:2023), BRE/Lynes
              (1979) para céu encoberto (CIE Overcast, 10 klux, NBR 15215), estimativa solar direta
              (INI-C / IES LM-83) e série INMET local.
            </p>
          </Secao>
        </>,
        "NBR 15215, NBR 15575 e WELL v2 (L03)",
      ),
    ];
  });

  /* ── Energia e água ── */
  const f = p.fotovoltaico;
  const kwhAno = positivo(f?.geracaoAnualMaximaKwh);
  const kwhMes = positivo(f?.geracaoMensalMediaKwh);
  const reaisSolar = positivo(p.economiaSolar?.economiaAnualEstimada);
  const reaisAgua = positivo(p.economiaAgua?.economiaAnualEstimada);
  const soma = (reaisSolar ?? 0) + (reaisAgua ?? 0);
  const m3 = valido(p.economiaAgua?.m3Ano) ? p.economiaAgua.m3Ano : null;
  const captavel = valido(p.economiaAgua?.volumeCaptavelM3Ano) ? p.economiaAgua.volumeCaptavelM3Ano : null;
  const cobertura = p.economiaAgua?.coberturaDemandaPct;
  const fluxo: number[] | null =
    Array.isArray(p.fluxoSolar?.fluxoMensalKwhKw) &&
    p.fluxoSolar.fluxoMensalKwhKw.length === 12 &&
    p.fluxoSolar.fluxoMensalKwhKw.some((x: unknown) => positivo(x))
      ? p.fluxoSolar.fluxoMensalKwhKw.map((x: unknown) => positivo(x) ?? 0)
      : null;
  const sazonalidade = fluxo && (
    <Secao
      titulo={`Sazonalidade solar (kWh/kW por mês${
        valido(p.fluxoSolar?.mediaAnualKwhKw) ? `; ${n0(p.fluxoSolar.mediaAnualKwhKw)} no ano` : ""
      })`}
    >
      <GraficoBarras
        valores={fluxo}
        rotulos={MESES}
        cor="#D0762A"
        destaques={[fluxo.indexOf(Math.max(...fluxo)), fluxo.indexOf(Math.min(...fluxo))]}
        descricao="Energia solar disponível por mês"
      />
    </Secao>
  );
  const linhasSolar: ReactNode[][] = [
    ["Potência", positivo(f?.potenciaInstaladaKwp) ? `${n1(f.potenciaInstaladaKwp)} kWp` : "Sem estimativa"],
    [
      "Painéis",
      positivo(f?.maxPaineis)
        ? `Até ${f.maxPaineis}${positivo(f?.areaDisponivelM2) ? `, em ${n0(f.areaDisponivelM2)} m² úteis` : ""}`
        : "Sem estimativa",
    ],
    ...(positivo(f?.areaTotalTelhadoM2)
      ? [["Telhado total (Solar API)", `${n0(f.areaTotalTelhadoM2)} m²`]]
      : []),
    ...(positivo(f?.rendimentoEspecificoKwhKwp)
      ? [["Rendimento", `${n0(f.rendimentoEspecificoKwhKwp)} kWh/kWp por ano`]]
      : []),
  ];
  const notaSolar = f
    ? `Energia: base líquida AC (PR de ${Math.round((f.fatorDcParaAcAplicado ?? 0.85) * 100)}% sobre ${f.baseOriginalFonte || "DC"}).`
    : "";
  const premissas = (e: any, de: number, ate: number) =>
    Array.isArray(e?.premissas) && e.premissas.length
      ? `${e.premissas.slice(de, ate).join("; ").replace(/\s*·\s*/g, ", ")}.`
      : "";
  const recursos = p.telhadoCompartilhado
    ? pagina(
        "laudo-recursos",
        "Potencial do condomínio (área comum)",
        "Referência técnica da cobertura do edifício. Por se tratar de apartamento, energia solar e captação de chuva dependem do condomínio e não geram economia individual atribuída à unidade.",
        <>
          {f && kwhAno && (
            <>
              <Secao titulo="Referência técnica para o condomínio">
                <p>
                  A cobertura do edifício tem potencial estimado de até {n0(kwhAno)} kWh AC por ano
                  {kwhMes ? `, cerca de ${n0(kwhMes)} kWh por mês` : ""}, sem atribuição de economia
                  individual ao apartamento.
                </p>
              </Secao>
              <Tabela className="d2" cabecalho={["Energia solar (área comum)", ""]} linhas={linhasSolar} />
            </>
          )}
          {sazonalidade}
          {p.chuvaMm ? (
            <Secao titulo="Chuva na região">
              <p>
                {n0(p.chuvaMm)} mm por ano
                {estacao ? ` (${periodoDadosEstacao(estacao)})` : ""}. Eventual captação pluvial
                depende de reservatório e decisão condominial.
              </p>
            </Secao>
          ) : null}
          <p className="nota">{notaSolar}</p>
        </>,
        f ? "Google Solar (AC) — área comum do condomínio" : "Área comum do condomínio",
      )
    : pagina(
        "laudo-recursos",
        "Energia e água do telhado",
        soma > 0
          ? reaisSolar && reaisAgua
            ? `O telhado pode gerar energia e guardar chuva. Juntos, representam cerca de ${formatarMoedaEstimativa(soma)} por ano (estimativa preliminar).`
            : reaisSolar
              ? `O telhado pode gerar energia solar, o que representa cerca de ${formatarMoedaEstimativa(soma)} por ano.`
              : `O telhado pode guardar água da chuva, o que representa cerca de ${formatarMoedaEstimativa(soma)} por ano.`
          : "Não há dados suficientes para estimar economia neste ponto.",
        <>
          <Numeros
            itens={[
              [
                "Energia solar",
                kwhAno ? `${n0(kwhAno)} kWh/ano` : "Sem dado",
                kwhMes ? `cerca de ${n0(kwhMes)} kWh por mês` : undefined,
              ],
              [
                "Água da chuva",
                m3 != null ? `${n0(m3)} m³/ano` : "Sem dado",
                cobertura != null ? `cobre ${cobertura}% do uso não potável` : undefined,
              ],
              [
                "Economia anual estimada",
                soma > 0 ? `~${formatarMoedaEstimativa(soma)}` : "Sem dado",
                soma > 0 ? "por ano (sem descontar instalação)" : undefined,
              ],
            ]}
          />
          {sazonalidade}
          <div className="duo">
            <Tabela
              className="d2"
              cabecalho={["Energia solar", ""]}
              linhas={[
                ...linhasSolar,
                [
                  "Economia estimada",
                  reaisSolar ? (
                    <>
                      ~{formatarMoedaEstimativa(reaisSolar)} por ano
                      <br />
                      ~{formatarMoedaEstimativa(positivo(p.economiaSolar?.economiaMensalEstimada) ?? reaisSolar / 12)} por mês
                    </>
                  ) : (
                    "Indisponível neste ponto"
                  ),
                ],
              ]}
            />
            <Tabela
              className="d2"
              cabecalho={["Água da chuva", ""]}
              linhas={[
                ["Captação", captavel != null ? `${n0(captavel)} m³ por ano` : "Sem série de chuva"],
                [
                  "Aproveitável",
                  m3 != null
                    ? `${n0(m3)} m³${p.economiaAgua?.limitadoPelaDemanda ? "; o excedente transborda" : ""}`
                    : "Sem estimativa",
                ],
                ["Chuva", p.chuvaMm ? `${n0(p.chuvaMm)} mm por ano` : "Sem dado"],
                [
                  "Telhado",
                  valido(p.areaTelhado?.areaM2)
                    ? `${n0(p.areaTelhado.areaM2)} m² (${p.areaTelhado.fonteDetalhe || (p.areaTelhado.origem === "medida" ? "medido" : "referência")})`
                    : "Sem dado",
                ],
                ["Economia estimada", reaisAgua ? `~${formatarMoedaEstimativa(reaisAgua)} por ano` : "Sem estimativa"],
              ]}
            />
          </div>
          {p.areaTelhado?.alertaEscala && <p className="aviso">{p.areaTelhado.alertaEscala}</p>}
          {p.economiaAgua?.alertaChuva && <p className="aviso">{p.economiaAgua.alertaChuva}</p>}
          <p className="nota">
            {notaSolar} {premissas(p.economiaSolar, 1, 3)}{" "}
            {p.economiaAgua && `Água: ${premissas(p.economiaAgua, 0, 5)} `}
            Valores anuais arredondados com tarifa constante; não descontam custo de instalação nem manutenção.
          </p>
        </>,
        "Google Solar, Lei 14.300 e ABNT NBR 15527",
      );

  /* ── Plano de ação ── */
  const plano = pagina(
    "laudo-plano",
    "Plano de ação",
    `${["", "Uma medida", "Duas medidas", "Três medidas", "Quatro medidas"][acoes.length] ?? `${acoes.length} medidas`}, em ordem de prioridade.`,
    acoes.map((a, i) => (
      <div key={a.titulo} className="acao">
        <strong>{i + 1}</strong>
        <div>
          <h3>{a.titulo}</h3>
          <p>{a.detalhe}</p>
          <p className="fo">{a.base}</p>
        </div>
      </div>
    )),
    p.resumoPredios
      ? "Com base nesta análise, com prédio simulado"
      : "Com base nos dados desta análise",
  );

  /* ── Normas ── */
  const checklist = [
    p.relevoAntigo && p.anoRelevo
      ? `Se houve novas construções ou crescimento de árvores no entorno após ${p.anoRelevo}, data do relevo.`
      : "A altura real de edificações vizinhas e árvores no lado da fachada analisada.",
    p.obstrucao
      ? `O impacto visual e de sombra do obstáculo predominante (${nomeObst}, ${n0(p.obstrucao.anguloObstrucaoGraus ?? 0)}° de obstrução).`
      : `O alinhamento exato da fachada (${fachada}), com bússola ou levantamento planialtimétrico.`,
    "O tipo de vidro e esquadria previstos: fator solar, vedação à chuva dirigida e área efetiva de ventilação.",
    p.risco && p.risco.nivel !== "baixo"
      ? "Sinais de umidade em cantos de teto e paredes externas, ou tratamento contra pontes térmicas."
      : "Os caminhos de ventilação cruzada e a exaustão independente em banheiros e cozinhas.",
    "A compatibilização das premissas deste pré-diagnóstico com os projetos arquitetônico e de instalações antes da execução.",
  ];
  const urlClima = `vector.ecomindsx.com.br/clima${p.municipioSlug ? `/${p.municipioSlug}` : ""}`;
  const normas = pagina(
    "laudo-normas",
    "Normas e checklist",
    "O que conferir na visita e onde este estudo pode apoiar o projeto.",
    <>
      <Secao titulo="Para conferir na vistoria ou no anteprojeto">
        <ul className="ck">
          {checklist.map((x) => (
            <li key={x}>
              <i />
              {x}
            </li>
          ))}
        </ul>
      </Secao>
      <Secao titulo="Aderência preliminar a normas e certificações">
        <Tabela
          className="d2"
          cabecalho={["Referência", "Como este estudo ajuda"]}
          linhas={[
            [
              <b key="1">ABNT NBR 15220-3:2024 e NBR 15575</b>,
              `Enquadramento na Zona Bioclimática ${p.zona} e base climática para decisões de envoltória e desempenho térmico.`,
            ],
            [
              <b key="2">Selo Casa Azul + CAIXA</b>,
              temRecursos
                ? "Evidências iniciais de Projeto e Conforto (orientação solar, sombreamento) e Gestão Eficiente da Água (NBR 15527)."
                : "Evidências iniciais de Projeto e Conforto (orientação solar e sombreamento).",
            ],
            [
              <b key="3">EDGE (IFC / Banco Mundial)</b>,
              temRecursos
                ? "Insumos preliminares de envoltória, solar e água. A certificação exige 20% ou mais de redução auditada no EDGE App."
                : "Insumos preliminares de envoltória e insolação. A certificação exige 20% ou mais de redução auditada no EDGE App.",
            ],
            [
              <b key="4">AQUA-HQE, LEED e WELL</b>,
              "Subsídio ao pré-projeto em conforto higrotérmico, insolação e qualidade ambiental interna para auditoria futura.",
            ],
          ]}
        />
      </Secao>
      <p className="nota">Apoio ao pré-projeto. Não substitui auditoria formal.</p>
      <div className="ct">
        {propria ? (
          <>
            <div>
              <h3>{nomeMarca || "Estudo bioclimático"}</h3>
              {registro && <p>Registro profissional: {registro}</p>}
              <p>
                {p.cidade && p.uf ? `${p.cidade}, ${p.uf}. ` : ""}
                {data}
              </p>
            </div>
            <p>Clima da cidade: {urlClima}</p>
          </>
        ) : (
          <>
            <div>
              <h3>Quer aprofundar o estudo?</h3>
              <p>
                Fale com a EcomindsX. Projeto e responsabilidade técnica devem ser feitos por
                profissional habilitado.
              </p>
            </div>
            <p>
              WhatsApp (51) 98015-3991
              <br />
              pamella@ecomindsx.com.br
              <br />
              {urlClima}
            </p>
          </>
        )}
      </div>
    </>,
    "Síntese preliminar, condicionada à validação em projeto e vistoria",
  );

  /* ── Relatório principal em 3 páginas (quando há cômodo configurado) ── */
  const ambientePrincipal = p.ambientes[0] ?? null;
  const solMensal =
    ambientePrincipal && valido(p.lat) && valido(p.lng)
      ? calcularSolMensalDia15({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
          passoMin: 1,
        })
      : null;

  const medidasJanelaPrincipal = ambientePrincipal
    ? obterMedidasJanela(ambientePrincipal.config)
    : null;

  const analiseComodoPrincipal =
    ambientePrincipal && medidasJanelaPrincipal && valido(p.lat) && valido(p.lng)
      ? calcularAnaliseSolComodo({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
          dimensoes: {
            comprimentoM: ambientePrincipal.config.comprimentoM,
            larguraM: ambientePrincipal.config.larguraM,
            peDireitoM: ambientePrincipal.config.peDireitoM,
            larguraJanelaM: medidasJanelaPrincipal.larguraJanelaM,
            peitorilM: medidasJanelaPrincipal.peitorilM,
            topoJanelaM: medidasJanelaPrincipal.topoJanelaM,
            posicaoJanela: medidasJanelaPrincipal.posicaoJanela,
          },
          mesReferencia: solMensal?.mesPico.mes ?? 12,
          diaReferencia:
            solMensal?.mesPico.mes === 12 || solMensal?.mesPico.mes === 6 ? 21 : 15,
        })
      : null;

  const diagPrincipal = ambientePrincipal
    ? calcularDiagnosticoWellnessInterno({
        config: ambientePrincipal.config,
        fachada: p.rotuloFachada,
        zonaCodigo: p.zonaCodigo,
        anguloObstrucaoDsmGraus: p.obstrucao?.anguloObstrucaoGraus ?? null,
        pontoOrvalhoC: p.risco?.pontoOrvalhoC,
        chuvaAnualMm: estacao?.chuvaAnualMm ?? null,
        estacaoInmetNome: estacao?.nome ?? null,
        extremosClima: p.extremos,
        horasSolDiretoMaxDia: solMensal?.maxHorasDia ?? maxDur,
      })
    : null;

  const paginaSolMensal =
    ambientePrincipal && solMensal && medidasJanelaPrincipal
      ? pagina(
          "laudo-sol-mensal",
          "Bate sol aqui? Quando?",
          `${solMensal.periodoAnual.resumoTexto} No mês de maior sol (${solMensal.mesPico.mesNome.toLowerCase()}), são cerca de ${formatarDuracaoHorasBr(solMensal.maxHorasDia)} de sol direto por dia.`,
          <>
            <p className="end">
              <b>{p.nomeProjeto}</b> — {p.endereco}. {andarTexto}, fachada {fachada}. Cômodo:{" "}
              <b>{ambientePrincipal.nome}</b> ({n1(ambientePrincipal.config.comprimentoM)} ×{" "}
              {n1(ambientePrincipal.config.larguraM)} m, janela{" "}
              {n1(medidasJanelaPrincipal.larguraJanelaM)} ×{" "}
              {n1(medidasJanelaPrincipal.topoJanelaM - medidasJanelaPrincipal.peitorilM)} m).
            </p>
            {medidasJanelaPrincipal.medidasSupostas && (
              <p className="aviso">
                <b>Medidas de referência supostas:</b> as dimensões do cômodo ou da janela não foram
                informadas pelo projeto; confirme no local para resultado exato.
              </p>
            )}
            <Numeros
              itens={[
                [
                  "Período com sol",
                  solMensal.periodoAnual.anoTodo
                    ? "Ano todo"
                    : solMensal.periodoAnual.temSolNoAno
                      ? `${solMensal.periodoAnual.inicioTexto} a ${solMensal.periodoAnual.fimTexto}`
                      : "Nenhum",
                  "sol direto na fachada (critério ≤ 85°)",
                ],
                [
                  "Mês com mais sol",
                  formatarDuracaoHorasBr(solMensal.maxHorasDia),
                  `em ${solMensal.mesPico.mesNome.toLowerCase()} (dia 15)`,
                ],
                [
                  "Janela analisada",
                  `${formatarNumero(medidasJanelaPrincipal.areaVidroM2, 2)} m²`,
                  `posição: ${medidasJanelaPrincipal.posicaoJanela}${medidasJanelaPrincipal.posicaoJanela === "centro" ? " (padrão)" : ""}`,
                ],
              ]}
            />
            <Secao titulo="Duração de sol direto no dia 15 de cada mês (horas/dia)">
              <GraficoSolMensal meses={solMensal.meses} />
            </Secao>
            <div className="rolar">
              <Tabela
                className="mes"
                cabecalho={["Mês (dia 15)", ...solMensal.meses.map((m) => m.mesCurto)]}
                linhas={[
                  [
                    "Sol direto (h)",
                    ...solMensal.meses.map((m) =>
                      m.horasSolComVizinhos < 0.05 ? "0" : n1(m.horasSolComVizinhos),
                    ),
                  ],
                ]}
              />
            </div>
            <p className="nota">
              Cálculo contínuo em passo de 1 minuto (NOAA/Meeus) com obstáculos do relevo (DSM
              {p.anoRelevo ? ` de ${p.anoRelevo}` : ""}, até {n0(alcanceSombraM)} m). Pelo critério
              adotado pelo Vector-X, sol muito rasante (&gt; {LIMITE_INCIDENCIA_VECTORX_GRAUS}°) não
              entra na contagem de sol direto.
            </p>
          </>,
          `Trajetória solar (passo 1 min) e relevo DSM${p.anoRelevo ? ` de ${p.anoRelevo}` : ""}`,
        )
      : null;

  const paginaSolComodo =
    ambientePrincipal && analiseComodoPrincipal && medidasJanelaPrincipal
      ? pagina(
          "laudo-sol-comodo",
          "Até onde o sol entra no cômodo?",
          analiseComodoPrincipal.horariosDestaque.length > 0
            ? `Em ${analiseComodoPrincipal.dataReferenciaLabel}, o sol entra no piso até ${n1(
                Math.max(...analiseComodoPrincipal.horariosDestaque.map((h) => h.alcanceRealPisoM)),
              )} m a partir da janela (já recortado pelas paredes do cômodo).`
            : "Não há entrada de sol direto no cômodo na data de referência.",
          <>
            <p className="base">
              Cômodo de {n1(ambientePrincipal.config.larguraM)} m (parede da janela) ×{" "}
              {n1(ambientePrincipal.config.comprimentoM)} m (profundidade), pé-direito{" "}
              {n1(ambientePrincipal.config.peDireitoM)} m; janela de{" "}
              {n1(medidasJanelaPrincipal.larguraJanelaM)} m, peitoril{" "}
              {n1(medidasJanelaPrincipal.peitorilM)} m, topo{" "}
              {n1(medidasJanelaPrincipal.topoJanelaM)} m, posição{" "}
              {medidasJanelaPrincipal.posicaoJanela}
              {medidasJanelaPrincipal.posicaoJanela === "centro" ? " (padrão)" : ""}.
            </p>
            {analiseComodoPrincipal.horariosDestaque.length > 0 && (
              <>
                <Secao titulo={`Planta baixa em ${analiseComodoPrincipal.dataReferenciaLabel} (3 horários automáticos)`}>
                  <PlantaSolComodo
                    larguraM={ambientePrincipal.config.larguraM}
                    comprimentoM={ambientePrincipal.config.comprimentoM}
                    horarios={analiseComodoPrincipal.horariosDestaque}
                  />
                </Secao>
                <div className="rolar">
                  <Tabela
                    cabecalho={[
                      "Horário",
                      "HSA",
                      "VSA",
                      "Alcance sem recorte",
                      "Alcance no piso (recortado)",
                      "Observação",
                    ]}
                    linhas={analiseComodoPrincipal.horariosDestaque.map((h) => [
                      <b>{h.horaLabel}</b>,
                      `${n1(Math.abs(h.hsaGraus))}°`,
                      `${n1(h.vsaGraus)}°`,
                      `${n1(h.alcancePerpendicularSemRecorteM)} m`,
                      <b>{`${n1(h.alcanceRealPisoM)} m`}</b>,
                      h.atingeParedeLateral
                        ? `Bate na parede ${h.ladoParedeLateral} (desvio lateral ${n1(Math.abs(h.deslocamentoLateralM))} m)`
                        : h.atingeParedeFundo
                          ? "Chega até a parede oposta"
                          : "Fica integralmente no piso",
                    ])}
                  />
                </div>
              </>
            )}
            {analiseComodoPrincipal.recomendacoes.length > 0 && (
              <Secao titulo="Recomendações com base nos números calculados">
                {analiseComodoPrincipal.recomendacoes.map((rec) => (
                  <p key={rec.titulo} className="base">
                    <b>{rec.titulo}:</b> {rec.detalhe}
                  </p>
                ))}
              </Secao>
            )}
          </>,
          "Geometria solar 3D (HSA, VSA) com recorte pelas paredes do cômodo",
        )
      : null;

  const paginaLuzComodo =
    ambientePrincipal && diagPrincipal && medidasJanelaPrincipal
      ? pagina(
          "laudo-luz-comodo",
          "O cômodo fica claro sem acender a luz?",
          diagPrincipal.cenariosLuzNatural.complementoArtificialLux > 0
            ? `Em dia nublado, a média do cômodo fica em ${n0(diagPrincipal.cenariosLuzNatural.luxNublado)} lux — faltam cerca de ${n0(diagPrincipal.cenariosLuzNatural.complementoArtificialLux)} lux para atingir a meta de ${diagPrincipal.cenariosLuzNatural.metaLuxNbr8995} lux.`
            : `Em dia nublado, a média do cômodo (${n0(diagPrincipal.cenariosLuzNatural.luxNublado)} lux) atinge a meta de ${diagPrincipal.cenariosLuzNatural.metaLuxNbr8995} lux.`,
          <>
            <p className="base">
              {medidasJanelaPrincipal.medidasSupostas
                ? "Cálculo com medidas de referência supostas (confirmar com a planta executiva)."
                : "Cálculo com medidas informadas do projeto."}{" "}
              Área de vidro: {formatarNumero(medidasJanelaPrincipal.areaVidroM2, 2)} m² (
              {diagPrincipal.vidroAtual.nome.toLowerCase()}, Tv ={" "}
              {formatarNumero(diagPrincipal.vidroAtual.tv, 2)}).
            </p>
            <Numeros
              itens={[
                [
                  "Dia nublado (média)",
                  `${n0(diagPrincipal.cenariosLuzNatural.luxNublado)} lux`,
                  "iluminância média do cômodo",
                ],
                [
                  "Meta do cômodo",
                  `${diagPrincipal.cenariosLuzNatural.metaLuxNbr8995} lux`,
                  "referência NBR 8995-1",
                ],
                [
                  "Complemento artificial",
                  diagPrincipal.cenariosLuzNatural.complementoArtificialLux > 0
                    ? `${n0(diagPrincipal.cenariosLuzNatural.complementoArtificialLux)} lux`
                    : "0 lux",
                  diagPrincipal.cenariosLuzNatural.complementoArtificialLux > 0
                    ? "necessário em dia nublado"
                    : "dispensável em dia nublado",
                ],
              ]}
            />
            <Secao titulo="Premissas e limites da leitura de luz">
              <Tabela
                className="d2"
                cabecalho={["Indicador", "Resultado"]}
                linhas={[
                  [
                    "Fator de luz diurna (FLD médio)",
                    `${formatarNumero(diagPrincipal.fldPct, 2)}% (BRE/Lynes, céu encoberto 10.000 lux)`,
                  ],
                  [
                    "Céu visível considerado",
                    diagPrincipal.usouObstrucaoDsm
                      ? `${Math.round(diagPrincipal.anguloCeuUsado)}°, descontando a obstrução do entorno`
                      : "90°, sem obstrução mapeada",
                  ],
                  [
                    "Risco de ofuscamento",
                    `${diagPrincipal.ofuscamento.nivel} — ${diagPrincipal.ofuscamento.resumo}`,
                  ],
                  [
                    "Dia ensolarado (luz difusa)",
                    `Cerca de ${n0(diagPrincipal.cenariosLuzNatural.luxCeuClaroDifuso)} lux médios no cômodo`,
                  ],
                ]}
              />
            </Secao>
            <p className="aviso">
              <b>Importante:</b> os valores acima representam a <b>média do cômodo</b> pelo método
              BRE/Lynes, e não a iluminância pontual sobre a mesa ou no fundo do ambiente (que cai
              com a distância da janela). Por esse motivo, este relatório não aplica o selo de nível
              da NBR 15575 (definido para um ponto no centro) nem estima autonomia anual de luz.
            </p>
          </>,
          "BRE/Lynes (1979), CIE Overcast (10 klux) e NBR 8995-1",
        )
      : null;

  return (
    <div ref={p.containerRef} className={`vxr ${p.modoA4 ? "vxr-a4" : ""}`}>
      {paginaSolMensal}
      {paginaSolComodo}
      {paginaLuzComodo}
      {p.paginas.some((x) => x.id === "laudo-capa") ? capa : null}
      {zona}
      {ano}
      {umidade}
      {carta}
      {horas}
      {entorno}
      {vista}
      {comodos}
      {interiores}
      {recursos}
      {plano}
      {normas}
    </div>
  );
}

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
  classificarPeriodosSol,
  descreverPerfilSolarPorIntervalos,
  grupoFachada,
  MANCHETE_PERIODO_SOL,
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
  calcularRiscoCondensacaoRelatorio,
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
import { calcularComparacaoAndares, tipoComparacaoAndares } from "@/utils/comparacaoAndares";
import {
  areaPoligonoM2,
  calcularDuracaoSolarEstacoes,
  calcularIncidenciaFachada,
  calcularPerdaPorSetor,
  classificarOrigemObstaculo,
  descreverSolSulVerao,
  detectarPassoPerfil,
  ehItemInserido,
  formatarDuracaoHorasBr,
  formatarMinutosHHMM,
  LIMITE_INCIDENCIA_VECTORX_GRAUS,
  verificarCoberturaAngularPerfil,
  calcularEfeitoObstaculoPerto,
  calcularSolSemLeitura,
  sugerirBordaRealDoPoligono,
} from "@/utils/duracaoSolar";
import {
  calcularAnaliseSolComodo,
  calcularAnguloObstrucaoMedioFachada,
  calcularIrradianciaPicoFachadaWm2,
  calcularSolMensalDia15,
  estimarTemperaturaExternaNaHora,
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
}): PaginaListada[] {
  const mostrarRecursos = !p.telhadoCompartilhado || Boolean(p.incluirPotencialCondominio);
  return [
    { id: "relatorio-capa", nome: "Resumo" },
    { id: "relatorio-sol-mensal", nome: "Bate sol aqui? Quando?" },
    { id: "relatorio-zona", nome: "Clima e zona bioclimática" },
    ...(p.temClima
      ? [
          { id: "relatorio-ano", nome: "O ano mês a mês" },
          { id: "relatorio-umidade", nome: "Umidade e mofo" },
        ]
      : []),
    { id: "relatorio-carta", nome: "Carta solar" },
    { id: "relatorio-horas", nome: "Sol hora a hora" },
    ...(p.temEntorno ? [{ id: "relatorio-entorno", nome: "Entorno" }] : []),
    { id: "relatorio-andares", nome: "E se fosse outro andar?" },
    ...(p.temVista3D ? [{ id: "relatorio-3d", nome: "Vista 3D" }] : []),
    { id: "relatorio-comodos", nome: "Cômodos e materiais" },
    ...p.ambientes.flatMap((a) => [
      { id: `relatorio-sol-comodo-${a.id}`, nome: `${a.nome}: sol no cômodo` },
      { id: `relatorio-luz-${a.id}`, nome: `${a.nome}: luz natural` },
      { id: `relatorio-ar-${a.id}`, nome: `${a.nome}: vidro e ar` },
    ]),
    ...(mostrarRecursos
      ? [
          {
            id: "relatorio-recursos",
            nome: p.telhadoCompartilhado ? "Potencial do condomínio" : "Energia e água",
          },
        ]
      : []),
    { id: "relatorio-plano", nome: "Plano de ação" },
    { id: "relatorio-normas", nome: "Normas e checklist" },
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
  /** Tipo marcado no formulário: define quais andares comparar. */
  tipoImovel?: string | null;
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
  /** Aviso opcional de teste interno (ex.: PDF de validação com medidas fictícias). */
  avisoTesteInterno?: string | null;
  /** Marca o relatório como exemplo público com imóvel fictício (capa, rodapé de todas as folhas e legenda ilustrativa). */
  exemploFicticio?: boolean;
};

const n0 = (v: number) => formatarNumero(v, 0);
const n1 = (v: number) => formatarNumero(v, 1);
const valido = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const positivo = (v: unknown): number | null => (valido(v) && v > 0 ? v : null);
/** Só para a leitura: junta falhas de até 10 min e esconde raspões de menos de 5 min. A soma de horas não muda. */
const intervalosLegiveis = (lista: { inicioMin: number; fimMin: number }[]) => {
  const juntos: { inicioMin: number; fimMin: number }[] = [];
  for (const iv of lista) {
    const ult = juntos[juntos.length - 1];
    if (ult && iv.inicioMin - ult.fimMin <= 10) ult.fimMin = iv.fimMin;
    else juntos.push({ inicioMin: iv.inicioMin, fimMin: iv.fimMin });
  }
  const longos = juntos.filter((iv) => iv.fimMin - iv.inicioMin >= 5);
  return longos.length ? longos : juntos;
};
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
  // "EcomindsX" ou "Vector-X" no campo de marca é a própria casa: mantém logo e contato
  const marcaDaCasa = /^(ecominds?[\s-]?x|vector[\s-]?x)$/i.test(nomeMarca) && !registro;
  const logo = marcaDaCasa ? "" : p.marca?.logoDataUrl || "";
  const propria = !marcaDaCasa && Boolean(nomeMarca || logo);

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
      <span>{p.exemploFicticio ? `Exemplo com imóvel fictício · ${fonte}` : fonte}</span>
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
  const solMensal =
    valido(p.lat) && valido(p.lng)
      ? calcularSolMensalDia15({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
          passoMin: 1,
        })
      : null;
  // Faixa do ano: 4 datas-chave + dia 15 dos 12 meses, para a capa não contradizer a página mensal
  const duracoesLista = duracoesEstacoes
    ? [
        ...Object.values(duracoesEstacoes).map((d) => d.horasSolComVizinhos),
        ...(solMensal?.meses.map((m) => m.horasSolComVizinhos) ?? []),
      ]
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
    ? [
        ...Object.values(duracoesEstacoes).flatMap((d) => d.intervalosComVizinhos),
        ...(solMensal?.meses.flatMap((m) => m.intervalosComVizinhos) ?? []),
      ]
    : [];
  const intervalosManchete = todosIntervalos.filter((i) => i.fimMin - i.inicioMin >= 30);
  const baseManchete = intervalosManchete.length ? intervalosManchete : todosIntervalos;
  const primeiraMinReal = baseManchete.length
    ? Math.min(...baseManchete.map((i) => i.inicioMin))
    : null;
  const ultimaMinReal = baseManchete.length
    ? Math.max(...baseManchete.map((i) => i.fimMin))
    : null;
  const todas = estacoes.flatMap((e) => horasSol(e).map((h) => h.hora));
  const primeira = todas.length ? Math.min(...todas) : null;
  const ultima = todas.length ? Math.max(...todas) : null;
  const primeiraEfetivaMin =
    primeiraMinReal ?? (primeira != null ? primeira * 60 : null);
  const ultimaEfetivaMin =
    ultimaMinReal ?? (ultima != null ? ultima * 60 : null);
  const turno =
    primeiraEfetivaMin == null || ultimaEfetivaMin == null
      ? "nenhum"
      : ultimaEfetivaMin <= 12 * 60 + 30
        ? "manhã"
        : primeiraEfetivaMin >= 12 * 60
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
  const parcial = (direcao: string) => coberturaPerfil.direcoesFaltantes.includes(direcao);
  // Sol contado em direções que ninguém mediu: não muda a conta, mas o cliente precisa saber
  const solSemLeitura = (
    valido(p.lat) && valido(p.lng) && !coberturaPerfil.completa
      ? calcularSolSemLeitura({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
        })
      : []
  ).filter((e) => e.horas >= 0.25);
  const piorSemLeitura = solSemLeitura.reduce<(typeof solSemLeitura)[number] | null>(
    (m, e) => (!m || e.horas > m.horas ? e : m),
    null,
  );
  const nomeMeioDeFrase = (nome: string) =>
    nome === "Primavera" ? "na primavera" : `no ${nome.toLowerCase()}`;
  const textoSemLeitura = piorSemLeitura
    ? `O mapa não mediu o que há em parte da vista (${listar(coberturaPerfil.direcoesFaltantes.map((d) => d.toLowerCase()))}). ${maiuscula(nomeMeioDeFrase(piorSemLeitura.nome))}, ${formatarDuracaoHorasBr(piorSemLeitura.horas)} das ${formatarDuracaoHorasBr(duracoesPorChave?.get(piorSemLeitura.chave) ?? 0)} de sol por dia vêm desse lado (${piorSemLeitura.intervalos.map((i) => `${i.inicioTexto}–${i.fimTexto}`).join(", ")}). Se houver prédio, árvore ou outra parte do próprio imóvel ali, o sol real é menor.`
    : null;
  // Muro ou árvore colados à janela mudam muito o resultado: o cliente precisa ver isso na capa
  const obstaculoPerto =
    valido(p.lat) && valido(p.lng) && !p.exemploFicticio
      ? calcularEfeitoObstaculoPerto({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
        })
      : null;
  const textoObstaculoPerto = obstaculoPerto
    ? `O mapa${p.anoRelevo ? ` de ${p.anoRelevo}` : ""} mostra um obstáculo a menos de 5\u00a0m da janela (${listar(obstaculoPerto.direcoes.map((d) => d.toLowerCase()))}). Pode ser muro, árvore ou parte do próprio imóvel. ${maiuscula(nomeMeioDeFrase(obstaculoPerto.estacao))}, o sol direto é de ${formatarDuracaoHorasBr(obstaculoPerto.horasCom)} por dia com ele e pode chegar a ${formatarDuracaoHorasBr(obstaculoPerto.horasSem)} sem ele. Confira no local se ele ainda existe.`
    : null;
  const semMedicaoVizinhos =
    !p.exemploFicticio && !(Array.isArray(p.perfil) && p.perfil.some((x) => !ehItemInserido(x) && typeof x?.anguloObstrucaoGraus === "number"));
  const semSolDireto = Boolean(duracoesEstacoes) && maxDur < 0.1;
  const passoPerfilGraus = detectarPassoPerfil(Array.isArray(p.perfil) ? p.perfil : null);
  const leituraAproximada10 = passoPerfilGraus == null || passoPerfilGraus > 2.5;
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
  const bordaDivergente = p.exemploFicticio
    ? null
    : sugerirBordaRealDoPoligono(poligonoReal, p.azimuteFachada);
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
  // Sem sol direto no ano, valem os ambientes e cuidados de fachada de luz difusa
  const perfil = PERFIL_FACHADA[semSolDireto ? "sul" : grupo];
  const solCurtoNoVerao =
    grupo === "norte" &&
    durVerao <= 4.5 &&
    Math.max(durOutono, durPrimavera) >= 6 &&
    // Com vizinho tapando o sol de inverno, a frase "sol longo no inverno" seria falsa
    durInverno >= Math.max(4.5, durVerao + 1);

  const andarTexto =
    p.andar > 0
      ? `${p.andar}º andar (cerca de ${n1(p.alturaJanelaM)}\u00a0m)`
      : `Térreo (cerca de ${n1(p.alturaJanelaM)}\u00a0m)`;

  const mesesSemSolCount = solMensal
    ? solMensal.meses.filter((m) => m.horasSolComVizinhos < 0.08).length
    : 0;
  const fraseSolManchete = solCurtoNoVerao
    ? "Sol longo no outono, inverno e primavera; sol alto e rasante no verão"
    : duracoesEstacoes
      ? maxDur < 0.1
        ? "Luz difusa, sem sol direto"
        : `${MANCHETE_PERIODO_SOL[classificarPeriodosSol(baseManchete).periodo]}${mesesSemSolCount >= 3 ? ", só em parte do ano" : ""}`
      : {
          manhã: "Sol direto pela manhã",
          tarde: "Sol direto à tarde",
          dia: "Sol direto em vários períodos do dia",
          nenhum: "Luz difusa, sem sol direto",
        }[turno];

  // Só vale quando há sol no resto do ano; "só em parte do ano" já diz o mesmo
  const poucoSolInverno =
    Boolean(duracoesEstacoes) && durInverno < 1 && maxDur >= 1.5 && mesesSemSolCount < 3;

  const partesManchete = [
    fraseSolManchete,
    poucoSolInverno
      ? {
          alto: "com pouco sol e atenção à umidade no inverno",
          moderado: "com pouco sol e cuidado com a umidade no inverno",
          baixo: "com pouco sol no inverno",
        }[p.risco?.nivel ?? "baixo"]
      : p.risco
        ? { alto: "com atenção à umidade no inverno", moderado: "com cuidado com a umidade no inverno", baixo: "com baixo risco de parede fria" }[
            p.risco.nivel
          ]
        : "",
  ]
    .filter(Boolean);
  // Quebra fixa: por conta própria, o texto podia quebrar só na captura do PDF e cobrir os números
  const manchete = partesManchete.map((parte, i) => (
    <span key={parte}>
      {parte}
      {i < partesManchete.length - 1 ? ", " : ""}
    </span>
  ));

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
          : `${minDur < 0.05 ? "0" : n1(minDur)} a ${formatarDuracaoHorasBr(maxDur)}`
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

  const riscoRelatorio = estacao
    ? calcularRiscoCondensacaoRelatorio(estacao, p.altitudeMunicipioM)
    : null;
  const riscoEfetivo: RiscoUmidade | null =
    riscoRelatorio && p.risco
      ? {
          ...p.risco,
          nivel: riscoRelatorio.nivel,
          mesesRiscoMofo: riscoRelatorio.mediaMensal.concreto72.mesesRiscoMofo,
          tempCantoFrioC: riscoRelatorio.mediaMensal.concreto72.tempCantoFrioC,
          pontoOrvalhoC: riscoRelatorio.mediaMensal.concreto72.pontoOrvalhoC,
          tempCriticaMofoC: riscoRelatorio.mediaMensal.concreto72.tempCriticaMofoC,
        }
      : p.risco;

  // Mesma régua da capa (30 min): um raspão de minutos no fim do dia não vira "dois momentos de sol"
  const minimoIntervalo = todosIntervalos.some((iv) => iv.fimMin - iv.inicioMin >= 30) ? 30 : 5;
  const perfilCalculado = duracoesEstacoes
    ? descreverPerfilSolarPorIntervalos({
        azimute: p.azimuteFachada,
        estacoes: ESTACOES.map(([chave, nome]) => {
          const d = duracoesEstacoes[chave as keyof typeof duracoesEstacoes];
          return {
            chave,
            nome,
            duracaoHoras: d?.horasSolComVizinhos ?? 0,
            intervalos: (d?.intervalosComVizinhos ?? []).filter((iv) => iv.fimMin - iv.inicioMin >= minimoIntervalo),
          };
        }),
        intervalosAno: todosIntervalos.filter((iv) => iv.fimMin - iv.inicioMin >= minimoIntervalo),
        mesesSemSol: mesesSemSolCount,
        periodoAnualTexto: solMensal?.periodoAnual.resumoTexto ?? null,
      })
    : null;

  const perfilTextoDinamico = perfilCalculado
    ? perfilCalculado.perfilTexto
    : descSulVerao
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
    : perfilCalculado
      ? perfilCalculado.motivoIdeais
      : perfil.motivoIdeais;
  const motivoRessalvaDinamico = perfilCalculado ? perfilCalculado.motivoRessalva : perfil.motivoRessalva;
  const motivoEvitarDinamico = perfilCalculado ? perfilCalculado.motivoEvitar : perfil.motivoEvitar;

  const resumoCapa = [
    `Imóvel na Zona Bioclimática ${p.zona}, fachada ${fachada}.`,
    maxDur >= 0.1
      ? solCurtoNoVerao
        ? `Recebe cerca de ${formatarDuracaoHorasBr(durInverno)} de sol direto no inverno e cerca de ${textoEquinocios} nos equinócios, mas apenas ${formatarDuracaoHorasBr(durVerao)} no verão (sol alto e rasante pelo critério de ${LIMITE_INCIDENCIA_VECTORX_GRAUS}°).`
        : descSulVerao
          ? `Recebe cerca de ${formatarDuracaoHorasBr(durVerao)} de sol direto ${descSulVerao.emPeriodo} de verão, ${descSulVerao.fraseEquinocios} e ${descSulVerao.fraseInverno}.`
          : `Duração estimada de sol direto entre ${textoDuracaoFaixa.replace(" a ", " e ")} por dia, conforme a época do ano.`
      : "A fachada recebe luz difusa ao longo do ano, sem incidência solar direta prolongada.",
    riscoRelatorio
      ? riscoRelatorio.mediaMensal.concreto72.mesesRiscoMofo > 0
        ? `Em um quarto fechado, com parede de concreto sem isolamento, o canto pode mofar em até ${riscoRelatorio.mediaMensal.concreto72.mesesRiscoMofo} ${riscoRelatorio.mediaMensal.concreto72.mesesRiscoMofo === 1 ? "mês" : "meses"} do ano. Com o ar mais seco, perto de 60% de umidade, ${
            riscoRelatorio.mediaMensal.concreto60.mesesRiscoMofo === 0
              ? "a conta não aponta risco pela média do mês."
              : `o risco cai para ${riscoRelatorio.mediaMensal.concreto60.mesesRiscoMofo} ${riscoRelatorio.mediaMensal.concreto60.mesesRiscoMofo === 1 ? "mês" : "meses"} pela média do mês.`
          }`
        : "Pela média mensal, o risco de bolor por parede fria é baixo mesmo em quarto pouco ventilado."
      : p.risco
        ? p.risco.mesesRiscoMofo > 0
          ? `Em um quarto fechado com parede sem isolamento, o canto pode mofar em até ${p.risco.mesesRiscoMofo} meses do ano.`
          : "Baixo risco de bolor por parede fria."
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
          p.telhadoCompartilhado ? "Vedação e controle" : "Isolamento e controle",
          p.telhadoCompartilhado
            ? "Esquadria bem vedada, controle de umidade interna e cortina ou brise para o verão."
            : "Parede de baixa transmitância (EPS ou bloco celular), esquadria estanque e cortina ou brise para o verão.",
        ],
      ]
    : [
        [
          "Sol",
          maxDur >= 0.1 ? `${textoDuracaoFaixa}/dia` : "Luz difusa",
          solCurtoNoVerao
            ? "Mais longo no outono, inverno e primavera; mais alto e rasante no verão."
            : perfilCalculado
              ? perfilCalculado.resumoSolTexto
              : perfil.resumo[0][2],
        ],
        perfil.resumo[1],
        perfil.resumo[2],
      ];
  const temRecursos = tem("relatorio-recursos");

  const acoes = montarPlanoAcao({
    azimute: p.azimuteFachada,
    rotuloFachada: fachada,
    zona: p.zona,
    percentualInsolacao: percentualSolContinuo ?? p.percentualSol,
    risco: riscoEfetivo,
    desafioInverno: p.dados?.desafio_inverno,
    desafioVerao: p.dados?.desafio_verao,
    potencialFotovoltaico: p.fotovoltaico,
    telhadoCompartilhado: p.telhadoCompartilhado,
    economiaSolar: p.economiaSolar,
    economiaAgua: p.economiaAgua,
    wellness: p.resumoWellness,
    semSolDireto,
  });

  const avisoPredios = p.resumoPredios && (
    <p className="aviso">
      <b>Entorno alterado manualmente.</b> {maiuscula(p.resumoPredios)}. O sol, a carta
      solar e o entorno deste relatório consideram esse cenário.
    </p>
  );

  const avisoTeste = p.avisoTesteInterno ? (
    <p className="aviso">
      <b>Teste interno:</b> {p.avisoTesteInterno}
    </p>
  ) : null;

  /* ── Zona ── */
  // Mantém sempre frases completas (sem reticências "…" cortando palavras no meio)
  const enxugar = (s: string) => {
    const t = String(s || "").trim();
    if (!t) return "";
    const ponto = t.indexOf(".");
    if (ponto > 20) return t.slice(0, ponto + 1);
    return t;
  };
  const diretrizes = (detalhadas: any, simples: any, texto: string, limite = 3): [string, string][] =>
    (Array.isArray(detalhadas) && detalhadas.length
      ? detalhadas.map((d: any) => [d.diretriz, enxugar(d.detalhamento || "")] as [string, string])
      : (Array.isArray(simples) ? simples : []).map((d: string) => [d, texto] as [string, string])
    ).slice(0, limite);
  const filtroApto = (t: string, d: string) =>
    !/coberturas?|telhados?|caixas?\s*d['’]?\s*[áa]gua|reservat[oó]rios?|isopletas?|anti-arrancamento/i.test(
      `${t} ${d}`,
    );
  const confortoBruto = diretrizes(
    p.dados?.diretrizes_conforto_detalhadas,
    p.dados?.estrategias_conforto,
    "Estratégia passiva recomendada para esta subzona.",
    5,
  );
  const conforto = (p.telhadoCompartilhado
    ? confortoBruto.filter(([t, d]) => filtroApto(t, d))
    : confortoBruto
  ).slice(0, 3);
  const resilienciaBruta = diretrizes(
    p.dados?.diretrizes_resiliencia_detalhadas,
    p.dados?.estrategias_resiliencia,
    "Medida de resiliência física para o clima regional.",
    5,
  );
  // C1: em apartamento (telhado compartilhado), filtrar orientações de coberturas, telhados, caixa d'água e isopletas
  const resiliencia = (p.telhadoCompartilhado
    ? resilienciaBruta.filter(([t, d]) => filtroApto(t, d))
    : resilienciaBruta
  ).slice(0, 2);
  const faixaTemp: [string, ReactNode, ReactNode] = p.extremos
    ? [
        "Mínima e máxima",
        `${n0(p.extremos.minInvernoC)} a ${n0(p.extremos.maxVeraoC)} °C`,
        `média das mínimas do mês mais frio e das máximas do mais quente${estacao ? `, ${periodoDadosEstacao(estacao)}` : ""}`,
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
    "relatorio-zona",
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
      "relatorio-ano",
      "O ano mês a mês",
      `${quente.mesNome} tem as máximas mais altas e ${frio.mesNome.toLowerCase()} tem as mínimas mais baixas.${
        chuvoso ? ` O mês que mais chove é ${chuvoso.mesNome.toLowerCase()}.` : ""
      }`,
      <>
        <Numeros
          itens={[
            ["Mês mais quente", `${n1(quente.tempMax)} °C`, `média das máximas de ${quente.mesNome.toLowerCase()}`],
            ["Mês mais frio", `${n1(frio.tempMin)} °C`, `média das mínimas de ${frio.mesNome.toLowerCase()}`],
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

    const r = riscoEfetivo ?? p.risco;
    const mes = r.mesMaisFrio.mesNome.toLowerCase();
    const mm = riscoRelatorio?.mediaMensal;
    const nf = riscoRelatorio?.noiteFria;
    umidade = pagina(
      "relatorio-umidade",
      "Umidade e mofo",
      mm
        ? mm.concreto72.mesesRiscoMofo > 0
          ? `O risco varia conforme a parede e a umidade do quarto: em parede de concreto pouco ventilada, o canto pode mofar em até ${mm.concreto72.mesesRiscoMofo} ${mm.concreto72.mesesRiscoMofo === 1 ? "mês" : "meses"} do ano. Mantendo o ar mais seco (perto de 60% de umidade), ${
              mm.concreto60.mesesRiscoMofo === 0
                ? "a conta não aponta risco pela média do mês."
                : `o risco cai para ${mm.concreto60.mesesRiscoMofo} ${mm.concreto60.mesesRiscoMofo === 1 ? "mês" : "meses"}.`
            }`
          : "Pela média mensal, o risco de bolor por parede fria é baixo. O cuidado principal é ventilar e usar exaustor."
        : "O risco varia conforme a parede e a umidade do quarto; manter ventilação diária e controle da umidade interna.",
      <>
        <Numeros
          itens={[
            [
              "Canto (média mensal)",
              `${n1(mm ? mm.concreto72.tempCantoFrioC : r.tempCantoFrioC)} °C`,
              `em ${mes}, concreto U = 3,70 (72% UR)`,
            ],
            ["Ponto de orvalho", `${n1(r.pontoOrvalhoC)} °C`, "a 20 °C / 72% UR interna"],
            ["Limite para bolor", `${n1(r.tempCriticaMofoC)} °C`, "limite de 80% UR superficial"],
            [
              "Meses com risco (média)",
              `${r.mesesRiscoMofo} de 12`,
              mm ? `cai para ${mm.concreto60.mesesRiscoMofo}/12 a 60% UR` : "no ano",
            ],
          ]}
        />
        {mm && nf && (
          <Secao titulo="Comparação de cenários (parede, umidade e noite fria)">
            <div className="rolar">
              <Tabela
                cabecalho={["Cenário (20 °C interno)", "Média mensal (principal)", "Noite fria (cenário severo)"]}
                linhas={[
                  [
                    "Concreto sem isolante (U = 3,70) · 72% UR",
                    <b>{`${mm.concreto72.mesesRiscoMofo} meses (canto ${n1(mm.concreto72.tempCantoFrioC)} °C)`}</b>,
                    `${nf.concreto72.mesesRiscoMofo} meses (canto ${n1(nf.concreto72.tempCantoFrioC)} °C)`,
                  ],
                  [
                    "Bloco cerâmico rebocado (U = 2,40) · 72% UR",
                    `${mm.blocoCeramico72.mesesRiscoMofo} meses (canto ${n1(mm.blocoCeramico72.tempCantoFrioC)} °C)`,
                    `${nf.blocoCeramico72.mesesRiscoMofo} meses (canto ${n1(nf.blocoCeramico72.tempCantoFrioC)} °C)`,
                  ],
                  [
                    "Concreto (U = 3,70) · umidade reduzida para 60% UR",
                    <b>{`${mm.concreto60.mesesRiscoMofo} meses`}</b>,
                    `${nf.concreto60.mesesRiscoMofo} meses`,
                  ],
                ]}
              />
            </div>
          </Secao>
        )}
        <Secao titulo="O canto da parede comparado aos limites (média mensal)">
          <ReguaUmidade canto={r.tempCantoFrioC} orvalho={r.pontoOrvalhoC} bolor={r.tempCriticaMofoC} />
        </Secao>
        <Secao titulo="Como prevenir (na visita, morando e em obra)">
          <Lista itens={MEDIDAS_UMIDADE[r.nivel]} />
        </Secao>
        <p className="nota">
          Cálculo simplificado, com o limite de 80% de umidade superficial da ISO 13788:2012 (20 °C
          internos, Rsi de canto = 0,25 m²·K/W) e estação INMET{" "}
          {est.normal9120?.temperatura
            ? `${est.normal9120.codigo} (Normal 1991–2020)`
            : `${est.codigoWmo} (2021–2025)`}
          . A base principal usa médias mensais; &ldquo;Noite fria&rdquo; mostra o cenário severo pela mínima média mensal.
        </p>
      </>,
      `Cálculo simplificado (limite de 80% da ISO 13788) e ${periodoDadosEstacao(est)}`,
    );
  }

  /* ── Carta solar ── */
  const temSolar = estacoes.some((e) => e.horas.length > 0);
  const nomeObst = p.obstrucao?.direcao.toLowerCase();
  const carta = pagina(
    "relatorio-carta",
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
                    : duracoesEstacoes && baseManchete.length
                      ? `Ao longo do ano, o sol direto chega ${MANCHETE_PERIODO_SOL[
                          classificarPeriodosSol(baseManchete).periodo
                        ].replace("Sol direto ", "")}`
                      : "O sol direto aparece em vários momentos do dia"
              }${
                semSol.length
                  ? `, mas não ${listar(semSol.map((s) => (s === "primavera" ? "na primavera" : `no ${s}`)))}.`
                  : ". Há sol direto em todas as estações."
              }`
        }${
          percentualSolContinuo != null
            ? ` Nas 4 datas-chave, ${n1(percentualSolContinuo)}% do tempo diurno tem sol direto.`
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
        {bordaDivergente && (
          <p className="aviso">
            A conta usou a fachada a {n0(p.azimuteFachada)}°, mas a parede mais próxima no mapa aponta para{" "}
            {n0(bordaDivergente.azimuteSugerido)}°. Essa diferença muda a hora em que o sol sai da janela.
            Confirme a orientação no local.
          </p>
        )}
        <div className="cs">
          <CartaSolar estacoes={estacoes} azimuteFachada={p.azimuteFachada} perfil={p.perfil} />
          <div>
            <h3>Como ler</h3>
            <p>
              O centro é o céu acima do imóvel e a borda é o horizonte. A parte verde é o que a janela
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
            {!coberturaPerfil.completa && (
              <p className="lg">
                <i style={{ background: "#F6E3B8", border: "0.3mm solid #C99A3A", borderRadius: 0 }} />
                Lado sem leitura de obstáculos
              </p>
            )}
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
          <p className="nota">
            {semMedicaoVizinhos
              ? "Sem leitura dos vizinhos: esta conta não inclui sombra de prédios nem de árvores."
              : coberturaPerfil.completa
                ? "Nenhum obstáculo medido bloqueia o sol desta fachada nos horários avaliados."
                : "Nenhum obstáculo medido bloqueia o sol desta fachada nas direções com leitura."}
          </p>
        )}
      </>
    ),
    `Geometria solar estereográfica${p.relevoReal ? " e máscara de obstrução do relevo (DSM)" : ""}`,
  );

  /* ── Hora a hora ── */
  const faixa = (e: EstacaoSolar, deHora: number, ateHora: number) => {
    const durEst = duracoesEstacoes?.[e.chave as keyof typeof duracoesEstacoes];
    // As pontas vão até o nascer e o pôr do sol: no verão há sol antes das 6h e depois das 19h
    const iniTurno = deHora <= 6 ? 0 : deHora * 60;
    const fimTurno = ateHora >= 18 ? 24 * 60 : (ateHora + 1) * 60;
    if (durEst) {
      const trechos = intervalosLegiveis(durEst.intervalosComVizinhos)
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
    ? `O sol direto entra na fachada ${fachadaCurta} em dois períodos, de manhã (${formatarMinutosHHMM(Math.min(...manhaVisiveis.map((i) => i.inicioMin)))}–${formatarMinutosHHMM(Math.max(...manhaVisiveis.map((i) => i.fimMin)))}) e no fim da tarde (${formatarMinutosHHMM(Math.min(...tardeVisiveis.map((i) => i.inicioMin)))}–${formatarMinutosHHMM(Math.max(...tardeVisiveis.map((i) => i.fimMin)))}), conforme a época do ano.`
    : intervalosVisiveisTodos.length > 0
      ? `O sol direto entra na fachada ${fachadaCurta} entre ${formatarMinutosHHMM(Math.min(...intervalosVisiveisTodos.map((i) => i.inicioMin)))} e ${formatarMinutosHHMM(Math.max(...intervalosVisiveisTodos.map((i) => i.fimMin)))}, conforme a época do ano.`
      : primeiraMinReal != null && ultimaMinReal != null
        ? `O sol direto entra na fachada ${fachadaCurta} entre ${formatarMinutosHHMM(primeiraMinReal)} e ${formatarMinutosHHMM(ultimaMinReal)}, conforme a época do ano.`
        : primeira == null
          ? `A fachada ${fachadaCurta} não recebe sol direto nos horários avaliados: a luz é difusa o dia todo.`
          : primeira === ultima
            ? `O sol bate na fachada ${fachadaCurta} por volta das ${primeira}h.`
            : `O sol bate na fachada ${fachadaCurta} entre ${primeira}h e ${ultima}h, conforme a estação.`;
  const horas = pagina(
    "relatorio-horas",
    "Quando o sol entra",
    leadHoras,
    <>
      <Secao titulo={`Sol direto na fachada, janela a ${n1(p.alturaJanelaM)} m`}>
        <HorasDeSol estacoes={estacoes} />
      </Secao>
      <Secao titulo="Por turno do dia">
        <div className="rolar">
          <Tabela
            cabecalho={["Estação", "Manhã (até 11h)", "Meio do dia (11h–15h)", "Tarde (após 15h)", "Resumo"]}
            linhas={estacoes.map((e) => {
              const s = horasSol(e).map((h) => h.hora);
              const durEst = duracoesEstacoes?.[e.chave as keyof typeof duracoesEstacoes];
              const durTexto =
                e.duracaoHoras != null ? formatarDuracaoHorasBr(e.duracaoHoras) : horarios(s.length);
              const ivsTexto = durEst
                ? intervalosLegiveis(durEst.intervalosComVizinhos).filter((iv) => iv.fimMin - iv.inicioMin >= 5)
                : [];
              const resumoEstacao =
                ivsTexto.length > 0
                  ? `${ivsTexto.map((iv) => `${formatarMinutosHHMM(iv.inicioMin)}–${formatarMinutosHHMM(iv.fimMin)}`).join(", ")} (${durTexto})`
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
                if (semMedicaoVizinhos) {
                  return "Sem leitura dos vizinhos: esta conta não inclui sombra de prédios nem de árvores.";
                }
                return coberturaPerfil.completa
                  ? "Nenhum obstáculo mapeado bloqueia o sol desta fachada nos horários avaliados."
                  : `Nenhum obstáculo medido bloqueia o sol nas direções com leitura.${
                      solSemLeitura.length
                        ? ` Sol contado sem leitura de obstáculos: ${solSemLeitura
                            .map((e) => `${e.nome.toLowerCase()} ${formatarDuracaoHorasBr(e.horas)}`)
                            .join("; ")}.`
                        : ""
                    }`;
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
    const origemBase = classificarOrigemObstaculo(
      s.pico?.ponto,
      poligonoReal,
      s.pico?.ponto?.mascara,
    );
    const tipoObs = s.pico?.tipoObstaculo;
    const origem =
      tipoObs === "construido"
        ? { ...origemBase, rotulo: "Prédio vizinho" }
        : tipoObs === "vegetacao"
          ? { ...origemBase, rotulo: "Árvore" }
          : origemBase;
    return { ...s, perda, afetaReal, origem };
  });
  const afetam = lidos.filter((s) => s.afetaReal).length;
  const lidosParciais = lidos.filter((s) => !s.afetaReal && parcial(s.direcao)).length;
  const livres = lidos.length - afetam - lidosParciais;
  const principal = lidos.find((s) => p.direcaoPrincipal && s.direcao === p.direcaoPrincipal);
  const setoresRestantes = p.setores.filter((s) => !lidosBase.includes(s));
  // Setor todo atrás da parede: a janela não enxerga, então não falta medição ali
  const DIRECOES = ["Norte", "Nordeste", "Leste", "Sudeste", "Sul", "Sudoeste", "Oeste", "Noroeste"];
  const todoAtras = (direcao: string) => {
    const i = DIRECOES.indexOf(direcao);
    return i >= 0 && Math.abs(((i * 45 - p.azimuteFachada + 540) % 360) - 180) >= 112;
  };
  const semObstaculoAtras = setoresRestantes
    .filter((s) => (p.exemploFicticio ? s.atrasDaFachada : todoAtras(s.direcao)))
    .map((s) => s.direcao.toLowerCase());
  const semObstaculoFrente = setoresRestantes
    .filter((s) => !s.atrasDaFachada && p.exemploFicticio)
    .map((s) => s.direcao.toLowerCase());
  const semLeitura = p.exemploFicticio
    ? []
    : setoresRestantes.filter((s) => !todoAtras(s.direcao)).map((s) => s.direcao.toLowerCase());
  const maiorTexto = principal?.pico
    ? `${principal.direcao}, ${n1(principal.pico.anguloObstrucaoGraus)}°`
    : afetam
      ? `${lidos.find((s) => s.afetaReal)!.direcao}, confirmado`
      : coberturaPerfil.completa
        ? "Sem bloqueio"
        : "Sem bloqueio nas direções com leitura";
  // "às 06h (Verão)" → "verão 6h"
  const horasBloqueio = (lista: string[]) => {
    const porEst = new Map<string, string[]>();
    for (const h of lista) {
      const m = h.match(/(\d+)h\s*\((.+)\)/);
      if (m) porEst.set(m[2].toLowerCase(), [...(porEst.get(m[2].toLowerCase()) ?? []), `${Number(m[1])}h`]);
    }
    return [...porEst]
      .map(([e, h]) => `às ${listar(h)} ${nomeMeioDeFrase(e === "primavera" ? "Primavera" : e)}`)
      .join("; ");
  };
  const numerosEntorno: [string, ReactNode][] = [
    ["Com obstrução solar", `${afetam} de ${lidos.length}`],
    ["Sem interferência", `${livres} de ${lidos.length}`],
    ...(lidosParciais > 0 ? [["Leitura parcial", `${lidosParciais} de ${lidos.length}`] as [string, ReactNode]] : []),
    ["Maior obstrução", maiorTexto],
  ];
  const coord = valido(p.lat) && valido(p.lng);
  const alcanceSombraM = Math.max(
    80,
    ...lidos.map((s) => Number(s.pico?.distanciaObstaculoMetros) || 0),
  );
  const entorno = pagina(
    "relatorio-entorno",
    "O que existe em volta",
    `${
      afetam === 0
        ? `Das ${lidos.length} direções com leitura, nenhuma bloqueia o sol da fachada.${coberturaPerfil.completa ? "" : " Falta leitura em parte da vista."}`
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
              azimuteFachada={p.azimuteFachada}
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
      {textoObstaculoPerto && <p className="aviso">{textoObstaculoPerto}</p>}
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
                // Ângulo zero: nada acima da linha da janela nessa direção
                s.pico && s.pico.anguloObstrucaoGraus <= 0 ? "Céu livre" : s.origem.rotulo,
                forte(
                  textoPerda
                    ? textoPerda
                    : s.bloqueio?.horas?.length && s.afetaReal
                      ? `Tapa o sol junto com outra direção: ${horasBloqueio(s.bloqueio.horas)}`
                      : s === principal
                        ? "Bloqueia o sol"
                        : s.afetaReal
                          ? "Intercepta a trajetória"
                          : parcial(s.direcao)
                            ? "Leitura parcial: sem bloqueio na parte medida"
                            : "Sem interferência",
                ),
              ];
            }),
            ...(semObstaculoFrente.length
              ? [[maiuscula(listar(semObstaculoFrente)), "0°", "–", "–", "Sem obstáculo", "Nada acima da janela"]]
              : []),
            ...(semObstaculoAtras.length
              ? [[maiuscula(listar(semObstaculoAtras)), "–", "–", "–", "–", "Atrás da fachada"]]
              : []),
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
        {!p.exemploFicticio &&
          !textoObstaculoPerto &&
          principal?.pico?.distanciaObstaculoMetros != null &&
          principal.pico.distanciaObstaculoMetros < 5 && (
            <b>
              {" "}
              O principal obstáculo está a menos de 5 m da janela: pode ser muro, árvore ou parte do próprio
              imóvel. Confira no local, porque ele muda bastante o resultado.
            </b>
          )}
        {!p.mapaAereo && p.entornoPlanta && " © OpenStreetMap contributors."}
      </p>
    </>,
    p.exemploFicticio
      ? `Quarteirão fictício (imagem ilustrativa), obstáculos calculados até ${n0(alcanceSombraM)} m`
      : `Relevo por satélite (DSM)${p.anoRelevo ? ` de ${p.anoRelevo}` : ""}, obstáculos analisados até ${n0(alcanceSombraM)} m`,
  );

  /* ── E se fosse outro andar? ── */
  const compAndares =
    valido(p.lat) && valido(p.lng) && p.paginas.some((x) => x.id === "relatorio-andares")
      ? calcularComparacaoAndares({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          andarAtual: p.andar,
          alturaJanelaM: p.alturaJanelaM,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
          exemploFicticio: Boolean(p.exemploFicticio),
          alturaObstaculoPrincipalM: principal?.pico?.alturaObstaculoAcimaDoSoloMetros ?? null,
          tipo: tipoComparacaoAndares(p.tipoImovel ?? (p.telhadoCompartilhado ? "Apartamento" : "Casa")),
        })
      : null;

  const paginaAndares = compAndares
    ? pagina(
        "relatorio-andares",
        "E se fosse outro andar?",
        compAndares.frasePrincipal,
        <>
          <Secao
            titulo={
              compAndares.ehEstimativa
                ? "Sol direto por andar (estimativa)"
                : "Sol direto por andar"
            }
          >
            <Tabela
              cabecalho={[
                "Andar",
                "Altura da janela",
                "21/dez (verão)",
                "20/mar (outono)",
                "21/jun (inverno)",
                "O que muda",
              ]}
              linhas={compAndares.linhasAndares.map((l) => [
                l.analisado ? (
                  <b>{`${l.rotulo} (este)`}</b>
                ) : (
                  l.rotulo
                ),
                `${n1(l.alturaJanelaM)} m`,
                l.analisado ? <b>{formatarDuracaoHorasBr(l.veraoH)}</b> : formatarDuracaoHorasBr(l.veraoH),
                l.analisado ? <b>{formatarDuracaoHorasBr(l.equinocioH)}</b> : formatarDuracaoHorasBr(l.equinocioH),
                l.analisado ? <b>{formatarDuracaoHorasBr(l.invernoH)}</b> : formatarDuracaoHorasBr(l.invernoH),
                l.observacao,
              ])}
            />
          </Secao>

          {textoSemLeitura && (
            <p className="aviso">Todos os andares usam a mesma leitura. {textoSemLeitura}</p>
          )}
          <p className="nota">
            {semMedicaoVizinhos
              ? "Este ponto não tem mapa de alturas: a conta dos andares não inclui a sombra dos vizinhos existentes (passo de 1 minuto, 3,0 m por pavimento)."
              : compAndares.notaMetodologica}
          </p>
        </>,
        compAndares.ehEstimativa
          ? "Estimativa em passo de 1 min a partir do perfil de relevo do andar analisado"
          : "Cálculo em passo de 1 min sobre os volumes 3D do quarteirão fictício",
      )
    : null;

  /* ── Vista 3D ── */
  const v = p.vista3D;
  const vista = v
    ? pagina(
        "relatorio-3d",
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
    "relatorio-comodos",
    "Cômodos e materiais",
    perfilTextoDinamico,
    <>
      <div className="num largo" style={{ ["--n" as string]: 3 }}>
        {(
          [
            ["Combinam com a fachada", ideaisDinamico, motivoIdeaisDinamico],
            [semSolDireto ? "Pedem atenção" : "Pedem proteção solar", perfil.ressalva, motivoRessalvaDinamico],
            ["Evite nesta fachada", perfil.evitar, motivoEvitarDinamico],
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
              comTelhado: !p.telhadoCompartilhado,
              semSolDireto,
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

  /* ── Interiores (por cômodo adicionado ao A4: Sol no cômodo → Luz natural → Vidro e ar) ── */
  const irradianciaFachada =
    valido(p.lat) && valido(p.lng)
      ? calcularIrradianciaPicoFachadaWm2({
          lat: p.lat,
          lng: p.lng,
          uf: p.uf,
          azimuteFachada: p.azimuteFachada,
          perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
        })
      : null;

  const obstrucaoMediaLuz = calcularAnguloObstrucaoMedioFachada(
    Array.isArray(p.perfil) ? p.perfil : null,
    p.azimuteFachada,
  );
  const tempMinVeraoC = estacao
    ? Math.max(...estacao.meses.filter((m) => m.mes === 12 || m.mes === 1 || m.mes === 2).map((m) => m.tempMin))
    : 20;
  const tempExternaPicoVeraoC =
    irradianciaFachada && p.extremos
      ? estimarTemperaturaExternaNaHora(
          irradianciaFachada.horaVeraoNum,
          tempMinVeraoC,
          p.extremos.maxVeraoC,
        )
      : null;

  const interiores = p.ambientes.flatMap((a) => {
    const c = a.config;
    const medJ = obterMedidasJanela(c);
    const d = calcularDiagnosticoWellnessInterno({
      config: c,
      fachada: p.rotuloFachada,
      zonaCodigo: p.zonaCodigo,
      anguloObstrucaoDsmGraus:
        obstrucaoMediaLuz.anguloMedioGraus ?? p.obstrucao?.anguloObstrucaoGraus ?? null,
      pontoOrvalhoC: riscoEfetivo?.pontoOrvalhoC ?? p.risco?.pontoOrvalhoC,
      chuvaAnualMm: estacao?.chuvaAnualMm ?? null,
      estacaoInmetNome: estacao?.nome ?? null,
      extremosClima: p.extremos,
      horasSolDiretoMaxDia: solMensal?.maxHorasDia ?? maxDur,
      irradianciaPicoFachadaWm2: irradianciaFachada?.picoWm2 ?? null,
      fonteIrradianciaPico: irradianciaFachada?.fonte ?? null,
      tempExternaPicoVeraoC,
    });
    const analiseSol =
      valido(p.lat) && valido(p.lng)
        ? calcularAnaliseSolComodo({
            lat: p.lat,
            lng: p.lng,
            uf: p.uf,
            azimuteFachada: p.azimuteFachada,
            perfilHorizonte: Array.isArray(p.perfil) ? p.perfil : null,
            dimensoes: {
              comprimentoM: c.comprimentoM,
              larguraM: c.larguraM,
              peDireitoM: c.peDireitoM,
              larguraJanelaM: medJ.larguraJanelaM,
              peitorilM: medJ.peitorilM,
              topoJanelaM: medJ.topoJanelaM,
              posicaoJanela: medJ.posicaoJanela,
            },
            mesReferencia: solMensal?.mesPico.mes ?? 12,
            diaReferencia:
              solMensal?.mesPico.mes === 12 || solMensal?.mesPico.mes === 6 ? 21 : 15,
          })
        : null;

    const luz = d.cenariosLuzNatural;
    const base = (
      <p className="base">
        {medJ.medidasSupostas ? "Medidas de referência, não confirmadas" : "Medidas informadas"} (largura ×{" "}
        profundidade × pé-direito): {n1(c.larguraM)} ×{" "}
        {n1(c.comprimentoM)} × {n1(c.peDireitoM)} m ({n1(d.volumeM3)} m³), janela de{" "}
        {n1(medJ.larguraJanelaM)} m (peitoril {n1(medJ.peitorilM)} m, topo {n1(medJ.topoJanelaM)} m,{" "}
        {formatarNumero(medJ.areaVidroM2, 2)} m² de vidro), {c.ocupantes}{" "}
        {c.ocupantes === 1 ? "ocupante" : "ocupantes"}.
      </p>
    );
    const dec = (x: number) => formatarNumero(x, 2);

    const fraseSolComodo = (() => {
      if (!analiseSol || analiseSol.horariosDestaque.length === 0) {
        return semSolDireto
          ? "Esta fachada não recebe sol direto: o cômodo fica só com luz difusa."
          : "Não há entrada de sol direto no cômodo na data de referência.";
      }
      const hs = analiseSol.horariosDestaque;
      const partes = hs.map((h) => {
        // Só as superfícies que recebem sol, da maior para a menor parcela
        const superficies = (
          [
            [h.percentualNoPiso, "no piso"],
            [h.percentualNaParedeLateral, `na parede ${h.ladoParedeLateral}`],
            [h.percentualNaParedeFundo, "na parede do fundo"],
          ] as [number, string][]
        )
          .filter(([pct]) => pct > 0)
          .sort((x, y) => y[0] - x[0])
          .map(([pct, onde]) => `${pct}% ${onde}`);
        return h.percentualNoPiso === 100
          ? `às ${h.horaLabel}, 100% no piso (até ${n1(h.alcanceRealPisoM)} m)`
          : `às ${h.horaLabel}, ${listar(superficies)}`;
      });
      return `Em ${analiseSol.dataReferenciaLabel}: ${partes.join("; ")}.`;
    })();

    const pagSolComodo = pagina(
      `relatorio-sol-comodo-${a.id}`,
      `${a.nome}: até onde o sol entra?`,
      fraseSolComodo,
      <>
        {avisoTeste}
        <p className="base">
          Cômodo de {n1(c.larguraM)} × {n1(c.comprimentoM)} m (largura × profundidade), pé-direito{" "}
          {n1(c.peDireitoM)} m; janela de {n1(medJ.larguraJanelaM)} m, peitoril {n1(medJ.peitorilM)}{" "}
          m, topo {n1(medJ.topoJanelaM)} m, posição {medJ.posicaoJanela}
          {medJ.posicaoJanela === "centro" ? " (padrão)" : ""}.
          {medJ.medidasSupostas && " Medidas de referência, não confirmadas: meça o cômodo para um resultado exato."}
        </p>
        {analiseSol && analiseSol.horariosDestaque.length > 0 && (
          <>
            <Secao titulo={`Planta baixa e parede lateral em ${analiseSol.dataReferenciaLabel} (${analiseSol.horariosDestaque.length === 1 ? "1 horário automático" : `${analiseSol.horariosDestaque.length} horários automáticos`})`}>
              <PlantaSolComodo
                larguraM={c.larguraM}
                comprimentoM={c.comprimentoM}
                peDireitoM={c.peDireitoM}
                horarios={analiseSol.horariosDestaque}
              />
            </Secao>
            <div className="rolar">
              <Tabela
                cabecalho={[
                  "Horário",
                  "Ângulo lateral",
                  "Altura do sol",
                  "Alcance livre",
                  "No piso",
                  "Nas paredes",
                ]}
                linhas={analiseSol.horariosDestaque.map((h) => {
                  const destParedes: string[] = [];
                  if (h.percentualNaParedeLateral > 0 && h.ladoParedeLateral) {
                    destParedes.push(
                      `${h.percentualNaParedeLateral}% na parede ${h.ladoParedeLateral} (até ${n1(h.alcanceParedeProfM)} m)`,
                    );
                  }
                  if (h.percentualNaParedeFundo > 0) {
                    destParedes.push(`${h.percentualNaParedeFundo}% na parede do fundo`);
                  }
                  return [
                    <b>{h.horaLabel}</b>,
                    `${n1(Math.abs(h.hsaGraus))}°`,
                    `${n1(h.elevacaoGraus)}°`,
                    `${n1(h.alcancePerpendicularSemRecorteM)} m`,
                    <b>{h.percentualNoPiso > 0 ? `${h.percentualNoPiso}% (até ${n1(h.alcanceRealPisoM)} m)` : "0%"}</b>,
                    destParedes.length > 0 ? destParedes.join("; ") : "Não atinge paredes",
                  ];
                })}
              />
            </div>
          </>
        )}
        {analiseSol && analiseSol.recomendacoes.length > 0 && (
          <Secao titulo="Recomendações com base nos números calculados">
            {analiseSol.recomendacoes.map((rec) => (
              <p key={rec.titulo} className="base">
                <b>{rec.titulo}:</b> {rec.detalhe}
              </p>
            ))}
          </Secao>
        )}
        <p className="nota">
          Cálculo geométrico 3D a partir dos ângulos de sombra horizontal (HSA) e vertical (VSA),
          considerando o limite físico das paredes do cômodo (parede direita/esquerda referida a
          quem olha para fora pela janela). Medidas sempre na ordem largura × profundidade.
        </p>
      </>,
      "Geometria solar 3D no cômodo (piso e parede lateral)",
    );

    const usoDuploEscritorio =
      c.tipoComodo === "quarto" &&
      /home\s*office|escrit[oó]rio|est[uú]dio|trabalho/i.test(a.nome);
    const metaTrabalhoLux = 500;
    const faltaTrabalhoLux = Math.max(0, metaTrabalhoLux - luz.luxNublado);
    const fraseLuz = usoDuploEscritorio
      ? luz.complementoArtificialLux === 0 && faltaTrabalhoLux > 0
        ? `Em dia nublado (${n0(luz.luxNublado)} lux médios), atende à meta para quarto (150 lux); para trabalhar (meta de 500 lux), falta luz e precisa de luminária na mesa.`
        : luz.complementoArtificialLux === 0
          ? `Em dia nublado (${n0(luz.luxNublado)} lux médios), atende tanto para quarto (150 lux) quanto para trabalho (500 lux).`
          : `Em dia nublado (${n0(luz.luxNublado)} lux médios), precisa de apoio artificial tanto para quarto (150 lux) quanto para trabalho (500 lux).`
      : `${
          luz.complementoArtificialLux > 0
            ? "Em dia nublado, o cômodo precisa de luz artificial para chegar à meta."
            : "O cômodo atinge a meta de luz mesmo em dia nublado."
        }${luz.alertaOfuscamentoDireto ? " Com sol direto, precisa de brise ou persiana." : ""}`;

    const pagLuz = pagina(
      `relatorio-luz-${a.id}`,
      `${a.nome}: luz natural`,
      fraseLuz,
      <>
        {avisoTeste}
        {base}
        <Numeros
          itens={[
            [
              "Dia nublado (média)",
              `${n0(luz.luxNublado)} lux`,
              usoDuploEscritorio
                ? `${luz.complementoArtificialLux === 0 ? "atende quarto (150 lux)" : `faltam ${n0(luz.complementoArtificialLux)} lux p/ quarto`}; ${faltaTrabalhoLux > 0 ? `faltam ${n0(faltaTrabalhoLux)} lux p/ trabalho (500 lux)` : "atende trabalho (500 lux)"}`
                : luz.complementoArtificialLux > 0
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
              ["Risco de ofuscamento", `${d.ofuscamento.nivel} — ${d.ofuscamento.resumo}`],
              [
                "Sol direto na janela",
                luz.luxSolDiretoPico
                  ? "Quando o sol bate na mesa ou na tela, ofusca. Prever persiana ou brise."
                  : "Sem sol direto prolongado; luz difusa confortável.",
              ],
              [
                "Céu visível considerado",
                d.usouObstrucaoDsm
                  ? `${Math.round(d.anguloCeuUsado)}° (${obstrucaoMediaLuz.anguloMedioGraus != null ? `${obstrucaoMediaLuz.criterio}` : "conforme o relevo do entorno"})`
                  : "90°, sem obstrução",
              ],
            ]}
          />
        </Secao>
        <p className="aviso">
          <b>Importante:</b> os valores acima representam a <b>média do cômodo</b> pelo método
          BRE/Lynes, e não a iluminância pontual sobre a mesa ou no fundo do ambiente (que cai com
          a distância da janela).
        </p>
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
            BRE/Lynes (1979) para céu encoberto (CIE Overcast, 10 klux, NBR 15215); meta de 500 lux
            para trabalho pela NBR ISO/CIE 8995-1 e referência adotada de 150 lux para dormitório;
            iluminação circadiana diurna WELL v2 (L03) e limite noturno de ≤ 10 melanopic EDI
            conforme consenso de Brown et al. (2022) / CIE S 026.
          </p>
        </Secao>
      </>,
      "BRE/Lynes (1979), NBR 8995-1 (trabalho), NBR 15215, WELL v2 (L03) e Brown et al. (2022)",
    );

    const pagAr = pagina(
      `relatorio-ar-${a.id}`,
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
        {avisoTeste}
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
              ? `A face interna estimada (${n1(d.tempSupVidroAtualC)} °C, para 20 °C internos) cai abaixo do ponto de orvalho (${n1(d.pontoOrvalhoC)} °C) em noites de projeto: o vidro condensa e causa desconforto radiante. Nesta conta, com vidro duplo insulado (${n1(d.tempSupVidroLowEC)} °C), a face interna fica acima do ponto de orvalho.`
              : d.reducaoGanhoVeraoPct > 0
                ? `No verão, o ganho de pico pela abertura (${n0(d.ganhoVeraoAtualW)} W, calculado com irradiância de ${d.radiacaoPicoWm2} W/m² em ${d.fonteIrradianciaPico}${tempExternaPicoVeraoC != null ? ` e T_ext compatível de ${n1(tempExternaPicoVeraoC)} °C` : ""}) pode ser reduzido em ${d.reducaoGanhoVeraoPct}% com vidro Low-E seletivo combinado a proteção solar externa (brise ou beiral).`
                : `O vidro previsto já está no nível da alternativa (irradiância de ${d.radiacaoPicoWm2} W/m² em ${d.fonteIrradianciaPico}). Proteção solar externa (brise ou beiral) reduz ainda mais o ganho no verão.`}
            {irradianciaFachada &&
              irradianciaFachada.picoAnualWm2 > irradianciaFachada.picoWm2 + 40 &&
              ` Nota: o pico anual de irradiância na fachada (${irradianciaFachada.picoAnualWm2} W/m²) ocorre em ${irradianciaFachada.dataAnualLabel} às ${irradianciaFachada.horaAnualLabel}, fora da estação quente.`}
          </p>
        </Secao>
        <Secao titulo="Qualidade do ar">
          <Numeros
            itens={[
              [
                "CO₂ após 8 horas",
                `${n0(d.co2FinalPpm)} ppm`,
                d.statusCo2 === "otimo"
                  ? "dentro da meta WELL v1 (até 800 ppm)"
                  : d.statusCo2 === "atencao"
                    ? "acima da meta WELL v1 (800 ppm), dentro da referência adotada"
                    : "acima da referência adotada (Δ 700 ppm acima do ar externo)",
              ],
              ["Renovação adotada", `${dec(d.achAtual)} ACH`, "trocas de ar por hora"],
              [
                "Vazão recomendada",
                `${d.vazaoRecomendadaM3h} m³/h`,
                `${dec(d.achRecomendado)} ACH, para a meta WELL v1 de 800 ppm`,
              ],
            ]}
          />
        </Secao>
        <p className="base">
          <b>Na prática:</b> primeiro, priorizar ventilação natural (abrir janela/porta quando o
          clima permitir) e exaustor nos banheiros e cozinha. Se o ambiente precisar ficar fechado
          por horas seguidas no inverno ou com ar-condicionado, considerar renovação mecânica
          dedicada (como ERV de {d.vazaoRecomendadaM3h} m³/h). Geração adotada: {d.geracaoLh} L/h
          por pessoa; referência de Δ 700 ppm inspirada na NBR 17037 (originalmente para ambientes
          não residenciais climatizados).
        </p>
      </>,
      `EN 410, EN 673, WELL v1 (800 ppm) e ref. Δ 700 ppm inspirada na NBR 17037. Base: 20 °C int., ${n1(d.tempProjInvernoC)} °C inv. (${d.fonteTemperaturas})`,
    );

    return [pagSolComodo, pagLuz, pagAr];
  });

  /* ── Energia e água ── */
  const f = p.fotovoltaico;
  const kwhAno = positivo(f?.geracaoAnualMaximaKwh);
  const kwhMes = positivo(f?.geracaoMensalMediaKwh);
  const reaisSolar = kwhAno == null ? null : positivo(p.economiaSolar?.economiaAnualEstimada);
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
      titulo={`Sol que chega ao telhado (kWh/kW por mês, antes das perdas${
        valido(p.fluxoSolar?.mediaAnualKwhKw)
          ? `; média do telhado: ${n0(p.fluxoSolar.mediaAnualKwhKw)} no ano`
          : ""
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
      ? [
          [
            "Rendimento",
            `${n0(f.rendimentoEspecificoKwhKwp)} kWh/kWp por ano, onde cabem os painéis${
              f.fatorDcParaAcAplicado < 1
                ? `, já com ${Math.round((1 - f.fatorDcParaAcAplicado) * 100)}% de perdas`
                : ""
            }`,
          ],
        ]
      : []),
  ];
  // A economia se limita ao consumo da casa: mostra quantos painéis bastam para ele
  const consumoRefAno = positivo(p.economiaSolar?.consumoReferenciaKwhAno);
  const paineisParaConsumo =
    p.economiaSolar?.limitadoPeloConsumo && consumoRefAno && kwhAno && positivo(f?.maxPaineis)
      ? Math.ceil((consumoRefAno / kwhAno) * f.maxPaineis)
      : null;
  const notaSolar = f
    ? `Energia: base líquida AC (PR de ${Math.round((f.fatorDcParaAcAplicado ?? 0.85) * 100)}% sobre ${f.baseOriginalFonte || "DC"}).`
    : "";
  const premissas = (e: any, de: number, ate: number) =>
    Array.isArray(e?.premissas) && e.premissas.length
      ? `${e.premissas.slice(de, ate).join("; ").replace(/\s*·\s*/g, ", ")}.`
      : "";
  const recursos = p.telhadoCompartilhado
    ? pagina(
        "relatorio-recursos",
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
        "relatorio-recursos",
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
          {/^terreno/i.test(p.tipoImovel ?? "") && (
            <p className="aviso">
              Estes números são do telhado que aparece hoje no mapa neste ponto. O projeto novo terá
              outro telhado: use-os só como referência.
            </p>
          )}
          {sazonalidade}
          <div className="duo">
            <Tabela
              className="d2"
              cabecalho={["Energia solar", ""]}
              linhas={[
                ...linhasSolar,
                ...(paineisParaConsumo && consumoRefAno
                  ? [
                      [
                        "Para esta conta",
                        `Consumo de ${n0(consumoRefAno / 12)} kWh por mês; cerca de ${paineisParaConsumo} painéis bastam`,
                      ],
                    ]
                  : []),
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
            {reaisAgua ? " A água supõe cisterna que atravesse os períodos secos." : ""} Troque pelas tarifas e pelo
            consumo da sua conta para ajustar.
          </p>
        </>,
        f ? "Google Solar, Lei 14.300 e ABNT NBR 15527" : "ABNT NBR 15527",
      );

  /* ── Plano de ação ── */
  const plano = pagina(
    "relatorio-plano",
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
      ? "Com base nesta análise, com o entorno alterado manualmente"
      : "Com base nos dados desta análise",
  );

  /* ── Normas ── */
  const checklist = [
    p.relevoAntigo && p.anoRelevo
      ? `Se houve novas construções ou crescimento de árvores no entorno após ${p.anoRelevo}, data do relevo.`
      : "A altura real de edificações vizinhas e árvores no lado da fachada analisada.",
    ...(coberturaPerfil.completa
      ? []
      : [
          `O que há na frente da janela para ${listar(coberturaPerfil.direcoesFaltantes.map((d) => d.toLowerCase()))}, lado que o mapa não mediu.`,
        ]),
    "Se há beiral, sacada ou outra parte do imóvel fazendo sombra na janela: isso não entra na conta.",
    p.obstrucao
      ? `O impacto visual e de sombra do obstáculo predominante (${nomeObst}, ${n0(p.obstrucao.anguloObstrucaoGraus ?? 0)}° de obstrução).`
      : `O alinhamento exato da fachada, usado aqui como ${fachada}, com bússola ou levantamento planialtimétrico.`,
    "O tipo de vidro e esquadria previstos: fator solar, vedação à chuva dirigida e área efetiva de ventilação.",
    p.risco && p.risco.nivel !== "baixo"
      ? "Sinais de umidade em cantos de teto e paredes externas, ou tratamento contra pontes térmicas."
      : "Os caminhos de ventilação cruzada e a exaustão independente em banheiros e cozinhas.",
    "A compatibilização das premissas deste pré-diagnóstico com os projetos arquitetônico e de instalações antes da execução.",
  ];
  const urlClima = `vector.ecomindsx.com.br/clima${p.municipioSlug ? `/${p.municipioSlug}` : ""}`;
  const normas = pagina(
    "relatorio-normas",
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

  /* ── Capa (Resumo + Foto de satélite / esquema dos obstáculos) ── */
  const alvosMapaCapa = lidos
    .filter((s) => s.pico?.distanciaObstaculoMetros != null)
    .map((s) => ({
      azimute: s.pico.azimute,
      distancia: s.pico.distanciaObstaculoMetros,
      x: s.pico.ponto?.x,
      y: s.pico.ponto?.y,
      cor: s === principal ? "#A83246" : s.afetaReal ? "#B4690E" : "#52605B",
    }));
  const podeMostrarPlantaCapa = !p.mapaAereo && coord && (alvosMapaCapa.length > 0 || Boolean(p.entornoPlanta));
  const temMapaNaCapa = Boolean(p.mapaAereo) || podeMostrarPlantaCapa;

  const blocoSumario = (
    <Secao titulo="Neste relatório">
      <div
        className="sum"
        style={{ ["--linhas" as string]: Math.ceil((p.paginas.length - 1) / 2) }}
      >
        {p.paginas.slice(1).map((x) => (
          <a key={x.id} href={`#${x.id}`}>
            {x.nome}
            <span>{numero(x.id)}</span>
          </a>
        ))}
      </div>
    </Secao>
  );

  const capa = (
    <Folha key="relatorio-capa" id="relatorio-capa" className="capa">
      <div className="cc">
        {topo(p.cidade && p.uf ? `${p.cidade}, ${p.uf}` : "")}
        <div className="miolo">
          <h1>{p.nomeProjeto}</h1>
          <p className="end">
            {p.exemploFicticio && <><b>Exemplo com imóvel fictício.</b>{" "}</>}
            {p.endereco}. {andarTexto}, fachada {fachada}. Zona Bioclimática {p.zona}.
          </p>
          {avisoTeste}
          <h2 className="manchete">{manchete}</h2>
          <Numeros
            itens={[
              ["Zona bioclimática", p.zona, "ABNT NBR 15220-3:2024"],
              [
                "Sol direto",
                textoDuracaoFaixa,
                maxDur < 0.1 ? "a fachada recebe luz difusa" : "por dia, conforme a época do ano",
              ],
              riscoEfetivo
                ? [
                    "Risco de bolor",
                    riscoEfetivo.mesesRiscoMofo === 0
                      ? "Nenhum mês"
                      : `Até ${riscoEfetivo.mesesRiscoMofo} ${riscoEfetivo.mesesRiscoMofo === 1 ? "mês" : "meses"}`,
                    "em parede de concreto e quarto pouco ventilado",
                  ]
                : ["Fachada", maiuscula(fachadaCurta), `azimute de ${Math.round(p.azimuteFachada)}°`],
            ]}
          />
          {temMapaNaCapa && (
            <div className={`capa-mapa${p.mapaAereo ? " foto-sat" : ""}`}>
              <div className="capa-mapa-vis">
                {p.mapaAereo ? (
                  <div className="mapa">{p.mapaAereo}</div>
                ) : (
                  <PlantaEntorno
                    entorno={p.entornoPlanta}
                    lat={Number(p.lat)}
                    lng={Number(p.lng)}
                    raioM={alcanceSombraM}
                    poligonoXY={p.mapaBruto?.poligonoXY}
                    observador={p.mapaBruto?.observador}
                    predios={p.prediosSimulados}
                    azimuteFachada={p.azimuteFachada}
                    alvos={alvosMapaCapa}
                  />
                )}
              </div>
              <p className="capa-mapa-leg">
                {p.exemploFicticio
                  ? `Imagem ilustrativa — quarteirão fictício (fachada ${fachada}, obstáculos até ${n0(alcanceSombraM)} m${
                      principal?.pico?.distanciaObstaculoMetros != null
                        ? `, principal a ${principal.direcao.toLowerCase()}, ${n0(principal.pico.distanciaObstaculoMetros)} m`
                        : ""
                    }).`
                  : p.mapaAereo
                    ? `Entorno com obstáculos (fachada ${fachada}, raio ${n0(alcanceSombraM)} m${
                        principal?.pico?.distanciaObstaculoMetros != null
                          ? `, principal a ${principal.direcao.toLowerCase()}, ${n0(principal.pico.distanciaObstaculoMetros)} m`
                          : ""
                      }). Fonte: Google Solar / DSM${
                        p.anoRelevo
                          ? ` de ${p.mesRelevo ? `${String(p.mesRelevo).padStart(2, "0")}/` : ""}${p.anoRelevo}`
                          : ""
                      }.`
                    : semMedicaoVizinhos
                      ? `Esquema do entorno (fachada ${fachada}). Este ponto não tem mapa de alturas: os vizinhos não foram medidos.`
                      : `Esquema dos obstáculos (fachada ${fachada}, raio ${n0(alcanceSombraM)} m). Relevo DSM${
                        p.anoRelevo ? ` de ${p.anoRelevo}` : ""
                      }.`}
              </p>
            </div>
          )}
          <h2>Resumo para decidir</h2>
          <p className="lead">{resumoCapa}</p>
          <Numeros itens={resumoFachadaDinamico} />
          {textoObstaculoPerto && (
            <p className="aviso">
              <b>Confira antes de decidir:</b> {textoObstaculoPerto}
            </p>
          )}
          {textoSemLeitura ? (
            <p className="aviso">
              <b>Confira antes de decidir:</b> {textoSemLeitura}
            </p>
          ) : (
            !textoObstaculoPerto && semMedicaoVizinhos && (
              <p className="aviso">
                <b>Sem leitura dos vizinhos:</b> o sol foi calculado como se não houvesse prédio nem
                árvore em volta. O sol real pode ser menor.
              </p>
            )
          )}
          <Secao titulo="Prioridades">
            <ol>
              {acoes.map((a) => (
                <li key={a.titulo}>
                  <b>{a.titulo}</b>
                </li>
              ))}
            </ol>
          </Secao>
          {!temMapaNaCapa && blocoSumario}
          {avisoPredios}
          <p className="nota">
            {p.relevoAntigo && p.anoRelevo && (
              <>
                <b>Data do relevo: {p.anoRelevo}.</b> Obras ou árvores posteriores devem ser confirmadas
                no Simulador 3D Real e em vistoria.{" "}
              </>
            )}
            {temRecursos
              ? "Estudo preliminar, feito com dados de satélite e de clima, sem visita ao local. A sombra dos vizinhos é aproximada, e o beiral, a sacada e outras partes do próprio imóvel não entram na conta. Áreas e premissas tarifárias também devem ser confirmadas. Não substitui projeto nem avaliação de profissional habilitado."
              : "Estudo preliminar, feito com dados de satélite e de clima, sem visita ao local. A sombra dos vizinhos é aproximada, e o beiral, a sacada e outras partes do próprio imóvel não entram na conta. Confirme em vistoria. Não substitui projeto nem avaliação de profissional habilitado."}
          </p>
        </div>
        {pe(
          "relatorio-capa",
          p.exemploFicticio
            ? `Trajetória solar calculada sobre quarteirão fictício (clima real INMET ${estacao ? estacao.nome : p.cidade})`
            : [
                `${p.relevoReal ? "Trajetória solar e relevo por satélite" : "Trajetória solar calculada"}${
                  p.anoRelevo
                    ? `${p.relevoReal ? "" : ", relevo"} de ${p.mesRelevo ? `${String(p.mesRelevo).padStart(2, "0")}/` : ""}${p.anoRelevo}`
                    : ""
                }`,
                valido(p.coberturaMascara) ? `Máscara do prédio: ${Math.round(p.coberturaMascara * 100)}%` : "",
                valido(p.cotaBaseM) ? `Cota do terreno: ${n0(p.cotaBaseM)} m` : "",
              ]
                .filter(Boolean)
                .join(". "),
        )}
      </div>
    </Folha>
  );

  /* ── Página 2: Bate sol aqui? Quando? (em todos os relatórios, logo após o Resumo) ── */
  const mesesComSol = solMensal
    ? solMensal.meses.filter((m) => m.horasSolComVizinhos >= 0.08 && m.intervalosComVizinhos.length > 0)
    : [];

  const paginaSolMensal = solMensal
    ? pagina(
        "relatorio-sol-mensal",
        "Bate sol aqui? Quando?",
        semSolDireto
          ? solMensal.periodoAnual.resumoTexto
          : `${solMensal.periodoAnual.resumoTexto} No mês de maior sol (${solMensal.mesPico.mesNome.toLowerCase()}), são cerca de ${formatarDuracaoHorasBr(solMensal.maxHorasDia)} de sol direto por dia.`,
        <>
          <Numeros
            itens={[
              [
                "Período com sol",
                solMensal.periodoAnual.anoTodo
                  ? "Ano todo"
                  : solMensal.periodoAnual.temSolNoAno
                    ? solMensal.periodoAnual.periodos.map((x) => `${x.inicioTexto} a ${x.fimTexto}`).join(" · ")
                    : "Nenhum",
                "sol direto na fachada (critério ≤ 85°)",
              ],
              [
                "Mês com mais sol",
                semSolDireto ? "Nenhum" : formatarDuracaoHorasBr(solMensal.maxHorasDia),
                semSolDireto ? "só luz difusa" : `em ${solMensal.mesPico.mesNome.toLowerCase()} (dia 15)`,
              ],
              ["Fachada analisada", maiuscula(fachadaCurta), `azimute ${Math.round(p.azimuteFachada)}° · ${andarTexto}`],
            ]}
          />
          <Secao titulo="Duração de sol direto no dia 15 de cada mês (horas/dia)">
            <GraficoSolMensal meses={solMensal.meses} />
          </Secao>
          {mesesComSol.length > 0 && (
            <Secao titulo="Horário de início e fim nos meses com sol (dia 15)">
              <div className="horarios-mes">
                {mesesComSol.map((m) => (
                  <div key={m.mes} className="hm-item">
                    <b>{m.mesNome}</b>
                    <span>
                      {intervalosLegiveis(m.intervalosComVizinhos).map((iv) => (
                        <i key={iv.inicioMin}>
                          {`${formatarMinutosHHMM(iv.inicioMin)}–${formatarMinutosHHMM(iv.fimMin)}`}
                        </i>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </Secao>
          )}
          {textoObstaculoPerto && <p className="aviso">{textoObstaculoPerto}</p>}
          {textoSemLeitura && <p className="aviso">{textoSemLeitura}</p>}
          {temMapaNaCapa && blocoSumario}
          <p className="nota">
            {p.exemploFicticio
              ? `Cálculo contínuo em passo de 1 minuto (NOAA/Meeus) com leitura fina (a cada ${passoPerfilGraus ?? 2}°) sobre os volumes do quarteirão fictício (até ${n0(alcanceSombraM)} m). Pelo critério adotado pelo Vector-X, sol muito rasante (> ${LIMITE_INCIDENCIA_VECTORX_GRAUS}°) não entra na contagem de sol direto.`
              : semMedicaoVizinhos
                ? `Cálculo contínuo em passo de 1 minuto (NOAA/Meeus), sem mapa de alturas dos vizinhos neste ponto. Pelo critério adotado pelo Vector-X, sol muito rasante (> ${LIMITE_INCIDENCIA_VECTORX_GRAUS}°) não entra na contagem de sol direto.`
                : `Cálculo contínuo em passo de 1 minuto (NOAA/Meeus) com obstáculos do relevo (DSM${p.anoRelevo ? ` de ${p.anoRelevo}` : ""}, até ${n0(alcanceSombraM)} m).${leituraAproximada10 ? " A leitura dos vizinhos é aproximada. No inverno, o sol real pode ser diferente do indicado." : ""} Pelo critério adotado pelo Vector-X, sol muito rasante (> ${LIMITE_INCIDENCIA_VECTORX_GRAUS}°) não entra na contagem de sol direto.`}
          </p>
        </>,
        p.exemploFicticio
          ? "Trajetória solar (passo 1 min) sobre volumes do quarteirão fictício"
          : `Trajetória solar (passo 1 min) e relevo DSM${p.anoRelevo ? ` de ${p.anoRelevo}` : ""}`,
      )
    : null;

  return (
    <div ref={p.containerRef} className={`vxr ${p.modoA4 ? "vxr-a4" : ""}`}>
      {p.paginas.some((x) => x.id === "relatorio-capa") ? capa : null}
      {paginaSolMensal}
      {zona}
      {ano}
      {umidade}
      {carta}
      {horas}
      {entorno}
      {paginaAndares}
      {vista}
      {comodos}
      {interiores}
      {recursos}
      {plano}
      {normas}
    </div>
  );
}

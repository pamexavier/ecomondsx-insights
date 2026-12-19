import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Mail,
  ShieldCheck,
} from "lucide-react";
import ecomindsxLogo from "@/assets/ecomindsx-logo.png";
import { formatarMoeda, formatarNumero } from "@/utils/calculosBioclimaticos";
import {
  LaudoPageFooter,
  LaudoPageHeader,
  LaudoTopBar,
  type MarcaLaudoConfig,
} from "@/components/laudo/LaudoChrome";
import type { ResumoWellnessParecer } from "@/components/laudo/PaginaWellnessInterno";

interface PaginaParecerFinalProps {
  nomeProjeto: string;
  endereco: string;
  cidade?: string;
  uf?: string;
  municipioSlug?: string | null;
  fachada: string;
  zona?: string | number;
  subzona?: string;
  percentualInsolacao?: number | null;
  obstrucaoPrincipal?: string | null;
  riscoCondensacao?: {
    nivel: "alto" | "moderado" | "baixo";
    mesesCriticos: number;
    mesesRiscoMofo?: number;
    tempCantoFrioC: number;
    pontoOrvalhoC: number;
    tempCriticaMofoC?: number;
    mesMaisFrio: { mesCurto: string; tempMin: number };
  } | null;
  desafioInverno?: string | null;
  desafioVerao?: string | null;
  potencialFotovoltaico?: any;
  telhadoCompartilhado?: boolean;
  economiaSolar?: any;
  economiaAgua?: any;
  anoImagemDsm?: number | null;
  imagemDsmAntiga?: boolean;
  paginaAtual: number;
  totalPaginas: number;
  marcaLaudo?: MarcaLaudoConfig;
  codigoLaudo: string;
  resumoPrediosSimulados?: string | null;
  resumoWellness?: ResumoWellnessParecer | null;
}

function montarPlanoAcao(props: PaginaParecerFinalProps) {
  const f = String(props.fachada || "").toLowerCase();
  const insol =
    typeof props.percentualInsolacao === "number" &&
    Number.isFinite(props.percentualInsolacao)
      ? Math.round(props.percentualInsolacao)
      : null;

  // P1 — Fachada & Proteção Solar (estritamente baseado na fachada e insolação reais)
  let p1Titulo = "Equilíbrio térmico e aproveitamento de luz natural";
  let p1Detalhe =
    "Compatibilizar o tamanho das aberturas e o sombreamento móvel para equilibrar insolação no inverno e proteção no verão.";
  let p1Norma = `Fachada ${props.fachada} · ABNT NBR 15220-3:2024`;

  if (f.includes("oeste") || f.includes("poente") || f.includes("noroeste")) {
    p1Titulo = "Proteção solar externa obrigatória contra sol da tarde";
    p1Detalhe =
      "A orientação recebe radiação de baixo ângulo à tarde, quando o ar já está aquecido. Priorizar brise externo vertical/móvel ou vidro espectro-seletivo (fator solar reduzido), evitando depender apenas de cortina interna.";
    p1Norma = `Fachada ${props.fachada}${insol != null ? ` · Insolação direta ${insol}%` : ""}`;
  } else if (f.includes("norte")) {
    p1Titulo = "Sombreamento horizontal calibrado para inverno × verão";
    p1Detalhe =
      "Fachada com ótimo potencial solar no inverno. Especificar beiral, sacada ou brise horizontal fixo para barrar o sol alto do verão sem bloquear o sol baixo desejável no inverno.";
    p1Norma = `Fachada ${props.fachada}${insol != null ? ` · Insolação direta ${insol}%` : ""}`;
  } else if (f.includes("sul")) {
    p1Titulo = "Isolamento térmico da envoltória e esquadrias estanques";
    p1Detalhe =
      "Com pouca insolação direta no inverno, paredes voltadas ao Sul tendem a ficar mais frias. Adotar fechamento de menor transmitância térmica (U), evitar pontes térmicas em vigas/pilares e priorizar luz difusa.";
    p1Norma = `Fachada ${props.fachada}${insol != null ? ` · Insolação direta ${insol}%` : ""}`;
  } else if (f.includes("leste") || f.includes("nascente")) {
    p1Titulo = "Controle de ofuscamento matinal e ventilação cruzada";
    p1Detalhe =
      "Sol da manhã saudável e mais ameno. Prever veneziana integrada, tela solar ou brise móvel para conforto visual em dormitórios e home office sem abrir mão da ventilação natural.";
    p1Norma = `Fachada ${props.fachada}${insol != null ? ` · Insolação direta ${insol}%` : ""}`;
  }

  // P2 — Higrotermia / Condensação ISO 13788 (ou desafio climático oficial da subzona)
  let p2Titulo = "Controle de umidade e conforto higrotérmico";
  let p2Detalhe =
    props.desafioInverno ||
    props.desafioVerao ||
    "Garantir ventilação cruzada e exaustão em áreas molhadas para manter a umidade interna em faixa saudável.";
  let p2Norma = `Zona ${props.zona ?? ""}${props.subzona ?? ""} · ISO 13788`;

  if (props.riscoCondensacao) {
    const rc = props.riscoCondensacao;
    const tCanto = rc.tempCantoFrioC.toFixed(1).replace(".", ",");
    const tOrv = rc.pontoOrvalhoC.toFixed(1).replace(".", ",");
    const tMofo = (rc.tempCriticaMofoC ?? 18.2).toFixed(1).replace(".", ",");
    if (rc.nivel === "alto") {
      p2Titulo = `Prevenção ativa contra bolor e condensação (${rc.mesesCriticos}/12 meses críticos)`;
      p2Detalhe = `No mês mais frio (${rc.mesMaisFrio.mesCurto}), a parede sem isolante pode atingir ${tCanto} °C — abaixo do limiar de mofo da ISO 13788 (${tMofo} °C a 80% UR) e do ponto de orvalho (${tOrv} °C). Recomenda-se isolamento interno em cantos frios, afastamento de marcenaria de paredes externas e renovação de ar (ERV ou ventilação diária).`;
    } else if (rc.nivel === "moderado") {
      p2Titulo = `Mitigação preventiva de umidade no inverno (${rc.mesesCriticos}/12 meses de atenção)`;
      p2Detalhe = `Em ${rc.mesMaisFrio.mesCurto}, a superfície estimada sem isolante chega a ${tCanto} °C (limiar de mofo ${tMofo} °C a 80% UR; orvalho ${tOrv} °C). Tratar cantos sombreados, garantir ventilação cruzada pós-banho e esquadrias com boa vedação.`;
    } else {
      p2Titulo = "Ventilação permanente e dissipação de carga térmica/umidade";
      p2Detalhe = `Baixo risco de condensação por parede fria (${tCanto} °C vs orvalho ${tOrv} °C em ${rc.mesMaisFrio.mesCurto}). Focar em ventilação natural cruzada e exaustão dedicada em banheiros e cozinhas para manter UR abaixo de 80% nas superfícies.`;
    }
    p2Norma = `ISO 13788:2012 · Risco ${rc.nivel.toUpperCase()} (${rc.mesMaisFrio.mesCurto})`;
  }

  // P3 — Recursos do Telhado (Solar AC / Água NBR 15527 — usando somente valores reais)
  const kwp = props.potencialFotovoltaico?.potenciaInstaladaKwp;
  const reaisSolar = props.economiaSolar?.economiaAnualEstimada;
  const m3Agua = props.economiaAgua?.m3Ano;
  const reaisAgua = props.economiaAgua?.economiaAnualEstimada;

  let p3Titulo = "Aproveitamento passivo e eficiência operacional";
  let p3Detalhe =
    "Integrar especificações de baixa absortância solar em cobertura (cores claras/refletivas) e dimensionamento correto de HVAC com base nas temperaturas de projeto da subzona.";
  let p3Norma = "Eficiência Energética & Hídrica";

  if (props.telhadoCompartilhado) {
    p3Titulo = "Eficiência dentro da unidade";
    p3Detalhe =
      "Priorizar sombreamento e película ou vidro de controle solar nas janelas mais expostas, vedação das esquadrias e ar-condicionado dimensionado por ambiente. Energia solar e captação de chuva na cobertura são área comum e dependem de decisão do condomínio.";
    p3Norma = "Eficiência energética da unidade";
  } else if (kwp && reaisSolar && m3Agua) {
    p3Titulo = "Viabilizar geração fotovoltaica e reserva pluvial na cobertura";
    p3Detalhe = `A cobertura comporta até ${formatarNumero(kwp, 1)} kWp (economia residencial estimada de ${formatarMoeda(reaisSolar)}/ano já em base AC e Lei 14.300) e ${formatarNumero(m3Agua, 0)} m³/ano aproveitáveis de água da chuva (${reaisAgua ? formatarMoeda(reaisAgua) + "/ano" : "uso não potável"}). Prever infraestrutura seca (eletrodutos e cisterna) desde o projeto.`;
    p3Norma = "Google Solar (AC) · ABNT NBR 15527";
  } else if (kwp && reaisSolar) {
    p3Titulo = "Infraestrutura preparada para energia solar fotovoltaica";
    p3Detalhe = `Potencial mapeado de até ${formatarNumero(kwp, 1)} kWp na cobertura, com economia estimada de ${formatarMoeda(reaisSolar)}/ano (base AC e Lei 14.300). Deixar prumada e quadro elétrico preparados evita quebra-quebra futuro.`;
    p3Norma = "Potencial Fotovoltaico AC · Lei 14.300";
  } else if (m3Agua) {
    p3Titulo = "Captação e aproveitamento de água da chuva para usos não potáveis";
    p3Detalhe = `Volume aproveitável estimado em ${formatarNumero(m3Agua, 0)} m³/ano (${reaisAgua ? formatarMoeda(reaisAgua) + "/ano" : "descarga, limpeza e rega"}). Dimensionar reservatório inferior com filtro de descarte inicial (first flush).`;
    p3Norma = "ABNT NBR 15527 · Gestão Hídrica";
  }

  const lista = [
    { prioridade: "P1", titulo: p1Titulo, detalhe: p1Detalhe, norma: p1Norma },
    { prioridade: "P2", titulo: p2Titulo, detalhe: p2Detalhe, norma: p2Norma },
    { prioridade: "P3", titulo: p3Titulo, detalhe: p3Detalhe, norma: p3Norma },
  ];

  if (props.resumoWellness) {
    lista.push({
      prioridade: "P4",
      titulo: props.resumoWellness.tituloAcao,
      detalhe: props.resumoWellness.detalheAcao,
      norma: props.resumoWellness.normaAcao,
    });
  }

  return lista;
}

export default function PaginaParecerFinal(props: PaginaParecerFinalProps) {
  const {
    nomeProjeto,
    cidade,
    uf,
    municipioSlug,
    fachada,
    zona,
    subzona,
    obstrucaoPrincipal,
    anoImagemDsm,
    imagemDsmAntiga,
    paginaAtual,
    totalPaginas,
    marcaLaudo,
    codigoLaudo,
    resumoPrediosSimulados,
  } = props;

  const acoes = montarPlanoAcao(props);
  const temP4 = acoes.length >= 4;
  const nomeMarca = marcaLaudo?.nomeEscritorio?.trim() || "";
  const registroMarca = marcaLaudo?.registroProfissional?.trim() || "";
  const logoMarca = marcaLaudo?.logoDataUrl || "";
  const temWhiteLabel = Boolean(nomeMarca || logoMarca);
  const dataEmissao = new Date().toLocaleDateString("pt-BR");

  const checklist = [
    imagemDsmAntiga && anoImagemDsm
      ? `Conferir em visita se houve novas construções ou crescimento arbóreo no entorno após ${anoImagemDsm} (data do relevo DSM).`
      : "Confirmar em visita local a altura real de edificações vizinhas e arborização no quadrante da fachada analisada.",
    obstrucaoPrincipal
      ? `Validar o impacto visual e de sombra do obstáculo predominante identificado (${obstrucaoPrincipal}).`
      : `Verificar o alinhamento exato da fachada (${fachada}) com bússola ou levantamento planialtimétrico do terreno.`,
    "Checar o tipo de vidro e esquadria previstos (fator solar, vedação à chuva dirigida e área efetiva de ventilação).",
    props.riscoCondensacao && props.riscoCondensacao.nivel !== "baixo"
      ? "Inspecionar sinais de umidade em cantos de teto/paredes externas ou prever tratamento térmico contra pontes térmicas."
      : "Confirmar caminhos de ventilação cruzada e exaustão mecânica independente em banheiros e cozinhas.",
    "Solicitar compatibilização das premissas deste pré-diagnóstico com o projeto arquitetônico e de instalações antes da execução.",
  ];

  const aderenciaNormas = [
    {
      selo: "ABNT NBR 15220-3:2024 & NBR 15575",
      escopo: `Enquadramento oficial na Zona Bioclimática ${zona ?? ""}${subzona ?? ""} e base climática para decisões de envoltória e desempenho térmico.`,
    },
    {
      selo: "Selo Casa Azul + CAIXA",
      escopo:
        "Apoia evidências iniciais de Projeto e Conforto (orientação solar, sombreamento) e Gestão Eficiente da Água (NBR 15527).",
    },
    {
      selo: "EDGE (IFC / Banco Mundial)",
      escopo:
        "Fornece insumos preliminares de envoltória, solar e água (a certificação exige ≥20% de redução auditada no EDGE App).",
    },
    {
      selo: "AQUA-HQE · LEED · WELL",
      escopo:
        "Subsidia a etapa de pré-projeto em conforto higrotérmico, insolação real e qualidade ambiental interna para auditoria futura.",
    },
  ];

  const urlClima = municipioSlug
    ? `vector.ecomindsx.com.br/clima/${municipioSlug}`
    : "vector.ecomindsx.com.br/clima";

  return (
    <div
      id="pdf-page-parecer"
      className={`pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 flex flex-col justify-between ${
        temP4 ? "pt-6 pb-5" : "pt-7 pb-6"
      }`}
    >
      <LaudoTopBar />

      <div
        className={`flex-1 min-h-0 flex flex-col justify-between py-1 ${
          temP4 ? "gap-2" : "gap-2.5"
        }`}
      >
        <LaudoPageHeader
          secao="PARECER EXECUTIVO & PLANO DE AÇÃO"
          titulo={`Síntese de Decisão · ${nomeProjeto || "Imóvel Analisado"}`}
          paginaAtual={paginaAtual}
          totalPaginas={totalPaginas}
          marcaLaudo={marcaLaudo}
          codigoLaudo={codigoLaudo}
          compacto={temP4}
        />

        {/* 1. PLANO DE AÇÃO PRIORIZADO (P1 · P2 · P3 · P4) */}
        <section>
          <p className="text-[8.2px] font-mono font-bold uppercase tracking-[0.16em] text-[#255841] mb-1.5 flex items-center gap-1.5">
            <Compass className="size-3 text-[#B89352]" />
            1. Plano de Ação Priorizado (com base nos dados desta análise)
          </p>
          <div className={temP4 ? "space-y-1" : "space-y-1.5"}>
            {acoes.map((acao) => (
              <div
                key={acao.prioridade}
                className={`rounded-xl border border-[#DCE4DF] bg-[#FAFBF9] px-3 flex items-start gap-2.5 ${
                  temP4 ? "py-1.5" : "py-2"
                }`}
              >
                <span className="shrink-0 mt-0.5 rounded-md bg-[#14261E] px-2 py-0.5 font-mono text-[8px] font-bold text-[#F3E7CE]">
                  {acao.prioridade}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[9.5px] font-semibold text-[#14261E] leading-snug">
                      {acao.titulo}
                    </h3>
                    <span className="shrink-0 font-mono text-[7.4px] font-semibold text-[#255841]">
                      {acao.norma}
                    </span>
                  </div>
                  <p className="text-[8.1px] text-[#52605B] leading-snug mt-0.5">
                    {acao.detalhe}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. ADERÊNCIA PRELIMINAR A NORMAS & CERTIFICAÇÕES */}
        <section>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <p className="text-[8.2px] font-mono font-bold uppercase tracking-[0.16em] text-[#255841] flex items-center gap-1.5">
              <Award className="size-3 text-[#255841]" />
              2. Aderência Preliminar a Normas &amp; Certificações
            </p>
            <span className="text-[7.5px] font-mono text-[#687570]">
              Apoio ao pré-projeto · não substitui auditoria formal
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {aderenciaNormas.map((item) => (
              <div
                key={item.selo}
                className={`rounded-xl border border-[#DCE4DF] border-l-2 border-l-[#B89352] bg-white px-3 ${
                  temP4 ? "py-1.5" : "py-2"
                }`}
              >
                <p className="text-[8.5px] font-semibold text-[#14261E] flex items-center gap-1.5">
                  <ShieldCheck className="size-3 text-[#255841] shrink-0" />
                  {item.selo}
                </p>
                <p className="text-[7.8px] text-[#52605B] leading-snug mt-0.5">
                  {item.escopo}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. CHECKLIST PRÁTICO DE VISTORIA / ANTEPROJETO */}
        <section
          className={`rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-3.5 ${
            temP4 ? "py-2" : "py-2.5"
          }`}
        >
          <p className="text-[8.2px] font-mono font-bold uppercase tracking-[0.16em] text-[#14261E] mb-1.5 flex items-center gap-1.5">
            <ClipboardCheck className="size-3.5 text-[#255841]" />
            3. Checklist Prático de Validação (Vistoria ou Anteprojeto)
          </p>
          <ul className={temP4 ? "space-y-0.5" : "space-y-1"}>
            {checklist.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-[8.2px] text-[#2B3B34] leading-snug"
              >
                <CheckCircle2 className="size-3 text-[#255841] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 4. BLOCO DE ENCERRAMENTO, ASSINATURA & CONTATO */}
        <section
          className={`rounded-2xl border border-[#255841]/25 text-white ${
            temP4 ? "p-3" : "p-3.5"
          }`}
          style={{
            background:
              "linear-gradient(135deg, #12231B 0%, #1C392B 65%, #254B39 100%)",
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[7.5px] font-mono font-bold uppercase tracking-[0.18em] text-[#E4CFA3]">
                {temWhiteLabel ? "EMISSÃO TÉCNICA · WHITE-LABEL" : "RESPONSABILIDADE & CONTINUIDADE"}
              </p>
              <p className="text-sm font-bold text-white mt-0.5">
                {temWhiteLabel ? nomeMarca || "Estudo Bioclimático" : "Vector-X by EcomindsX"}
              </p>
              {temWhiteLabel && registroMarca ? (
                <p className="text-[8.5px] font-mono text-emerald-100/85 mt-0.5">
                  Registro Profissional: {registroMarca}
                </p>
              ) : (
                <p className="text-[8.5px] text-emerald-100/85 mt-0.5 leading-snug">
                  Precisa aprofundar o estudo para projeto executivo, simulação térmica horária ou
                  certificação (Casa Azul, EDGE, AQUA-HQE, LEED ou WELL)? Fale com a nossa equipe.
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[8px] font-mono text-[#F6E8C8]">
                {!temWhiteLabel && (
                  <>
                    <span>WhatsApp: (51) 98015-3991</span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="size-2.5" /> pamella@ecomindsx.com.br
                    </span>
                  </>
                )}
                <span className="inline-flex items-center gap-1 text-emerald-200">
                  <Compass className="size-2.5" /> {urlClima}
                </span>
              </div>
            </div>

            <div className="w-[172px] shrink-0 border-l border-white/15 pl-3.5 text-right flex flex-col items-end justify-between gap-1.5">
              {logoMarca ? (
                <img
                  src={logoMarca}
                  alt={nomeMarca || "Logo"}
                  className="h-11 max-w-[152px] object-contain rounded-xl bg-white px-2 py-1 shadow-sm ring-1 ring-[#C9A96E]/45"
                />
              ) : (
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-[#C9A96E]/55 bg-[#C9A96E]/15 px-2 py-0.5 font-mono text-[7.5px] font-bold text-[#F9EED4]">
                    {codigoLaudo}
                  </span>
                  <div className="size-10 rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-[#C9A96E]/55 flex items-center justify-center shrink-0">
                    <img
                      src={ecomindsxLogo}
                      alt="Vector-X by EcomindsX"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              )}
              <div className="w-full border-t border-white/25 pt-1">
                <p className="text-[7.5px] font-mono text-emerald-100/85">
                  {cidade && uf ? `${cidade}/${uf}` : "Brasil"} · {dataEmissao}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

        <LaudoPageFooter
          notaEsquerda={
            resumoPrediosSimulados
              ? `Cenário simulado ativo (${resumoPrediosSimulados}) · Valide em projeto executivo e vistoria.`
              : "Síntese técnica preliminar · Recomendações condicionadas à validação em projeto executivo e vistoria."
          }
          marcaLaudo={marcaLaudo}
          codigoLaudo={codigoLaudo}
        />
    </div>
  );
}

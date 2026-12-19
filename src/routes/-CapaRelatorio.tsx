import {
  MapPin,
  Zap,
  Droplets,
  Sun,
  Home,
  Layers,
  Thermometer,
  CheckCircle2,
  AlertTriangle,
  FileText,
} from "lucide-react";
import ecomindsxLogo from "@/assets/ecomindsx-logo.png";
import { formatarNumero, formatarMoeda } from "@/utils/calculosBioclimaticos";
import {
  formatarPagina,
  LaudoPageFooter,
  LaudoTopBar,
  type MarcaLaudoConfig,
} from "@/components/laudo/LaudoChrome";

function guiaRapidoFachada(fachada?: string) {
  const f = String(fachada || "Sul").toLowerCase();
  if (f.includes("norte")) {
    return {
      insolacao: "Sol constante no inverno e mais alto no verão",
      comodos: "Sala de Estar, Living, Varanda Gourmet e Dormitórios",
      material: "Brise horizontal fixo + Alvenaria com isolamento leve",
    };
  }
  if (f.includes("leste") || f.includes("nascente")) {
    return {
      insolacao: "Sol ameno e saudável no período da manhã",
      comodos: "Dormitórios, Suíte Master, Copa e Home Office",
      material: "Veneziana integrada ou brise móvel + Vidro laminado",
    };
  }
  if (f.includes("oeste") || f.includes("poente")) {
    return {
      insolacao: "Sol intenso à tarde com alto ganho térmico",
      comodos: "Áreas de serviço, Circulação, Banheiros ou Sala com brise",
      material: "Brise vertical + Parede com EPS + Vidro controle solar",
    };
  }
  return {
    insolacao: "Luz natural difusa estável; pouco sol direto no inverno",
    comodos: "Home Office / Estúdio (sem reflexo), Cozinha, Closet e Lavabo",
    material: "Parede de baixa transmitância (EPS/Bloco celular) + Esquadria estanque",
  };
}

export default function CapaRelatorio({
  nomeProjeto,
  endereco,
  fachada,
  zona,
  subzona,
  nota,
  resumoScore,
  fonteSolar,
  clima,
  economiaAgua,
  economiaSolar,
  potencialFotovoltaico,
  areaTelhado,
  telhadoCompartilhado = false,
  chuvaMilimetros,
  imageryDate,
  coberturaMascara,
  cotaBaseMetros,
  fluxoSolar,
  totalPaginas = 6,
  marcaLaudo,
  imagemAerea,
  codigoLaudo,
  andarLabel,
  sumarioPaginas,
  resumoPrediosSimulados,
}: {
  nomeProjeto?: string;
  endereco?: string;
  fachada?: string;
  zona?: string | number;
  subzona?: string;
  nota?: number | string | null;
  resumoScore?: string;
  fonteSolar?: string;
  clima?: any;
  economiaAgua?: any;
  economiaSolar?: any;
  potencialFotovoltaico?: any;
  areaTelhado?: any;
  telhadoCompartilhado?: boolean;
  chuvaMilimetros?: number | null;
  imageryDate?: any;
  coberturaMascara?: number | null;
  cotaBaseMetros?: number | null;
  fluxoSolar?: any;
  totalPaginas?: number;
  marcaLaudo?: MarcaLaudoConfig;
  imagemAerea?: string | null;
  codigoLaudo?: string;
  andarLabel?: string;
  sumarioPaginas?: Array<{ num: string; label: string }>;
  resumoPrediosSimulados?: string | null;
}) {
  const valorBruto =
    typeof nota === "number"
      ? nota
      : Number(String(nota ?? "").replace(",", "."));
  const notaInformada = nota != null && String(nota).trim() !== "";
  const temNota =
    notaInformada && Number.isFinite(valorBruto) && valorBruto >= 0;
  const escala10 = temNota && valorBruto <= 10;
  const percentualRadial = temNota
    ? Math.max(0, Math.min(100, escala10 ? valorBruto * 10 : valorBruto))
    : 0;

  const r = 30;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (percentualRadial / 100) * circ;

  const kwhAno: number | null = potencialFotovoltaico?.geracaoAnualMaximaKwh ?? null;
  const kwhMes: number | null = potencialFotovoltaico?.geracaoMensalMediaKwh ?? null;
  const qtdPaineis: number | null =
    potencialFotovoltaico?.maxPaineis > 0 ? potencialFotovoltaico.maxPaineis : null;
  const areaPaineisM2: number | null =
    potencialFotovoltaico?.areaDisponivelM2 > 0
      ? potencialFotovoltaico.areaDisponivelM2
      : null;
  const kwp: number | null = potencialFotovoltaico?.potenciaInstaladaKwp ?? null;
  const reaisSolarAno: number | null =
    typeof economiaSolar?.economiaAnualEstimada === "number" &&
    Number.isFinite(economiaSolar.economiaAnualEstimada) &&
    economiaSolar.economiaAnualEstimada > 0
      ? economiaSolar.economiaAnualEstimada
      : null;
  const reaisSolarMes: number | null =
    typeof economiaSolar?.economiaMensalEstimada === "number" &&
    Number.isFinite(economiaSolar.economiaMensalEstimada) &&
    economiaSolar.economiaMensalEstimada > 0
      ? economiaSolar.economiaMensalEstimada
      : null;

  const aguaAproveitavelM3: number | null = economiaAgua?.m3Ano ?? null;
  const aguaCaptavelM3: number | null = economiaAgua?.volumeCaptavelM3Ano ?? null;
  const reaisAguaAno: number | null =
    typeof economiaAgua?.economiaAnualEstimada === "number" &&
    Number.isFinite(economiaAgua.economiaAnualEstimada) &&
    economiaAgua.economiaAnualEstimada > 0
      ? economiaAgua.economiaAnualEstimada
      : null;
  const coberturaAguaPct: number | null = economiaAgua?.coberturaDemandaPct ?? null;

  const economiaAnualCombinada =
    (reaisSolarAno ?? 0) + (reaisAguaAno ?? 0);
  const temEconomiaCombinada = economiaAnualCombinada > 0;
  const economia10AnosLinear = temEconomiaCombinada
    ? economiaAnualCombinada * 10
    : null;

  const guia = guiaRapidoFachada(fachada);
  const mesesFluxo: number[] | null =
    Array.isArray(fluxoSolar?.fluxoMensalKwhKw) &&
    fluxoSolar.fluxoMensalKwhKw.length === 12 &&
    fluxoSolar.fluxoMensalKwhKw.some((v: unknown) => typeof v === "number" && v > 0)
      ? fluxoSolar.fluxoMensalKwhKw.map((v: unknown) =>
          typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0,
        )
      : null;
  const maxMesFluxo = mesesFluxo ? Math.max(...mesesFluxo, 1) : 1;
  const mediaAnualFluxo: number | null =
    typeof fluxoSolar?.mediaAnualKwhKw === "number" &&
    Number.isFinite(fluxoSolar.mediaAnualKwhKw)
      ? fluxoSolar.mediaAnualKwhKw
      : null;
  const LETRAS_MES = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  const corScoreAnel = !temNota
    ? "#7CC9A5"
    : percentualRadial >= 75
      ? "#7CC9A5"
      : percentualRadial >= 50
        ? "#E4C37A"
        : "#E896A4";
  const rotuloScore = !temNota
    ? "Diagnóstico inicial"
    : percentualRadial >= 80
      ? "Alto potencial"
      : percentualRadial >= 60
        ? "Equilibrado"
        : "Atenção bioclimática";

  const dataEmissao = new Date().toLocaleDateString("pt-BR");
  const anoAtual = new Date().getFullYear();
  const anoImagemDsm = Number(imageryDate?.year);
  const imagemDsmAntiga =
    Number.isFinite(anoImagemDsm) && anoImagemDsm > 1990 && anoAtual - anoImagemDsm >= 5;
  // Extremos médios medidos na estação INMET (mín. do mês mais frio / máx. do mês mais quente).
  const temExtremosEstacao = clima?.tempMinInverno != null && clima?.tempMaxVerao != null;

  const nomeMarca = marcaLaudo?.nomeEscritorio?.trim() || "";
  const registroMarca = marcaLaudo?.registroProfissional?.trim() || "";
  const logoMarca = marcaLaudo?.logoDataUrl || "";
  const temWhiteLabel = Boolean(nomeMarca || logoMarca);
  const temImagemAerea =
    typeof imagemAerea === "string" && imagemAerea.startsWith("data:image");
  const temDoisAlertas = Boolean(resumoPrediosSimulados && imagemDsmAntiga);

  return (
    <div
      id="pdf-page-1"
      className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] flex flex-col"
    >
      <LaudoTopBar />

      {/* ── BLOCO HERO EDITORIAL (VERDE-FLORESTA PROFUNDO + DOURADO SUTIL) ── */}
      <div
        className={`relative overflow-hidden px-7 text-white shrink-0 ${temDoisAlertas ? "pt-5 pb-4" : "pt-6 pb-5"}`}
        style={{
          background:
            "linear-gradient(135deg, #0E1D16 0%, #173025 54%, #234937 100%)",
        }}
      >
        {/* Grafismo arquitetônico sutil no fundo da capa */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 280"
          className="pointer-events-none absolute -right-10 -top-6 w-[380px] h-[240px] opacity-25"
        >
          <circle cx="420" cy="140" r="190" fill="none" stroke="#D9BC82" strokeWidth="0.9" strokeDasharray="4 6" />
          <circle cx="420" cy="140" r="135" fill="none" stroke="#8AD0AE" strokeWidth="0.7" />
          <circle cx="420" cy="140" r="80" fill="none" stroke="#D9BC82" strokeWidth="0.6" />
          <line x1="210" y1="140" x2="600" y2="140" stroke="#D9BC82" strokeWidth="0.5" strokeOpacity="0.55" />
          <line x1="420" y1="0" x2="420" y2="280" stroke="#D9BC82" strokeWidth="0.5" strokeOpacity="0.55" />
        </svg>

        {/* Linha institucional da capa */}
        <div className="relative flex items-center justify-between gap-3 border-b border-white/15 pb-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            {logoMarca ? (
              <img
                src={logoMarca}
                alt={nomeMarca || "Logo do escritório"}
                className="h-12 max-w-[172px] object-contain rounded-xl bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-[#C9A96E]/45 shrink-0"
              />
            ) : (
              <div className="size-12 rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-[#C9A96E]/55 flex items-center justify-center shrink-0">
                <img
                  src={ecomindsxLogo}
                  alt="Vector-X by EcomindsX"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div className="min-w-0">
              {temWhiteLabel ? (
                <p className="text-[9px] font-mono font-bold uppercase tracking-[0.18em] text-[#EAD6AC] leading-tight truncate">
                  {`${(nomeMarca || "ESTUDO BIOCLIMÁTICO").toUpperCase()}${registroMarca ? ` · ${registroMarca}` : ""}`}
                </p>
              ) : (
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-[15.5px] font-bold tracking-tight text-white leading-none">
                    Vector-X
                  </span>
                  <span className="text-[8.2px] font-mono font-bold uppercase tracking-[0.2em] text-[#EAD6AC] leading-none truncate">
                    BY ECOMINDSX
                  </span>
                </div>
              )}
              <p className="text-[9.5px] text-emerald-100/85 mt-1 truncate">
                Dossiê Técnico de Viabilidade Bioclimática, Insolação &amp; Recursos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {codigoLaudo && (
              <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[8px] font-semibold text-emerald-50">
                {codigoLaudo}
              </span>
            )}
            <span className="font-mono text-[8px] text-emerald-100/80">
              {dataEmissao}
            </span>
            <span className="rounded-full bg-[#C9A96E]/25 border border-[#C9A96E]/60 px-2.5 py-0.5 font-mono text-[8.2px] font-bold text-[#F9EED4]">
              {formatarPagina(1, totalPaginas)}
            </span>
          </div>
        </div>

        {/* Título do Imóvel + Score / Ortofoto */}
        <div className="relative mt-4 flex items-stretch justify-between gap-4">
          <div className="min-w-0 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#C9A96E]/22 border border-[#C9A96E]/50 px-2.5 py-0.5 font-mono text-[7.5px] font-bold uppercase tracking-[0.14em] text-[#F9EED4]">
                  Zona Bioclimática {zona}
                  {subzona} · NBR 15220-3:2024
                </span>
                <span className="rounded-full bg-white/10 border border-white/20 px-2 py-0.5 font-mono text-[7.5px] font-semibold text-emerald-50">
                  Fachada {fachada}
                </span>
                {andarLabel && (
                  <span className="rounded-full bg-white/10 border border-white/20 px-2 py-0.5 font-mono text-[7.5px] font-semibold text-emerald-50">
                    {andarLabel}
                  </span>
                )}
              </div>

              <h1 className="text-display text-[25px] font-semibold tracking-tight text-white mt-2.5 leading-[1.1]">
                {nomeProjeto || "Imóvel Analisado"}
              </h1>

              <p className="text-[10.5px] text-emerald-100/90 mt-1.5 flex items-start gap-1.5 leading-snug">
                <MapPin className="size-3.5 text-[#EAD6AC] shrink-0 mt-0.5" />
                <span className="line-clamp-2">{endereco}</span>
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-white/15">
              <p className="text-[10px] text-white/95 leading-relaxed font-medium">
                {resumoScore ||
                  `Imóvel enquadrado na Zona Bioclimática ${zona}${subzona} (ABNT NBR 15220-3:2024), com análise solar direcionada à fachada ${fachada}.`}
              </p>
              {temNota && (
                <p className="text-[7.8px] text-emerald-100/75 mt-1 leading-snug">
                  Score sintético (0–{escala10 ? "10" : "100"}) ponderando insolação direta anual,
                  obstrução solar do entorno ({fonteSolar || "DSM"}) e adequação à subzona {zona}
                  {subzona}.
                </p>
              )}
            </div>
          </div>

          {/* Cartão lateral direito: Foto aérea do lote (quando disponível) + Score radial */}
          <div className="w-[186px] shrink-0 rounded-2xl border border-white/20 bg-black/28 p-3 flex flex-col items-center justify-between gap-2 shadow-sm">
            {temImagemAerea && (
              <div className="relative w-full h-[72px] rounded-xl overflow-hidden border border-white/20 bg-[#0D1914]">
                <img
                  src={imagemAerea}
                  alt="Vista aérea de satélite do imóvel"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <span className="absolute bottom-1 left-1.5 font-mono text-[6.8px] font-bold uppercase tracking-wider text-white/95">
                  Satélite{imageryDate?.year ? ` · ${imageryDate.year}` : ""}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2.5 w-full justify-center">
              <div className="relative size-[64px] flex items-center justify-center shrink-0">
                <svg className="size-[64px] -rotate-90" viewBox="0 0 72 72">
                  <circle
                    cx="36"
                    cy="36"
                    r={r}
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="5.5"
                    fill="none"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r={r}
                    stroke={corScoreAnel}
                    strokeWidth="5.5"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold text-white leading-none tabular-nums">
                    {temNota ? formatarNumero(valorBruto, escala10 ? 1 : 0) : "—"}
                  </span>
                  <span className="text-[7.5px] font-mono text-emerald-100/75">
                    {escala10 ? "/10" : "/100"}
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-[7px] font-mono font-bold uppercase tracking-[0.14em] text-[#E4CFA3]">
                  Score Bioclimático
                </p>
                <p className="text-[11px] font-bold text-white leading-tight mt-0.5">
                  {rotuloScore}
                </p>
                <p className="text-[8px] font-mono text-emerald-100/75 mt-0.5">
                  ZB {zona}
                  {subzona}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── CORPO EDITORIAL LIMPO ── */}
      <div
        className={`flex-1 min-h-0 flex flex-col justify-between bg-white px-7 ${
          temDoisAlertas ? "gap-2 py-3" : "gap-2.5 py-4"
        }`}
      >
        {resumoPrediosSimulados && (
          <div className="rounded-lg border border-[#EABAC3] bg-[#FDF5F6] px-3 py-1.5 flex items-start gap-2 text-[8.2px] text-[#7A1E30] leading-snug">
            <AlertTriangle className="size-3.5 text-[#A83246] shrink-0 mt-0.5" />
            <span>
              <strong>Cenário simulado com edificação adicionada manualmente:</strong>{" "}
              {resumoPrediosSimulados}. Os cálculos solares, Carta Solar e Entorno refletem esse
              cenário simulado.
            </span>
          </div>
        )}

        {imagemDsmAntiga && (
          <div className="rounded-lg border border-[#DFC99B] bg-[#FBF6EC] px-3 py-1.5 flex items-start gap-2 text-[8.2px] text-[#5C4114] leading-snug">
            <AlertTriangle className="size-3.5 text-[#8A6728] shrink-0 mt-0.5" />
            <span>
              <strong>Nota sobre a data do relevo DSM ({anoImagemDsm}):</strong> obstruções
              calculadas sobre o modelo disponível de {anoImagemDsm}; obras ou árvores posteriores
              devem ser confirmadas no Simulador 3D Real e em vistoria.
            </span>
          </div>
        )}

        {/* 1. CLIMA LOCAL (4 KPIs minimalistas com hairline) */}
        <section>
          <p className="text-[8.2px] font-mono font-bold uppercase tracking-[0.16em] text-[#52605B] mb-1.5 flex items-center gap-1.5">
            <Thermometer className="size-3 text-[#255841]" />
            Indicadores Climáticos · Zona {zona}
            {subzona}
          </p>
          <div className="grid grid-cols-4 gap-2.5">
            {[
              {
                label: "Temp. média anual",
                valor: clima?.tempMedia != null ? `${formatarNumero(clima.tempMedia, 1)} °C` : "N/D",
                sub: "Normal INMET",
              },
              {
                label: temExtremosEstacao ? "Mín. inv. / Máx. ver." : "Faixa da subzona",
                valor: temExtremosEstacao
                  ? `${formatarNumero(clima.tempMinInverno, 0)} a ${formatarNumero(clima.tempMaxVerao, 0)} °C`
                  : clima?.tempMin != null && clima?.tempMax != null
                    ? `${formatarNumero(clima.tempMin, 0)} a ${formatarNumero(clima.tempMax, 0)} °C`
                    : "Ref. NBR",
                sub: temExtremosEstacao
                  ? `Médias mensais INMET${clima.estacaoNome ? ` ${clima.estacaoNome}` : ""}`
                  : "Critério NBR 15220",
              },
              {
                label: "Umidade relativa",
                valor: clima?.umidade != null ? `${formatarNumero(clima.umidade, 0)}%` : "N/D",
                sub: "Média anual do ar",
              },
              {
                label: "Radiação global",
                valor: clima?.radiacao != null ? `${formatarNumero(clima.radiacao, 0)} W/m²` : "N/D",
                sub: "Plano horizontal",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-[#D8E3DC] border-t-2 border-t-[#255841]/75 bg-[#FBFDFB] px-3 py-2"
              >
                <p className="text-[7.5px] font-mono font-semibold uppercase tracking-wider text-[#687570]">
                  {kpi.label}
                </p>
                <p className="text-[14px] font-bold text-[#14261E] mt-0.5 tabular-nums">
                  {kpi.valor}
                </p>
                <p className="text-[7.5px] text-[#7A8883]">{kpi.sub}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. LEITURA EXECUTIVA DA FACHADA */}
        <section>
          <p className="text-[8.2px] font-mono font-bold uppercase tracking-[0.16em] text-[#52605B] mb-1.5">
            Leitura Rápida · Fachada {String(fachada || "").toUpperCase()}
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { icon: Sun, titulo: "Perfil de Sol", texto: guia.insolacao },
              { icon: Home, titulo: "Vocação de Cômodos", texto: guia.comodos },
              { icon: Layers, titulo: "Envoltória Recomendada", texto: guia.material },
            ].map((bloco) => {
              const Icon = bloco.icon;
              return (
                <div
                  key={bloco.titulo}
                  className="rounded-xl border border-[#D8E3DC] border-l-[3px] border-l-[#255841] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(18,35,27,0.03)]"
                >
                  <p className="text-[7.8px] font-mono font-bold uppercase tracking-wider text-[#255841] flex items-center gap-1.5">
                    <span className="inline-flex items-center justify-center rounded bg-[#EBF3EE] p-0.5">
                      <Icon className="size-2.5 shrink-0" />
                    </span>
                    {bloco.titulo}
                  </p>
                  <p className="text-[9.5px] font-medium text-[#18221F] mt-1 leading-snug">
                    {bloco.texto}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. POTENCIAL DE RECURSOS (SOLAR + ÁGUA) + PROJEÇÃO LINEAR 10 ANOS */}
        {telhadoCompartilhado ? (
          <section className="border-t border-[#DCE4DF] pt-3">
            <p className="text-[11px] font-bold text-[#14261E]">
              Telhado do prédio: área comum
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-[#35473F]">
              Energia solar e captação de chuva na cobertura dependem de decisão do condomínio.
              Por isso, este relatório não atribui essa economia à unidade analisada.
              {kwhAno
                ? ` Como referência para o condomínio, a cobertura inteira tem potencial de até ${formatarNumero(kwhAno, 0)} kWh/ano.`
                : ""}
            </p>
          </section>
        ) : (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[8.2px] font-mono font-bold uppercase tracking-[0.16em] text-[#52605B]">
              Potencial de Recursos na Cobertura
            </p>
            <span className="text-[7.5px] font-mono text-[#52605B] bg-[#F7FAF8] border border-[#DCE4DF] rounded px-2 py-0.5">
              Base hídrica: {formatarNumero(areaTelhado?.areaM2, 0)} m² (
              {areaTelhado?.origem === "medida" ? "medido" : "referência"})
              {chuvaMilimetros ? ` · ${formatarNumero(chuvaMilimetros, 0)} mm/ano` : ""}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Solar */}
            <div className="rounded-xl border border-[#D8E3DC] border-t-2 border-t-[#B89352] bg-[#FBFDFB] p-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[8.2px] font-mono font-bold uppercase tracking-wider text-[#14261E] flex items-center gap-1.5">
                    <Zap className="size-3 text-[#B89352]" /> Energia Fotovoltaica
                  </span>
                  {kwp && (
                    <span className="rounded border border-[#B89352]/40 bg-[#FBF6EC] px-1.5 py-0.5 text-[7.5px] font-mono font-bold text-[#8A6728]">
                      {formatarNumero(kwp, 1)} kWp
                    </span>
                  )}
                </div>

                <p className="text-[19px] font-bold text-[#14261E] tabular-nums mt-1 leading-none">
                  {kwhAno ? formatarNumero(kwhAno, 0) : "—"}{" "}
                  <span className="text-[9.5px] font-semibold text-[#52605B]">kWh AC/ano</span>
                </p>

                <p className="text-[8.8px] text-[#52605B] mt-1">
                  {qtdPaineis ? `Até ${qtdPaineis} painéis` : "Sem estimativa de painéis"}
                  {areaPaineisM2 ? ` · ${formatarNumero(areaPaineisM2, 0)} m² úteis` : ""}
                  {kwhMes ? ` · ~${formatarNumero(kwhMes, 0)} kWh/mês` : ""}
                </p>

                <p className="text-[7.5px] text-[#7A8883] mt-0.5 leading-snug">
                  Líquido AC (PR {Math.round((potencialFotovoltaico?.fatorDcParaAcAplicado ?? 0.85) * 100)}% sobre{" "}
                  {potencialFotovoltaico?.baseOriginalFonte || "DC"}).
                  {potencialFotovoltaico?.rendimentoEspecificoKwhKwp
                    ? ` ~${formatarNumero(potencialFotovoltaico.rendimentoEspecificoKwhKwp, 0)} kWh/kWp·ano.`
                    : ""}
                </p>

                {mesesFluxo && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#E6ECE8]">
                    <div className="flex items-center justify-between text-[7px] font-mono text-[#6B7570] mb-0.5">
                      <span>SAZONALIDADE SOLAR</span>
                      {mediaAnualFluxo != null && (
                        <strong className="text-[#8A6728]">
                          {formatarNumero(mediaAnualFluxo, 0)} kWh/kW·ano
                        </strong>
                      )}
                    </div>
                    <div className="grid grid-cols-12 gap-1 items-end h-5">
                      {mesesFluxo.map((val, idx) => {
                        const pct = Math.max(16, Math.round((val / maxMesFluxo) * 100));
                        const pico = val >= maxMesFluxo * 0.92;
                        return (
                          <div key={idx} className="flex flex-col items-center justify-end h-full">
                            <div
                              className={`w-full rounded-t-[2px] ${
                                pico ? "bg-[#B89352]" : "bg-[#255841]/55"
                              }`}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-12 gap-1 mt-0.5 text-center">
                      {LETRAS_MES.map((m, idx) => (
                        <span key={idx} className="text-[7px] font-mono text-[#687570] leading-none">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-2 pt-1.5 border-t border-[#E6ECE8]">
                <p className="text-[9.5px] font-bold text-[#255841] flex items-center gap-1">
                  <CheckCircle2 className="size-3 shrink-0" />
                  {reaisSolarAno
                    ? `${formatarMoeda(reaisSolarAno)}/ano (${formatarMoeda(reaisSolarMes || reaisSolarAno / 12)}/mês)`
                    : "Cobertura solar indisponível neste ponto"}
                </p>
                {economiaSolar?.premissas?.length > 0 && (
                  <p className="text-[7px] text-[#7A8883] mt-0.5 leading-snug">
                    {economiaSolar.premissas.slice(0, 2).join(" · ")}
                  </p>
                )}
              </div>
            </div>

            {/* Água */}
            <div className="rounded-xl border border-[#D8E3DC] border-t-2 border-t-[#255841] bg-[#FBFDFB] p-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[8.2px] font-mono font-bold uppercase tracking-wider text-[#14261E] flex items-center gap-1.5">
                    <Droplets className="size-3 text-[#255841]" /> Água da Chuva (NBR 15527)
                  </span>
                  {coberturaAguaPct != null && (
                    <span className="rounded border border-[#255841]/30 bg-[#EBF3EE] px-1.5 py-0.5 text-[7.5px] font-mono font-bold text-[#255841]">
                      {coberturaAguaPct}% demanda
                    </span>
                  )}
                </div>

                <p className="text-[19px] font-bold text-[#14261E] tabular-nums mt-1 leading-none">
                  {aguaAproveitavelM3 != null ? formatarNumero(aguaAproveitavelM3, 0) : "—"}{" "}
                  <span className="text-[9.5px] font-semibold text-[#52605B]">
                    m³/ano aproveitáveis
                  </span>
                </p>

                <p className="text-[8.8px] text-[#52605B] mt-1">
                  {aguaCaptavelM3 != null
                    ? `Telhado capta ${formatarNumero(aguaCaptavelM3, 0)} m³/ano${
                        economiaAgua?.limitadoPelaDemanda ? " · excedente transborda" : ""
                      }`
                    : "Aguardando série pluviométrica da estação"}
                </p>

                {economiaAgua?.alertaChuva && (
                  <p className="mt-1 text-[7.5px] text-[#7A5618] flex items-start gap-1">
                    <AlertTriangle className="size-3 shrink-0 mt-0.5 text-[#8A6728]" />
                    <span>{economiaAgua.alertaChuva}</span>
                  </p>
                )}
              </div>

              <div className="mt-2 pt-1.5 border-t border-[#E6ECE8]">
                <p className="text-[9.5px] font-bold text-[#255841] flex items-center gap-1">
                  <CheckCircle2 className="size-3 shrink-0" />
                  {reaisAguaAno
                    ? `Economia estimada: ${formatarMoeda(reaisAguaAno)}/ano`
                    : "Sem estimativa financeira hídrica"}
                </p>
                {economiaAgua?.premissas?.length > 0 && (
                  <p className="text-[7px] text-[#7A8883] mt-0.5 leading-snug">
                    {economiaAgua.premissas.slice(0, 3).join(" · ")}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Faixa Consolidada de Economia Anual & 10 Anos (somente quando há valor real calculado) */}
          {temEconomiaCombinada && economia10AnosLinear != null && (
            <div
              className="rounded-xl border border-[#C6D8CE] px-3.5 py-2 flex items-center justify-between gap-3"
              style={{
                background:
                  "linear-gradient(90deg, #EEF6F1 0%, #F7FAF8 60%, #FBF7EC 100%)",
              }}
            >
              <div className="min-w-0">
                <p className="text-[7.5px] font-mono font-bold uppercase tracking-[0.15em] text-[#255841]">
                  Potencial Econômico Combinado (Energia AC + Água Não Potável)
                </p>
                <p className="text-[7.4px] text-[#52605B] mt-0.5 leading-snug">
                  Projeção linear de 10 anos a tarifa base constante (sem inflação ou reajuste
                  tarifário); premissas detalhadas acima.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <span className="block text-[7.5px] font-mono uppercase text-[#687570]">
                    Estimativa anual
                  </span>
                  <strong className="text-xs font-bold text-[#14261E] tabular-nums">
                    {formatarMoeda(economiaAnualCombinada)}/ano
                  </strong>
                </div>
                <div className="h-6 w-px bg-[#C7D7CD]" />
                <div className="text-right">
                  <span className="block text-[7.5px] font-mono uppercase text-[#255841]">
                    Em 10 anos (linear)
                  </span>
                  <strong className="text-sm font-bold text-[#255841] tabular-nums">
                    {formatarMoeda(economia10AnosLinear)}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </section>
        )}

        {/* 4. SUMÁRIO DO DOSSIÊ + NOTA DE ESCOPO */}
        <section className="space-y-1.5">
          {sumarioPaginas && sumarioPaginas.length > 0 && (
            <div className="rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-3 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1 font-mono text-[7.2px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                <FileText className="size-2.5" /> Conteúdo do Dossiê:
              </span>
              {sumarioPaginas.map((item) => (
                <span key={item.num} className="text-[7.6px] text-[#52605B]">
                  <strong className="font-mono text-[#14261E]">{item.num}</strong> {item.label}
                </span>
              ))}
            </div>
          )}

          <aside className="text-[7.6px] leading-relaxed text-[#6B7570]">
            Estudo preliminar de apoio à tomada de decisão. Áreas, implantação, sombreamentos
            recentes e premissas tarifárias devem ser confirmados em vistoria e projeto executivo.
          </aside>
        </section>

        <LaudoPageFooter
          notaEsquerda={`Fonte solar: ${fonteSolar || "Trajetória + DSM"}${
            imageryDate?.year
              ? ` · Satélite ${imageryDate.month ? `${String(imageryDate.month).padStart(2, "0")}/` : ""}${imageryDate.year}`
              : ""
          }${
            typeof coberturaMascara === "number" && Number.isFinite(coberturaMascara)
              ? ` · Máscara DSM ${Math.round(coberturaMascara * 100)}%`
              : ""
          }${
            typeof cotaBaseMetros === "number" && Number.isFinite(cotaBaseMetros)
              ? ` · Cota ${formatarNumero(cotaBaseMetros, 0)} m`
              : ""
          }`}
          marcaLaudo={marcaLaudo}
          codigoLaudo={codigoLaudo}
        />
      </div>
    </div>
  );
}

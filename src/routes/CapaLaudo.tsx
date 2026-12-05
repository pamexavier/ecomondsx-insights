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
} from "lucide-react";
import { formatarNumero, formatarMoeda } from "@/utils/calculosBioclimaticos";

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

export default function CapaLaudo({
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
  chuvaMilimetros,
  imageryDate,
  coberturaMascara,
  cotaBaseMetros,
  fluxoSolar,
  totalPaginas = 5,
  marcaLaudo,
}: any) {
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

  const r = 34;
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
  const reaisSolarAno: number | null = economiaSolar?.economiaAnualEstimada ?? null;
  const reaisSolarMes: number | null = economiaSolar?.economiaMensalEstimada ?? null;

  const aguaAproveitavelM3: number | null = economiaAgua?.m3Ano ?? null;
  const aguaCaptavelM3: number | null = economiaAgua?.volumeCaptavelM3Ano ?? null;
  const reaisAguaAno: number | null = economiaAgua?.economiaAnualEstimada ?? null;
  const coberturaAguaPct: number | null = economiaAgua?.coberturaDemandaPct ?? null;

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
  const p90AnualFluxo: number | null =
    typeof fluxoSolar?.p90AnualKwhKw === "number" &&
    Number.isFinite(fluxoSolar.p90AnualKwhKw)
      ? fluxoSolar.p90AnualKwhKw
      : null;
  const LETRAS_MES = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const totalPagFmt = String(totalPaginas).padStart(2, "0");
  const corScore = !temNota
    ? "#255841"
    : percentualRadial >= 75
      ? "#255841"
      : percentualRadial >= 50
        ? "#D97706"
        : "#BE123C";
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
  const temTempProjeto =
    clima?.tempProjetoInverno != null && clima?.tempProjetoVerao != null;
  const nomeMarca = marcaLaudo?.nomeEscritorio?.trim() || "";
  const registroMarca = marcaLaudo?.registroProfissional?.trim() || "";
  const logoMarca = marcaLaudo?.logoDataUrl || "";
  const temWhiteLabel = Boolean(nomeMarca || logoMarca);

  return (
    <div
      id="pdf-page-1"
      className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 pt-7 pb-6 flex flex-col"
    >
      {/* Faixa editorial superior contínua (identidade do laudo) */}
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#173A2B] via-[#255841] to-[#4C9A74]" />

      <header className="flex items-center justify-between border-b border-[#DCE4DF] pb-2.5 pt-1 shrink-0">
        <div className="flex items-center gap-2.5">
          {logoMarca ? (
            <img
              src={logoMarca}
              alt={nomeMarca || "Logo do escritório"}
              className="h-8 max-w-[110px] object-contain rounded-sm"
            />
          ) : (
            <div className="size-7 rounded-md bg-[#255841] flex items-center justify-center text-white font-black text-[11px] shadow-2xs">
              {nomeMarca ? nomeMarca.slice(0, 2).toUpperCase() : "VX"}
            </div>
          )}
          <div>
            <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#3A7D5E] leading-none">
              {temWhiteLabel
                ? `${(nomeMarca || "DIAGNÓSTICO BIOCLIMÁTICO").toUpperCase()}${registroMarca ? ` · ${registroMarca}` : ""}`
                : "VECTOR-X · DIAGNÓSTICO BIOCLIMÁTICO"}
            </p>
            <p className="text-[11px] font-semibold text-[#18221F] mt-0.5">
              {nomeProjeto || "Laudo de Viabilidade"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[8px] font-mono text-[#7A8883]">
            EMISSÃO {dataEmissao}
          </span>
          <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/25 px-2.5 py-1 text-[9px] font-mono font-bold text-[#255841]">
            PÁG. 01 / {totalPagFmt}
          </span>
        </div>
      </header>

      <div className="flex-1 flex flex-col justify-start gap-3 py-3">
        <section className="rounded-2xl border border-[#DCE4DF] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF] p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="inline-block rounded-full bg-[#255841] px-2.5 py-0.5 text-[7.5px] font-bold uppercase tracking-[0.16em] text-white">
                  LAUDO DE VIABILIDADE BIOCLIMÁTICA
                </span>
                <span className="rounded-full border border-[#DCE4DF] bg-white px-2 py-0.5 text-[7.5px] font-mono font-bold text-[#3A7D5E]">
                  {rotuloScore}
                </span>
              </div>
              <h1 className="text-display text-2xl font-black tracking-tight text-[#18221F] mt-1.5 leading-tight">
                {nomeProjeto || "Imóvel Analisado"}
              </h1>
              <p className="text-[11.5px] text-[#52605B] mt-1 flex items-center gap-1.5">
                <MapPin className="size-3.5 text-[#3A7D5E] shrink-0" />
                <span className="line-clamp-2">{endereco}</span>
              </p>
            </div>

            <div className="flex items-center gap-3 bg-white border border-[#DCE4DF] rounded-2xl px-4 py-2.5 shrink-0 shadow-2xs">
              <div className="relative size-[70px] flex items-center justify-center">
                <svg className="size-[70px] -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r={r} stroke="#E6EEE9" strokeWidth="6" fill="none" />
                  <circle
                    cx="40"
                    cy="40"
                    r={r}
                    stroke={corScore}
                    strokeWidth="6"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black text-[#18221F] leading-none tabular-nums">
                    {temNota ? formatarNumero(valorBruto, escala10 ? 1 : 0) : "—"}
                  </span>
                  <span className="text-[7.5px] font-mono text-[#7A8883]">
                    {escala10 ? "/10" : "/100"}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-[8px] font-bold uppercase tracking-wider text-[#7A8883]">
                  SCORE BIOCLIMÁTICO
                </p>
                <p className="text-base font-black text-[#255841] mt-0.5">
                  Zona {zona}
                  {subzona}
                </p>
                <p className="text-[10px] font-medium text-[#52605B]">Fachada {fachada}</p>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#DCE4DF] space-y-1">
            <p className="text-[11px] text-[#18221F] leading-relaxed font-medium">
              {resumoScore ||
                `Imóvel localizado na Zona Bioclimática ${zona}${subzona}, com fachada analisada voltada para ${fachada}.`}
            </p>
            {temNota && (
              <p className="text-[8.5px] text-[#7A8883] leading-snug">
                <strong className="text-[#52605B]">Como a nota é calculada:</strong> índice sintético (0–{escala10 ? "10" : "100"}) ponderando insolação direta anual da fachada, nível de obstrução solar do entorno (DSM) e adequação à Zona Bioclimática {zona}{subzona}.
              </p>
            )}
          </div>
        </section>

        {imagemDsmAntiga && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 flex items-start gap-2 text-[9px] text-amber-950 leading-snug">
            <AlertTriangle className="size-3.5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              <strong>Atenção sobre a data do relevo DSM ({anoImagemDsm}):</strong>{" "}
              os cálculos de obstrução usam o DSM disponível de {anoImagemDsm}; edificações ou árvores alteradas após essa data podem mudar o sombreamento real. Utilize o <strong>Simulador 3D Real</strong> (malha urbana mais recente) para conferência visual e confirme em vistoria.
            </span>
          </div>
        )}

        <section>
          <p className="text-[9px] font-black uppercase tracking-[0.14em] text-[#52605B] mb-2 flex items-center gap-1.5">
            <Thermometer className="size-3.5 text-[#3A7D5E]" />
            CLIMA LOCAL · ZONA BIOCLIMÁTICA {zona}
            {subzona}
          </p>
          <div className="grid grid-cols-4 gap-2.5">
            {[
              {
                label: "Temperatura média",
                valor: clima?.tempMedia != null ? `${formatarNumero(clima.tempMedia, 1)} °C` : "N/D",
                sub: "Média anual INMET",
              },
              {
                label: temTempProjeto
                  ? "Projeto (Inv. / Ver.)"
                  : "Faixa média subzona",
                valor: temTempProjeto
                  ? `${formatarNumero(clima.tempProjetoInverno, 0)} a ${formatarNumero(clima.tempProjetoVerao, 0)} °C`
                  : clima?.tempMin != null && clima?.tempMax != null
                    ? `${formatarNumero(clima.tempMin, 0)} a ${formatarNumero(clima.tempMax, 0)} °C`
                    : "Referência bioclimática",
                sub: temTempProjeto
                  ? "Temperaturas de projeto NBR"
                  : "TBS média anual (critério NBR 15220)",
              },
              {
                label: "Umidade média",
                valor: clima?.umidade != null ? `${formatarNumero(clima.umidade, 0)} %` : "N/D",
                sub: "Umidade relativa do ar",
              },
              {
                label: "Radiação global",
                valor: clima?.radiacao != null ? `${formatarNumero(clima.radiacao, 0)} W/m²` : "N/D",
                sub: "Incidência horizontal",
              },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#3A7D5E] bg-white p-2.5">
                <p className="text-[7.8px] font-bold uppercase tracking-wider text-[#7A8883]">
                  {kpi.label}
                </p>
                <p className="text-[15px] font-black text-[#18221F] mt-1 tabular-nums">
                  {kpi.valor}
                </p>
                <p className="text-[7.8px] text-[#7A8883] mt-0.5">{kpi.sub}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <p className="text-[9px] font-black uppercase tracking-[0.14em] text-[#52605B] mb-2">
            LEITURA RÁPIDA DA FACHADA {String(fachada || "").toUpperCase()}
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[#DCE4DF] border-l-3 border-l-[#255841] bg-[#F7FAF8] p-3">
              <p className="text-[8.5px] font-black uppercase text-[#255841] flex items-center gap-1.5">
                <Sun className="size-3.5" /> Perfil de Sol
              </p>
              <p className="text-[10px] font-semibold text-[#18221F] mt-1 leading-snug">
                {guia.insolacao}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE4DF] border-l-3 border-l-[#255841] bg-[#F7FAF8] p-3">
              <p className="text-[8.5px] font-black uppercase text-[#255841] flex items-center gap-1.5">
                <Home className="size-3.5" /> Cômodos Ideais
              </p>
              <p className="text-[10px] font-semibold text-[#18221F] mt-1 leading-snug">
                {guia.comodos}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE4DF] border-l-3 border-l-[#255841] bg-[#F7FAF8] p-3">
              <p className="text-[8.5px] font-black uppercase text-[#255841] flex items-center gap-1.5">
                <Layers className="size-3.5" /> Envoltória Sugerida
              </p>
              <p className="text-[10px] font-semibold text-[#18221F] mt-1 leading-snug">
                {guia.material}
              </p>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[9px] font-black uppercase tracking-[0.14em] text-[#52605B]">
              POTENCIAL DE RECURSOS DO IMÓVEL (TELHADO)
            </p>
            <span className="text-[8px] font-mono text-[#52605B] bg-[#F7FAF8] border border-[#DCE4DF] rounded-md px-2 py-0.5">
              Área para estimativa hídrica: {formatarNumero(areaTelhado?.areaM2, 0)} m² (
              {areaTelhado?.origem === "medida" ? "medido" : "referência"})
              {chuvaMilimetros ? ` · Chuva: ${formatarNumero(chuvaMilimetros, 0)} mm/ano` : ""}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border-t-4 border-t-amber-500 border border-[#DCE4DF] bg-[#FBF9F3] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-black uppercase text-amber-900 flex items-center gap-1.5">
                    <Zap className="size-3.5 text-amber-600" /> Energia Solar Fotovoltaica
                  </span>
                  {kwp && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[8px] font-mono font-bold text-amber-900">
                      {formatarNumero(kwp, 1)} kWp
                    </span>
                  )}
                </div>

                <p className="text-2xl font-black text-[#C25E00] tabular-nums mt-1.5">
                  {kwhAno ? formatarNumero(kwhAno, 0) : "—"}{" "}
                  <span className="text-xs font-bold text-[#52605B]">kWh AC/ano (cobertura total)</span>
                </p>

                <p className="text-[10px] text-[#52605B] mt-1">
                  {qtdPaineis ? `Até ${qtdPaineis} painéis` : "Painéis não informados"}
                  {areaPaineisM2 ? ` · ${formatarNumero(areaPaineisM2, 0)} m² úteis` : ""}
                  {kwhMes ? ` · ~${formatarNumero(kwhMes, 0)} kWh AC/mês` : ""}
                </p>

                <p className="text-[8.5px] text-[#7A8883] mt-1 leading-snug">
                  Energia líquida AC (PR {Math.round((potencialFotovoltaico?.fatorDcParaAcAplicado ?? 0.85) * 100)}% sobre base {potencialFotovoltaico?.baseOriginalFonte || "DC"}).
                  {potencialFotovoltaico?.rendimentoEspecificoKwhKwp
                    ? ` Rendimento líquido estimado: ~${formatarNumero(potencialFotovoltaico.rendimentoEspecificoKwhKwp, 0)} kWh AC/kWp·ano.`
                    : ""}
                </p>

                {potencialFotovoltaico?.alerta && (
                  <p className="mt-1.5 text-[8.5px] text-amber-900 flex items-start gap-1">
                    <AlertTriangle className="size-3 shrink-0 mt-0.5" />
                    <span>{potencialFotovoltaico.alerta}</span>
                  </p>
                )}

                {mesesFluxo ? (
                  <div className="mt-2 pt-1.5 border-t border-amber-200/70">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[7.5px] font-bold uppercase tracking-wider text-amber-900/90">
                        Irradiação bruta no telhado (sazonalidade)
                      </span>
                      {mediaAnualFluxo != null && (
                        <span className="text-[7.5px] font-mono font-bold text-[#C25E00]">
                          {formatarNumero(mediaAnualFluxo, 0)} kWh/kW·ano (incidente)
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-12 gap-1 items-end h-6">
                      {mesesFluxo.map((val, idx) => {
                        const pct = Math.max(14, Math.round((val / maxMesFluxo) * 100));
                        const pico = val >= maxMesFluxo * 0.92;
                        return (
                          <div
                            key={idx}
                            className="flex flex-col items-center justify-end h-full"
                            title={`${LETRAS_MES[idx]}: ${formatarNumero(val, 0)} kWh/kW`}
                          >
                            <div
                              className={`w-full rounded-t-[2px] ${
                                pico ? "bg-[#D97706]" : "bg-amber-400/85"
                              }`}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-12 gap-1 mt-0.5 text-center">
                      {LETRAS_MES.map((m, idx) => (
                        <span
                          key={idx}
                          className="text-[6.5px] font-mono font-semibold text-[#7A8883] leading-none"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : mediaAnualFluxo != null ? (
                  <p className="mt-1.5 text-[8px] font-mono font-semibold text-amber-900">
                    Irradiação real no telhado: {formatarNumero(mediaAnualFluxo, 0)} kWh/kW·ano
                    {p90AnualFluxo != null
                      ? ` (P90: ${formatarNumero(p90AnualFluxo, 0)})`
                      : ""}
                  </p>
                ) : null}
              </div>

              <div className="mt-2.5 pt-2 border-t border-amber-200/80 space-y-1">
                <p className="text-[10.5px] font-bold text-[#255841] flex items-center gap-1">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  {reaisSolarAno
                    ? `${formatarMoeda(reaisSolarAno)}/ano (${formatarMoeda(reaisSolarMes || reaisSolarAno / 12)}/mês)`
                    : "Cobertura solar indisponível para este ponto"}
                </p>
                {economiaSolar?.premissas?.length > 0 && (
                  <p className="text-[8px] text-[#7A8883]">
                    {economiaSolar.premissas.join(" · ")}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border-t-4 border-t-sky-600 border border-[#DCE4DF] bg-[#F3F8FA] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-black uppercase text-sky-900 flex items-center gap-1.5">
                    <Droplets className="size-3.5 text-sky-600" /> Captação de Água da Chuva
                  </span>
                  {coberturaAguaPct != null && (
                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[8px] font-mono font-bold text-sky-900">
                      {coberturaAguaPct}% da demanda
                    </span>
                  )}
                </div>

                <p className="text-2xl font-black text-[#026AA2] tabular-nums mt-1.5">
                  {aguaAproveitavelM3 != null ? formatarNumero(aguaAproveitavelM3, 0) : "—"}{" "}
                  <span className="text-xs font-bold text-[#52605B]">m³/ano aproveitáveis</span>
                </p>

                <p className="text-[10px] text-[#52605B] mt-1">
                  {aguaCaptavelM3 != null
                    ? `Telhado capta ${formatarNumero(aguaCaptavelM3, 0)} m³/ano${
                        economiaAgua?.limitadoPelaDemanda
                          ? " · excedente transborda"
                          : ""
                      }`
                    : "Sem dados de precipitação anual para cálculo"}
                </p>

                {economiaAgua?.alertaChuva && (
                  <p className="mt-1.5 text-[8.5px] text-amber-900 flex items-start gap-1">
                    <AlertTriangle className="size-3 shrink-0 mt-0.5" />
                    <span>{economiaAgua.alertaChuva}</span>
                  </p>
                )}
              </div>

              <div className="mt-2.5 pt-2 border-t border-sky-200/80 space-y-1">
                <p className="text-[10.5px] font-bold text-[#255841] flex items-center gap-1">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  {reaisAguaAno
                    ? `Economia estimada: ${formatarMoeda(reaisAguaAno)}/ano`
                    : "Aguardando série pluviométrica da estação"}
                </p>
                {economiaAgua?.premissas?.length > 0 && (
                  <p className="text-[8px] text-[#7A8883] leading-snug">
                    {economiaAgua.premissas.slice(0, 3).join(" · ")}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
        <aside className="rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-2 text-[9px] leading-relaxed text-[#52605B]">
          Estimativas para apoio ao estudo inicial. Áreas, condições do imóvel,
          sistemas e premissas econômicas devem ser confirmados em levantamento
          técnico antes da definição do projeto.
        </aside>
      </div>

      <footer className="pt-2.5 border-t border-[#DCE4DF] flex items-center justify-between gap-2 text-[8px] text-[#7A8883] shrink-0">
        <span className="truncate">
          {temWhiteLabel
            ? `${nomeMarca || "Estudo Bioclimático"}${registroMarca ? ` (${registroMarca})` : ""}`
            : "Vector-X"}{" "}
          · Fonte solar: {fonteSolar || "Trajetória + DSM"}
          {imageryDate?.year
            ? ` · Satélite ${imageryDate.month ? `${String(imageryDate.month).padStart(2, "0")}/` : ""}${imageryDate.year}`
            : ""}
          {typeof coberturaMascara === "number" && Number.isFinite(coberturaMascara)
            ? ` · Cobertura DSM ${Math.round(coberturaMascara * 100)}%`
            : ""}
          {typeof cotaBaseMetros === "number" && Number.isFinite(cotaBaseMetros)
            ? ` · Cota solo ${formatarNumero(cotaBaseMetros, 0)} m`
            : ""}
        </span>
        <span className="font-mono font-semibold shrink-0">{dataEmissao}</span>
      </footer>
    </div>
  );
}

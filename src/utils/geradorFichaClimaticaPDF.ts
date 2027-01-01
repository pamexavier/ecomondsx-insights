import { jsPDF } from "jspdf";
import {
  avaliarRepresentatividadeEstacao,
  AVISO_ZONA,
  avisoMedicaoDiferenteDaBase,
  calcularCaptacaoChuva,
  calcularDistanciaCoordenadasKm,
  calcularRiscoCondensacao,
  descreverFonteDados,
  distanciaDasTemperaturasKm,
  extremosMediosDaCidade,
  formatarDistanciaComAlvo,
  formatarNumeroBr,
  notasDadosEstimados,
  obterDiretrizesDaSubzona,
  obterEstacaoDoMunicipio,
  obterZonaDoMunicipio,
  periodoDadosEstacao,
  type MunicipioClima,
} from "@/lib/climaBrasil";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_DISPLAY } from "@/components/FloatingContact";
import { textosZonaNaCidade } from "@/lib/textoCidade";

/** Normaliza símbolos que fontes padrão PDF (Helvetica) não renderizam nativamente */
function pdfSafe(texto: string): string {
  return (texto || "")
    .replace(/[—–−]/g, "-")
    .replace(/≥/g, "no mín.")
    .replace(/≤/g, "até")
    .replace(/≈/g, "~")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/·/g, "|")
    .replace(/[^\u0000-\u00ff]/g, "");
}

/** Mesmo formatador pt-BR das rotas /clima (vírgula decimal, ponto de milhar) */
function fmtNum(n: number | null | undefined, dec = 1): string {
  return formatarNumeroBr(n, dec, "-");
}

/**
 * Gera uma Ficha Bioclimática editorial de 1 página A4 em vetor (alta nitidez para impressão e projetos)
 * para qualquer um dos 5.570 municípios brasileiros.
 */
export function gerarFichaClimaticaPDF(m: MunicipioClima): void {
  const zona = obterZonaDoMunicipio(m);
  const est = obterEstacaoDoMunicipio(m);
  const diretrizes = obterDiretrizesDaSubzona(m.zonaCodigo, m.uf);
  const cond = calcularRiscoCondensacao(est, m.altitude);
  const extremos = extremosMediosDaCidade(m);
  const textosZona = textosZonaNaCidade(m);
  const chuva = calcularCaptacaoChuva(est, 120);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  /** Escreve em uma linha, reduzindo a fonte até o texto caber na largura. */
  const escreverNaLargura = (
    texto: string,
    x: number,
    yy: number,
    tam: number,
    largura: number,
  ) => {
    const seguro = pdfSafe(texto);
    doc.setFontSize(tam);
    const ocupada = doc.getTextWidth(seguro);
    if (ocupada > largura) doc.setFontSize((tam * largura) / ocupada);
    doc.text(seguro, x, yy);
  };
  const W = 210;
  const H = 297;
  const M = 14;
  const CW = W - M * 2;

  // Paleta Vector-X / EcomindsX
  const GREEN: [number, number, number] = [37, 88, 65];
  const DARK: [number, number, number] = [24, 34, 31];
  const SOFT: [number, number, number] = [74, 88, 83];
  const GOLD: [number, number, number] = [184, 147, 82];
  const BG_WARM: [number, number, number] = [245, 246, 242];
  const CARD_BG: [number, number, number] = [239, 236, 228];
  const BORDER: [number, number, number] = [215, 222, 217];
  const BLUE_RAIN: [number, number, number] = [46, 90, 114];
  const TERRA_HOT: [number, number, number] = [168, 68, 50];

  // Fundo suave editorial
  doc.setFillColor(...BG_WARM);
  doc.rect(0, 0, W, H, "F");

  // Cabeçalho escuro verde-floresta
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, W, 36, "F");
  doc.setFillColor(...GOLD);
  doc.rect(0, 36, W, 1.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("VECTOR-X BY ECOMINDSX  |  FICHA BIOCLIMÁTICA MUNICIPAL", M, 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const dataHoje = new Date().toLocaleDateString("pt-BR");
  doc.text(
    pdfSafe(`ABNT NBR 15220-3:2024 | ${periodoDadosEstacao(est)} | Emitido em ${dataHoje}`),
    M,
    15.5,
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(pdfSafe(`${m.nome} (${m.uf})`), M, 26);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const representatividade = avaliarRepresentatividadeEstacao(
    distanciaDasTemperaturasKm(est, m.distanciaEstacaoKm),
    m.altitude,
    est.altitude,
  );
  // O nome em destaque é o da estação que mediu as temperaturas do climograma.
  const nfHeader = est.normal9120?.temperatura ? est.normal9120 : null;
  const kmHeader =
    nfHeader && typeof nfHeader.latitude === "number" && typeof nfHeader.longitude === "number"
      ? calcularDistanciaCoordenadasKm(
          m.latitude,
          m.longitude,
          nfHeader.latitude,
          nfHeader.longitude,
        )
      : m.distanciaEstacaoKm;
  const rotuloHeader = nfHeader
    ? `${nfHeader.nome} (${nfHeader.codigo}, 1991-2020, ${formatarDistanciaComAlvo(kmHeader, "cidade")})`
    : `${est.nome} (${est.codigoWmo}, 2021-2025, ${formatarDistanciaComAlvo(m.distanciaEstacaoKm, "cidade")})`;
  const subHeader = `Zona Bioclimática ${m.zonaCodigo}${zona?.nome ? ` - ${zona.nome}` : ""}  |  Estação INMET ${rotuloHeader}${representatividade.distante ? " - ref. regional" : ""}`;
  escreverNaLargura(subHeader, M, 32, 9, CW - 4);

  // Badge da zona no canto direito do cabeçalho
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(W - M - 32, 8, 32, 19, 3, 3, "F");
  doc.setTextColor(...GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("ZONA NBR", W - M - 16, 13.5, { align: "center" });
  doc.setFontSize(16);
  doc.text(pdfSafe(m.zonaCodigo), W - M - 16, 22.5, { align: "center" });

  let y = 43;

  // Resumo climático da subzona
  if (textosZona.resumo) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    // A fonte vem antes da quebra: splitTextToSize mede com a que estiver ativa.
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const resumoLinhas = doc.splitTextToSize(pdfSafe(textosZona.resumo), CW - 8);
    const boxH = Math.max(13, resumoLinhas.length * 4.2 + 6);
    doc.roundedRect(M, y, CW, boxH, 2.5, 2.5, "FD");
    doc.setTextColor(...DARK);
    doc.text(resumoLinhas, M + 4, y + 5.5);
    y += boxH + 4;
  }

  // 4 KPIs principais
  const gap = 3;
  const cardW = (CW - gap * 3) / 4;
  const cardH = 22;
  const kpis = [
    {
      label: "TEMP. MÉDIA ANUAL",
      val: `${fmtNum(m.tempMediaAnual)} °C`,
      sub: `Amplitude: ${m.amplitudeTermicaC != null ? `${fmtNum(m.amplitudeTermicaC)} °C` : "-"}`,
      color: TERRA_HOT,
    },
    {
      // Mínima média do mês mais frio e máxima média do mês mais quente da estação, corrigidas
      // pela altitude da cidade como na página online. Não são temperaturas de projeto normativas.
      label: extremos.ajusteAltitudeC ? "MÍN. × MÁX. ESTIMADAS" : "MÍN. × MÁX. MÉDIAS",
      val: `${fmtNum(extremos.minInvernoC)} / ${fmtNum(extremos.maxVeraoC)} °C`,
      sub: `Umidade média: ${m.umidadeMediaAnual != null ? `${fmtNum(m.umidadeMediaAnual, 0)}% UR` : "-"}`,
      color: GREEN,
    },
    {
      label: "CHUVA E CISTERNA",
      // Com meses sem leitura, a soma é só um piso.
      val: `${est.chuvaMesesSemDado > 0 ? "≥ " : ""}${fmtNum(est.chuvaAnualMm, 0)} mm`,
      sub: `120 m²: ${(chuva.litrosAno / 1000).toFixed(0)} mil L/ano`,
      color: BLUE_RAIN,
    },
    {
      // Cenário hipotético (hipóteses descritas na coluna de mofo abaixo), não avaliação do imóvel.
      label: "MOFO (CENÁRIO SIMPLIF.)",
      val: cond.nivel.toUpperCase(),
      sub: `Canto < ${fmtNum(cond.tempCriticaMofoC)} °C: ${cond.mesesRiscoMofo}/12 meses`,
      color: cond.nivel === "alto" ? TERRA_HOT : cond.nivel === "moderado" ? GOLD : GREEN,
    },
  ];

  kpis.forEach((k, idx) => {
    const cx = M + idx * (cardW + gap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(cx, y, cardW, cardH, 2.5, 2.5, "FD");

    doc.setTextColor(...SOFT);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text(pdfSafe(k.label), cx + 3, y + 5.5);

    doc.setTextColor(...k.color);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(pdfSafe(k.val), cx + 3, y + 13);

    doc.setTextColor(...SOFT);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text(pdfSafe(k.sub), cx + 3, y + 18.5);
  });

  y += cardH + 5;

  // Climograma Vetorial de 12 Meses (INMET)
  const chartBoxH = 62;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(M, y, CW, chartBoxH, 2.5, 2.5, "FD");

  doc.setTextColor(...DARK);
  doc.setFont("helvetica", "bold");
  const tituloClimograma = pdfSafe(
    nfHeader
      ? `Climograma mensal de referência (Normal INMET ${nfHeader.nome} - ${nfHeader.codigo})`
      : `Climograma mensal de referência (INMET ${est.nome} - ${est.codigoWmo})`,
  );
  // Nomes longos de estação reduzem a fonte para não encostar na legenda à direita.
  const larguraTitulo = W - M - 76 - 3 - (M + 4);
  let tamTitulo = 9.5;
  doc.setFontSize(tamTitulo);
  while (tamTitulo > 6 && doc.getTextWidth(tituloClimograma) > larguraTitulo) {
    tamTitulo -= 0.25;
    doc.setFontSize(tamTitulo);
  }
  doc.text(tituloClimograma, M + 4, y + 6.5);

  // Legenda do gráfico
  doc.setFillColor(186, 211, 224);
  doc.rect(W - M - 76, y + 4, 3.5, 3, "F");
  doc.setTextColor(...SOFT);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text("Chuva (mm)", W - M - 71, y + 6.5);

  doc.setDrawColor(...TERRA_HOT);
  doc.setLineWidth(0.8);
  doc.line(W - M - 50, y + 5.5, W - M - 45, y + 5.5);
  doc.text("Temp. máx.", W - M - 43.5, y + 6.5);

  doc.setDrawColor(...BLUE_RAIN);
  doc.line(W - M - 24, y + 5.5, W - M - 19, y + 5.5);
  doc.text("Temp. mín.", W - M - 17.5, y + 6.5);

  // Área interna do gráfico
  const gx = M + 12;
  const gy = y + 12;
  const gw = CW - 22;
  const gh = 34;

  const maxChuva = Math.max(150, ...est.meses.map((x) => x.chuvaMm ?? 0));
  const maxTemp = Math.max(36, Math.ceil(Math.max(...est.meses.map((x) => x.tempMax)) + 3));
  const minTemp = Math.min(4, Math.floor(Math.min(...est.meses.map((x) => x.tempMin)) - 3));
  // Múltiplo de 3, para os três intervalos da grade caírem em graus inteiros.
  const tempSpan = Math.ceil(Math.max(10, maxTemp - minTemp) / 3) * 3;

  // Linhas de grade horizontais
  doc.setDrawColor(232, 236, 233);
  doc.setLineWidth(0.2);
  for (let i = 0; i <= 3; i++) {
    const ly = gy + (gh * i) / 3;
    doc.line(gx, ly, gx + gw, ly);
    const tVal = Math.round(maxTemp - (tempSpan * i) / 3);
    doc.setTextColor(...SOFT);
    doc.setFontSize(6.5);
    doc.text(`${tVal} °C`, gx - 2, ly + 1.5, { align: "right" });
  }

  const stepX = gw / 12;
  // Barras de chuva
  est.meses.forEach((mes, i) => {
    const bh = ((mes.chuvaMm ?? 0) / maxChuva) * gh;
    const bx = gx + i * stepX + stepX * 0.22;
    const bw = stepX * 0.56;
    doc.setFillColor(186, 211, 224);
    doc.rect(bx, gy + gh - bh, bw, bh, "F");

    // Rótulo do mês + valores compactos abaixo
    const cx = gx + i * stepX + stepX / 2;
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text(`${mes.mesCurto}${mes.temperaturaEstimada ? "*" : ""}`, cx, gy + gh + 4.5, {
      align: "center",
    });

    doc.setTextColor(...SOFT);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.8);
    const rotuloChuva =
      mes.chuvaMm == null ? "-" : `${fmtNum(mes.chuvaMm)}mm${mes.chuvaEstimada ? "**" : ""}`;
    doc.text(rotuloChuva, cx, gy + gh + 8.2, {
      align: "center",
    });
    doc.text(`${fmtNum(mes.tempMin)}/${fmtNum(mes.tempMax)}°`, cx, gy + gh + 11.4, {
      align: "center",
    });
  });

  // Curvas de Temp. Máxima e Mínima
  const plotLine = (vals: number[], color: [number, number, number]) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(0.8);
    for (let i = 0; i < vals.length - 1; i++) {
      const x1 = gx + i * stepX + stepX / 2;
      const y1 = gy + ((maxTemp - vals[i]) / tempSpan) * gh;
      const x2 = gx + (i + 1) * stepX + stepX / 2;
      const y2 = gy + ((maxTemp - vals[i + 1]) / tempSpan) * gh;
      doc.line(x1, y1, x2, y2);
    }
    doc.setFillColor(...color);
    vals.forEach((v, i) => {
      const cx = gx + i * stepX + stepX / 2;
      const cy = gy + ((maxTemp - v) / tempSpan) * gh;
      doc.circle(cx, cy, 0.9, "F");
    });
  };

  plotLine(
    est.meses.map((x) => x.tempMax),
    TERRA_HOT,
  );
  plotLine(
    est.meses.map((x) => x.tempMin),
    BLUE_RAIN,
  );

  y += chartBoxH + 5;

  // Origem dos dados (sempre) e notas sobre meses estimados ou sem dado, abaixo do climograma
  const notasRodape = [
    descreverFonteDados(est, { lat: m.latitude, lng: m.longitude, alvo: "cidade" }),
    "Temperatura média, amplitude e umidade do ano (quadros acima): base LabEEE/UFSC da NBR 15220-3:2024.",
    AVISO_ZONA,
    ...notasDadosEstimados(est),
  ];
  // Distância e diferença de altitude mudam a leitura do climograma: aviso em destaque.
  const avisoBase = avisoMedicaoDiferenteDaBase(est, m);
  if (representatividade.aviso || avisoBase) {
    doc.setTextColor(...TERRA_HOT);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    const complemento = extremos.ajusteAltitudeC
      ? " O quadro de mínima e máxima já traz essa correção; o climograma mostra os valores da estação."
      : "";
    const linhas: string[] = doc.splitTextToSize(
      pdfSafe(
        [representatividade.aviso && representatividade.aviso + complemento, avisoBase]
          .filter(Boolean)
          .join(" "),
      ),
      CW - 4,
    );
    doc.text(linhas, M + 2, y - 1.6);
    y += linhas.length * 2.8 + 0.4;
  }
  {
    doc.setTextColor(...SOFT);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(5.5);
    const linhas: string[] = doc.splitTextToSize(
      pdfSafe(notasRodape.join("  ").replace(/†/g, "**")),
      CW - 4,
    );
    doc.text(linhas, M + 2, y - 2.2);
    y += linhas.length * 2.3;
  }

  // Desafios Sazonais (Verão x Inverno)
  if (textosZona.verao || textosZona.inverno) {
    const halfW = (CW - 3) / 2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    // Use uma largura interna conservadora para preservar a margem mesmo
    // quando o PDF for renderizado com pequenas diferenças de fonte.
    const desafioTextW = halfW - 14;
    const vText = doc.splitTextToSize(pdfSafe(textosZona.verao || "-"), desafioTextW);
    const iText = doc.splitTextToSize(pdfSafe(textosZona.inverno || "-"), desafioTextW);
    const sBoxH = Math.max(vText.length, iText.length) * 3.8 + 10;

    // Verão
    doc.setFillColor(251, 247, 238);
    doc.setDrawColor(227, 210, 174);
    doc.roundedRect(M, y, halfW, sBoxH, 2.5, 2.5, "FD");
    doc.setTextColor(122, 84, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("DESAFIO DE VERÃO", M + 3.5, y + 5.5);
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.text(vText, M + 3.5, y + 10, { maxWidth: desafioTextW });

    // Inverno
    doc.setFillColor(242, 247, 250);
    doc.setDrawColor(200, 217, 226);
    doc.roundedRect(M + halfW + 3, y, halfW, sBoxH, 2.5, 2.5, "FD");
    doc.setTextColor(...BLUE_RAIN);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("DESAFIO DE INVERNO", M + halfW + 6.5, y + 5.5);
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.text(iText, M + halfW + 6.5, y + 10, { maxWidth: desafioTextW });

    y += sBoxH + 5;
  }

  // Diretrizes da subzona (2 colunas)
  const footerReserve = 34;
  const maxDirY = H - footerReserve - 4;
  const dirBoxH = Math.max(40, maxDirY - y);
  const colW = (CW - 3) / 2;

  const renderDirColumn = (
    titulo: string,
    itens: Array<{ diretriz: string; detalhamento: string | null }>,
    x0: number,
    bulletColor: [number, number, number],
    nota: string,
  ) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(x0, y, colW, dirBoxH, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    const titleLines = doc.splitTextToSize(pdfSafe(titulo), colW - 8);
    const titleLineHeight = 3.4;
    let cy = y + 5 + titleLines.length * titleLineHeight + 2;
    const limitY = y + dirBoxH - 4;

    doc.setTextColor(...GREEN);
    doc.text(titleLines, x0 + 4, y + 6);

    // Reserva uma linha para avisar quando algum item não couber (nunca cortar em silêncio).
    const limiteItens = limitY - 3.5;
    const textos = itens.map((item) =>
      pdfSafe(item.detalhamento ? `${item.diretriz}: ${item.detalhamento}` : item.diretriz),
    );
    // Reduz a fonte aos poucos até todos os itens caberem; só então aceita omitir algum.
    doc.setFont("helvetica", "normal");
    const medir = (tam: number) => {
      doc.setFontSize(tam);
      const passo = tam * 0.446; // altura de linha proporcional à fonte (3,3 mm em 7,4 pt)
      const blocos = textos.map((t) => doc.splitTextToSize(t, colW - 10) as string[]);
      const total = blocos.reduce((s, l) => s + l.length * passo + 1.7, 0);
      return { tam, passo, blocos, total };
    };
    const espaco = limiteItens - cy;
    let ajuste = medir(7.4);
    for (const tam of [7.0, 6.6, 6.3]) {
      if (ajuste.total <= espaco) break;
      ajuste = medir(tam);
    }
    let omitidos = 0;
    for (const lines of ajuste.blocos) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(ajuste.tam);
      const needed = lines.length * ajuste.passo + 1.7;
      if (omitidos > 0 || cy + needed > limiteItens) {
        omitidos += 1;
        continue;
      }

      doc.setFillColor(...bulletColor);
      doc.circle(x0 + 5, cy - 1.1, 0.8, "F");

      doc.setTextColor(...DARK);
      doc.text(lines, x0 + 7.5, cy);
      cy += needed;
    }
    doc.setTextColor(...SOFT);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(6.8);
    doc.text(
      pdfSafe(
        omitidos > 0
          ? `+ ${omitidos} ${omitidos === 1 ? "item" : "itens"} e detalhes na página online da cidade`
          : nota,
      ),
      x0 + 4,
      limitY,
      { maxWidth: colW - 8 },
    );
  };

  // Todas as diretrizes da subzona entram pelo título; o detalhamento fica na página online
  // (a página A4 não comporta os textos completos sem cortar diretrizes).
  const soTitulo = (itens: Array<{ diretriz: string }>) =>
    itens.map((d) => ({ diretriz: d.diretriz, detalhamento: null }));

  // Texto curto de propósito: as hipóteses do card "MOFO (CENÁRIO SIMPLIF.)" precisam caber.
  const itemMofo = {
    diretriz: `Mofo, cenário simplificado (risco ${cond.nivel})`,
    detalhamento: `quarto a 20 °C e 72% UR, parede de concreto sem isolante: canto a ${fmtNum(cond.tempCantoFrioC)} °C em ${cond.mesMaisFrio.mesNome.toLowerCase()} (bolor abaixo de ${fmtNum(cond.tempCriticaMofoC)} °C, ISO 13788).${cond.ajusteAltitudeC ? ` Mínima ajustada em ${cond.ajusteAltitudeC > 0 ? "+" : "-"}${fmtNum(Math.abs(cond.ajusteAltitudeC))} °C pela altitude.` : ""} Não avalia o imóvel.`,
  };
  // O item de mofo vai para a coluna com menos diretrizes, para nenhuma coluna transbordar.
  const mofoNaEsquerda = diretrizes.conforto.length < diretrizes.resiliencia.length;
  renderDirColumn(
    mofoNaEsquerda
      ? `CONFORTO TÉRMICO PASSIVO E MOFO (ZONA ${m.zonaCodigo})`
      : `CONFORTO TÉRMICO PASSIVO (ZONA ${m.zonaCodigo})`,
    [...soTitulo(diretrizes.conforto), ...(mofoNaEsquerda ? [itemMofo] : [])],
    M,
    GREEN,
    "Detalhamento de cada diretriz na página online da cidade",
  );
  renderDirColumn(
    mofoNaEsquerda ? "RESILIÊNCIA E ENVOLTÓRIA" : "RESILIÊNCIA, ENVOLTÓRIA E MOFO",
    [...soTitulo(diretrizes.resiliencia), ...(mofoNaEsquerda ? [] : [itemMofo])],
    M + colW + 3,
    GOLD,
    "Fontes: Min. da Saúde (2025) e prática de projeto. A NBR define só a zona.",
  );

  // Rodapé comercial / institucional Vector-X
  const fy = H - 29;
  doc.setFillColor(...CARD_BG);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(M, fy, CW, 19, 2.5, 2.5, "FD");

  doc.setTextColor(...GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    pdfSafe(
      `O clima da cidade não mostra o sol do seu lote. Precisa do Estudo Solar 3D em ${m.nome}?`,
    ),
    M + 4,
    fy + 6,
  );

  doc.setTextColor(...SOFT);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    pdfSafe(
      "Analisamos a fachada exata, sombra de prédios vizinhos via satélite 3D/DSM e especificação de brises e vidros.",
    ),
    M + 4,
    fy + 10.8,
  );

  doc.setTextColor(...DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(
    pdfSafe(
      `WhatsApp: ${CONTACT_WHATSAPP_DISPLAY}   |   ${CONTACT_EMAIL}   |   vector.ecomindsx.com.br/clima/${m.slug}`,
    ),
    M + 4,
    fy + 15.8,
  );

  // O que esta ficha é (e não é): material informativo, não laudo.
  doc.setTextColor(...SOFT);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(6.5);
  doc.text(
    pdfSafe(
      `Ficha informativa para estudo preliminar. ${
        est.normal9120
          ? `Dados mensais da Normal Climatológica INMET 1991-2020 e, no que ela não cobre, ${
              !est.normal9120.chuva && est.chuvaGrade
                ? "da grade BR-DWGD 1991-2020 (chuva, estimativa) e "
                : ""
            }de estação automática INMET 2021-2025 (até 5 anos por mês).`
          : est.chuvaGrade
            ? "Chuva: média 1991-2020 da grade BR-DWGD (estimativa). Demais dados: INMET 2021-2025 (até 5 anos por mês; não é normal de 30 anos)."
            : "Dados medidos pelo INMET em 2021-2025 (até 5 anos por mês; não é normal climatológica de 30 anos)."
      } Não substitui a avaliação de desempenho da NBR 15575 nem projeto assinado por profissional habilitado.`,
    ),
    W / 2,
    H - 7.3,
    { align: "center", maxWidth: CW },
  );

  doc.save(`ficha-bioclimatica-${m.slug}-ecomindsx.pdf`);
}

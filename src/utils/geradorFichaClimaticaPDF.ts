import { jsPDF } from "jspdf";
import {
  calcularCaptacaoChuva,
  calcularRiscoCondensacao,
  obterDiretrizesDaZona,
  obterEstacaoDoMunicipio,
  obterZonaDoMunicipio,
  type MunicipioClima,
} from "@/lib/climaBrasil";
import {
  CONTACT_EMAIL,
  CONTACT_WHATSAPP_DISPLAY,
} from "@/components/FloatingContact";

/** Normaliza símbolos que fontes padrão PDF (Helvetica) não renderizam nativamente */
function pdfSafe(texto: string): string {
  return (texto || "")
    .replace(/[—–−]/g, "-")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≈/g, "~")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/·/g, "|")
    .replace(/[^\u0000-\u00ff]/g, "");
}

function fmtNum(n: number | null | undefined, dec = 1): string {
  if (n == null || !Number.isFinite(n)) return "-";
  return n.toFixed(dec).replace(".", ",");
}

/**
 * Gera uma Ficha Bioclimática editorial de 1 página A4 em vetor (alta nitidez para impressão e projetos)
 * para qualquer um dos 5.570 municípios brasileiros.
 */
export function gerarFichaClimaticaPDF(m: MunicipioClima): void {
  const zona = obterZonaDoMunicipio(m);
  const est = obterEstacaoDoMunicipio(m);
  const diretrizes = obterDiretrizesDaZona(m.zonaNumero);
  const cond = calcularRiscoCondensacao(est);
  const chuva = calcularCaptacaoChuva(est, 120);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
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
  doc.text("VECTOR-X BY ECOMINDSX  |  FICHA BIOCLIMATICA MUNICIPAL", M, 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const dataHoje = new Date().toLocaleDateString("pt-BR");
  doc.text(pdfSafe(`ABNT NBR 15220-3:2024 | INMET 2021-2025 | Emitido em ${dataHoje}`), M, 15.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(pdfSafe(`${m.nome} (${m.uf})`), M, 26);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const subHeader = `Zona Bioclimatica ${m.zonaCodigo}${zona?.nome ? ` - ${zona.nome}` : ""}  |  Estacao INMET ${est.nome} (${est.codigoWmo}, ${m.distanciaEstacaoKm < 1 ? "local" : `${Math.round(m.distanciaEstacaoKm)} km`})`;
  doc.text(pdfSafe(subHeader), M, 32);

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
  if (zona?.resumo_climatico) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    const resumoLinhas = doc.splitTextToSize(pdfSafe(zona.resumo_climatico), CW - 8);
    const boxH = Math.max(13, resumoLinhas.length * 4.2 + 6);
    doc.roundedRect(M, y, CW, boxH, 2.5, 2.5, "FD");
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(resumoLinhas, M + 4, y + 5.5);
    y += boxH + 4;
  }

  // 4 KPIs principais
  const gap = 3;
  const cardW = (CW - gap * 3) / 4;
  const cardH = 22;
  const kpis = [
    {
      label: "TEMP. MEDIA ANUAL",
      val: `${fmtNum(m.tempMediaAnual)} C`,
      sub: `Amplitude: ${m.amplitudeTermicaC != null ? `${fmtNum(m.amplitudeTermicaC)} C` : "-"}`,
      color: TERRA_HOT,
    },
    {
      label: "PROJETO (INV x VER)",
      val:
        zona?.temp_projeto_inverno_c != null && zona?.temp_projeto_verao_c != null
          ? `${zona.temp_projeto_inverno_c} / ${zona.temp_projeto_verao_c} C`
          : `${Math.round(cond.mesMaisFrio.tempMin)} / ${Math.round(Math.max(...est.meses.map((x) => x.tempMax)))} C`,
      sub: `Umidade media: ${m.umidadeMediaAnual != null ? `${Math.round(m.umidadeMediaAnual)}% UR` : "-"}`,
      color: GREEN,
    },
    {
      label: "CHUVA & CISTERNA",
      val: `${est.chuvaAnualMm.toLocaleString("pt-BR")} mm`,
      sub: `120 m2: ${(chuva.litrosAno / 1000).toFixed(0)} mil L/ano`,
      color: BLUE_RAIN,
    },
    {
      label: "RISCO MOFO (ISO 13788)",
      val: cond.nivel.toUpperCase(),
      sub: `${cond.mesesRiscoMofo}/12 meses <= 18,2 C`,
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
  doc.setFontSize(9.5);
  doc.text(
    pdfSafe(`Climograma Mensal Real (INMET ${est.nome} - ${est.codigoWmo})`),
    M + 4,
    y + 6.5,
  );

  // Legenda do gráfico
  doc.setFillColor(186, 211, 224);
  doc.rect(W - M - 76, y + 4, 3.5, 3, "F");
  doc.setTextColor(...SOFT);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text("Chuva (mm)", W - M - 71, y + 6.5);

  doc.setDrawColor(...TERRA_HOT);
  doc.setLineWidth(0.8);
  doc.line(W - M - 48, y + 5.5, W - M - 43, y + 5.5);
  doc.text("Temp. Max", W - M - 41.5, y + 6.5);

  doc.setDrawColor(...BLUE_RAIN);
  doc.line(W - M - 21, y + 5.5, W - M - 16, y + 5.5);
  doc.text("Temp. Min", W - M - 14.5, y + 6.5);

  // Área interna do gráfico
  const gx = M + 12;
  const gy = y + 12;
  const gw = CW - 22;
  const gh = 34;

  const maxChuva = Math.max(150, ...est.meses.map((x) => x.chuvaMm));
  const maxTemp = Math.max(36, Math.ceil(Math.max(...est.meses.map((x) => x.tempMax)) + 3));
  const minTemp = Math.min(4, Math.floor(Math.min(...est.meses.map((x) => x.tempMin)) - 3));
  const tempSpan = Math.max(10, maxTemp - minTemp);

  // Linhas de grade horizontais
  doc.setDrawColor(232, 236, 233);
  doc.setLineWidth(0.2);
  for (let i = 0; i <= 3; i++) {
    const ly = gy + (gh * i) / 3;
    doc.line(gx, ly, gx + gw, ly);
    const tVal = Math.round(maxTemp - (tempSpan * i) / 3);
    doc.setTextColor(...SOFT);
    doc.setFontSize(6.5);
    doc.text(`${tVal}C`, gx - 2, ly + 1.5, { align: "right" });
  }

  const stepX = gw / 12;
  // Barras de chuva
  est.meses.forEach((mes, i) => {
    const bh = (mes.chuvaMm / maxChuva) * gh;
    const bx = gx + i * stepX + stepX * 0.22;
    const bw = stepX * 0.56;
    doc.setFillColor(186, 211, 224);
    doc.rect(bx, gy + gh - bh, bw, bh, "F");

    // Rótulo do mês + valores compactos abaixo
    const cx = gx + i * stepX + stepX / 2;
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text(mes.mesCurto, cx, gy + gh + 4.5, { align: "center" });

    doc.setTextColor(...SOFT);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.8);
    doc.text(`${Math.round(mes.chuvaMm)}mm`, cx, gy + gh + 8.2, { align: "center" });
    doc.text(`${Math.round(mes.tempMin)}/${Math.round(mes.tempMax)}C`, cx, gy + gh + 11.4, {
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

  // Desafios Sazonais (Verão x Inverno)
  if (zona?.desafio_verao || zona?.desafio_inverno) {
    const halfW = (CW - 3) / 2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    // Use uma largura interna conservadora para preservar a margem mesmo
    // quando o PDF for renderizado com pequenas diferenças de fonte.
    const desafioTextW = halfW - 14;
    const vText = doc.splitTextToSize(pdfSafe(zona?.desafio_verao || "-"), desafioTextW);
    const iText = doc.splitTextToSize(pdfSafe(zona?.desafio_inverno || "-"), desafioTextW);
    const sBoxH = Math.max(vText.length, iText.length) * 3.8 + 10;

    // Verão
    doc.setFillColor(251, 247, 238);
    doc.setDrawColor(227, 210, 174);
    doc.roundedRect(M, y, halfW, sBoxH, 2.5, 2.5, "FD");
    doc.setTextColor(122, 84, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("DESAFIO DE VERAO", M + 3.5, y + 5.5);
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

  // Diretrizes Oficiais ABNT NBR 15220-3:2024 (2 colunas)
  const footerReserve = 30;
  const maxDirY = H - footerReserve - 4;
  const dirBoxH = Math.max(40, maxDirY - y);
  const colW = (CW - 3) / 2;

  const renderDirColumn = (
    titulo: string,
    itens: Array<{ diretriz: string; detalhamento: string | null }>,
    x0: number,
    bulletColor: [number, number, number],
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

    for (const item of itens) {
      if (cy > limitY - 4) break;
      const texto = item.detalhamento
        ? `${item.diretriz}: ${item.detalhamento}`
        : item.diretriz;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.4);
      const lines = doc.splitTextToSize(pdfSafe(texto), colW - 10);
      const needed = lines.length * 3.5 + 2.2;
      if (cy + needed > limitY) break;

      doc.setFillColor(...bulletColor);
      doc.circle(x0 + 5, cy - 1.1, 0.8, "F");

      doc.setTextColor(...DARK);
      doc.text(lines, x0 + 7.5, cy);
      cy += needed;
    }
  };

  renderDirColumn(
    `CONFORTO TERMICO PASSIVO (ZONA ${m.zonaCodigo})`,
    diretrizes.conforto,
    M,
    GREEN,
  );
  renderDirColumn(
    "RESILIENCIA, ENVOLTORIA E MOFO",
    [
      ...diretrizes.resiliencia,
      {
        diretriz: `Condensacao e mofo (${cond.nivel})`,
        detalhamento: cond.resumo,
      },
    ],
    M + colW + 3,
    GOLD,
  );

  // Rodapé comercial / institucional Vector-X
  const fy = H - 25;
  doc.setFillColor(...CARD_BG);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(M, fy, CW, 19, 2.5, 2.5, "FD");

  doc.setTextColor(...GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    pdfSafe(`Clima da cidade != Sol real do lote. Precisa do Estudo Solar 3D em ${m.nome}?`),
    M + 4,
    fy + 6,
  );

  doc.setTextColor(...SOFT);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    pdfSafe(
      "Analisamos a fachada exata, sombra de predios vizinhos via satelite 3D/DSM e especificacao de brises e vidros.",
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

  doc.save(`ficha-bioclimatica-${m.slug}-ecomindsx.pdf`);
}

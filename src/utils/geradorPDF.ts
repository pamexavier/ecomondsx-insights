import type { RefObject } from "react";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { toast } from "sonner";

// Mantém pesquisa e cópia de texto sem alterar a composição visual rasterizada.
function adicionarCamadaTextoPesquisavel(pdf: jsPDF, pagina: HTMLElement) {
  const limites = pagina.getBoundingClientRect();
  if (limites.width <= 0 || limites.height <= 0) return;

  const escalaX = 210 / limites.width;
  const escalaY = 297 / limites.height;
  const walker = document.createTreeWalker(pagina, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let atual: Node | null;

  while ((atual = walker.nextNode())) {
    const texto = atual as Text;
    const elemento = texto.parentElement;
    const conteudo = texto.nodeValue ?? "";
    if (
      !elemento ||
      !conteudo.trim() ||
      elemento.closest("script, style, [aria-hidden='true']")
    ) {
      continue;
    }

    const estilo = window.getComputedStyle(elemento);
    if (
      estilo.display === "none" ||
      estilo.visibility === "hidden" ||
      Number(estilo.opacity) === 0
    ) {
      continue;
    }

    const tamanhoFonte = Number.parseFloat(estilo.fontSize) || 10;
    const pesoFonte = Number.parseInt(estilo.fontWeight, 10);
    const negrito = estilo.fontWeight === "bold" || pesoFonte >= 600;
    const italico = estilo.fontStyle === "italic";
    const varianteFonte = negrito
      ? italico
        ? "bolditalic"
        : "bold"
      : italico
        ? "italic"
        : "normal";

    for (const correspondencia of conteudo.matchAll(/\S+/gu)) {
      const palavra = correspondencia[0].replace(/[^\u0000-\u00ff]/g, "");
      const inicio = correspondencia.index;
      if (!palavra || inicio == null) continue;

      range.setStart(texto, inicio);
      range.setEnd(texto, inicio + correspondencia[0].length);
      const retangulo = range.getBoundingClientRect();
      if (retangulo.width <= 0 || retangulo.height <= 0) continue;

      const x = (retangulo.left - limites.left) * escalaX;
      const y =
        (retangulo.top - limites.top + tamanhoFonte * 0.82) * escalaY;
      if (x < 0 || y < 0 || x > 210 || y > 297) continue;

      pdf.setFont("helvetica", varianteFonte);
      pdf.setFontSize(tamanhoFonte * 0.75);
      pdf.text(palavra, x, y, { renderingMode: "invisible" });
    }
  }
}

export const gerarPDFPaginado = async (
  containerRef: RefObject<HTMLDivElement | null>,
  nomeArquivo: string,
) => {
  if (!containerRef.current) return;
  const toastId = toast.loading(
    "Renderizando laudo executivo em alta resolução (A4)...",
  );

  try {
    if ("fonts" in document) {
      await (document as Document & { fonts: FontFaceSet }).fonts.ready;
    }

    const paginas =
      containerRef.current.querySelectorAll<HTMLElement>(".pdf-page");
    if (paginas.length === 0) {
      throw new Error("Nenhuma página formatada (.pdf-page) encontrada.");
    }

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    pdf.setProperties({
      title: nomeArquivo.replace(/_/g, " "),
      subject: "Laudo de viabilidade bioclimática",
      author: "Vector-X",
      creator: "Vector-X · Diagnóstico Bioclimático",
    });

    for (let i = 0; i < paginas.length; i += 1) {
      const pagina = paginas[i];
      const larguraReal = Math.round(pagina.getBoundingClientRect().width) || 794;
      const alturaReal = Math.round(larguraReal * (297 / 210));

      const dataUrl = await toPng(pagina, {
        quality: 1,
        pixelRatio: 2.5,
        cacheBust: true,
        backgroundColor: "#ffffff",
        width: larguraReal,
        height: alturaReal,
        style: {
          width: `${larguraReal}px`,
          height: `${alturaReal}px`,
          margin: "0",
          borderRadius: "0px",
          boxShadow: "none",
          border: "none",
        },
      });

      if (i > 0) pdf.addPage();
      pdf.addImage(dataUrl, "PNG", 0, 0, 210, 297, undefined, "FAST");
      adicionarCamadaTextoPesquisavel(pdf, pagina);
    }

    pdf.save(`${nomeArquivo}.pdf`);
    toast.success("Laudo técnico exportado com sucesso!", { id: toastId });
  } catch (error) {
    console.error("Erro ao gerar PDF:", error);
    toast.error("Erro ao gerar PDF paginado.", { id: toastId });
  }
};

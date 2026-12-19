import type { RefObject } from "react";
import { toJpeg } from "html-to-image";
import { jsPDF } from "jspdf";
import { toast } from "sonner";
import { cssFontesPDF } from "@/utils/fontesPDF";

function normalizarTextoPesquisavel(valor: string): string {
  return valor
    .replace(/₂/g, "2")
    .replace(/₃/g, "3")
    .replace(/[—–−]/g, "-")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≈/g, "~")
    .replace(/θ/g, "theta")
    .replace(/Δ/g, "Delta")
    .replace(/[•●■✓✕◐]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\u0000-\u00ff]/g, "");
}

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
    const tamanhoFontePt = Math.max(4, tamanhoFonte * escalaY * 2.83464567);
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
      const palavra = normalizarTextoPesquisavel(correspondencia[0]);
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
      pdf.setFontSize(tamanhoFontePt);
      // Ajusta à largura real da palavra, para a busca e a cópia não grudarem as palavras
      const larguraPdf = pdf.getTextWidth(palavra);
      pdf.text(palavra, x, y, {
        renderingMode: "invisible",
        horizontalScale: larguraPdf > 0 ? (retangulo.width * escalaX) / larguraPdf : 1,
      });
    }
  }
}

class PaginaIndisponivelError extends Error {}

// Página fora do documento perde todo o CSS: sairia crua e sem texto no PDF.
function garantirPaginaVisivel(pagina: HTMLElement, numero: number) {
  const { width, height } = pagina.getBoundingClientRect();
  if (!pagina.isConnected || width <= 0 || height <= 0) {
    throw new PaginaIndisponivelError(
      `A página ${numero} saiu da tela durante a geração.`,
    );
  }
}

/** Gera e baixa o PDF. Retorna false (sem baixar nada) se alguma página falhar. */
export const gerarPDFPaginado = async (
  containerRef: RefObject<HTMLDivElement | null>,
  nomeArquivo: string,
): Promise<boolean> => {
  if (!containerRef.current) {
    toast.error("O relatório ainda não está pronto. Tente novamente.");
    return false;
  }
  const toastId = toast.loading(
    "Preparando relatório executivo em alta resolução (A4)...",
  );

  try {
    if ("fonts" in document) {
      await (document as Document & { fonts: FontFaceSet }).fonts.ready;
    }

    // Garante que todas as imagens (inclusive base64/logo) estejam decodificadas antes de rasterizar
    const imgs = Array.from(containerRef.current.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? typeof img.decode === "function"
            ? img.decode().catch(() => {})
            : Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
              window.setTimeout(resolve, 1500);
            }),
      ),
    );
    await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));

    const paginas =
      containerRef.current.querySelectorAll<HTMLElement>(".pdf-page");
    if (paginas.length === 0) {
      throw new Error("Nenhuma página formatada (.pdf-page) encontrada.");
    }

    const total = paginas.length;
    const tituloLimpo = nomeArquivo.replace(/[_-]+/g, " ").trim();

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    pdf.setProperties({
      title: tituloLimpo || "Relatório Técnico Bioclimático · Vector-X",
      subject: "Relatório de viabilidade bioclimática e insolação (A4)",
      author: "Vector-X · EcomindsX",
      creator: "Vector-X · Diagnóstico Bioclimático",
      keywords: "bioclimatico, NBR 15220, carta solar, DSM, Vector-X, EcomindsX",
    });

    const fontEmbedCSS = await cssFontesPDF();
    // A biblioteca arredonda "font-size" para baixo e desloca as quebras de linha; em maiúsculas
    // o navegador aceita a propriedade e o valor exato é mantido. Variáveis CSS são dispensáveis.
    const includeStyleProperties = [...getComputedStyle(containerRef.current)]
      .filter((p) => !p.startsWith("--"))
      .map((p) => (p === "font-size" ? "FONT-SIZE" : p));

    for (let i = 0; i < total; i += 1) {
      toast.loading(
        `Renderizando página ${i + 1} de ${total} em alta definição (A4)...`,
        { id: toastId },
      );

      // Dois frames de respiro para o navegador estabilizar layout/pintura entre páginas
      await new Promise((r) =>
        window.requestAnimationFrame(() => window.requestAnimationFrame(r)),
      );

      const pagina = paginas[i];
      garantirPaginaVisivel(pagina, i + 1);
      const rect = pagina.getBoundingClientRect();
      const larguraReal = Math.max(720, Math.round(rect.width) || 794);
      const alturaReal = Math.round(larguraReal * (297 / 210));

      const dataUrl = await toJpeg(pagina, {
        quality: 0.95,
        pixelRatio: 2,
        cacheBust: false,
        fontEmbedCSS,
        includeStyleProperties,
        skipAutoScale: true,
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
          transform: "none",
        },
      });

      garantirPaginaVisivel(pagina, i + 1);
      if (i > 0) pdf.addPage("a4", "portrait");
      // JPEG entra direto no PDF; PNG obrigava o jsPDF a decodificar cada página (~2 s)
      pdf.addImage(dataUrl, "JPEG", 0, 0, 210, 297, `page-${i + 1}`, "FAST");
      adicionarCamadaTextoPesquisavel(pdf, pagina);
    }

    toast.loading("Finalizando arquivo PDF pesquisável...", { id: toastId });
    pdf.save(`${nomeArquivo}.pdf`);
    toast.success(
      `Relatório executivo (${total} páginas A4) exportado com sucesso!`,
      { id: toastId },
    );
    return true;
  } catch (error) {
    console.error("Erro ao gerar PDF:", error);
    toast.error(
      error instanceof PaginaIndisponivelError
        ? "A geração foi interrompida e nenhum arquivo foi baixado. Tente de novo sem sair do relatório."
        : "Erro ao gerar PDF paginado. Tente novamente.",
      { id: toastId },
    );
    return false;
  }
};

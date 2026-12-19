import jakarta from "@/assets/fontes/plus-jakarta-sans-normal-latin.woff2?url";
import jetbrains from "@/assets/fontes/jetbrains-mono-normal-latin.woff2?url";
import newsreader from "@/assets/fontes/newsreader-normal-latin.woff2?url";
import newsreaderItalico from "@/assets/fontes/newsreader-italic-latin.woff2?url";

// Cópias locais (licença SIL OFL) das fontes do site. Buscar no Google na hora de gerar
// fazia o PDF sair com outra fonte quando um dos arquivos falhava.
const FONTES: [familia: string, estilo: string, pesos: string, url: string][] = [
  ["Plus Jakarta Sans", "normal", "400 700", jakarta],
  ["Newsreader", "normal", "400 600", newsreader],
  ["Newsreader", "italic", "400", newsreaderItalico],
  ["JetBrains Mono", "normal", "400 600", jetbrains],
];

const paraDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });

let cache: string | null = null;

/** CSS com as fontes embutidas, para a captura das páginas do PDF. */
export async function cssFontesPDF(): Promise<string> {
  if (cache) return cache;
  const regras = await Promise.all(
    FONTES.map(async ([familia, estilo, pesos, url]) => {
      const resposta = await fetch(url);
      if (!resposta.ok) throw new Error(`Fonte ${familia} indisponível (${resposta.status}).`);
      const dados = await paraDataUrl(await resposta.blob());
      return `@font-face{font-family:"${familia}";font-style:${estilo};font-weight:${pesos};src:url(${dados}) format("woff2")}`;
    }),
  );
  cache = regras.join("\n");
  return cache;
}

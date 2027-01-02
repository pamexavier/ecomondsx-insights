/** As `tamanho` mais novas entre várias fontes. */
export function maisRecentes<T extends { atualizado_em: string }>(
  fontes: T[][],
  tamanho: number,
): T[] {
  return fontes
    .flat()
    .sort((x, y) => new Date(y.atualizado_em).getTime() - new Date(x.atualizado_em).getTime())
    .slice(0, tamanho);
}

const PREFIXO_CACHE = "vectorx-noticias:";

/** Guarda a resposta na aba do navegador por alguns minutos, para não repetir o pedido ao banco. */
export async function comCache<T>(
  chave: string,
  minutos: number,
  consultar: () => Promise<T>,
  agora = Date.now(),
): Promise<T> {
  const id = PREFIXO_CACHE + chave;
  try {
    const salvo = JSON.parse(sessionStorage.getItem(id) ?? "null") as { ate: number; valor: T } | null;
    if (salvo && salvo.ate > agora) return salvo.valor;
  } catch {
    // Sem armazenamento no navegador: consulta normalmente.
  }
  const valor = await consultar();
  try {
    sessionStorage.setItem(id, JSON.stringify({ ate: agora + minutos * 60_000, valor }));
  } catch {
    // Armazenamento cheio ou bloqueado: segue sem guardar.
  }
  return valor;
}

/** Tira da busca os sinais que têm significado no filtro do banco. Com menos de 3 letras, não consulta. */
export function termoDeBusca(texto: string): string {
  const limpo = texto
    .replace(/[,()%_*\\"':.]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return limpo.length >= 3 ? limpo : "";
}

/** Parte do acervo foi avaliada de 0 a 10 e parte de 0 a 100; na tela, tudo sai de 0 a 100. */
export function notaDe0a100(nota: number | string | null | undefined): number {
  const valor = Number(nota ?? 0);
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  return Math.round(Math.min(100, valor <= 10 ? valor * 10 : valor));
}

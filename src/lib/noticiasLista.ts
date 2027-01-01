/** Página `pagina` da lista que junta duas fontes, da mais nova para a mais antiga. */
export function paginaCombinada<T extends { atualizado_em: string }>(
  a: T[],
  b: T[],
  pagina: number,
  tamanho: number,
): T[] {
  return [...a, ...b]
    .sort((x, y) => new Date(y.atualizado_em).getTime() - new Date(x.atualizado_em).getTime())
    .slice(pagina * tamanho, (pagina + 1) * tamanho);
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

export const digits = (s: string) => s.replace(/\D/g, '')

/** Quebra a busca em palavras sem acento; telefone digitado com pontuacao vira so numeros. */
export function searchTerms(search: string): string[] {
  const text = search.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  if (!text) return []
  if (/^[\d\s()+.-]+$/.test(text) && digits(text)) return [digits(text)]
  return text.split(/\s+/)
}

import { digits, searchTerms } from './text'
import type { CustomerFilter, OrderFilter } from './types'

/** Coluna e expressao regular que ela precisa conter. Vale igual no Postgres e no JavaScript. */
export type Pattern = [column: string, regex: string]

const ACCENTS: Record<string, string> = { a: 'aáàâã', e: 'eéèê', i: 'iíì', o: 'oóòôõ', u: 'uúùü', c: 'cç', n: 'nñ' }
const loose = (term: string) =>
  [...term].map((c) => (ACCENTS[c] ? `[${ACCENTS[c]}]` : /[a-z0-9]/.test(c) ? c : `\\${c}`)).join('')

// A etiqueta traz a cor em ingles; a pessoa procura em portugues.
const COLORS = [
  ['preto', 'preta', 'black', 'midnight', 'graphite'], ['branco', 'branca', 'white', 'starlight'],
  ['azul', 'blue'], ['verde', 'green'], ['laranja', 'orange'], ['roxo', 'roxa', 'purple'], ['rosa', 'pink'],
  ['vermelho', 'vermelha', 'red'], ['amarelo', 'amarela', 'yellow'], ['cinza', 'gray', 'grey'],
  ['prata', 'prateado', 'prateada', 'silver'], ['dourado', 'dourada', 'gold'], ['titanio', 'titanium'],
]
function color(term: string) {
  const names = COLORS.find((group) => group.includes(term))
  return names ? `(^|[^a-z])(${names.map(loose).join('|')})([^a-z]|$)` : loose(term)
}

const words = (column: string, text = '', regex = loose): Pattern[] =>
  searchTerms(text).map((term) => [column, regex(term)])

export const orderPatterns = (f: OrderFilter): Pattern[] => [
  ...words('customer_name', f.customer), ...words('model', f.model), ...words('serial', f.serial),
  ...words('entry_condition', f.color, color), ...words('defect', f.defect),
]
export const customerPatterns = (f: CustomerFilter): Pattern[] => [
  ...words('name', f.name), ...(digits(f.phone ?? '') ? [['phone', digits(f.phone!)] as Pattern] : []),
]

/** Dias escolhidos na tela viram instantes no fuso de quem usa; "ate" inclui o dia inteiro. */
export function period({ from, to }: { from?: string; to?: string }) {
  const end = to ? new Date(`${to}T00:00`) : null
  end?.setDate(end.getDate() + 1)
  return { start: from ? new Date(`${from}T00:00`).toISOString() : null, end: end?.toISOString() ?? null }
}

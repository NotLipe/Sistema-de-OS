/** "1.234,56", "R$ 50" ou "50.5" em centavos; null se nao for um valor maior que zero. */
export function parseMoney(text: string): number | null {
  let t = text.replace(/R\$|\s/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replaceAll('.', '')
  t = t.replace(',', '.')
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) return null
  const [reais, cents = ''] = t.split('.')
  return Number(reais) * 100 + Number(cents.padEnd(2, '0')) || null
}

export const formatMoney = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

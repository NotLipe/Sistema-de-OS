/** O que veio do leitor: etiqueta com relatorio (QR), IMEI / nº de serie (barras) ou nada util. */
export type Scan = { label: string } | { serial: string } | null
export interface LabelInfo { model: string; serial: string; details: string }

// So o codigo do relatorio importa: leitor com teclado em outro idioma troca ":", "/" e "?" do link.
// O QR traz "ice118-Q-..."; o endereco final do relatorio, "1125-Q-...".
const LABEL = /((?:ice)?\d{1,8})-Q-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/i

export function labelId(text: string): string | null {
  const m = text.match(LABEL)
  return m && `${m[1].toLowerCase()}-Q-${m[2].toLowerCase()}`
}

/** Digito verificador do IMEI: evita aceitar outro codigo da etiqueta por engano. */
export function isImei(text: string): boolean {
  if (!/^\d{15}$/.test(text)) return false
  const sum = [...text].reduce((total, c, i) => {
    const n = Number(c) * (i % 2 ? 2 : 1)
    return total + (n > 9 ? n - 9 : n)
  }, 0)
  return sum % 10 === 0
}

export function readScan(text: string): Scan {
  const label = labelId(text)
  if (label) return { label }
  const imei = text.match(/\d+/g)?.find(isImei)
  if (imei) return { serial: imei }
  const code = text.trim().toUpperCase()
  return /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{8,14}$/.test(code) ? { serial: code } : null
}

const decode = (s: string) => s
  .replace(/&nbsp;/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim()

/** Le a pagina do relatorio ICE Q. Devolve null se nao for um relatorio reconhecido. */
export function parseReport(html: string): LabelInfo | null {
  const rows = new Map<string, string>()
  for (const [, key, value] of html.matchAll(/<div class="on_left">([^<]*)<\/div>\s*<div class="on_right[^"]*">([^<]*)<\/div>/g)) {
    if (!rows.has(decode(key))) rows.set(decode(key), decode(value))
  }
  const get = (key: string) => rows.get(key) ?? ''
  const serial = get('IMEI') || get('Serial')
  if (!get('Model') || !serial) return null

  const battery = get('Battery Health')
  const cycles = get('Battery Charge Times')
  const date = html.match(/Date:[\s\S]{0,200}?(\d{1,2})\/(\d{1,2})\/(\d{4})/) // mes/dia/ano
  const details = [
    get('Memory').replace(/^(\d+)([GT]B)$/, '$1 $2'),
    get('Color'),
    battery && `bateria ${battery}${cycles && ` (${cycles} ciclos)`}`,
  ].filter(Boolean).join(', ')
  return {
    model: get('Model').startsWith(get('Manufacturer')) ? get('Model') : `${get('Manufacturer')} ${get('Model')}`,
    serial,
    details: details && date ? `${details}. Etiqueta de ${date[2].padStart(2, '0')}/${date[1].padStart(2, '0')}/${date[3]}` : details,
  }
}

export async function fetchLabel(id: string): Promise<LabelInfo> {
  const res = await fetch(`/api/etiqueta?id=${id}`).catch(() => null)
  if (res?.status === 404) throw new Error('Etiqueta não encontrada. Preencha os dados à mão.')
  if (!res?.ok || !res.headers.get('content-type')?.includes('json')) {
    throw new Error('Não foi possível consultar a etiqueta agora. Tente de novo ou preencha à mão.')
  }
  return res.json()
}

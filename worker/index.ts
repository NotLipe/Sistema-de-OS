import { labelId, parseReport } from '../src/label'

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/**
 * O site da etiqueta nao deixa outro site ler a pagina direto do navegador, entao o servidor le.
 * So aceita o codigo do relatorio e so consulta este endereco: nunca um link livre.
 */
export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url)
  if (url.pathname !== '/api/etiqueta' || request.method !== 'GET') return reply({ error: 'nao encontrado' }, 404)
  const id = labelId(url.searchParams.get('id') ?? '')
  if (!id) return reply({ error: 'codigo invalido' }, 400)
  try {
    // O codigo do QR passa por /cc, que redireciona para o relatorio.
    const page = id.startsWith('ice') ? 'cc' : ''
    const res = await fetch(`https://ice.services/${page}?t=${id}&l=1`, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return reply({ error: 'consulta falhou' }, 502)
    const html = await res.text()
    if (html.includes('Transaction ID not found')) return reply({ error: 'etiqueta nao encontrada' }, 404)
    const info = parseReport(html)
    return info ? reply(info) : reply({ error: 'relatorio mudou de formato' }, 502)
  } catch {
    return reply({ error: 'consulta falhou' }, 502)
  }
}

export default { fetch: handle }

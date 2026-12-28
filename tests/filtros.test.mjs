import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { registerHooks } from 'node:module'

// O codigo do site importa sem extensao; o Node precisa dela.
registerHooks({ resolve: (name, ctx, next) => next(/^\.\/\w+$/.test(name) ? `${name}.ts` : name, ctx) })
const { orderPatterns, customerPatterns, period } = await import('../src/data/filters.ts')

const row = { customer_name: 'José Ávila', model: 'Apple iPhone 17 Pro', serial: '490154203237518',
  entry_condition: '256 GB, Cosmic Orange, câmera riscada (redondo)', defect: 'Não liga. Conexão 50% ruim' }
const cases = [
  [{ customer: 'jose avila' }, true], [{ customer: 'JOSÉ' }, true], [{ customer: 'maria' }, false],
  [{ model: 'pro iphone' }, true], [{ model: 'iphone 12' }, false], [{ serial: '3237518' }, true],
  [{ color: 'laranja' }, true], [{ color: 'orange' }, true], [{ color: 'camera' }, true], [{ color: 'vermelho' }, false], [{ color: 'preto' }, false],
  [{ defect: 'nao liga' }, true], [{ defect: 'conexao 50%' }, true], [{ defect: 'nao', color: 'azul' }, false],
  [{ defect: '.*' }, false], [{ defect: 'liga (' }, false], [{ defect: '\\' }, false], [{}, true],
]

test('filtros da OS dao o mesmo resultado no Postgres e no navegador', async () => {
  const db = new PGlite()
  for (const [filter, expected] of cases) {
    const patterns = orderPatterns(filter)
    const js = patterns.every(([c, r]) => new RegExp(r, 'i').test(row[c]))
    let pg = true
    for (const [c, r] of patterns) pg &&= (await db.query('select $1::text ~* $2::text as ok', [row[c], r])).rows[0].ok
    assert.deepEqual([js, pg], [expected, expected], JSON.stringify(filter))
  }
})

test('telefone com pontuacao e periodo incluindo o ultimo dia', () => {
  assert.deepEqual(customerPatterns({ phone: '(11) 9999' }), [['phone', '119999']])
  assert.deepEqual(customerPatterns({ phone: '()' }), [])
  const { start, end } = period({ from: '2026-12-31', to: '2026-12-31' })
  assert.equal(new Date(end) - new Date(start), 24 * 3600 * 1000)
  assert.deepEqual(period({}), { start: null, end: null })
})

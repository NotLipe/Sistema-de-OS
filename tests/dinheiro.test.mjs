import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseMoney } from '../src/data/money.ts'

test('le valores do jeito brasileiro', () => {
  const cases = { '50': 5000, '50,5': 5050, '50,05': 5005, '1.234,56': 123456, '1.500': 150000, '1500': 150000, 'R$ 19,90': 1990, '19.90': 1990, '0,01': 1 }
  for (const [text, cents] of Object.entries(cases)) assert.equal(parseMoney(text), cents, text)
})
test('recusa o que nao e valor', () => {
  for (const text of ['', '0', '0,00', '-10', 'abc', '1,234', '1,2,3', '12.34.56']) assert.equal(parseMoney(text), null, text)
})

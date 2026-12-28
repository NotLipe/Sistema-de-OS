import { test } from 'node:test'
import assert from 'node:assert/strict'
import { labelId, parseReport, readScan } from '../src/label.ts'

const ID = '1125-Q-00000000-1111-4222-8333-444444444444'

test('leitor: QR, barras e codigo que nao serve', () => {
  assert.deepEqual(readScan(`https://ice.services/?t=${ID}`), { label: ID })
  assert.deepEqual(readScan(`httpsÇ;;ice.services;:t=${ID.toUpperCase()}`), { label: ID }, 'teclado em outro idioma')
  const QR = ID.replace('1125', 'ice118')
  assert.deepEqual(readScan(`https://ice.services/cc?t=${QR}`), { label: QR }, 'link que esta no QR de verdade')
  assert.deepEqual(readScan(`HTTPS://ICE.SERVICES/CC?T=${QR.toUpperCase()}`), { label: QR })
  assert.deepEqual(readScan('490154203237518\n'), { serial: '490154203237518' })
  assert.deepEqual(readScan('g0aaa1bbbb'), { serial: 'G0AAA1BBBB' })
  for (const text of ['', '2294495', '490154203237519', 'https://exemplo.com/a1', 'telefone']) assert.equal(readScan(text), null, text)
  assert.equal(labelId('1125-Q-123'), null)
})

test('relatorio vira modelo, IMEI e detalhes', () => {
  const row = (k, v) => `<div class="on_left">${k}</div>\n <div class="on_right color_pass">${v}</div>`
  const html = [row('Manufacturer', 'Apple'), row('Model', 'iPhone 12'), row('Memory', '128GB'), row('Color', 'Black &amp; White'),
    row('IMEI', '490154203237518'), row('Serial', 'G0AAA1BBBB'), row('Battery Health', '90%'), row('Battery Charge Times', '100')].join('') + '<b>Date:</b> 12/1/2026'
  assert.deepEqual(parseReport(html), { model: 'Apple iPhone 12', serial: '490154203237518', details: '128 GB, Black & White, bateria 90% (100 ciclos). Etiqueta de 01/12/2026' })
  assert.equal(parseReport('<html>outra pagina</html>'), null)
})

// Roda a migration num Postgres local (PGlite), imitando os papeis do Supabase.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const CREATE = 'select public.create_order($1,$2,$3,$4,$5,$6,$7,$8,$9) as id'

async function as(role, email, fn) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ email })])
    await tx.exec(`set local role ${role}`)
    return fn(tx)
  })
}
const allowed = (fn) => as('authenticated', 'Loja@Exemplo.com', fn)

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  const dir = new URL('../supabase/migrations/', import.meta.url)
  for (const file of (await readdir(dir)).sort()) await db.exec(await readFile(new URL(file, dir), 'utf8'))
  await db.exec(`insert into public.allowed_emails (email) values ('loja@exemplo.com')`)
})

test('liberado cria OS e o historico acompanha o status', async () => {
  const id = await allowed(async (tx) =>
    (await tx.query(CREATE, [null, 'José Ávila', '11999990000', null, 'Moto G', '3512', 'riscado', 'não liga', ''])).rows[0].id)
  await allowed((tx) => tx.query(`update public.orders set status = 'pronto' where id = $1`, [id]))
  const rows = await allowed(async (tx) =>
    (await tx.query('select status, changed_by from public.order_status_history where order_id = $1 order by id', [id])).rows)
  assert.deepEqual(rows.map((r) => r.status), ['recebido', 'pronto'])
  assert.equal(rows[0].changed_by, 'Loja@Exemplo.com')
})

test('busca ignora acento e maiuscula', async () => {
  const rows = await allowed(async (tx) =>
    (await tx.query(`select * from public.order_list where search like '%jose avila%'`)).rows)
  assert.equal(rows.length, 1)
})

test('logado mas nao liberado nao ve nem cria nada', async () => {
  for (const t of ['customers', 'devices', 'orders', 'order_status_history', 'order_list', 'customer_list', 'status_counts']) {
    const rows = await as('authenticated', 'intruso@x.com', async (tx) => (await tx.query(`select * from public.${t}`)).rows)
    assert.equal(rows.length, 0, t)
  }
  await assert.rejects(as('authenticated', 'intruso@x.com', (tx) =>
    tx.query(CREATE, [null, 'X', '11999990000', null, 'Y', '', '', 'z', ''])), /row-level security/)
})

test('visitante sem login e bloqueado', async () => {
  for (const t of ['customers', 'orders', 'order_list', 'allowed_emails'])
    await assert.rejects(as('anon', '', (tx) => tx.query(`select * from public.${t}`)), /permission denied/)
})

test('ninguem apaga, falsifica historico ou se libera pelo app', async () => {
  await assert.rejects(allowed((tx) => tx.query('delete from public.orders')), /permission denied/)
  await assert.rejects(allowed((tx) => tx.query('delete from public.order_status_history')), /permission denied/)
  await assert.rejects(allowed((tx) => tx.query(`insert into public.allowed_emails values ('a@b.c')`)), /permission denied/)
})

test('erro no meio nao deixa cliente pela metade', async () => {
  await assert.rejects(allowed((tx) => tx.query(CREATE, [null, 'Metade', '11999990000', null, 'Y', '', '', ' ', ''])))
  const { rows } = await db.query(`select * from public.customers where name = 'Metade'`)
  assert.equal(rows.length, 0)
})

test('aparelho de outro cliente e recusado', async () => {
  const device = (await db.query('select id from public.devices limit 1')).rows[0].id
  await assert.rejects(allowed((tx) =>
    tx.query(CREATE, [null, 'Outro', '11988880000', device, null, null, '', 'tela', ''])), /não pertence/)
})

const LANCA = `insert into public.cash_entries (kind, amount_cents, entry_date, description, category, method)
  values ($1, $2, $3, 'x', 'Outros', $4)`
const resumo = (tx, from, to, method = null) =>
  tx.query('select income::int, expense::int from public.cash_summary($1, $2, $3)', [from, to, method]).then((r) => r.rows[0])

test('caixa soma por periodo e forma, e anulado sai da conta', async () => {
  await allowed(async (tx) => {
    await tx.query(LANCA, ['entrada', 10000, '2026-12-01', 'pix'])
    await tx.query(LANCA, ['entrada', 5050, '2026-12-31', 'dinheiro'])
    await tx.query(LANCA, ['saida', 3000, '2026-12-10', 'pix'])
    await tx.query(LANCA, ['entrada', 99999, '2027-01-01', 'pix'])
  })
  assert.deepEqual(await allowed((tx) => resumo(tx, '2026-12-01', '2026-12-31')), { income: 15050, expense: 3000 })
  assert.deepEqual(await allowed((tx) => resumo(tx, '2026-12-01', '2026-12-31', 'pix')), { income: 10000, expense: 3000 })
  const { rows: [entry] } = await db.query('select id, created_by from public.cash_entries where amount_cents = 5050')
  assert.equal(entry.created_by, 'Loja@Exemplo.com')
  await allowed((tx) => tx.query('select public.cancel_cash_entry($1)', [entry.id]))
  assert.deepEqual(await allowed((tx) => resumo(tx, '2026-12-01', '2026-12-31')), { income: 10000, expense: 3000 })
  await assert.rejects(allowed((tx) => tx.query('select public.cancel_cash_entry($1)', [entry.id])), /já foi anulado/)
})

test('caixa: ninguem altera, apaga ou lanca em nome de outro', async () => {
  await assert.rejects(allowed((tx) => tx.query('update public.cash_entries set amount_cents = 1')), /permission denied/)
  await assert.rejects(allowed((tx) => tx.query('delete from public.cash_entries')), /permission denied/)
  await assert.rejects(allowed((tx) => tx.query(`insert into public.cash_entries
    (kind, amount_cents, entry_date, description, category, method, created_by)
    values ('saida', 1, '2026-12-01', 'x', 'y', 'pix', 'outro@x.com')`)), /permission denied/)
  await assert.rejects(allowed((tx) => tx.query(LANCA, ['saida', 0, '2026-12-01', 'pix'])), /check constraint/)
})

test('caixa: nao liberado nao ve, nao lanca e nao anula', async () => {
  const intruso = (fn) => as('authenticated', 'intruso@x.com', fn)
  const id = (await db.query('select id from public.cash_entries where canceled_at is null limit 1')).rows[0].id
  assert.equal((await intruso((tx) => tx.query('select * from public.cash_entries'))).rows.length, 0)
  assert.deepEqual(await intruso((tx) => resumo(tx, '2020-01-01', '2030-01-01')), { income: 0, expense: 0 })
  await assert.rejects(intruso((tx) => tx.query(LANCA, ['saida', 1, '2026-12-01', 'pix'])), /row-level security/)
  await assert.rejects(intruso((tx) => tx.query('select public.cancel_cash_entry($1)', [id])), /não está liberado/)
  await assert.rejects(as('anon', '', (tx) => tx.query('select * from public.cash_entries')), /permission denied/)
  await assert.rejects(as('anon', '', (tx) => tx.query('select public.cancel_cash_entry($1)', [id])), /permission denied/)
})

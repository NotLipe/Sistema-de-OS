import { useState } from 'react'
import {
  data, formatMoney, METHODS, methodLabel, parseMoney,
  type CashEntry, type CashKind, type PaymentMethod,
} from '../data'
import { ErrorBox, Field, useAction, useLoad } from '../ui'

const PAGE = 50
const CATEGORIES: Record<CashKind, string[]> = {
  entrada: ['Serviço', 'Venda', 'Outros'],
  saida: ['Peças e materiais', 'Aluguel', 'Contas da loja', 'Salários', 'Impostos e taxas', 'Retirada', 'Outros'],
}

/** Data do relogio de quem usa, no formato do campo de data (AAAA-MM-DD). */
const isoDay = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
const showDay = (iso: string) => iso.split('-').reverse().join('/')

type Period = 'hoje' | 'mes' | 'anterior' | 'datas'
const PERIODS: [Period, string][] = [['hoje', 'Hoje'], ['mes', 'Este mês'], ['anterior', 'Mês passado'], ['datas', 'Escolher datas']]

function rangeOf(period: Period, custom: { from: string; to: string }) {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  if (period === 'hoje') return { from: isoDay(now), to: isoDay(now) }
  if (period === 'mes') return { from: isoDay(new Date(y, m, 1)), to: isoDay(new Date(y, m + 1, 0)) }
  if (period === 'anterior') return { from: isoDay(new Date(y, m - 1, 1)), to: isoDay(new Date(y, m, 0)) }
  return custom
}

export function CashFlow() {
  const [period, setPeriod] = useState<Period>('mes')
  const [custom, setCustom] = useState(() => rangeOf('mes', { from: '', to: '' }))
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const [adding, setAdding] = useState<CashKind | null>(null)
  const { from, to } = rangeOf(period, custom)
  const valid = Boolean(from && to && from <= to)

  const { value, error, reload } = useLoad(async () => {
    if (!valid) return null
    const [entries, summary] = await Promise.all([
      data.cashEntries({ from, to, method, limit: limit + 1 }), data.cashSummary({ from, to, method }),
    ])
    return { entries, summary }
  }, [from, to, method, limit])
  const shown = valid ? value : null

  return (
    <>
      <div className="title wrap">
        <h1>Fluxo de Caixa</h1>
        <span className="actions">
          <button type="button" className="primary" onClick={() => setAdding('entrada')}>+ Entrada</button>
          <button type="button" className="expense" onClick={() => setAdding('saida')}>+ Saída</button>
        </span>
      </div>

      {adding && <EntryForm key={adding} kind={adding} close={() => setAdding(null)} saved={() => { setAdding(null); reload() }} />}

      <div className="filters">
        <div className="tabs" role="group" aria-label="Período">
          {PERIODS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={period === id} onClick={() => {
              if (id === 'datas') setCustom({ from, to })
              setPeriod(id)
              setLimit(PAGE)
            }}>{label}</button>
          ))}
        </div>
        <select aria-label="Forma de pagamento" value={method ?? ''} onChange={(e) => { setMethod((e.target.value || null) as PaymentMethod | null); setLimit(PAGE) }}>
          <option value="">Todas as formas</option>
          {METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </div>
      {period === 'datas' && (
        <div className="card two">
          <Field label="De"><input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></Field>
          <Field label="Até"><input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></Field>
        </div>
      )}
      {!valid && <ErrorBox message="Escolha as duas datas, com a primeira antes da segunda." />}
      <ErrorBox message={error} retry={reload} />
      {valid && !shown && !error && <p className="empty">Carregando…</p>}

      {shown && !error && (
        <>
          <dl className="totals">
            <div><dt>Entradas</dt><dd className="in">{formatMoney(shown.summary.income)}</dd></div>
            <div><dt>Saídas</dt><dd className="out">{formatMoney(shown.summary.expense)}</dd></div>
            <div className="balance"><dt>Saldo do período</dt><dd>{formatMoney(shown.summary.income - shown.summary.expense)}</dd></div>
          </dl>
          {shown.entries.length === 0
            ? <section className="card blank"><h2>Nenhum lançamento neste período</h2><p>Use "+ Entrada" ou "+ Saída" para registrar.</p></section>
            : (
              <div className="list cash">
                <div className="head" aria-hidden="true"><span>Data</span><span>Descrição</span><span>Pagamento</span><span>Valor</span></div>
                <ul>{shown.entries.slice(0, limit).map((e) => <EntryRow key={e.id} entry={e} changed={reload} />)}</ul>
              </div>
            )}
          {shown.entries.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Carregar mais</button>}
        </>
      )}
    </>
  )
}

function EntryRow({ entry: e, changed }: { entry: CashEntry; changed: () => void }) {
  const [asking, setAsking] = useState(false)
  const { busy, error, run } = useAction()
  const canceled = Boolean(e.canceled_at)
  return (
    <li>
      <div className={`row ${canceled ? 'canceled' : ''}`}>
        <span className="day">{showDay(e.entry_date)}</span>
        <span className="what"><strong>{e.description}</strong><small>{e.category}{e.created_by && ` · ${e.created_by}`}</small></span>
        <span className="method">{methodLabel(e.method)}</span>
        <span className={`amount ${e.kind === 'entrada' ? 'in' : 'out'}`}>{e.kind === 'entrada' ? '+' : '−'} {formatMoney(e.amount_cents)}</span>
        <span className="undo">
          {canceled
            ? <span className="badge entregue" title={e.canceled_by ? `Por ${e.canceled_by}` : undefined}>Anulado</span>
            : <button type="button" aria-label={`Anular ${e.description}`} onClick={() => setAsking(true)} disabled={asking}>Anular</button>}
        </span>
      </div>
      {asking && !canceled && (
        <div className="confirm">
          <span>Anular este lançamento? Ele sai das contas, mas continua na lista.</span>
          <span className="actions">
            <button type="button" onClick={() => setAsking(false)}>Voltar</button>
            <button type="button" className="expense" disabled={busy} onClick={() => run(async () => { await data.cancelCashEntry(e.id); changed() })}>Anular lançamento</button>
          </span>
          <ErrorBox message={error} />
        </div>
      )}
    </li>
  )
}

function EntryForm({ kind, close, saved }: { kind: CashKind; close: () => void; saved: () => void }) {
  const [form, setForm] = useState({ amount: '', entry_date: isoDay(new Date()), description: '', category: CATEGORIES[kind][0], method: 'pix' as PaymentMethod })
  const { busy, error, run } = useAction()
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))
  return (
    <form className="card" onSubmit={(e) => {
      e.preventDefault()
      run(async () => {
        const amount_cents = parseMoney(form.amount)
        if (!amount_cents) throw new Error('Informe um valor maior que zero, como 150,00.')
        if (!form.description.trim()) throw new Error('Preencha a descrição.')
        await data.createCashEntry({
          kind, amount_cents, entry_date: form.entry_date, description: form.description.trim(), category: form.category, method: form.method,
        })
        saved()
      })
    }}>
      <h2>{kind === 'entrada' ? 'Nova entrada' : 'Nova saída'}</h2>
      <div className="two">
        <Field label="Valor (R$)"><input required autoFocus inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.amount} onChange={set('amount')} /></Field>
        <Field label="Data"><input required type="date" value={form.entry_date} onChange={set('entry_date')} /></Field>
      </div>
      <Field label="Descrição"><input required autoComplete="off" placeholder={kind === 'entrada' ? 'Ex.: troca de tela, OS #12' : 'Ex.: compra de telas'} value={form.description} onChange={set('description')} /></Field>
      <div className="two">
        <Field label="Categoria"><select value={form.category} onChange={set('category')}>{CATEGORIES[kind].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Forma de pagamento"><select value={form.method} onChange={set('method')}>{METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
      </div>
      <ErrorBox message={error} />
      <div className="actions"><button type="button" onClick={close}>Cancelar</button><button className={kind === 'entrada' ? 'primary' : 'expense'} disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button></div>
    </form>
  )
}

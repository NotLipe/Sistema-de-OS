// Dados de mentira, guardados so neste navegador. Usado por "npm run demo".
import type { CashEntry, CashFilter, Customer, NewCashEntry, Data, Device, HistoryItem, NewOrder, Order, Status } from './types'
import { customerPatterns, orderPatterns, period, type Pattern } from './filters'
import { searchTerms } from './text'

type Row = Pick<Order, 'id' | 'number' | 'status' | 'entry_condition' | 'defect' | 'service' | 'created_at' | 'updated_at' | 'device_id'>
interface Store { customers: Customer[]; devices: Device[]; orders: Row[]; history: (HistoryItem & { order_id: string })[]; cash?: CashEntry[] }

const KEY = 'demo-os'
const EMAIL = 'demo@exemplo.com'

export function demoData(): Data {
  const store: Store = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? { customers: [], devices: [], orders: [], history: [] }
  const save = () => localStorage.setItem(KEY, JSON.stringify(store))
  const now = () => new Date().toISOString()

  const log = (order_id: string, status: Status) =>
    store.history.push({ id: store.history.length + 1, order_id, status, changed_by: EMAIL, changed_at: now() })

  function create(o: NewOrder): string {
    let customer_id = o.customer_id
    if (!customer_id) {
      customer_id = crypto.randomUUID()
      store.customers.push({ id: customer_id, name: o.name, phone: o.phone, created_at: now() })
    }
    let device_id = o.device_id
    if (!device_id) {
      device_id = crypto.randomUUID()
      store.devices.push({ id: device_id, customer_id, model: o.model, serial: o.serial })
    }
    const id = crypto.randomUUID()
    store.orders.push({
      id, number: store.orders.length + 1, status: 'recebido', device_id,
      entry_condition: o.entry_condition, defect: o.defect, service: o.service, created_at: now(), updated_at: now(),
    })
    log(id, 'recebido')
    save()
    return id
  }

  function setStatus(id: string, status: Status) {
    const order = store.orders.find((o) => o.id === id)!
    if (order.status === status) return
    order.status = status
    order.updated_at = now()
    log(id, status)
    save()
  }

  const full = (o: Row): Order => {
    const d = store.devices.find((x) => x.id === o.device_id)!
    const c = store.customers.find((x) => x.id === d.customer_id)!
    return { ...o, model: d.model, serial: d.serial, customer_id: c.id, customer_name: c.name, customer_phone: c.phone }
  }
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const matches = (search: string, ...fields: string[]) =>
    searchTerms(search).every((t) => plain(fields.join(' ')).includes(t))

  const passes = (row: { created_at: string }, patterns: Pattern[], days: { from?: string; to?: string }) => {
    const { start, end } = period(days)
    return patterns.every(([column, regex]) => new RegExp(regex, 'i').test(String(row[column as keyof typeof row])))
      && (!start || row.created_at >= start) && (!end || row.created_at < end)
  }

  if (!store.orders.length) {
    const base = { customer_id: null, device_id: null }
    const samples: [NewOrder, Status[]][] = [
      [{ ...base, name: 'João Exemplo', phone: '11900000001', model: 'Samsung Galaxy A54', serial: '350000000000001', entry_condition: 'Tela trincada no canto, sem chip', defect: 'Tela não responde ao toque', service: 'Troca da tela' }, ['em_atendimento', 'pronto', 'entregue']],
      [{ ...base, name: 'Maria Teste', phone: '11900000002', model: 'iPhone 12', serial: '350000000000002', entry_condition: 'Bom estado, com capinha', defect: 'Bateria descarrega rápido', service: 'Troca da bateria' }, ['em_atendimento', 'pronto']],
      [{ ...base, name: 'Carlos Modelo', phone: '11900000003', model: 'Notebook Dell Inspiron', serial: 'DEMO-0003', entry_condition: 'Com carregador, riscos na tampa', defect: 'Não liga', service: '' }, ['em_atendimento']],
      [{ ...base, name: 'Ana Amostra', phone: '11900000004', model: 'Motorola Moto G84', serial: '350000000000004', entry_condition: 'Sem marcas de uso', defect: 'Conector de carga com mau contato', service: 'Limpeza ou troca do conector' }, []],
    ]
    for (const [order, statuses] of samples) {
      const id = create(order)
      statuses.forEach((s) => setStatus(id, s))
    }
  }

  const addCash = (entry: NewCashEntry) =>
    cash.push({ ...entry, id: crypto.randomUUID(), created_by: EMAIL, created_at: now(), canceled_by: null, canceled_at: null })
  const cash: CashEntry[] = (store.cash ??= [])
  if (!cash.length) {
    const today = new Date()
    const entry_date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
    addCash({ kind: 'saida', amount_cents: 18000, entry_date, description: 'Compra de telas', category: 'Peças e materiais', method: 'pix' })
    addCash({ kind: 'entrada', amount_cents: 35000, entry_date, description: 'Troca da tela, OS #1', category: 'Serviço', method: 'credito' })
    addCash({ kind: 'entrada', amount_cents: 4990, entry_date, description: 'Capinha e película', category: 'Venda', method: 'dinheiro' })
    save()
  }
  const cashIn = ({ from, to, method }: CashFilter) =>
    cash.filter((e) => e.entry_date >= from && e.entry_date <= to && (!method || e.method === method))

  return {
    onUser(callback) { callback(EMAIL); return () => {} },
    async signIn() {},
    async signOut() {},
    async orders(filter) {
      const { search = '', status, customerId, limit } = filter
      return store.orders.map(full)
        .filter((o) => (!status || o.status === status) && (!customerId || o.customer_id === customerId)
          && matches(search, o.customer_name, o.customer_phone, o.model, o.serial, `#${o.number}`)
          && passes(o, orderPatterns(filter), filter))
        .sort((a, b) => b.number - a.number).slice(0, limit)
    },
    async order(id) { const o = store.orders.find((x) => x.id === id); return o ? full(o) : null },
    async history(orderId) { return store.history.filter((h) => h.order_id === orderId) },
    async counts() {
      const counts: Partial<Record<Status, number>> = {}
      for (const o of store.orders) counts[o.status] = (counts[o.status] ?? 0) + 1
      return counts
    },
    async createOrder(o) { return create(o) },
    async updateOrder(order, { model, serial, ...rest }) {
      Object.assign(store.devices.find((d) => d.id === order.device_id)!, { model, serial })
      Object.assign(store.orders.find((o) => o.id === order.id)!, rest, { updated_at: now() })
      save()
    },
    async setStatus(id, status) { setStatus(id, status) },
    async customers(filter) {
      const { search = '', limit } = filter
      return store.customers.filter((c) => matches(search, c.name, c.phone) && passes(c, customerPatterns(filter), filter))
        .sort((a, b) => a.name.localeCompare(b.name)).slice(0, limit)
    },
    async customer(id) { return store.customers.find((c) => c.id === id) ?? null },
    async updateCustomer(id, edit) { Object.assign(store.customers.find((c) => c.id === id)!, edit); save() },
    async devices(customerId) { return store.devices.filter((d) => d.customer_id === customerId) },
    async cashEntries({ limit, ...filter }) {
      return cashIn(filter).reverse().sort((a, b) => b.entry_date.localeCompare(a.entry_date)).slice(0, limit)
    },
    async cashSummary(filter) {
      const total = (kind: string) => cashIn(filter).filter((e) => e.kind === kind && !e.canceled_at).reduce((sum, e) => sum + e.amount_cents, 0)
      return { income: total('entrada'), expense: total('saida') }
    },
    async createCashEntry(entry) { addCash(entry); save() },
    async cancelCashEntry(id) { Object.assign(cash.find((e) => e.id === id)!, { canceled_by: EMAIL, canceled_at: now() }); save() },
  }
}

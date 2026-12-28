import { createClient } from '@supabase/supabase-js'
import type { CashEntry, CashSummary, Customer, Data, Device, HistoryItem, Order, Status } from './types'
import { customerPatterns, orderPatterns, period } from './filters'
import { searchTerms } from './text'

const like = (term: string) => `%${term.replace(/[\\%_]/g, '\\$&')}%`

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

export function supabaseData(url: string, key: string): Data {
  const db = createClient(url, key)

  const allowed = async () => check(await db.rpc('is_allowed')) as boolean

  // Sem linha alterada = registro sumiu ou acesso foi retirado; nao pode parecer que salvou.
  async function update(table: string, id: string, values: object) {
    const rows = check(await db.from(table).update(values).eq('id', id).select('id')) as unknown[]
    if (!rows.length) throw new Error('Não foi possível salvar. Atualize a página e tente de novo.')
  }

  return {
    onUser(callback) {
      let current: string | null = null
      const { data } = db.auth.onAuthStateChange((event, session) => {
        if (!session) {
          current = null
          return callback(null)
        }
        // Voltar para a aba repete o aviso; quem ja entrou nao pode cair por uma falha de internet.
        const email = session.user.email ?? ''
        if (event === 'TOKEN_REFRESHED' || email === current) return
        // O Supabase trava se outra consulta rodar dentro deste aviso, por isso o setTimeout.
        setTimeout(async () => {
          try {
            current = (await allowed()) ? email : null
            callback(current)
          } catch {
            callback(null)
          }
        })
      })
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password })
      if (error) {
        throw new Error(error.code === 'invalid_credentials'
          ? 'E-mail ou senha incorretos.'
          : 'Não foi possível entrar. Confira a internet e tente de novo.')
      }
      if (!(await allowed())) {
        await db.auth.signOut()
        throw new Error('Este e-mail não está liberado para usar o sistema.')
      }
    },
    async signOut() {
      const { error } = await db.auth.signOut({ scope: 'local' })
      if (error) throw new Error(error.message)
    },
    async orders(filter) {
      const { search = '', status, customerId, limit } = filter
      let query = db.from('order_list').select('*')
      if (status) query = query.eq('status', status)
      if (customerId) query = query.eq('customer_id', customerId)
      for (const term of searchTerms(search)) query = query.ilike('search', like(term))
      for (const [column, regex] of orderPatterns(filter)) query = query.filter(column, 'imatch', regex)
      const { start, end } = period(filter)
      if (start) query = query.gte('created_at', start)
      if (end) query = query.lt('created_at', end)
      return check(await query.order('number', { ascending: false }).limit(limit)) as Order[]
    },
    async order(id) {
      return check(await db.from('order_list').select('*').eq('id', id).maybeSingle()) as Order | null
    },
    async history(orderId) {
      return check(await db.from('order_status_history').select('*').eq('order_id', orderId).order('id')) as HistoryItem[]
    },
    async counts() {
      const rows = check(await db.from('status_counts').select('*')) as { status: Status; total: number }[]
      return Object.fromEntries(rows.map((r) => [r.status, r.total]))
    },
    async createOrder(o) {
      return check(await db.rpc('create_order', {
        p_customer_id: o.customer_id, p_name: o.name, p_phone: o.phone,
        p_device_id: o.device_id, p_model: o.model, p_serial: o.serial,
        p_entry_condition: o.entry_condition, p_defect: o.defect, p_service: o.service,
      })) as string
    },
    async updateOrder(order, { model, serial, ...rest }) {
      await update('devices', order.device_id, { model, serial })
      await update('orders', order.id, rest)
    },
    setStatus: (orderId, status) => update('orders', orderId, { status }),
    async customers(filter) {
      const { search = '', limit } = filter
      let query = db.from('customer_list').select('*')
      for (const term of searchTerms(search)) query = query.ilike('search', like(term))
      for (const [column, regex] of customerPatterns(filter)) query = query.filter(column, 'imatch', regex)
      const { start, end } = period(filter)
      if (start) query = query.gte('created_at', start)
      if (end) query = query.lt('created_at', end)
      return check(await query.order('name').order('id').limit(limit)) as Customer[]
    },
    async customer(id) {
      return check(await db.from('customers').select('*').eq('id', id).maybeSingle()) as Customer | null
    },
    updateCustomer: (id, edit) => update('customers', id, edit),
    async devices(customerId) {
      return check(await db.from('devices').select('*').eq('customer_id', customerId).order('created_at', { ascending: false })) as Device[]
    },
    async cashEntries({ from, to, method, limit }) {
      let query = db.from('cash_entries').select('*').gte('entry_date', from).lte('entry_date', to)
      if (method) query = query.eq('method', method)
      return check(await query.order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(limit)) as CashEntry[]
    },
    async cashSummary({ from, to, method }) {
      return check(await db.rpc('cash_summary', { p_from: from, p_to: to, p_method: method }).single()) as CashSummary
    },
    async createCashEntry(entry) { check(await db.from('cash_entries').insert(entry)) },
    async cancelCashEntry(id) { check(await db.rpc('cancel_cash_entry', { p_id: id })) },
  }
}

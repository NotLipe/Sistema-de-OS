export type Status = 'recebido' | 'em_atendimento' | 'pronto' | 'entregue'

// Para mudar um nome na tela, mexa so aqui.
export const STATUSES: { id: Status; label: string }[] = [
  { id: 'recebido', label: 'Recebido' },
  { id: 'em_atendimento', label: 'Em atendimento' },
  { id: 'pronto', label: 'Pronto' },
  { id: 'entregue', label: 'Entregue' },
]
export const statusLabel = (id: Status) => STATUSES.find((s) => s.id === id)!.label

export interface Customer { id: string; name: string; phone: string; created_at: string }
export interface Device { id: string; customer_id: string; model: string; serial: string }
export interface Order {
  id: string; number: number; status: Status
  entry_condition: string; defect: string; service: string
  created_at: string; updated_at: string
  device_id: string; model: string; serial: string
  customer_id: string; customer_name: string; customer_phone: string
}
export interface HistoryItem { id: number; status: Status; changed_by: string; changed_at: string }
export interface NewOrder {
  customer_id: string | null; name: string; phone: string
  device_id: string | null; model: string; serial: string
  entry_condition: string; defect: string; service: string
}
export type OrderEdit = Pick<Order, 'model' | 'serial' | 'entry_condition' | 'defect' | 'service'>
/** Datas no formato AAAA-MM-DD, incluindo os dois dias. A cor e procurada no "estado na entrada". */
export interface OrderFilter {
  search?: string; status?: Status | null; customerId?: string; limit: number
  customer?: string; model?: string; serial?: string; color?: string; defect?: string; from?: string; to?: string
}
export interface CustomerFilter { search?: string; name?: string; phone?: string; from?: string; to?: string; limit: number }

export type CashKind = 'entrada' | 'saida'
export type PaymentMethod = 'pix' | 'dinheiro' | 'debito' | 'credito'
export const METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
]
export const methodLabel = (id: PaymentMethod) => METHODS.find((m) => m.id === id)!.label

export interface NewCashEntry {
  kind: CashKind; amount_cents: number; entry_date: string
  description: string; category: string; method: PaymentMethod
}
export interface CashEntry extends NewCashEntry {
  id: string; created_by: string; created_at: string
  canceled_by: string | null; canceled_at: string | null
}
export interface CashFilter { from: string; to: string; method: PaymentMethod | null }
/** Totais em centavos, sem contar os anulados. */
export interface CashSummary { income: number; expense: number }

/** Tudo que as telas sabem sobre o banco. Trocar de banco = escrever outro objeto destes. */
export interface Data {
  /** Avisa o e-mail logado e liberado, ou null. Devolve a funcao que cancela o aviso. */
  onUser(callback: (email: string | null) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  orders(filter: OrderFilter): Promise<Order[]>
  order(id: string): Promise<Order | null>
  history(orderId: string): Promise<HistoryItem[]>
  counts(): Promise<Partial<Record<Status, number>>>
  createOrder(order: NewOrder): Promise<string>
  updateOrder(order: Order, edit: OrderEdit): Promise<void>
  setStatus(orderId: string, status: Status): Promise<void>
  customers(filter: CustomerFilter): Promise<Customer[]>
  customer(id: string): Promise<Customer | null>
  updateCustomer(id: string, edit: Pick<Customer, 'name' | 'phone'>): Promise<void>
  devices(customerId: string): Promise<Device[]>
  cashEntries(filter: CashFilter & { limit: number }): Promise<CashEntry[]>
  cashSummary(filter: CashFilter): Promise<CashSummary>
  createCashEntry(entry: NewCashEntry): Promise<void>
  cancelCashEntry(id: string): Promise<void>
}

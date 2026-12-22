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
export interface OrderFilter { search?: string; status?: Status | null; customerId?: string; limit: number }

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
  customers(search: string, limit: number): Promise<Customer[]>
  customer(id: string): Promise<Customer | null>
  updateCustomer(id: string, edit: Pick<Customer, 'name' | 'phone'>): Promise<void>
  devices(customerId: string): Promise<Device[]>
}

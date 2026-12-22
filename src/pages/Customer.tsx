import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { data, digits, type Customer } from '../data'
import { OrderCard } from '../OrderCard'
import { ErrorBox, Field, formatPhone, PHONE_ERROR, useAction, useLoad, validPhone, whatsapp } from '../ui'

const PAGE = 50

export function CustomerPage() {
  const id = useParams().id!
  const [limit, setLimit] = useState(PAGE)
  const [editing, setEditing] = useState(false)
  const { value, error, reload } = useLoad(async () => {
    const [customer, orders] = await Promise.all([data.customer(id), data.orders({ customerId: id, limit: limit + 1 })])
    return { customer, orders }
  }, [id, limit])

  if (error) return <ErrorBox message={error} retry={reload} />
  if (!value) return <p className="empty">Carregando…</p>
  const c = value.customer
  if (!c) return <p className="empty">Cliente não encontrado. <Link to="/clientes">Voltar para os clientes</Link></p>

  return (
    <>
      <div className="title"><h1>{c.name}</h1><Link className="primary" to={`/nova?cliente=${c.id}`}>Nova OS</Link></div>
      {editing
        ? <EditCustomer customer={c} close={() => setEditing(false)} saved={() => { setEditing(false); reload() }} />
        : (
          <section className="card picked">
            <span>{formatPhone(c.phone)}</span>
            <span className="actions">
              <a className="button" href={whatsapp(c.phone)} target="_blank" rel="noreferrer">WhatsApp</a>
              <button type="button" onClick={() => setEditing(true)}>Editar</button>
            </span>
          </section>
        )}
      <h2>Histórico de ordens</h2>
      <ul className="list">{value.orders.slice(0, limit).map((o) => <OrderCard key={o.id} order={o} />)}</ul>
      {value.orders.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Carregar mais</button>}
    </>
  )
}

function EditCustomer({ customer, close, saved }: { customer: Customer; close: () => void; saved: () => void }) {
  const [name, setName] = useState(customer.name)
  const [phone, setPhone] = useState(formatPhone(customer.phone))
  const { busy, error, run } = useAction()
  return (
    <form className="card" onSubmit={(e) => {
      e.preventDefault()
      run(async () => {
        if (!name.trim()) throw new Error('Preencha o nome.')
        if (!validPhone(digits(phone))) throw new Error(PHONE_ERROR)
        await data.updateCustomer(customer.id, { name: name.trim(), phone: digits(phone) })
        saved()
      })
    }}>
      <Field label="Nome"><input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Telefone / WhatsApp"><input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <ErrorBox message={error} />
      <div className="actions"><button type="button" onClick={close}>Cancelar</button><button className="primary" disabled={busy}>Salvar</button></div>
    </form>
  )
}

import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { data, type Order, type OrderEdit } from '../data'
import { Badge, ErrorBox, Field, formatDate, formatPhone, StatusPicker, useAction, useLoad, whatsapp } from '../ui'

export function OrderPage() {
  const id = useParams().id!
  const { value, error, reload } = useLoad(async () => {
    const [order, history] = await Promise.all([data.order(id), data.history(id)])
    return { order, history }
  }, [id])
  const [editing, setEditing] = useState(false)
  const status = useAction()

  if (error) return <ErrorBox message={error} retry={reload} />
  if (!value) return <p className="empty">Carregando…</p>
  const o = value.order
  if (!o) return <p className="empty">OS não encontrada. <Link to="/">Voltar para as ordens</Link></p>

  return (
    <>
      <div className="title"><h1>OS #{o.number}</h1><Badge status={o.status} /></div>
      <StatusPicker value={o.status} busy={status.busy} onPick={(s) => status.run(async () => { await data.setStatus(o.id, s); reload() })} />
      <ErrorBox message={status.error} />
      <section className="card">
        <h2>Cliente</h2>
        <div className="picked">
          <span><Link to={`/clientes/${o.customer_id}`}><strong>{o.customer_name}</strong></Link><br />{formatPhone(o.customer_phone)}</span>
          <a className="button" href={whatsapp(o.customer_phone)} target="_blank" rel="noreferrer">WhatsApp</a>
        </div>
      </section>
      {editing
        ? <EditOrder order={o} close={() => setEditing(false)} saved={() => { setEditing(false); reload() }} />
        : (
          <section className="card">
            <div className="title"><h2>Aparelho e serviço</h2><button type="button" onClick={() => setEditing(true)}>Editar</button></div>
            <dl>
              <dt>Modelo</dt><dd>{o.model}</dd>
              <dt>IMEI / nº de série</dt><dd>{o.serial || 'Não informado'}</dd>
              <dt>Estado na entrada</dt><dd>{o.entry_condition || 'Não informado'}</dd>
              <dt>Defeito relatado</dt><dd>{o.defect}</dd>
              <dt>Serviço a fazer</dt><dd>{o.service || 'A definir'}</dd>
            </dl>
          </section>
        )}
      <section className="card">
        <h2>Histórico</h2>
        <ol className="history">
          {value.history.map((h) => <li key={h.id}><Badge status={h.status} /><span>{formatDate(h.changed_at)}<small>{h.changed_by}</small></span></li>)}
        </ol>
      </section>
    </>
  )
}

function EditOrder({ order, close, saved }: { order: Order; close: () => void; saved: () => void }) {
  const [form, setForm] = useState<OrderEdit>({
    model: order.model, serial: order.serial, entry_condition: order.entry_condition, defect: order.defect, service: order.service,
  })
  const { busy, error, run } = useAction()
  const set = (key: keyof OrderEdit) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))
  return (
    <form className="card" onSubmit={(e) => {
      e.preventDefault()
      run(async () => {
        const edit = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as unknown as OrderEdit
        if (!edit.model || !edit.defect) throw new Error('Preencha o modelo e o defeito.')
        await data.updateOrder(order, edit)
        saved()
      })
    }}>
      <h2>Editar aparelho e serviço</h2>
      <div className="two">
        <Field label="Modelo"><input required value={form.model} onChange={set('model')} /></Field>
        <Field label="IMEI / nº de série"><input value={form.serial} onChange={set('serial')} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} /></Field>
      </div>
      <Field label="Estado na entrada"><textarea rows={2} value={form.entry_condition} onChange={set('entry_condition')} /></Field>
      <Field label="Defeito relatado"><textarea required rows={2} value={form.defect} onChange={set('defect')} /></Field>
      <Field label="Serviço a fazer"><textarea rows={2} value={form.service} onChange={set('service')} /></Field>
      <ErrorBox message={error} />
      <div className="actions"><button type="button" onClick={close}>Cancelar</button><button className="primary" disabled={busy}>Salvar</button></div>
    </form>
  )
}

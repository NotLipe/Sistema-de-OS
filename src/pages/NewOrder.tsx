import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { data, digits, type Customer, type Order } from '../data'
import { fetchLabel, type Scan } from '../label'
import { ScanBox } from '../ScanBox'
import { ErrorBox, Field, formatPhone, PHONE_ERROR, useAction, useDebounced, useLoad, validPhone } from '../ui'

export function NewOrderPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fromId = params.get('cliente')
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [deviceId, setDeviceId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', phone: '', model: '', serial: '', entry_condition: '', defect: '', service: '' })
  const [known, setKnown] = useState<Order | null>(null)
  const labelDetails = useRef('')
  const { busy, error, run } = useAction()
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const preset = useLoad(async () => (fromId ? data.customer(fromId) : null), [fromId])
  useEffect(() => { if (preset.value) setCustomer(preset.value) }, [preset.value])

  // Sugere quem ja tem cadastro, para nao duplicar cliente.
  const term = useDebounced(form.name.trim())
  const matches = useLoad(async () => (!customer && term.length >= 2 ? data.customers({ search: term, limit: 5 }) : []), [term, customer])
  const devices = useLoad(async () => (customer ? data.devices(customer.id) : []), [customer])

  function pick(next: Customer | null) {
    setCustomer(next)
    setDeviceId(null)
  }

  async function fillFrom(scan: NonNullable<Scan>) {
    const info = 'label' in scan ? await fetchLabel(scan.label) : { serial: scan.serial, model: '', details: '' }
    // Se a busca falhar, o que foi lido da etiqueta ainda vale.
    const past = await data.orders({ search: info.serial, limit: 5 }).catch(() => [])
    const found = past.find((o) => o.serial === info.serial) ?? null
    const model = info.model || found?.model || ''
    // Bipar outra etiqueta troca os dados da anterior sem apagar o que a pessoa escreveu.
    const old = labelDetails.current
    labelDetails.current = info.details
    setDeviceId(null)
    setKnown(found)
    setForm((f) => ({
      ...f, serial: info.serial,
      // Sem modelo na leitura: mantem o digitado, menos quando ele era de outro aparelho.
      model: model || (!f.serial || f.serial === info.serial ? f.model : ''),
      entry_condition: [info.details, (old ? f.entry_condition.replace(old, '') : f.entry_condition).trim()].filter(Boolean).join('\n'),
    }))
    return model ? `Preenchido: ${model}` : 'IMEI / nº de série preenchido. Complete o modelo.'
  }

  function applyKnown(order: Order) {
    setCustomer({ id: order.customer_id, name: order.customer_name, phone: order.customer_phone, created_at: '' })
    setDeviceId(order.device_id)
    setKnown(null)
  }

  function submit() {
    run(async () => {
      const phone = digits(form.phone)
      if (!customer && !validPhone(phone)) throw new Error(PHONE_ERROR)
      const id = await data.createOrder({
        customer_id: customer?.id ?? null, name: form.name.trim(), phone,
        device_id: deviceId, model: form.model.trim(), serial: form.serial.trim(),
        entry_condition: form.entry_condition.trim(), defect: form.defect.trim(), service: form.service.trim(),
      })
      navigate(`/os/${id}`, { replace: true })
    })
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }}>
      <h1>Nova OS</h1>
      <ScanBox onScan={fillFrom} />
      {known && (
        <section className="card suggest">
          <span>Este aparelho já passou por aqui na OS #{known.number}.</span>
          <button type="button" onClick={() => applyKnown(known)}>Usar cadastro de {known.customer_name}</button>
        </section>
      )}
      <section className="card">
        <h2>Cliente</h2>
        <ErrorBox message={preset.error} retry={preset.reload} />
        {customer ? (
          <div className="picked">
            <span><strong>{customer.name}</strong><br />{formatPhone(customer.phone)}</span>
            <button type="button" onClick={() => pick(null)}>Trocar</button>
          </div>
        ) : (
          <>
            <Field label="Nome"><input required pattern=".*\S.*" autoComplete="off" value={form.name} onChange={set('name')} /></Field>
            {!!matches.value?.length && (
              <div className="suggest"><small>Já tem cadastro? Toque para usar:</small>
                {matches.value.map((c) => <button key={c.id} type="button" onClick={() => pick(c)}>{c.name} · {formatPhone(c.phone)}</button>)}
              </div>
            )}
            <Field label="Telefone / WhatsApp"><input required type="tel" inputMode="tel" autoComplete="off" placeholder="(11) 99999-9999" value={form.phone} onChange={set('phone')} /></Field>
          </>
        )}
      </section>
      <section className="card">
        <h2>Aparelho</h2>
        {customer && !!devices.value?.length && (
          <Field label="Aparelho do cliente">
            <select value={deviceId ?? ''} onChange={(e) => setDeviceId(e.target.value || null)}>
              <option value="">Outro aparelho (cadastrar)</option>
              {devices.value.map((d) => <option key={d.id} value={d.id}>{d.model}{d.serial && ` · ${d.serial}`}</option>)}
            </select>
          </Field>
        )}
        {!deviceId && (
          <div className="two">
            <Field label="Modelo"><input required pattern=".*\S.*" value={form.model} onChange={set('model')} /></Field>
            {/* Leitor de codigo de barras "aperta" Enter no fim; aqui isso nao pode enviar o formulario. */}
            <Field label="IMEI / nº de série"><input autoComplete="off" value={form.serial} onChange={set('serial')} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} /></Field>
          </div>
        )}
        <Field label="Estado na entrada" hint="Riscos, trincos, acessórios que ficaram na loja…"><textarea rows={2} value={form.entry_condition} onChange={set('entry_condition')} /></Field>
      </section>
      <section className="card">
        <h2>Serviço</h2>
        <Field label="Defeito relatado"><textarea required rows={2} value={form.defect} onChange={set('defect')} /></Field>
        <Field label="Serviço a fazer" hint="Pode preencher depois."><textarea rows={2} value={form.service} onChange={set('service')} /></Field>
      </section>
      <ErrorBox message={error} />
      <div className="actions"><button type="button" onClick={() => navigate(-1)}>Cancelar</button><button className="primary" disabled={busy}>{busy ? 'Salvando…' : 'Abrir OS'}</button></div>
    </form>
  )
}

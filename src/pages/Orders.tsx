import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { data, STATUSES, type Status } from '../data'
import { SearchBar, useUrlTexts, type FilterField } from '../Filters'
import { OrderList } from '../OrderList'
import { ErrorBox, useLoad } from '../ui'

const PAGE = 50
const FIELDS: FilterField<'cliente' | 'aparelho' | 'imei' | 'cor' | 'defeito' | 'de' | 'ate'>[] = [
  { key: 'cliente', label: 'Cliente' },
  { key: 'aparelho', label: 'Aparelho', placeholder: 'Ex.: iPhone 12' },
  { key: 'imei', label: 'IMEI / série' },
  { key: 'cor', label: 'Cor', placeholder: 'Ex.: preto' },
  { key: 'defeito', label: 'Defeito', placeholder: 'Ex.: tela' },
  { key: 'de', label: 'Entrada de', type: 'date' },
  { key: 'ate', label: 'Entrada até', type: 'date' },
]
const KEYS = ['busca', ...FIELDS.map((f) => f.key)] as const

export function Orders() {
  // Busca e filtro ficam no endereco, para continuarem la ao voltar de uma OS.
  const [params, setParams] = useSearchParams()
  const { values, applied, set } = useUrlTexts(KEYS)
  const status = STATUSES.find((s) => s.id === params.get('status'))?.id ?? null
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [applied, status])

  function setParam(name: string, value: string) {
    setParams((old) => {
      const next = new URLSearchParams(old)
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    }, { replace: true })
  }

  const list = useLoad(() => data.orders({
    search: applied.busca, status, limit: limit + 1, customer: applied.cliente, model: applied.aparelho, serial: applied.imei,
    color: applied.cor, defect: applied.defeito, from: applied.de, to: applied.ate,
  }), [applied, status, limit])
  const counts = useLoad(() => data.counts(), [])
  const total = counts.value && Object.values(counts.value).reduce((a, b) => a + b, 0)
  const tab = (id: Status | null, label: string, count?: number) => (
    <button key={label} type="button" aria-pressed={status === id} onClick={() => setParam('status', id ?? '')}>
      {label} {count !== undefined && <span>{count}</span>}
    </button>
  )

  return (
    <>
      <div className="title"><h1>Ordens</h1><Link className="primary" to="/nova">+ Nova OS</Link></div>
      <SearchBar label="Buscar ordens" placeholder="Buscar cliente, aparelho, IMEI…" search={values.busca} onSearch={(busca) => set({ busca })}
        fields={FIELDS} values={values} onChange={set} />
      <div className="tabs" role="group" aria-label="Filtrar por status">
        {tab(null, 'Todas', total)}
        {STATUSES.map((s) => tab(s.id, s.label, counts.value && (counts.value[s.id] ?? 0)))}
      </div>
      <ErrorBox message={list.error} retry={list.reload} />
      {!list.value && !list.error && <p className="empty">Carregando…</p>}
      {list.value?.length === 0 && <p className="empty">{status || Object.values(applied).some(Boolean) ? 'Nenhuma OS encontrada com esse filtro.' : 'Nenhuma OS ainda. Clique em "Nova OS" para registrar o primeiro aparelho.'}</p>}
      <OrderList orders={list.value?.slice(0, limit) ?? []} />
      {(list.value?.length ?? 0) > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Carregar mais</button>}
    </>
  )
}

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { data, STATUSES, type Status } from '../data'
import { OrderCard } from '../OrderCard'
import { ErrorBox, useDebounced, useLoad } from '../ui'

const PAGE = 50

export function Orders() {
  // Busca e filtro ficam no endereco, para continuarem la ao voltar de uma OS.
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('busca') ?? '')
  const status = STATUSES.find((s) => s.id === params.get('status'))?.id ?? null
  const [limit, setLimit] = useState(PAGE)
  const term = useDebounced(search)

  function setParam(name: string, value: string) {
    setLimit(PAGE)
    setParams((old) => {
      const next = new URLSearchParams(old)
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    }, { replace: true })
  }

  // O campo tem estado proprio: ligado direto ao endereco, perderia letras de quem digita rapido.
  useEffect(() => { if (term !== (params.get('busca') ?? '')) setParam('busca', term) }, [term])

  const list = useLoad(() => data.orders({ search: term, status, limit: limit + 1 }), [term, status, limit])
  const counts = useLoad(() => data.counts(), [])
  const total = counts.value && Object.values(counts.value).reduce((a, b) => a + b, 0)
  const tab = (id: Status | null, label: string, count?: number) => (
    <button key={label} type="button" aria-pressed={status === id} onClick={() => setParam('status', id ?? '')}>
      {label} {count !== undefined && <span>{count}</span>}
    </button>
  )

  return (
    <>
      <div className="title"><h1>Ordens</h1><Link className="primary" to="/nova">Nova OS</Link></div>
      <input type="search" aria-label="Buscar ordens" placeholder="Buscar por cliente, telefone, aparelho, IMEI ou nº da OS"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="tabs" role="group" aria-label="Filtrar por status">
        {tab(null, 'Todas', total)}
        {STATUSES.map((s) => tab(s.id, s.label, counts.value && (counts.value[s.id] ?? 0)))}
      </div>
      <ErrorBox message={list.error} retry={list.reload} />
      {!list.value && !list.error && <p className="empty">Carregando…</p>}
      {list.value?.length === 0 && <p className="empty">{term || status ? 'Nenhuma OS encontrada com esse filtro.' : 'Nenhuma OS ainda. Clique em "Nova OS" para registrar o primeiro aparelho.'}</p>}
      <ul className="list">{list.value?.slice(0, limit).map((o) => <OrderCard key={o.id} order={o} />)}</ul>
      {(list.value?.length ?? 0) > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Carregar mais</button>}
    </>
  )
}

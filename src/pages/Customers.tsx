import { useState } from 'react'
import { Link } from 'react-router'
import { data } from '../data'
import { ErrorBox, formatPhone, useDebounced, useLoad } from '../ui'

const PAGE = 50

export function Customers() {
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const term = useDebounced(search)
  const list = useLoad(() => data.customers(term, limit + 1), [term, limit])
  return (
    <>
      <h1>Clientes</h1>
      <input type="search" aria-label="Buscar clientes" placeholder="Buscar por nome ou telefone" value={search}
        onChange={(e) => { setSearch(e.target.value); setLimit(PAGE) }} />
      <ErrorBox message={list.error} retry={list.reload} />
      {!list.value && !list.error && <p className="empty">Carregando…</p>}
      {list.value?.length === 0 && <p className="empty">{term ? 'Nenhum cliente encontrado.' : 'Os clientes aparecem aqui quando você abre a primeira OS deles.'}</p>}
      <ul className="list">
        {list.value?.slice(0, limit).map((c) => (
          <li key={c.id}><Link className="row" to={`/clientes/${c.id}`}><strong className="grow">{c.name}</strong><span>{formatPhone(c.phone)}</span></Link></li>
        ))}
      </ul>
      {(list.value?.length ?? 0) > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Carregar mais</button>}
    </>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { data } from '../data'
import { SearchBar, useUrlTexts, type FilterField } from '../Filters'
import { ErrorBox, formatPhone, useLoad } from '../ui'

const PAGE = 50
const FIELDS: FilterField<'nome' | 'telefone' | 'de' | 'ate'>[] = [
  { key: 'nome', label: 'Nome' },
  { key: 'telefone', label: 'Telefone', type: 'tel' },
  { key: 'de', label: 'Cadastrado de', type: 'date' },
  { key: 'ate', label: 'Cadastrado até', type: 'date' },
]
const KEYS = ['busca', ...FIELDS.map((f) => f.key)] as const

export function Customers() {
  const { values, applied, set } = useUrlTexts(KEYS)
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [applied])
  const list = useLoad(() => data.customers({
    search: applied.busca, name: applied.nome, phone: applied.telefone, from: applied.de, to: applied.ate, limit: limit + 1,
  }), [applied, limit])
  return (
    <>
      <h1>Clientes</h1>
      <SearchBar label="Buscar clientes" placeholder="Buscar nome ou telefone" search={values.busca} onSearch={(busca) => set({ busca })}
        fields={FIELDS} values={values} onChange={set} />
      <ErrorBox message={list.error} retry={list.reload} />
      {!list.value && !list.error && <p className="empty">Carregando…</p>}
      {list.value?.length === 0 && <p className="empty">{Object.values(applied).some(Boolean) ? 'Nenhum cliente encontrado.' : 'Os clientes aparecem aqui quando você abre a primeira OS deles.'}</p>}
      <ul className="list">
        {list.value?.slice(0, limit).map((c) => (
          <li key={c.id}><Link className="row" to={`/clientes/${c.id}`}><strong className="grow">{c.name}</strong><span>{formatPhone(c.phone)}</span></Link></li>
        ))}
      </ul>
      {(list.value?.length ?? 0) > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Carregar mais</button>}
    </>
  )
}

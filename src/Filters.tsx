import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Field, useDebounced } from './ui'

/** Textos de busca guardados no endereco, para continuarem la ao voltar para a lista. */
export function useUrlTexts<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()
  // Estado proprio: ligado direto ao endereco, perderia letras de quem digita rapido.
  const [values, setValues] = useState(() => Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ''])) as Record<K, string>)
  const applied = useDebounced(values)

  useEffect(() => {
    if (keys.every((k) => applied[k] === (params.get(k) ?? ''))) return
    setParams((old) => {
      const next = new URLSearchParams(old)
      for (const k of keys) applied[k] ? next.set(k, applied[k]) : next.delete(k)
      return next
    }, { replace: true })
  }, [applied])

  return { values, applied, set: (change: Partial<Record<K, string>>) => setValues((v) => ({ ...v, ...change })) }
}

export interface FilterField<K extends string> { key: K; label: string; type?: 'date' | 'tel'; placeholder?: string }

export function SearchBar<K extends string>({ label, placeholder, search, onSearch, fields, values, onChange }: {
  label: string; placeholder: string; search: string; onSearch: (text: string) => void
  fields: FilterField<K>[]; values: Record<K, string>; onChange: (change: Partial<Record<K, string>>) => void
}) {
  const active = fields.filter((f) => values[f.key]).length
  const [open, setOpen] = useState(active > 0)
  return (
    <>
      <div className="searchbar">
        <input type="search" aria-label={label} placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} />
        <button type="button" className={active ? 'on' : ''} aria-expanded={open} onClick={() => setOpen(!open)}>
          Filtros{active > 0 && ` (${active})`}
        </button>
      </div>
      {open && (
        <section className="card" aria-label="Filtros">
          <div className="filter-grid">
            {fields.map((f) => (
              <div key={f.key} className={f.type === 'date' ? 'date' : ''}>
                <Field label={f.label}>
                  <input type={f.type ?? 'text'} autoComplete="off" placeholder={f.placeholder} value={values[f.key]}
                    onChange={(e) => onChange({ [f.key]: e.target.value } as Partial<Record<K, string>>)} />
                </Field>
              </div>
            ))}
          </div>
          {active > 0 && (
            <div className="actions">
              <button type="button" onClick={() => onChange(Object.fromEntries(fields.map((f) => [f.key, ''])) as Record<K, string>)}>Limpar filtros</button>
            </div>
          )}
        </section>
      )}
    </>
  )
}

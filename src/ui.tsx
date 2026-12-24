import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { STATUSES, statusLabel, type Status } from './data'

/** Carrega dados e ignora respostas atrasadas de buscas antigas. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [value, setValue] = useState<T>()
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let current = true
    load().then(
      (v) => { if (current) { setValue(() => v); setError('') } },
      () => { if (current) setError('Não foi possível carregar. Confira a internet e tente de novo.') },
    )
    return () => { current = false }
  }, [...deps, tick])
  return { value, error, reload: useCallback(() => setTick((t) => t + 1), []) }
}

export function useDebounced<T>(value: T, ms = 250): T {
  const [late, setLate] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return late
}

/** Roda uma gravacao, travando o botao e guardando o erro para mostrar. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export const Badge = ({ status }: { status: Status }) =>
  <span className={`badge ${status}`}>{statusLabel(status)}</span>

export const ErrorBox = ({ message, retry }: { message: string; retry?: () => void }) =>
  message ? <p className="error" role="alert">{message} {retry && <button type="button" onClick={retry}>Tentar de novo</button>}</p> : null

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) =>
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>

export function StatusPicker({ value, busy, onPick }: { value: Status; busy: boolean; onPick: (s: Status) => void }) {
  return (
    <div className="status-picker" role="group" aria-label="Status da OS">
      {STATUSES.map((s) => (
        <button key={s.id} type="button" className={s.id === value ? `on ${s.id}` : ''}
          aria-pressed={s.id === value} disabled={busy} onClick={() => s.id !== value && onPick(s.id)}>{s.label}</button>
      ))}
    </div>
  )
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export const formatDay = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

export function formatPhone(p: string) {
  const m = p.match(/^(\d{2})(\d{4,5})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : p
}
export const whatsapp = (p: string) => `https://wa.me/${p.length <= 11 ? '55' : ''}${p}`
export const validPhone = (p: string) => p.length >= 10 && p.length <= 15
export const PHONE_ERROR = 'Informe o telefone com DDD.'

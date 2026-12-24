import { useState } from 'react'
import { data } from '../data'
import { ErrorBox, Field, useAction } from '../ui'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useAction()
  return (
    <main className="login">
      <h1><span className="mark" aria-hidden="true">OS</span>Sistema de OS</h1>
      <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => data.signIn(email.trim(), password)) }}>
        <Field label="E-mail"><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Senha"><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorBox message={error} />
        <button className="primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}

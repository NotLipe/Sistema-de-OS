import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { data, isDemo } from './data'
import { useAction, ErrorBox } from './ui'
import { Login } from './pages/Login'
import { Orders } from './pages/Orders'
import { NewOrderPage } from './pages/NewOrder'
import { OrderPage } from './pages/Order'
import { Customers } from './pages/Customers'
import { CustomerPage } from './pages/Customer'
import { CashFlow } from './pages/CashFlow'

export function App() {
  const [user, setUser] = useState<string | null>()
  const { error, run } = useAction()
  const inCash = useLocation().pathname.startsWith('/caixa')
  useEffect(() => data.onUser(setUser), [])

  if (user === undefined) return <p className="empty">Carregando…</p>
  if (user === null) return <Login />

  return (
    <>
      {isDemo && <p className="demo">Demonstração: dados de exemplo, salvos só neste navegador</p>}
      <header>
        <Link to="/" className="brand"><span className="mark" aria-hidden="true">OS</span><span>Sistema de OS</span></Link>
        <nav className="sections" aria-label="Seções">
          <Link to="/" aria-current={inCash ? undefined : 'true'}>Ordens de Serviço</Link>
          <Link to="/caixa" aria-current={inCash ? 'true' : undefined}>Fluxo de Caixa</Link>
        </nav>
        {!isDemo && <button type="button" className="leave" title={user} onClick={() => run(() => data.signOut())}>Sair</button>}
      </header>
      <main>
        <ErrorBox message={error} />
        {!inCash && (
          <nav className="subnav" aria-label="Ordens de Serviço">
            <NavLink to="/" end>Ordens</NavLink>
            <NavLink to="/clientes">Clientes</NavLink>
          </nav>
        )}
        <Routes>
          <Route path="/" element={<Orders />} />
          <Route path="/nova" element={<NewOrderPage />} />
          <Route path="/os/:id" element={<OrderPage />} />
          <Route path="/clientes" element={<Customers />} />
          <Route path="/clientes/:id" element={<CustomerPage />} />
          <Route path="/caixa" element={<CashFlow />} />
          <Route path="*" element={<p className="empty">Página não encontrada. <Link to="/">Voltar para as ordens</Link></p>} />
        </Routes>
      </main>
    </>
  )
}

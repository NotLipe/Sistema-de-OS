import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router'
import { data, isDemo } from './data'
import { useAction, ErrorBox } from './ui'
import { Login } from './pages/Login'
import { Orders } from './pages/Orders'
import { NewOrderPage } from './pages/NewOrder'
import { OrderPage } from './pages/Order'
import { Customers } from './pages/Customers'
import { CustomerPage } from './pages/Customer'

export function App() {
  const [user, setUser] = useState<string | null>()
  const { error, run } = useAction()
  useEffect(() => data.onUser(setUser), [])

  if (user === undefined) return <p className="empty">Carregando…</p>
  if (user === null) return <Login />

  return (
    <>
      {isDemo && <p className="demo">Demonstração: dados de exemplo, salvos só neste navegador</p>}
      <header>
        <Link to="/" className="brand">Ordens de Serviço</Link>
        <nav>
          <NavLink to="/" end>Ordens</NavLink>
          <NavLink to="/clientes">Clientes</NavLink>
          {!isDemo && <button type="button" className="link" title={user} onClick={() => run(() => data.signOut())}>Sair</button>}
        </nav>
      </header>
      <main>
        <ErrorBox message={error} />
        <Routes>
          <Route path="/" element={<Orders />} />
          <Route path="/nova" element={<NewOrderPage />} />
          <Route path="/os/:id" element={<OrderPage />} />
          <Route path="/clientes" element={<Customers />} />
          <Route path="/clientes/:id" element={<CustomerPage />} />
          <Route path="*" element={<p className="empty">Página não encontrada. <Link to="/">Voltar para as ordens</Link></p>} />
        </Routes>
      </main>
    </>
  )
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { isConfigured } from './data'
import '@fontsource-variable/nunito'
import './style.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isConfigured
      ? <BrowserRouter><App /></BrowserRouter>
      : <main className="login"><h1>Falta configurar o banco</h1><p>Preencha VITE_SUPABASE_URL e VITE_SUPABASE_KEY. O passo a passo está no README.</p></main>}
  </StrictMode>,
)

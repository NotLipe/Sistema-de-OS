import type { Data } from './types'
import { demoData } from './demo'
import { supabaseData } from './supabase'

export * from './types'
export { digits } from './text'
export { formatMoney, parseMoney } from './money'

const { VITE_DEMO, VITE_SUPABASE_URL, VITE_SUPABASE_KEY } = import.meta.env

export const isDemo = VITE_DEMO === 'true'
export const isConfigured = isDemo || Boolean(VITE_SUPABASE_URL && VITE_SUPABASE_KEY)

// So e usado depois que main.tsx confere isConfigured.
export const data: Data = isDemo
  ? demoData()
  : isConfigured ? supabaseData(VITE_SUPABASE_URL, VITE_SUPABASE_KEY) : (null as unknown as Data)

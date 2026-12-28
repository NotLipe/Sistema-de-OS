import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { handle } from './worker/index'

/** No computador, responde /api com o mesmo codigo que roda no Cloudflare. */
const api: Plugin = {
  name: 'api-local',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next()
      const reply = await handle(new Request(`http://localhost${req.url}`, { method: req.method }))
      res.statusCode = reply.status
      reply.headers.forEach((value, key) => res.setHeader(key, value))
      res.end(await reply.text())
    })
  },
}

export default defineConfig({ plugins: [react(), api] })

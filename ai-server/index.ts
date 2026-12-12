import { createServer } from 'node:http'
import { createApp } from './app'
import { serviceFromEnv } from './config'

/*
 * SwasthyaVaani AI server. Holds the AI key so it never reaches the browser.
 * Provider choice (Gemini by default, Claude as a switch) lives in ./config.ts.
 * With AI off every AI route returns 503 and the app uses its built-in rules.
 */

const port = Number(process.env.PORT ?? 8787)
const host = process.env.HOST ?? '127.0.0.1'

const { service, reason } = serviceFromEnv(process.env)
const server = createServer(createApp(service))

server.listen(port, host, () => {
  console.log(`[server] SwasthyaVaani AI server on http://${host}:${port}`)
  console.log(service ? `[server] AI ON: ${service.provider} (${service.model})` : `[server] AI OFF (${reason}): the app will use its built-in rules`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 3000).unref()
  })
}

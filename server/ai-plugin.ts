// Vite plugin: serves POST /api/generate-cards during `npm run dev` and `npm run preview`,
// calling Claude with ANTHROPIC_API_KEY from .env. The key stays on your machine's
// server process; it is never sent to the browser (it has no VITE_ prefix).
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { buildRequest, parseInput, readResponse } from '../supabase/functions/_shared/studyset.ts'

const MAX_BODY = 2 * 1024 * 1024

export function studyDeckAi(apiKey: string | undefined): Plugin {
  const key = apiKey?.trim() || undefined

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const send = (status: number, data: unknown) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(data))
    }
    if (req.method === 'GET') return send(200, { available: Boolean(key) })
    if (req.method !== 'POST') return send(405, { error: 'POST only' })
    if (!key) return send(501, { error: 'ANTHROPIC_API_KEY is not set in .env' })

    let raw = ''
    for await (const chunk of req) {
      raw += chunk
      if (raw.length > MAX_BODY) return send(413, { error: 'Text is too long' })
    }
    let body: unknown
    try { body = JSON.parse(raw) } catch { return send(400, { error: 'Invalid JSON body' }) }
    const input = parseInput(body)
    if ('error' in input) return send(400, input)

    const { default: Anthropic } = await import('@anthropic-ai/sdk')
    try {
      const client = new Anthropic({ apiKey: key })
      const response = await client.beta.messages.create(buildRequest(input))
      const [status, data] = readResponse(response)
      send(status, data)
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) return send(502, { error: 'ANTHROPIC_API_KEY was rejected — check the key in .env' })
      if (e instanceof Anthropic.RateLimitError) return send(429, { error: 'AI is busy, try again shortly.' })
      if (e instanceof Anthropic.APIError) return send(502, { error: `AI service error (${e.status})` })
      send(500, { error: (e as Error).message })
    }
  }

  // Must return nothing: Vite runs a returned function as a post-middleware hook.
  const mount = (server: { middlewares: { use: (path: string, fn: (req: IncomingMessage, res: ServerResponse) => void) => unknown } }) => {
    server.middlewares.use('/api/generate-cards', (req, res) => { void handle(req, res) })
  }

  return { name: 'studydeck-ai', configureServer: mount, configurePreviewServer: mount }
}

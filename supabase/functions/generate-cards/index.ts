// Supabase Edge Function (Deno): turns study material into flashcards and a quiz with Claude.
// Optional — only needed for a deployed site. Locally, `npm run dev` serves the same thing
// at /api/generate-cards using ANTHROPIC_API_KEY from .env.
// Deploy:  supabase functions deploy generate-cards
// Secret:  supabase secrets set ANTHROPIC_API_KEY=...
import Anthropic from 'npm:@anthropic-ai/sdk'
import { buildRequest, parseInput, readResponse } from '../_shared/studyset.ts'

const client = new Anthropic() // reads ANTHROPIC_API_KEY

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  let body: unknown
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON body' }, 400) }
  const input = parseInput(body)
  if ('error' in input) return json(input, 400)

  try {
    const response = await client.beta.messages.create(buildRequest(input))
    const [status, data] = readResponse(response)
    return json(data, status)
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'AI is busy, try again shortly.' }, 429)
    if (e instanceof Anthropic.APIError) return json({ error: `AI service error (${e.status})` }, 502)
    return json({ error: (e as Error).message }, 500)
  }
})

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

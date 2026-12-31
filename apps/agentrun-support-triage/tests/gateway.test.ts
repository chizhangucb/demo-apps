import { afterEach, expect, test } from 'bun:test'
import { getStatus, runTriage } from '../src/server/runner'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.VERCEL
  delete process.env.VERCEL_OIDC_TOKEN
})

test('live calls go through AI Gateway with the OIDC token and no Anthropic key', async () => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = `${b64({ alg: 'none' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`
  process.env.VERCEL_OIDC_TOKEN = token
  delete process.env.ANTHROPIC_API_KEY
  delete process.env.OPENROUTER_API_KEY
  delete process.env.TYPESAFE_API_KEY
  const sent: { url: string; auth: string | null; model: string }[] = []
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), auth: new Headers(init?.headers).get('authorization'), model: JSON.parse(String(init?.body)).model })
    return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', content: [{ type: 'text', text: 'no' }], usage: { input_tokens: 1, output_tokens: 1 } })
  }) as typeof fetch

  expect(getStatus().anthropic).toBe(true)
  await runTriage({ ticket: 'My account shows errors and the app keeps crashing', live: true }).catch(() => {})
  expect(sent.length).toBeGreaterThan(0)
  expect(sent[0]).toEqual({ url: 'https://ai-gateway.vercel.sh/v1/messages', auth: `Bearer ${token}`, model: 'anthropic/claude-sonnet-5' })
})

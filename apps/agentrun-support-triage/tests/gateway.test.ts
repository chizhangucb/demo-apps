import { afterEach, expect, test } from 'bun:test'
import { getStatus, runTriage } from '../src/server/runner'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.VERCEL
  delete process.env.VERCEL_OIDC_TOKEN
})

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
const token = `${b64({ alg: 'none' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`

test('live Jev and Claude calls go through AI Gateway with the OIDC token and no key', async () => {
  process.env.VERCEL_OIDC_TOKEN = token
  const sent: { url: string; auth: string | null; model: string }[] = []
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), auth: new Headers(init?.headers).get('authorization'), model: JSON.parse(String(init?.body)).model })
    if (String(url).includes('/typesafe/')) {
      const probabilities = { resolve: 0.05, investigate: 0.9, escalate: 0.05 }
      return Response.json({ model: 'typesafe-ai/jev', answers: { branch: { type: 'choice', choice: 'investigate', probabilities, confidence: 0.9 } }, usage: { input_tokens: 1, output_tokens: 1 } })
    }
    return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', content: [{ type: 'text', text: 'no' }], usage: { input_tokens: 1, output_tokens: 1 } })
  }) as typeof fetch

  expect(getStatus()).toMatchObject({ jev: 'gateway', anthropic: true })
  await runTriage({ ticket: 'My account shows errors and the app keeps crashing', live: true }).catch(() => {})
  expect(sent).toEqual([
    { url: 'https://ai-gateway.vercel.sh/typesafe/v1/systemone', auth: `Bearer ${token}`, model: 'typesafe-ai/jev' },
    { url: 'https://ai-gateway.vercel.sh/v1/messages', auth: `Bearer ${token}`, model: 'anthropic/claude-sonnet-5' },
  ])
})

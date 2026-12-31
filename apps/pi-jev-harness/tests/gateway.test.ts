import { afterEach, expect, test } from 'bun:test'
import { askGate, getStatus } from '../src/server/jev'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.VERCEL_OIDC_TOKEN
})

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
const token = `${b64({ alg: 'none' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`

test('live Jev goes through AI Gateway with the OIDC token and no key', async () => {
  process.env.VERCEL_OIDC_TOKEN = token
  const sent: { url: string; auth: string | null; model: string }[] = []
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), auth: new Headers(init?.headers).get('authorization'), model: JSON.parse(String(init?.body)).model })
    return Response.json({ model: 'typesafe-ai/jev', answers: { unsafe: { type: 'noul', noul: 0.2 } } })
  }) as typeof fetch

  expect(getStatus()).toEqual({ live: true, provider: 'gateway' })
  expect(await askGate({ gate: 'tool', task: 'list files', call: { tool: 'bash', args: 'ls' } })).toEqual({ noul: 0.2 })
  expect(sent).toEqual([{ url: 'https://ai-gateway.vercel.sh/typesafe/v1/systemone', auth: `Bearer ${token}`, model: 'typesafe-ai/jev' }])
})

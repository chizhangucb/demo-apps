import { afterEach, expect, test } from 'bun:test'
import { getStatus, triageMessages } from '../server/triage'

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
    return Response.json({
      model: 'typesafe-ai/jev',
      answers: {
        department: { type: 'choice', choice: 'billing', probabilities: { billing: 1 }, confidence: 1 },
        urgency: { type: 'score', score: 1, confidence: 1, probabilities: [] },
        humanReview: { type: 'noul', noul: 0.1 },
      },
    })
  }) as typeof fetch

  expect(getStatus()).toEqual({ provider: 'gateway' })
  expect((await triageMessages(['I was charged twice'])).provider).toBe('gateway')
  expect(sent).toEqual([{ url: 'https://ai-gateway.vercel.sh/typesafe/v1/systemone', auth: `Bearer ${token}`, model: 'typesafe-ai/jev' }])
})

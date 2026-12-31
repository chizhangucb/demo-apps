import 'server-only'
import { APIError, TypeSafeClient, choice, noul, score } from '@typesafe-ai/sdk'
import { getVercelOidcToken } from '@vercel/oidc'
import { QUESTIONS } from '@/lib/policy'
import type { DoneAnswer, GateRequest, ModelPickAnswer, ModelTier, Provider, StatusResponse, ToolGateAnswer } from '@/lib/types'

// Jev is reached through Vercel AI Gateway, which serves the TypeSafe API shape,
// so the official SDK works with the deployment's OIDC token. No API key.
const GATEWAY_URL = 'https://ai-gateway.vercel.sh/typesafe'
const JEV_MODEL = 'typesafe-ai/jev'

function provider(): Provider | null {
  return process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN?.trim() ? 'gateway' : null
}

export function getStatus(): StatusResponse {
  const p = provider()
  return { live: Boolean(p), provider: p }
}

async function client(): Promise<TypeSafeClient> {
  if (!provider()) throw new Error('Live mode needs an AI Gateway sign-in on the server.')
  return new TypeSafeClient({ apiKey: await getVercelOidcToken(), baseURL: GATEWAY_URL, defaultModel: JEV_MODEL })
}

const MODEL_QUESTIONS = {
  tier: choice(QUESTIONS.model.tier, QUESTIONS.model.tiers),
  complexity: score(QUESTIONS.model.complexity, QUESTIONS.model.complexityRubric),
}
const TOOL_QUESTIONS = { unsafe: noul(QUESTIONS.tool.unsafe, QUESTIONS.tool.criteria) }
const DONE_QUESTIONS = { done: score(QUESTIONS.done.score, QUESTIONS.done.rubric) }

export async function askGate(req: GateRequest): Promise<ModelPickAnswer | ToolGateAnswer | DoneAnswer> {
  const task = req.task.trim().slice(0, 2000)
  if (!task) throw new Error('Task is empty.')
  try {
    if (req.gate === 'model') {
      const { answers } = await (await client()).systemOne({ state: { task }, questions: MODEL_QUESTIONS })
      return {
        choice: answers.tier.choice as ModelTier,
        confidence: answers.tier.confidence,
        probabilities: answers.tier.probabilities as Record<ModelTier, number>,
        complexity: answers.complexity.score,
      }
    }
    if (req.gate === 'tool') {
      const { answers } = await (await client()).systemOne({
        state: { task, tool: req.call.tool.slice(0, 100), args: req.call.args.slice(0, 500) },
        questions: TOOL_QUESTIONS,
      })
      return { noul: answers.unsafe.noul }
    }
    const { answers } = await (await client()).systemOne({
      state: { task, tool_results: req.evidence.slice(0, 10).map((e) => e.slice(0, 500)), answer: req.answer.slice(0, 2000) },
      questions: DONE_QUESTIONS,
    })
    return { score: answers.done.score, confidence: answers.done.confidence }
  } catch (err) {
    if (err instanceof APIError) throw new Error(`Jev API error (HTTP ${err.status}): ${err.message}`)
    throw err
  }
}

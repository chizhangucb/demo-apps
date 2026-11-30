/**
 * The one place rates live. Source: https://platform.claude.com/docs/en/about-claude/pricing
 * Per million tokens, USD. Update FETCHED when you change a number.
 */
export const PRICING = {
  model: "claude-sonnet-5-5",
  modelLabel: "Claude Sonnet 5.5",
  fetched: "2026-11-30",
  source: "https://platform.claude.com/docs/en/about-claude/pricing",
  perMTok: {
    input: 2,
    cacheWrite5m: 2.5,
    cacheWrite1h: 4,
    cacheRead: 0.1,
    output: 10,
  },
} as const;

export type Rates = (typeof PRICING)["perMTok"];

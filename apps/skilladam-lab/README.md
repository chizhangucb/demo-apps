# SkillAdam Lab

Step through rounds of improving an agent skill (a short `SKILL.md` instruction file). Each round shows the score per test task, the memory of past fixes, the edit budget (how many lines this round may change) and the exact lines changed. Beside it, a plain "rewrite the whole skill each round" loop runs on the same tasks for comparison.

## What is live and what is scripted

- **Scripted replay (default, labelled SCRIPTED REPLAY):** three starter skills (code review with 6 tasks and 6 rounds, commit messages and bug triage with 3 tasks and 3 rounds). The per-task scores, memory texts and edits are authored data in `src/data/`, for illustration, not measured and not from the paper. The mechanics that read them are real code: line diff, edit budget, accept or reject gate, memory update. The page's summary line is computed from that data.
- **One live round on Claude (labelled LIVE CLAUDE):** paste your own skill. Claude works 3 built-in code review tasks with it, a judge scores each, a proposer edits the skill within a 6 changed line budget, the server checks the size in code (one retry if over), and the same 3 tasks run again. About 10 calls in two requests (`/api/round` with `step: "score"` then `"improve"`). Goes through Vercel AI Gateway with the deployment's OIDC token (no Anthropic key); without it the button is disabled and the page says live is off.
- **Not here:** the real SkillAdam tool (Python 3.10+, a signed-in Codex, Claude Code, Cursor or Copilot CLI), the paper's seven benchmarks, multi-round live runs, saved skills, accounts.

## Run it

```
bun install
bun run dev        # http://localhost:3000
bun run test
bun run lint
bun run build
```

| Env | Purpose |
| --- | --- |
| `VERCEL_OIDC_TOKEN` | Local only: `vercel link` then `vercel env pull` writes it (12 hours). On Vercel it comes with each request. |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5`. |

## Credit and license

A fresh TypeScript recreation of the idea in "SkillAdam: Stable and Efficient Skill Evolution for Agents" by Gaoyuan Li, Meihao Fan, Yizhe Liu, Shaolei Zhang, Ju Fan, Siyi Wang, Jiaheng Hou, Xudong Weng, Honghan Tian and Zang Li, https://arxiv.org/abs/2609.08944. Their code is at https://github.com/ruc-datalab/SkillAdam, licensed MIT (copyright 2026 Tencent). This app copies none of that code, prompts or images and makes no claim about the paper's results. The paper describes a memory of identified problems and past fix outcomes, and an edit budget set by how steady recent per-task gains are; the budget formula, tasks, prompts and numbers here are our own. If any SkillAdam text is ever adapted, add the Tencent MIT notice as `LICENSE-SkillAdam.md` in this folder.

Found via https://x.com/qingke_ai/status/2112744778953859500 and https://qingkeai.online/blog/awesome-rsi.

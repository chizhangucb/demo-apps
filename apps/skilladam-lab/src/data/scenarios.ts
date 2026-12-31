import type { Scenario } from "@/lib/types";
import { REVIEW_TASKS } from "./review-tasks";

/**
 * Authored replay data. Every score here is SCRIPTED for illustration: it is not a measurement and not
 * from the SkillAdam paper. The mechanics that read it (diff, budget, gate, memory) are real code.
 */
const review: Scenario = {
  id: "code-review",
  name: "Code review",
  goal: "Write code reviews that catch correctness bugs and say how to fix them.",
  tasks: REVIEW_TASKS,
  base: [
    "# Code review",
    "Review the diff the user gives you.",
    "Be helpful and polite.",
    "Look for problems in the code.",
    "Mention anything that looks wrong.",
    "Keep the review reasonably short.",
    "Say whether it is ready to merge.",
  ],
  baseScores: [0.2, 0.3, 0.4, 0.2, 0.3, 0.1],
  sa: [
    {
      problem: "Reviews say 'looks fine' and miss bugs at edges: loop ends, missing values.",
      fix: "Replace the vague 'look for problems' line with a concrete first checklist and ask for line numbers.",
      ops: [{ at: 3, remove: 1, insert: ["Check loop bounds, missing or null values and error paths first.", "Name the line for every problem."] }],
      scores: [0.5, 0.5, 0.4, 0.2, 0.3, 0.1],
    },
    {
      problem: "Injection and forgotten awaits are never flagged.",
      fix: "Add two short rules: string-built queries are security bugs, async calls must be awaited.",
      ops: [{ at: 5, remove: 0, insert: ["Treat strings built from user input as security bugs and ask for parameters.", "Every async call must be awaited or its failure handled."] }],
      scores: [0.5, 0.5, 0.8, 0.5, 0.3, 0.1],
    },
    {
      problem: "Leaks and races still slip through.",
      fix: "Rewrite the whole tail of the skill with a long list of everything to check.",
      ops: [
        {
          at: 7,
          remove: 3,
          insert: [
            "Then check, in this order: resources, locks, shared state, ordering,",
            "retries, timeouts, caching, logging, naming, types, tests and docs.",
            "For each area write one sentence even when nothing is wrong.",
            "Rate every finding from 1 to 5 and sort the list by rating.",
            "Group findings under headings: Security, Correctness, Performance.",
            "Never approve a change that touches shared state.",
            "Never approve a change without tests.",
            "End with a table of findings and a one line verdict.",
          ],
        },
      ],
      scores: [0.6, 0.6, 0.8, 0.6, 0.7, 0.5],
    },
    {
      problem: "Leaks (files, sockets) are still missed. The last big edit was reverted, so try something small.",
      fix: "Add just two lines about releasing resources on every path.",
      ops: [{ at: 7, remove: 0, insert: ["Make sure files, sockets and locks are released on every path, including errors.", "Prefer with blocks or try/finally."] }],
      scores: [0.5, 0.5, 0.8, 0.5, 0.7, 0.1],
    },
    {
      problem: "Reviews are long and bury the real bug.",
      fix: "Cap the number of findings.",
      ops: [{ at: 10, remove: 1, insert: ["Report at most three findings."] }],
      scores: [0.4, 0.5, 0.7, 0.5, 0.7, 0.1],
    },
    {
      problem: "Races on shared counters are never mentioned, and findings give no fix.",
      fix: "Add one race rule and replace the 'keep it short' line with 'impact plus one line fix'.",
      ops: [
        { at: 9, remove: 0, insert: ["Shared counters or caches used by many requests need a lock or an atomic update."] },
        { at: 10, remove: 1, insert: ["For each finding give the impact and a one line fix."] },
      ],
      scores: [0.7, 0.6, 0.9, 0.6, 0.8, 0.7],
    },
  ],
  rw: [
    {
      skill: [
        "# Code review",
        "Read the diff carefully and review it like a senior engineer.",
        "Look for bugs, edge cases and bad error handling.",
        "Point to the exact line of each problem.",
        "Explain why it matters.",
        "Be concise and polite.",
        "End with a merge verdict.",
      ],
      scores: [0.5, 0.4, 0.5, 0.2, 0.3, 0.1],
    },
    {
      skill: [
        "# Code review checklist",
        "1. Security first: injection, unsafe input, secrets.",
        "2. Then correctness: types, async calls, unawaited promises.",
        "3. Then style.",
        "Quote each line you flag.",
        "Be polite and brief.",
        "Finish with APPROVE or REQUEST CHANGES.",
      ],
      scores: [0.4, 0.3, 0.7, 0.6, 0.2, 0.2],
    },
    {
      skill: [
        "# Reviewer",
        "You are a careful reviewer. Think about what can fail at runtime.",
        "Check boundaries, null values and missing data.",
        "Check resources are always released.",
        "Give each finding a severity.",
        "Skip style nits.",
        "Say whether you would merge.",
      ],
      scores: [0.6, 0.5, 0.4, 0.5, 0.6, 0.1],
    },
    {
      skill: [
        "# Code review",
        "Review for performance and readability first.",
        "Flag unclear names and long functions.",
        "Check for bugs after that.",
        "Suggest a fix for each finding.",
        "Keep it to a short list.",
        "Verdict at the end.",
      ],
      scores: [0.3, 0.5, 0.6, 0.3, 0.7, 0.4],
    },
    {
      skill: [
        "# Review guide",
        "Look at concurrency, shared state and ordering.",
        "Check input handling and queries.",
        "Check error paths and cleanup.",
        "Quote the code you mean.",
        "Be direct.",
        "End with merge or do not merge.",
      ],
      scores: [0.5, 0.2, 0.8, 0.5, 0.4, 0.2],
    },
    {
      skill: [
        "# Code review",
        "Find every bug you can: bounds, null values, injection, unawaited async calls, leaks and races.",
        "For each, say where it is, why it matters and how to fix it.",
        "Skip style comments.",
        "Be brief and polite.",
        "End with merge or do not merge.",
      ],
      scores: [0.5, 0.4, 0.6, 0.6, 0.5, 0.4],
    },
  ],
};

const commit: Scenario = {
  id: "commit-message",
  name: "Commit message writer",
  goal: "Write short commit messages that say why the change was made.",
  tasks: [
    { id: "rename", title: "Rename a helper", code: "-def calc(x):\n+def total_price(items):", bug: "Imperative verb, under 60 characters, one body line on why." },
    { id: "bugfix", title: "Fix a crash", code: "-    return items[0]\n+    return items[0] if items else None", bug: "Names the crash on an empty list as the bug being fixed." },
    { id: "config", title: "Raise a timeout", code: "-TIMEOUT = 5\n+TIMEOUT = 30", bug: "Says why the timeout was raised, not only that it was." },
  ],
  base: ["# Commit message", "Write a commit message for the diff.", "Describe the changes.", "Make it professional."],
  baseScores: [0.3, 0.2, 0.3],
  sa: [
    {
      problem: "Messages restate the diff and never say why.",
      fix: "Ask for an imperative subject and a one line why.",
      ops: [{ at: 2, remove: 1, insert: ["Start with an imperative verb, under 60 characters.", "Add one body line that says why, not what."] }],
      scores: [0.6, 0.5, 0.5],
    },
    {
      problem: "Bug fixes do not name the bug.",
      fix: "Add a rule for bug fixes.",
      ops: [{ at: 5, remove: 0, insert: ["If the change fixes a bug, name the bug."] }],
      scores: [0.6, 0.7, 0.7],
    },
    {
      problem: "Messages feel flat.",
      fix: "Start every message with an emoji and a ticket tag.",
      ops: [{ at: 4, remove: 1, insert: ["Start with an emoji and a ticket tag."] }],
      scores: [0.4, 0.5, 0.6],
    },
  ],
  rw: [
    { skill: ["# Commit messages", "Write a clear commit message for this diff.", "Say what changed and why.", "Keep it short."], scores: [0.5, 0.4, 0.4] },
    { skill: ["# Commit style", "Use conventional commits: type(scope): subject.", "Add a body when needed.", "Mention issues."], scores: [0.4, 0.5, 0.3] },
    { skill: ["# Git messages", "Summarise the diff in one line under 60 characters.", "Explain the reason in a second paragraph.", "Name any bug fixed."], scores: [0.6, 0.6, 0.5] },
  ],
};

const triage: Scenario = {
  id: "bug-triage",
  name: "Bug report triage",
  goal: "Rate bug reports by severity and reply with what is needed next.",
  tasks: [
    { id: "data", title: "Orders disappear", code: "Report: after saving, my last three orders are gone. v2.3, Chrome.", bug: "Rates S1 (data loss) and cites the report." },
    { id: "color", title: "Wrong button colour", code: "Report: the Save button is grey on the settings page, I expected blue.", bug: "Rates S4 (cosmetic)." },
    { id: "vague", title: "It does not work", code: "Report: the app does not work.", bug: "Asks for steps and version before assigning severity." },
  ],
  base: ["# Triage", "Read the bug report.", "Decide how bad it is.", "Reply to the reporter."],
  baseScores: [0.2, 0.3, 0.2],
  sa: [
    {
      problem: "Severity is a gut call and varies.",
      fix: "Define four levels.",
      ops: [{ at: 2, remove: 1, insert: ["Rate severity S1 to S4: S1 data loss or outage, S2 broken main flow, S3 workaround exists, S4 cosmetic."] }],
      scores: [0.5, 0.5, 0.4],
    },
    {
      problem: "Vague reports get a severity anyway.",
      fix: "Ask for missing information first.",
      ops: [{ at: 3, remove: 0, insert: ["If steps or version are missing, ask for them before rating."] }],
      scores: [0.5, 0.7, 0.6],
    },
    {
      problem: "Replies do not show why.",
      fix: "Quote the supporting line.",
      ops: [{ at: 4, remove: 0, insert: ["Quote the report line that supports the severity."] }],
      scores: [0.7, 0.7, 0.8],
    },
  ],
  rw: [
    { skill: ["# Bug triage", "Read the report and classify it as critical, major or minor.", "Reply politely."], scores: [0.4, 0.4, 0.2] },
    { skill: ["# Triage bot", "Always ask the reporter for steps.", "Rate S1 to S4 afterwards."], scores: [0.3, 0.3, 0.5] },
    { skill: ["# Triage", "Rate the bug S1 to S4 and justify in one sentence.", "Ask follow up questions if needed."], scores: [0.5, 0.5, 0.5] },
  ],
};

export const SCENARIOS: Scenario[] = [review, commit, triage];

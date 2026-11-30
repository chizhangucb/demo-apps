/**
 * Turns a readable recipe into CSS scoped to one stage.
 * - @keyframes blocks are hoisted to the top level (they cannot nest) and renamed per scope.
 * - Everything else is wrapped in native CSS nesting under the scope selector.
 * - Slow motion multiplies every ms value; the reduced-motion preview forces that media block on.
 */
export type RecipeOptions = { slow?: number; reduce?: boolean };

function extractBlocks(css: string, at: string): { blocks: string[]; rest: string } {
  const blocks: string[] = [];
  let rest = "";
  let i = 0;
  while (i < css.length) {
    const start = css.indexOf(at, i);
    if (start === -1) {
      rest += css.slice(i);
      break;
    }
    rest += css.slice(i, start);
    const open = css.indexOf("{", start);
    let depth = 0;
    let j = open;
    for (; j < css.length; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    blocks.push(css.slice(start, j + 1));
    i = j + 1;
  }
  return { blocks, rest };
}

export function scaleDurations(css: string, factor: number): string {
  if (factor === 1) return css;
  return css.replace(/(\d+(?:\.\d+)?)ms\b/g, (_, n: string) => `${Math.round(Number(n) * factor)}ms`);
}

export function scopeRecipe(css: string, scope: string, suffix: string, opts: RecipeOptions = {}): string {
  let src = css.replace(/\/\*[\s\S]*?\*\//g, "");
  src = scaleDurations(src, opts.slow ?? 1);
  if (opts.reduce) src = src.replaceAll("@media (prefers-reduced-motion: reduce)", "@media all");
  const { blocks, rest } = extractBlocks(src, "@keyframes");
  const names = blocks.map((b) => /@keyframes\s+([\w-]+)/.exec(b)?.[1]).filter((n): n is string => Boolean(n));
  let body = rest;
  let frames = blocks.join("\n");
  for (const name of names) {
    const re = new RegExp(`\\b${name}\\b`, "g");
    body = body.replace(re, `${name}-${suffix}`);
    frames = frames.replace(re, `${name}-${suffix}`);
  }
  return `${frames}\n${scope} {\n${body}\n}`;
}

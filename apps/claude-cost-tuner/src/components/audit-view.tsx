"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_AUDIT_CHARS, scanPrompt, segments } from "@/lib/audit-scan";
import { fmtUsd } from "@/lib/cost";

interface Finding {
  quote: string;
  pattern: string;
  why: string;
  confidence: string;
}

export function AuditView({ initial, live }: { initial: string; live: boolean }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ findings: Finding[]; cleaned_prompt: string; ms: number; costUsd: number } | null>(null);
  const hits = useMemo(() => scanPrompt(text), [text]);
  const segs = useMemo(() => segments(text.slice(0, MAX_AUDIT_CHARS), hits), [text, hits]);
  const byLabel = useMemo(() => {
    const m = new Map<string, { group: string; why: string; count: number }>();
    for (const h of hits) {
      const e = m.get(h.label) ?? { group: h.group, why: h.why, count: 0 };
      e.count++;
      m.set(h.label, e);
    }
    return [...m.entries()];
  }, [hits]);

  async function audit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/audit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: text }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? String(res.status));
      setResult(j);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Prefilled with the leaky prompt. Its anti-patterns were planted for this demo from Anthropic&apos;s list, not taken from a customer prompt. Paste your own (up to{" "}
        {MAX_AUDIT_CHARS.toLocaleString("en-US")} characters).
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_AUDIT_CHARS} className="min-h-80 font-mono text-xs" aria-label="Prompt to audit" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {text.length.toLocaleString("en-US")} / {MAX_AUDIT_CHARS.toLocaleString("en-US")} characters
            </span>
            <div className="flex items-center gap-2">
              {!live && <span className="text-[11px] text-muted-foreground">Needs ANTHROPIC_API_KEY on the server.</span>}
              <Button onClick={audit} disabled={!live || busy || !text.trim()}>
                {busy ? "Auditing..." : "Audit with Claude"}
              </Button>
            </div>
          </div>
        </div>
        <div className="space-y-2" data-testid="scan">
          <div className="flex items-center gap-2">
            <Badge variant="outline">Quick pattern match</Badge>
            <span className="text-xs text-muted-foreground">
              {hits.length} span{hits.length === 1 ? "" : "s"} flagged, instant, in the browser
            </span>
          </div>
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md border bg-card p-3 font-mono text-xs leading-relaxed">
            {segs.map((s, i) =>
              s.hit ? (
                <mark key={i} title={`${s.hit.label}: ${s.hit.why}`} className="rounded-sm bg-amber-200 px-0.5 text-foreground">
                  {s.text}
                </mark>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )}
          </pre>
          <ul className="space-y-1.5">
            {byLabel.map(([label, e]) => (
              <li key={label} className="text-xs">
                <span className="font-medium">
                  {label} x{e.count}
                </span>{" "}
                <span className="text-muted-foreground">
                  ({e.group}) {e.why}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {error && <p className="rounded-md border border-rose-200 bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
      {result && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge>Claude audit</Badge>
              <span className="text-xs text-muted-foreground">
                {(result.ms / 1000).toFixed(1)} s, {fmtUsd(result.costUsd)}, system prompt: vendored prompt-audit.md
              </span>
            </div>
            <ul className="space-y-2">
              {result.findings.map((f, i) => (
                <li key={i} className="rounded-md border bg-card p-2 text-xs">
                  <p className="font-mono">&ldquo;{f.quote}&rdquo;</p>
                  <p className="mt-1">
                    <span className="font-medium">{f.pattern}</span> ({f.confidence}): <span className="text-muted-foreground">{f.why}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <span className="text-sm font-medium">Proposed cleaned prompt</span>
            <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-md border bg-card p-3 font-mono text-xs">{result.cleaned_prompt}</pre>
          </div>
        </div>
      )}
    </div>
  );
}

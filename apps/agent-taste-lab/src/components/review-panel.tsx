"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Inline } from "@/components/inline";
import type { Moment } from "@/lib/moments";
import { MAX_INPUT_CHARS, type ReviewResponse } from "@/lib/review-shared";

export function ReviewPanel({ moment }: { moment: Moment }) {
  const [code, setCode] = useState(moment.defaultCss);
  const [live, setLive] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [shownFor, setShownFor] = useState(moment.id);

  // A new moment resets the editor to that moment's default recipe.
  if (shownFor !== moment.id) {
    setShownFor(moment.id);
    setCode(moment.defaultCss);
    setResult(null);
  }

  useEffect(() => {
    fetch("/api/review", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { live: boolean }) => setLive(d.live))
      .catch(() => setLive(false));
  }, []);

  async function review() {
    setBusy(true);
    try {
      const r = await fetch("/api/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, moment: moment.id }),
      });
      setResult((await r.json()) as ReviewResponse);
    } catch (err) {
      setResult({ mode: "error", error: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  const over = code.length > MAX_INPUT_CHARS;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Review your own animation</h2>
          <p className="text-sm text-muted-foreground">
            Paste CSS or JSX. Claude Sonnet reviews it with Emil&apos;s <code className="font-mono text-[0.9em]">review-animations</code> skill and
            STANDARDS.md as its instructions.
          </p>
        </div>
        {live === null ? null : live ? (
          <Badge variant="secondary">Live review on</Badge>
        ) : (
          <Badge variant="outline">Live review is off on this deploy</Badge>
        )}
      </div>

      <Textarea
        value={code}
        onChange={(e) => setCode(e.target.value)}
        spellCheck={false}
        className="min-h-48 font-mono text-xs leading-relaxed"
        aria-label="Animation code to review"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={review} disabled={busy || over || code.trim().length === 0}>
          <Sparkles /> {busy ? "Reviewing..." : live === false ? "Show sample review" : "Review"}
        </Button>
        <span className={`text-xs ${over ? "text-red-600" : "text-muted-foreground"}`}>
          {code.length.toLocaleString("en-US")} / {MAX_INPUT_CHARS.toLocaleString("en-US")} characters
        </span>
      </div>

      {result && <ReviewResult result={result} title={moment.title} />}
    </section>
  );
}

function ReviewResult({ result, title }: { result: ReviewResponse; title: string }) {
  if (result.mode === "error") {
    return <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{result.error}</p>;
  }
  const { review } = result;
  return (
    <div className="flex flex-col gap-4">
      {result.mode === "sample" ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {result.reason} Below is a <b>sample review</b> of the {title} default recipe, written by hand in the skill&apos;s format. It does not
          reflect the text in the editor.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Live review by <code className="font-mono">{result.model}</code> in {(result.ms / 1000).toFixed(1)} s.
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Before</TableHead>
              <TableHead>After</TableHead>
              <TableHead>Why</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {review.findings.map((f, i) => (
              <TableRow key={i}>
                <TableCell className="align-top whitespace-normal">
                  <code className="font-mono text-xs">{f.before}</code>
                </TableCell>
                <TableCell className="align-top whitespace-normal">
                  <code className="font-mono text-xs">{f.after}</code>
                </TableCell>
                <TableCell className="min-w-56 align-top text-sm whitespace-normal">
                  <Inline text={f.why} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-col gap-3">
        {review.tiers.map((t) => (
          <div key={t.tier}>
            <h4 className="text-sm font-semibold">{t.tier}</h4>
            <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
              {t.points.map((p, i) => (
                <li key={i}>
                  <Inline text={p} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 text-sm">
        Decision:
        <Badge variant={review.decision === "Block" ? "destructive" : "default"}>{review.decision}</Badge>
      </div>
    </div>
  );
}

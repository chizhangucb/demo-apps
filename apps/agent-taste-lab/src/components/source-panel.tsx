const SHA = "cdc447ac47ade70daa931b5134a56f9ba0b26e95";

const LINKS = [
  { label: "Bookmark: Emil Kowalski on giving agents taste", href: "https://x.com/emilkowalski/status/2046556609585795084" },
  { label: "github.com/emilkowalski/skills", href: "https://github.com/emilkowalski/skills" },
  { label: "Essay: Agents with taste", href: "https://emilkowal.ski/ui/agents-with-taste" },
  { label: "Skill gallery: aiforui.dev/skills", href: "https://aiforui.dev/skills" },
  { label: "7 practical animation tips", href: "https://emilkowal.ski/ui/7-practical-animation-tips" },
  { label: "LICENSE (MIT)", href: `https://github.com/emilkowalski/skills/blob/${SHA}/LICENSE` },
];

export function SourcePanel() {
  return (
    <footer className="grid gap-6 rounded-2xl border bg-muted/40 p-5 text-sm md:grid-cols-[1fr_1.2fr]">
      <div className="flex flex-col gap-2">
        <h2 className="font-semibold">Source and credit</h2>
        <p className="text-muted-foreground">
          Rules, values and the review skill are by Emil Kowalski, MIT licensed, Copyright (c) 2026 Emil Kowalski. The review panel ships{" "}
          <code className="font-mono text-xs">review-animations/SKILL.md</code> and <code className="font-mono text-xs">STANDARDS.md</code> verbatim
          with the LICENSE beside them.
        </p>
        <p className="text-muted-foreground">
          Snapshot commit <code className="font-mono text-xs break-all">{SHA}</code> (2026-11-29). 61,507 GitHub stars, fetched 2026-11-30.
        </p>
        <p className="text-muted-foreground">
          The left side of every moment is reconstructed by hand from the skill&apos;s own flag list, not recorded from a real agent run. This demo is
          not affiliated with Emil Kowalski.
        </p>
      </div>
      <ul className="flex flex-col gap-1.5">
        {LINKS.map((l) => (
          <li key={l.href}>
            <a className="underline decoration-border underline-offset-4 hover:decoration-foreground" href={l.href} target="_blank" rel="noreferrer">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </footer>
  );
}

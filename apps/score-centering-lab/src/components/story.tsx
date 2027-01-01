import { Button } from "@/components/ui/button";

const ATTEMPTS = [
  { name: "A", line: "Asks for Friday 7pm, gets it, says: Your table is booked." },
  { name: "B", line: "Asks about the patio first, books, says: Your table is confirmed." },
  { name: "C", line: "Double checks the party size, books, says: Your table is reserved." },
  { name: "D", line: "Books straight away, says: Your table is ready." },
];

export function Story() {
  return (
    <section className="rounded-xl border p-4 sm:p-5">
      <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Scripted story, written for this demo</p>
      <h2 className="mt-1 text-lg font-semibold">Four tries at one booking</h2>
      <p className="mt-2 text-sm">You ask an assistant for a table for two on Friday at 7. In training it does the task four times, and a checker scores each try.</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {ATTEMPTS.map((a) => (
          <li key={a.name} className="bg-muted/40 rounded-lg border p-3 text-sm">
            <p className="font-semibold">Try {a.name}</p>
            <p className="text-muted-foreground mt-1">{a.line}</p>
            <p className="mt-2 font-mono text-emerald-700">score 1</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm">
        All four got the table, so all four score the same. No try is better than another, which means there is nothing to learn: the model should stay put. The catch is that the tries are written by a fast copy of the model (the sampler) while the learning happens in another (the trainer), and the two are never exactly alike. Below, watch what that does.
      </p>
      <Button asChild className="mt-3">
        <a href="#lab">Open the lab</a>
      </Button>
    </section>
  );
}

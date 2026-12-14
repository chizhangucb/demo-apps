import { Headline } from "@/components/lab/headline";
import { Stages } from "@/components/lab/stages";
import { Cost } from "@/components/lab/cost";
import { Skill } from "@/components/lab/skill";
import { Transfer } from "@/components/lab/transfer";
import { Tasks } from "@/components/lab/tasks";
import { Sources } from "@/components/lab/sources";

const NAV = [["stages", "Stages"], ["cost", "Cost"], ["skill", "carry"], ["transfer", "Transfer"], ["tasks", "Tasks"], ["sources", "Sources"]];

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b py-3 text-sm">
        <span className="font-semibold">Robota Harness Lab</span>
        {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="text-muted-foreground hover:text-foreground">{label}</a>)}
      </nav>
      <Headline />
      <Stages />
      <Cost />
      <Skill />
      <Transfer />
      <Tasks />
      <Sources />
    </main>
  );
}

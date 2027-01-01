import { Lab } from "@/components/lab";
import { Sources } from "@/components/sources";
import { Story } from "@/components/story";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-bold">Score Centering Lab</h1>
        <p className="text-muted-foreground mt-1 max-w-3xl text-sm">
          A model that learns from answers written by a slightly different copy of itself can wander off for no reason. Set how far apart the copies are, give every answer the same reward, and watch. Then turn the fix on. This is a toy: a 12 word model in your browser, not a language model.
        </p>
      </header>
      <Story />
      <Lab />
      <Sources />
    </main>
  );
}

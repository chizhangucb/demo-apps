const link = "underline underline-offset-2";

export function Sources() {
  return (
    <section className="space-y-3 rounded-xl border p-4 text-sm sm:p-5">
      <h2 className="text-lg font-semibold">What the fix does</h2>
      <p>
        Training nudges the model using each answer&apos;s &quot;score&quot;, the direction that would make that word more likely. Averaged over the model&apos;s own answers, those directions cancel out. Averaged over a slightly different copy&apos;s answers, they do not, and what is left over is drift. Score centering subtracts the copy&apos;s average score before the update, so the leftover is gone.
      </p>
      <p>
        <strong>What the paper says.</strong> On real language models (0.6B to 30B parameters) the authors report that score centering alone matches or beats the usual importance sampling corrections under quantization, with the gap growing as the mismatch gets worse. Its stated limit: it cancels drift only. The rest of the update is still measured under the sampler, and under severe staleness it did best combined with importance sampling. Their headline runs use deliberately severe mismatch.
      </p>
      <p>
        <strong>What is real here.</strong> Live in your browser: a toy model over 12 words, the sampling, the published loss rewritten in TypeScript, and each training step. Scripted: the booking story. This is a toy. Training a real language model needs GPUs and cannot run on Vercel, and nothing here reproduces the paper&apos;s results. No API key, no server.
      </p>
      <p>
        <strong>Credits.</strong> Method and reference code by Martin Marek and Max Ryabinin:{" "}
        <a className={link} href="https://arxiv.org/abs/2609.20807">paper</a>,{" "}
        <a className={link} href="https://github.com/martin-marek/score-centering">code</a> (MIT, Copyright (c) 2026 Martin Marek; <a className={link} href="/LICENSE-score-centering.txt">full notice</a>). The booking idea was sparked by{" "}
        <a className={link} href="https://x.com/chengxilics/status/2137981129064071188">Chengxi Li&apos;s walkthrough of RL through one restaurant booking</a>; the story here is our own.
      </p>
    </section>
  );
}

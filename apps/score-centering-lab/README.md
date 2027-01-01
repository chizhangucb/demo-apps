# Score Centering Lab

A toy model learns from answers written by a slightly different copy of itself. Every answer gets the same reward, so it should sit still. It drifts. Turn score centering on and the drift cancels.

```
bun install && bun run dev
```

- **Live:** a 12 word toy model, sampling, the published score centering loss rewritten in TypeScript (`src/core/loss.ts`), and each training step, all in the browser.
- **Scripted:** the booking story at the top of the page.
- **Toy:** training a real language model needs GPUs and cannot run on Vercel. Nothing here reproduces the paper's results. No API key, no server code.

## Tests

`bun test`. `tests/fixtures.json` comes from the repo's published JAX loss: `uv run --no-project --with jax python scripts/fixtures.py`.

## Credits

Score centering is by Martin Marek and Max Ryabinin: [paper](https://arxiv.org/abs/2609.20807), [code](https://github.com/martin-marek/score-centering) (MIT, Copyright (c) 2026 Martin Marek, notice in `public/LICENSE-score-centering.txt`). The booking idea was sparked by [Chengxi Li's walkthrough](https://x.com/chengxilics/status/2137981129064071188); the story here is our own.

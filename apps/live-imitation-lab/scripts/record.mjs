// Records the bundled sample session by driving the running app with a
// scripted person in a real browser (Playwright). It demonstrates until the
// policy starts episodes, then takes over (Space or drag) whenever the policy
// has not reached the target after a couple of seconds.
//
// Usage: node scripts/record.mjs <app url> <out json> [seconds] [media dir]
// With a media dir it also saves a screen recording and stills (never commit them).

import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";

// Playwright is not an app dependency; run with NODE_PATH pointing at a global install.
const { chromium } = createRequire(import.meta.url)("playwright");

const [url = "http://localhost:3000", out = "public/sample-session.json", secs = "150", media] =
  process.argv.slice(2);
const DURATION = Number(secs) * 1000;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 860 },
  deviceScaleFactor: media ? 2 : 1,
  ...(media ? { recordVideo: { dir: media, size: { width: 1280, height: 860 } } } : {}),
});
const page = await context.newPage();
await page.goto(url);
await page.waitForFunction(() => window.__lab);
const shots = {};
const shot = async (name) => {
  if (!media || shots[name]) return;
  shots[name] = true;
  await page.screenshot({ path: `${media}/${name}.png` });
};
if (media) mkdirSync(media, { recursive: true });
await page.waitForTimeout(800);
await shot("1-first-load");

const state = () => page.evaluate(() => window.__lab.state());
const toClient = (p) => page.evaluate(([x, y]) => window.__lab.worldToClient(x, y), [p.x, p.y]);
const sleep = (ms) => page.waitForTimeout(ms);

/** Move the pointer from the tip to the target, then hold until the episode ends. */
async function guide(useSpace, shotName) {
  let s = await state();
  const startEp = s.episodes;
  const from = s.tip;
  const to = s.target;
  const a = await toClient(from);
  await page.mouse.move(a.x, a.y);
  if (useSpace) await page.keyboard.down("Space");
  else await page.mouse.down();
  const steps = 22 + Math.floor(Math.random() * 10);
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    const wob = Math.sin(i * 0.5) * 0.06 * (1 - f);
    const p = await toClient({ x: from.x + (to.x - from.x) * f - wob, y: from.y + (to.y - from.y) * f + wob });
    await page.mouse.move(p.x, p.y);
    await sleep(45);
    if (shotName && i === Math.floor(steps * 0.6)) await shot(shotName);
  }
  for (let i = 0; i < 80; i++) {
    s = await state();
    if (s.episodes > startEp) break;
    await sleep(50);
  }
  if (useSpace) await page.keyboard.up("Space");
  else await page.mouse.up();
}

const t0 = Date.now();
let takeovers = 0;
while (Date.now() - t0 < DURATION) {
  let s = await state();
  if (s.phase !== "run") {
    await sleep(40);
    continue;
  }
  if (s.mode === "demo") {
    await sleep(250 + Math.random() * 400);
    await guide(false, "2-demo-in-progress");
    continue;
  }
  // policy episode: give it a few seconds, take over if it has not finished
  const ep = s.episodes;
  const patience = 3500 + Math.random() * 2000;
  const start = Date.now();
  let done = false;
  while (Date.now() - start < patience) {
    await sleep(60);
    s = await state();
    if (s.episodes > ep) {
      done = true;
      break;
    }
    if (Date.now() - start > 1500 && s.snap.ageMs >= 0) await shot("3-policy-running");
  }
  if (!done) {
    takeovers += 1;
    await guide(takeovers % 2 === 1, takeovers >= 3 ? "4-takeover" : null);
  }
}

const log = await page.evaluate(() => window.__lab.exportSession());
writeFileSync(out, JSON.stringify(log));
const pol = log.episodes.filter((e) => e.start === "policy");
console.log(
  JSON.stringify({
    episodes: log.episodes.length,
    policyEpisodes: pol.length,
    autonomous: pol.filter((e) => e.success && !e.tookOver).length,
    takeovers,
    finalLoss: log.snaps[log.snaps.length - 1]?.loss,
    lossAt: log.snaps.filter((_, i) => i % 40 === 0).map((s) => [Math.round(s.t / 1000), s.loss, s.mode]),
    firstDemoAt: log.firstDemoAt,
    firstAutoSuccessAt: log.firstAutoSuccessAt,
    secondsToFirstAuto:
      log.firstAutoSuccessAt !== null ? (log.firstAutoSuccessAt - log.firstDemoAt) / 1000 : null,
  }),
);
await page.screenshot({ path: media ? `${media}/live-end.png` : "/dev/null", fullPage: true });
await context.close();
await browser.close();

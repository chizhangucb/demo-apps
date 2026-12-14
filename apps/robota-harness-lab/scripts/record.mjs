// Captures proof stills and a short video of the running app.
// Usage: bun run dev --port 3123, then: node scripts/record.mjs <outDir> [baseUrl]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");

const out = process.argv[2] ?? "proof";
const base = process.argv[3] ?? "http://localhost:3123";
fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();

// Stills
{
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await wait(1800);
  await page.screenshot({ path: path.join(out, "1-first-load.png") });
  await page.locator("[data-stage=cons]").click();
  await wait(1500);
  await page.locator("#stages").screenshot({ path: path.join(out, "2-stages-consolidation.png") });
  await page.locator("[data-stage=post]").click();
  await wait(800);
  await page.locator("#stages").screenshot({ path: path.join(out, "2b-stages-post-training.png") });
  await page.locator("[data-baseline=none]").click();
  await page.getByTestId("clock-play").click();
  await wait(4500);
  await page.locator("#cost").screenshot({ path: path.join(out, "3a-cost-no-harness.png") });
  await page.locator("[data-baseline=pre]").click();
  await page.getByTestId("clock-play").click();
  await wait(4500);
  await page.locator("#cost").screenshot({ path: path.join(out, "3b-cost-pretraining.png") });
  await page.locator("#skill").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelectorAll('#skill li[data-state="done"]').length >= 3);
  await page.locator("#skill").screenshot({ path: path.join(out, "4-carry-walkthrough.png") });
  await page.locator("[data-model=astra]").click();
  await wait(900);
  await page.locator("#transfer").screenshot({ path: path.join(out, "5-transfer-astra.png") });
  await page.locator("#tasks").screenshot({ path: path.join(out, "5b-task-spotlight.png") });
  await page.locator("#sources").screenshot({ path: path.join(out, "6-sources.png") });
  await ctx.close();
}

// Short video
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, recordVideo: { dir: out, size: { width: 1280, height: 760 } } });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await wait(2500);
  const go = async (sel) => { await page.locator(sel).scrollIntoViewIfNeeded(); await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "start" }), sel); };
  await go("#stages");
  await wait(1200);
  await page.locator("[data-stage=cons]").click();
  await wait(2000);
  await page.locator("[data-stage=post]").click();
  await wait(2200);
  await go("#cost");
  await page.getByTestId("clock-play").click();
  await wait(3500);
  await page.locator("[data-baseline=pre]").click();
  await page.getByTestId("clock-play").click();
  await wait(3000);
  await go("#skill");
  await wait(4000);
  await go("#transfer");
  await wait(800);
  await page.locator("[data-model=astra]").click();
  await wait(1400);
  await page.locator("[data-model=pear]").click();
  await wait(1400);
  await go("#tasks");
  await wait(1500);
  await go("#sources");
  await wait(1500);
  const v = page.video();
  await ctx.close();
  fs.renameSync(await v.path(), path.join(out, "demo.webm"));
}
await browser.close();
console.log("done", fs.readdirSync(out));

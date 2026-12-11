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
  await page.locator("#headline").screenshot({ path: path.join(out, "1-headline.png") });
  const thumb = page.locator("#slider input[type=range]").first();
  await thumb.focus();
  for (let i = 0; i < 20; i++) await thumb.press("ArrowRight");
  await wait(400);
  const ratio = await page.getByTestId("compute-ratio").textContent();
  console.log("compute ratio", ratio);
  await page.locator("#slider").screenshot({ path: path.join(out, "2-slider-1000x.png") });
  await page.locator("#loss").screenshot({ path: path.join(out, "3-loss-explorer.png") });
  console.log("loss", await page.getByTestId("loss-value").textContent());
  await page.locator("#why").screenshot({ path: path.join(out, "4-why.png") });
  await page.locator("#sources").screenshot({ path: path.join(out, "5-sources.png") });
  await ctx.close();
}

// Video
{
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 760 },
    recordVideo: { dir: out, size: { width: 1280, height: 760 } },
  });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await wait(1500);
  await page.locator("#slider").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector("#slider").scrollIntoView({ block: "start" }));
  await wait(800);
  const thumb = page.locator("#slider input[type=range]").first();
  await thumb.focus();
  for (let i = 0; i < 40; i++) {
    await thumb.press("ArrowLeft");
    await wait(25);
  }
  for (let i = 0; i < 80; i++) {
    await thumb.press("ArrowRight");
    await wait(60);
  }
  await wait(800);
  await page.evaluate(() => document.querySelector("#loss").scrollIntoView({ block: "start", behavior: "smooth" }));
  await wait(1200);
  for (const name of ["ViT-T", "ViT-B", "ViT-H", "ViT-G"]) {
    await page.getByRole("radio", { name }).click();
    await wait(700);
  }
  const t = page.locator("#loss input[type=range]").first();
  await t.focus();
  for (let i = 0; i < 50; i++) {
    await t.press("ArrowLeft");
    await wait(40);
  }
  await page.getByRole("button", { name: /Full run/ }).click();
  await wait(1200);
  await page.evaluate(() => document.querySelector("#why").scrollIntoView({ block: "start", behavior: "smooth" }));
  await wait(2000);
  await page.evaluate(() => document.querySelector("#sources").scrollIntoView({ block: "start", behavior: "smooth" }));
  await wait(2000);
  const video = page.video();
  await ctx.close();
  fs.renameSync(await video.path(), path.join(out, "demo.webm"));
}

await browser.close();

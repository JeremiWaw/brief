// Usage: node scripts/shots.mjs <outDir> <path1> [path2...]   (BASE_URL, OWNER_EMAIL, OWNER_PASSWORD env; DEMO=1 skips login)
import { chromium } from "playwright";
import fs from "node:fs";
const [outDir, ...paths] = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://localhost:3100";
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const errors = [];
for (const [name, viewport, scheme] of [["desktop", { width: 1440, height: 1000 }, "light"], ["mobile", { width: 375, height: 812 }, "dark"]]) {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${name}: ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  if (!process.env.DEMO) {
    await page.goto(base + "/login");
    await page.fill("#email", process.env.OWNER_EMAIL);
    await page.fill("#password", process.env.OWNER_PASSWORD);
    await Promise.all([page.waitForURL(base + "/"), page.click("button[type=submit]")]);
    await page.waitForTimeout(Number(process.env.WAIT ?? 1500));
  }
  for (const p of paths) {
    await page.goto(base + p, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForTimeout(800);
    const file = `${outDir}/${name}${p.replace(/[^a-z0-9]+/gi, "_")}.png`;
    await page.screenshot({ path: file, fullPage: process.env.FULL === "1" });
    // detect horizontal overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(file, overflow > 0 ? `HORIZONTAL OVERFLOW ${overflow}px` : "");
  }
  await ctx.close();
}
await browser.close();
if (errors.length) console.log("CONSOLE ERRORS:\n" + [...new Set(errors)].join("\n"));

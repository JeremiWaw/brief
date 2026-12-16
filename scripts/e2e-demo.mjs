// Public demo isolation check: works without login and never calls private APIs. Usage: node scripts/e2e-demo.mjs <outDir>
import { chromium } from "playwright";
import fs from "node:fs";
const out = process.argv[2];
const base = process.env.BASE_URL ?? "http://localhost:3100";
fs.mkdirSync(out, { recursive: true });
const check = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"} ${msg}`); if (!cond) process.exitCode = 1; };
const browser = await chromium.launch();
const apiCalls = [];
const errors = [];
for (const [name, viewport, scheme] of [["desktop", { width: 1440, height: 1000 }, "light"], ["mobile", { width: 375, height: 812 }, "dark"]]) {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme });
  const page = await ctx.newPage();
  page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/")) apiCalls.push(r.url()); });
  page.on("pageerror", (e) => errors.push(e.message));
  for (const p of ["/demo", "/demo/recap", "/demo/recap?period=week", "/demo/feed?category=sports&topic=nba", "/demo/feed?category=ai", "/demo/article/a8", "/demo/watchlist", "/demo/search?q=warsaw", "/demo/settings", "/demo/categories"]) {
    const res = await page.goto(base + p, { waitUntil: "networkidle" });
    check(res.status() === 200 && page.url().includes("/demo"), `${name} ${p} loads without login`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `${name} ${p} no horizontal overflow`);
    check(await page.isVisible("text=Fictional sample stories"), `${name} ${p} shows demo banner`);
    await page.screenshot({ path: `${out}/${name}${p.replace(/[^a-z0-9]+/gi, "_")}.png`, fullPage: name === "desktop" && p === "/demo" });
  }
  await ctx.close();
}
check(apiCalls.length === 0, `demo made no private API calls (${apiCalls.length})`);
// Anonymous access to private surfaces
for (const p of ["/", "/feed", "/settings", "/article/00000000-0000-0000-0000-000000000000"]) {
  const r = await fetch(base + p, { redirect: "manual" });
  check(r.status === 307 && (r.headers.get("location") ?? "").endsWith("/login"), `anon ${p} redirected to login`);
}
for (const p of ["/api/refresh", "/api/ai"]) {
  const r = await fetch(base + p, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: '{"trigger":"manual"}' });
  check(r.status === 401, `anon POST ${p} → 401`);
  const r2 = await fetch(base + p, { method: "POST", headers: { cookie: `${base.startsWith("https") ? "__Host-" : ""}brief_session=forged-token-value`, origin: base, "content-type": "application/json" }, body: '{"trigger":"manual"}' });
  check(r2.status === 401, `forged session POST ${p} → 401`);
}
await browser.close();
console.log(errors.length ? "PAGE ERRORS:\n" + [...new Set(errors)].join("\n") : "no page errors");

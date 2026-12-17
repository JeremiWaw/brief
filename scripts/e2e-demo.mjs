import { chromium } from "playwright";
import fs from "node:fs";
const out = process.argv[2];
const base = process.env.BASE_URL ?? "http://localhost:3100";
fs.mkdirSync(out, { recursive: true });
const check = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"} ${msg}`); if (!cond) process.exitCode = 1; };
const browser = await chromium.launch();
const apiCalls = [];
const errors = [];
const pages = ["/demo", "/demo/week", "/demo/week?w=previous", "/demo/follows", "/demo/settings"];
for (const [name, viewport, scheme] of [["desktop", { width: 1440, height: 1000 }, "light"], ["mobile", { width: 375, height: 812 }, "dark"]]) {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme });
  const page = await ctx.newPage();
  page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/")) apiCalls.push(r.url()); });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  for (const p of pages) {
    const res = await page.goto(base + p, { waitUntil: "networkidle" });
    check(res.status() === 200 && page.url().includes("/demo"), `${name} ${p} loads without login`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `${name} ${p} no horizontal overflow (${overflow})`);
    check(await page.isVisible("text=Fictional sample editions"), `${name} ${p} shows demo banner`);
    check((await page.locator("h1").count()) === 1, `${name} ${p} has one h1`);
    await page.screenshot({ path: `${out}/${name}${p.replace(/[^a-z0-9]+/gi, "_")}.png`, fullPage: name === "desktop" && p === "/demo" });
  }
  await ctx.close();
}

const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
await page.goto(base + "/demo", { waitUntil: "networkidle" });
const sections = await page.locator("main section[aria-labelledby^=sec-] h2").allTextContents();
check(sections.length >= 3, `Today has category sections (${sections.join(", ")})`);
check(await page.isVisible("#sec-sports ~ p a:has-text('NBA')"), "Sports section links standings");
check(await page.isVisible("text=Following: Harbor City Hawks"), "followed story is marked");
check(await page.isVisible("li:has-text('Left:')") && await page.isVisible("li:has-text('Right:')"), "takes are labelled by perspective");
check(await page.isVisible("li:has-text('Expert:')"), "sports take is labelled Expert");
const openDetails = await page.locator("main details[open]").count();
check(openDetails === 0, `source lists start collapsed (${openDetails} open)`);
const firstSources = page.locator("main details").first();
await firstSources.locator("summary").click();
const sourceLink = firstSources.locator("a").first();
check(await sourceLink.isVisible(), "source list expands on click");
check((await sourceLink.getAttribute("target")) === "_blank", "source link opens in a new tab");
check(/noopener/.test(await sourceLink.getAttribute("rel")) && /noreferrer/.test(await sourceLink.getAttribute("rel")), "source link has rel noopener noreferrer");
check(await page.isVisible("text=Demo edition: fictional stories"), "demo note shown");
await page.goto(base + "/demo/week", { waitUntil: "networkidle" });
check((await page.getAttribute("nav a[aria-current=page]", "href")) === "/demo/week", "This week tab is current");
await page.click("text=Last week");
await page.waitForURL("**/demo/week?w=previous");
check(await page.isVisible("text=No data for:"), "previous week shows the gap note");
await page.goto(base + "/demo/settings", { waitUntil: "networkidle" });
check(await page.locator("fieldset[disabled]").count() > 0, "demo settings are read-only");
for (const s of await page.locator("section[aria-labelledby=s-src] details > summary").all()) await s.click();
check(await page.isVisible("text=Touchline Analytics"), "commentary source listed");
await page.goto(base + "/demo/follows", { waitUntil: "networkidle" });
check(await page.isVisible("h2:has-text('Harbor City Hawks')"), "follows listed");
await ctx.close();

check(apiCalls.length === 0, `demo made no private API calls (${apiCalls.length})`);
for (const p of ["/", "/week", "/follows", "/settings"]) {
  const r = await fetch(base + p, { redirect: "manual" });
  check(r.status === 307 && (r.headers.get("location") ?? "").endsWith("/login"), `anon ${p} redirected to login`);
}
for (const p of ["/api/refresh", "/api/edition"]) {
  const body = p === "/api/edition" ? '{"period":"day"}' : '{"trigger":"manual"}';
  const r = await fetch(base + p, { method: "POST", headers: { "content-type": "application/json", origin: base }, body });
  check(r.status === 401, `anon POST ${p} → 401`);
  const r2 = await fetch(base + p, { method: "POST", headers: { cookie: `${base.startsWith("https") ? "__Host-" : ""}brief_session=forged-token-value`, origin: base, "content-type": "application/json" }, body });
  check(r2.status === 401, `forged session POST ${p} → 401`);
}
await browser.close();
console.log(errors.length ? "PAGE ERRORS:\n" + [...new Set(errors)].join("\n") : "no page errors");
if (errors.length) process.exitCode = 1;

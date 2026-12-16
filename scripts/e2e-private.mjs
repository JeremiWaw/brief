// End-to-end check of the private app in a real browser. Usage: node scripts/e2e-private.mjs <outDir>
import { chromium } from "playwright";
import fs from "node:fs";
const out = process.argv[2];
const base = process.env.BASE_URL ?? "http://localhost:3100";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const check = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"} ${msg}`); if (!cond) process.exitCode = 1; };

const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(base + "/login");
await page.fill("#email", process.env.OWNER_EMAIL);
await page.fill("#password", "wrong-password-123");
await page.click("button[type=submit]");
await page.waitForSelector("#login-error");
check((await page.textContent("#login-error")).includes("Incorrect"), "wrong password rejected");
check((await page.inputValue("#email")) === process.env.OWNER_EMAIL, "email preserved after failed login");
await page.fill("#password", process.env.OWNER_PASSWORD);
await Promise.all([page.waitForURL(base + "/"), page.click("button[type=submit]")]);
check(true, "login succeeded");
check(await page.isVisible("text=Daily Brief"), "Today shows Daily Brief");

// Watchlist: add a watch with a common term
await page.goto(base + "/watchlist");
await page.fill("#w-name-new", "Trump");
await page.fill("#w-terms-new", "Trump, Biały Dom");
await page.click("text=Add to watchlist");
await page.waitForSelector("text=Watch added.", { timeout: 15000 });
await page.reload();
check(await page.isVisible("h2:has-text('Trump')"), "watch item persisted");
await page.screenshot({ path: `${out}/watchlist.png`, fullPage: false });

// Search
await page.goto(base + "/search?q=ukraine");
const results = await page.locator("main article").count();
check(results > 0, `search returns results (${results})`);
await page.screenshot({ path: `${out}/search.png` });

// Feed filters
await page.goto(base + "/feed?category=poland&view=list");
check((await page.locator("main article").count()) > 0, "category feed has stories");
await page.screenshot({ path: `${out}/feed-list.png` });
await page.goto(base + "/feed?sort=relevance");
await page.screenshot({ path: `${out}/feed-grid.png` });

// Article
await page.goto(base + "/");
const href = await page.locator("a[href^='/article/']").first().getAttribute("href");
await page.goto(base + href);
check(await page.isVisible("text=AI summary"), "article page renders");
const ext = await page.locator("a[target=_blank]").first().getAttribute("href");
check(/^https?:\/\//.test(ext), `original link present (${ext?.slice(0, 50)})`);
await page.screenshot({ path: `${out}/article.png`, fullPage: true });
// Feedback toggles; compare against the prior state so repeated runs stay valid, then restore it.
const likeBtn = "button:has-text('More like this')";
const before = (await page.getAttribute(likeBtn, "aria-pressed")) === "true";
await page.click(likeBtn);
await page.waitForFunction(([sel, prev]) => (document.querySelector(sel)?.getAttribute("aria-pressed") === "true") !== prev, [likeBtn.replace(":has-text('More like this')", ""), before]).catch(() => {});
await page.waitForTimeout(800);
await page.reload();
const after = (await page.getAttribute(likeBtn, "aria-pressed")) === "true";
check(after !== before, `feedback toggled and persisted (${before} → ${after})`);
await page.click(likeBtn);
await page.waitForTimeout(1500);

// Settings
await page.goto(base + "/settings");
check(await page.isVisible("text=Healthy"), "source health shown");
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/settings.png`, fullPage: false, caret: "initial" });

// Mobile
const m = await browser.newContext({ viewport: { width: 375, height: 812 }, colorScheme: "dark", storageState: await ctx.storageState() });
const mp = await m.newPage();
for (const p of ["/", "/categories", "/watchlist", "/settings", "/search?q=gra", href]) {
  await mp.goto(base + p);
  await mp.waitForTimeout(600);
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `mobile ${p} no horizontal overflow (${overflow})`);
  await mp.screenshot({ path: `${out}/m${p.replace(/[^a-z0-9]+/gi, "_")}.png` });
}
await browser.close();
console.log(errors.length ? "CONSOLE ERRORS:\n" + [...new Set(errors)].join("\n") : "no console errors");

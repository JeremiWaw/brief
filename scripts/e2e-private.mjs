// End-to-end check of the private app in a real browser. Usage: node scripts/e2e-private.mjs <outDir>
// Leaves no data behind: the test watch is removed at the end and feedback is restored.
import { chromium } from "playwright";
import fs from "node:fs";
const out = process.argv[2];
const base = process.env.BASE_URL ?? "http://localhost:3100";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const check = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"} ${msg}`); if (!cond) process.exitCode = 1; };
const WATCH = "e2e-test-watch";

const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(base + "/login");
check((await page.textContent("button[type=submit]")).includes("Zaloguj"), "login page is Polish by default");
await page.fill("#email", process.env.OWNER_EMAIL);
await page.fill("#password", "wrong-password-123");
await page.click("button[type=submit]");
await page.waitForSelector("#login-error");
check((await page.textContent("#login-error")).includes("Nieprawidłowy"), "wrong password rejected (Polish message)");
check((await page.inputValue("#email")) === process.env.OWNER_EMAIL, "email preserved after failed login");
await page.fill("#password", process.env.OWNER_PASSWORD);
await Promise.all([page.waitForURL(base + "/"), page.click("button[type=submit]")]);
check(true, "login succeeded");
// The owner may use either language: remember it, run the checks in Polish, restore it at the end.
await page.goto(base + "/settings");
const ownerLang = (await page.getAttribute("button[role=radio][aria-checked=true][lang]", "lang")) ?? "pl";
if (ownerLang !== "pl") {
  await page.click("button[role=radio]:has-text('Polski')");
  await page.waitForSelector("h1:has-text('Ustawienia')", { timeout: 15000 });
}
await page.goto(base + "/");
// Let the on-open refresh finish so new sources are fetched.
await page.waitForFunction(() => !document.body.innerText.includes("Sprawdzam źródła"), null, { timeout: 120_000 }).catch(() => {});
await page.reload();
check(await page.isVisible("h2:has-text('Przegląd dnia')"), "Today shows the daily recap");
check((await page.locator("section[aria-labelledby=recap-day] li").count()) > 0, "daily recap has lines");
// With AI configured, "preparing" must resolve to either the AI recap or a failure note (never spin forever).
const settled = await page.waitForFunction(() => !document.body.innerText.includes("Przygotowuję przegląd AI"), null, { timeout: 90_000 }).then(() => true, () => false);
check(settled, "AI recap preparation settles");
const badge = (await page.textContent("section[aria-labelledby=recap-day]")) ?? "";
console.log(`INFO recap mode: ${badge.includes("Bez AI") ? (badge.includes("niedostępne") ? "AI failed (note shown)" : "no AI") : "AI"}`);
check(await page.isVisible("h2:has-text('Najważniejsze')"), "Today shows Top Stories");
const sections = await page.locator("main section").evaluateAll((els) => els.map((e) => e.getAttribute("aria-labelledby")));
check(sections.every((id) => ["recap-day", "watch-h", "top-h"].includes(id)), `no per-category sections on Today (${sections.join(",")})`);
check(await page.isVisible("main a:has-text('Wszystkie historie')"), "link to All stories");
await page.screenshot({ path: `${out}/today.png`, fullPage: true });

// Recap page, weekly
await page.goto(base + "/recap?period=week");
check(await page.isVisible("h2:has-text('Przegląd tygodnia')"), "weekly recap renders");
check(await page.isVisible("text=Temat tygodnia"), "weekly recap has a story of the week");
await page.screenshot({ path: `${out}/recap-week.png`, fullPage: true });

// Watchlist: add, reject duplicate, appears once
await page.goto(base + "/watchlist");
await page.fill("#w-name-new", WATCH);
await page.fill("#w-terms-new", "Trump, Biały Dom");
await page.click("text=Dodaj do obserwowanych");
await page.waitForSelector("text=Dodano.", { timeout: 15000 });
await page.fill("#w-name-new", WATCH.toUpperCase());
await page.fill("#w-terms-new", "Trump");
await page.click("text=Dodaj do obserwowanych");
await page.waitForSelector("text=Już to obserwujesz.", { timeout: 15000 });
check(true, "duplicate watch name rejected");
await page.reload();
check((await page.locator(`h2:has-text('${WATCH}')`).count()) === 1, "watch item persisted exactly once");
await page.goto(base + "/");
const chips = await page.locator(`#watch-h ~ a:has-text('${WATCH}')`).count();
check(chips <= 1, `watch appears at most once on Today (${chips})`);

// Sports topics
await page.goto(base + "/feed?category=sports&topic=nba&view=list");
check((await page.locator("main article").count()) > 0, "Sports → NBA filter has stories");
await page.screenshot({ path: `${out}/feed-sports-nba.png` });
await page.goto(base + "/feed?category=music");
check((await page.locator("main article").count()) > 0, "Music category has stories");

// Search
await page.goto(base + "/search?q=ukraine");
const results = await page.locator("main article").count();
check(results > 0, `search returns results (${results})`);

// Article
await page.goto(base + "/feed");
const href = await page.locator("a[href^='/article/']").first().getAttribute("href");
await page.goto(base + href);
check(await page.isVisible("text=Podsumowanie AI"), "article page renders");
const ext = await page.locator("a[target=_blank]").first().getAttribute("href");
check(/^https?:\/\//.test(ext), `original link present (${ext?.slice(0, 50)})`);
const likeBtn = "button:has-text('Więcej takich')";
const before = (await page.getAttribute(likeBtn, "aria-pressed")) === "true";
await page.click(likeBtn);
await page.waitForTimeout(1200);
await page.reload();
const after = (await page.getAttribute(likeBtn, "aria-pressed")) === "true";
check(after !== before, `feedback toggled and persisted (${before} → ${after})`);
await page.click(likeBtn);
await page.waitForTimeout(1500);

// Settings + language switch round trip
await page.goto(base + "/settings");
check(await page.isVisible("text=Działa"), "source health shown");
check((await page.locator("text=Kariera").count()) === 0, "Career category is gone");
await page.click("button[role=radio]:has-text('English')");
await page.waitForSelector("h1:has-text('Settings')", { timeout: 15000 });
await page.goto(base + "/");
check(await page.isVisible("h2:has-text('Daily recap')"), "switching to English changes the interface");
await page.goto(base + "/settings");
await page.click("button[role=radio]:has-text('Polski')");
await page.waitForSelector("h1:has-text('Ustawienia')", { timeout: 15000 });
check(true, "switched back to Polish");
await page.screenshot({ path: `${out}/settings.png`, fullPage: false, caret: "initial" });

// Mobile
const m = await browser.newContext({ viewport: { width: 375, height: 812 }, colorScheme: "dark", storageState: await ctx.storageState() });
const mp = await m.newPage();
for (const p of ["/", "/recap", "/recap?period=week", "/categories", "/watchlist", "/settings", "/search?q=gra", "/feed?category=sports", href]) {
  await mp.goto(base + p);
  await mp.waitForTimeout(600);
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `mobile ${p} no horizontal overflow (${overflow})`);
  await mp.screenshot({ path: `${out}/m${p.replace(/[^a-z0-9]+/gi, "_")}.png`, fullPage: p === "/" });
}

// Cleanup: remove the test watch, restore the owner's language
await page.goto(base + "/watchlist");
await page.click(`section:has(h2:has-text('${WATCH}')) summary`);
await page.click(`button:has-text('Usuń „${WATCH}”')`);
await page.waitForTimeout(1500);
await page.reload();
check((await page.locator(`h2:has-text('${WATCH}')`).count()) === 0, "test watch removed");
if (ownerLang !== "pl") {
  await page.goto(base + "/settings");
  await page.click("button[role=radio]:has-text('English')");
  await page.waitForSelector("h1:has-text('Settings')", { timeout: 15000 });
}
check(true, `owner language restored (${ownerLang})`);

await browser.close();
console.log(errors.length ? "CONSOLE ERRORS:\n" + [...new Set(errors)].join("\n") : "no console errors");

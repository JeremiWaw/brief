import { chromium } from "playwright";
import fs from "node:fs";
const out = process.argv[2];
const base = process.env.BASE_URL ?? "http://localhost:3100";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const check = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"} ${msg}`); if (!cond) process.exitCode = 1; };
const FOLLOW = "e2e-test-follow";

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

await page.goto(base + "/settings");
const ownerLang = (await page.getAttribute("button[role=radio][aria-checked=true][lang]", "lang")) ?? "pl";
if (ownerLang !== "pl") {
  await page.click("button[role=radio]:has-text('Polski')");
  await page.waitForSelector("h1:has-text('Ustawienia')", { timeout: 15000 });
}

await page.goto(base + "/");
await page.waitForFunction(() => !document.body.innerText.includes("Sprawdzam źródła"), null, { timeout: 120_000 }).catch(() => {});
await page.reload();
check((await page.locator("h1").count()) === 1, "Today has one h1");
const settled = await page.waitForFunction(() => !document.body.innerText.includes("Przygotowuję wydanie AI"), null, { timeout: 90_000 }).then(() => true, () => false);
check(settled, "AI edition preparation settles");
const header = (await page.textContent("main header")) ?? "";
console.log(`INFO edition mode: ${header.includes("Nagłówki") ? "extractive" : "AI"}`);
const sections = await page.locator("main section[aria-labelledby^=sec-]").count();
const empty = await page.isVisible("text=Brak świeżych historii");
check(sections > 0 || empty, `Today shows sections (${sections}) or the empty state`);
const openDetails = await page.locator("main details[open]").count();
check(openDetails === 0, "source lists start collapsed");
const ext = page.locator("main details a[target=_blank]").first();
if (await ext.count()) check(/noopener/.test(await ext.getAttribute("rel")), "source links use rel noopener");
await page.screenshot({ path: `${out}/today.png`, fullPage: true });

await page.goto(base + "/week");
check(await page.isVisible("nav a[aria-current=page]:has-text('Ten tydzień')"), "week page defaults to this week");
await page.click("text=Poprzedni tydzień");
await page.waitForURL("**/week?w=previous");
check(await page.isVisible("h1:has-text('Tydzień')"), "previous week renders");
await page.waitForFunction(() => !document.body.innerText.includes("Przygotowuję wydanie AI"), null, { timeout: 90_000 }).catch(() => {});
await page.screenshot({ path: `${out}/week-previous.png`, fullPage: true });

await page.goto(base + "/follows");
await page.fill("#f-name-new", FOLLOW);
await page.fill("#f-terms-new", "Trump, Biały Dom");
await page.click("text=Dodaj do obserwowanych");
await page.waitForSelector("text=Dodano.", { timeout: 15000 });
await page.fill("#f-name-new", FOLLOW.toUpperCase());
await page.fill("#f-terms-new", "Trump");
await page.click("text=Dodaj do obserwowanych");
await page.waitForSelector("text=Już to obserwujesz.", { timeout: 15000 });
check(true, "duplicate follow name rejected");
await page.reload();
check((await page.locator(`h2:has-text('${FOLLOW}')`).count()) === 1, "follow persisted exactly once");

await page.goto(base + "/settings");
for (const s of await page.locator("section[aria-labelledby=s-src] details > summary").all()) await s.click();
check(await page.isVisible("text=Działa"), "source health shown");
check(await page.isVisible("h2:has-text('Działy')"), "sections settings shown");
await page.click("button[role=radio]:has-text('English')");
await page.waitForSelector("h1:has-text('Settings')", { timeout: 15000 });
await page.goto(base + "/");
check(await page.isVisible("nav >> text=Follows"), "switching to English changes the interface");
await page.goto(base + "/settings");
await page.click("button[role=radio]:has-text('Polski')");
await page.waitForSelector("h1:has-text('Ustawienia')", { timeout: 15000 });
check(true, "switched back to Polish");

const m = await browser.newContext({ viewport: { width: 375, height: 812 }, colorScheme: "dark", storageState: await ctx.storageState() });
const mp = await m.newPage();
for (const p of ["/", "/week", "/week?w=previous", "/follows", "/settings"]) {
  await mp.goto(base + p);
  await mp.waitForTimeout(600);
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `mobile ${p} no horizontal overflow (${overflow})`);
  await mp.screenshot({ path: `${out}/m${p.replace(/[^a-z0-9]+/gi, "_")}.png`, fullPage: p === "/" });
}

await page.goto(base + "/follows");
await page.click(`li:has(h2:has-text('${FOLLOW}')) summary`);
await page.click(`button:has-text('Usuń „${FOLLOW}”')`);
await page.waitForTimeout(1500);
await page.reload();
check((await page.locator(`h2:has-text('${FOLLOW}')`).count()) === 0, "test follow removed");
if (ownerLang !== "pl") {
  await page.goto(base + "/settings");
  await page.click("button[role=radio]:has-text('English')");
  await page.waitForSelector("h1:has-text('Settings')", { timeout: 15000 });
}
check(true, `owner language restored (${ownerLang})`);

await browser.close();
console.log(errors.length ? "CONSOLE ERRORS:\n" + [...new Set(errors)].join("\n") : "no console errors");

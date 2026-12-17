import { describe, expect, it } from "vitest";
import { isNoise } from "@/lib/ingest/noise";
import { selectItems } from "@/lib/ingest/refresh";
import type { ParsedItem } from "@/lib/feeds/parse";

const item = (title: string, url = "https://news.example/a/1") => ({ title, url });

describe("noise filter", () => {
  it.each([
    "LIVE: Election night results as they come in",
    "Ukraine war live updates: talks resume in Geneva",
    "Champions League final – as it happened",
    "Sejm głosuje nad budżetem. Relacja na żywo",
    "NA ŻYWO: Wybory prezydenckie 2026",
    "Legia – Lech [NA ŻYWO]",
    "Quiz: How well do you know this week's news?",
    "Quiz wiedzy o PRL. Sprawdź się!",
    "Your horoscope for Friday, December 18",
    "Horoskop dzienny na sobotę",
    "In pictures: Christmas markets across Europe",
    "Tak wyglądał koncert w Spodku [ZDJĘCIA]",
    "Gala sportu w Krakowie (GALERIA)",
    "Artykuł sponsorowany: Najlepsze lokaty grudnia",
    "Sponsored: Save on your energy bill this winter",
    "The best Black Friday TV deals we've found",
    "Get 40% off noise-cancelling headphones today",
    "Kod rabatowy na święta do sklepu",
    "Podcast: The week in AI, episode 42",
    "Watch: Highlights from the derby",
    "Lakers vs Celtics odds, picks and predictions",
    "Typy bukmacherskie na mecz Polska – Holandia",
    "Today's Wordle hint and answer #1650",
    "Anthropic, PBC (ANT) stock price, news, quote and history",
  ])("drops %s", (title) => expect(isNoise(item(title))).toBe(true));

  it.each([
    "Parliament passes the 2027 budget after a late-night vote",
    "Sejm uchwalił budżet na 2027 rok",
    "Live Nation fined over ticket pricing",
    "Police release photos of suspect in Warsaw robbery",
    "Policja opublikowała zdjęcia podejrzanego o napad",
    "State-sponsored hackers breached ministry email, officials say",
    "EU and US reach deals on steel tariffs",
    "Trump says best trade deals are still to come",
    "Spotify's podcast revenue rises 20% in third quarter",
    "Odds of a rate cut rise after inflation slows",
    "Promocja do Ekstraklasy: Wisła wraca po latach",
    "Zodiac killer case: new DNA evidence presented",
    "Rząd przyjął projekt ustawy o zakładach bukmacherskich",
    "Arsenal beat Spurs 2-1 to go top of the league",
    "Live-action Zelda film delayed to 2027",
    "Video-sharing app fined by EU regulator",
    "Watch-maker Swatch cuts 800 jobs",
    "Bitcoin trades 20% off its record high",
    "Quiz show host Bamber Gascoigne dies aged 88",
    "Foto-radary staną przy 30 nowych drogach",
  ])("keeps %s", (title) => expect(isNoise(item(title))).toBe(false));

  it("drops live blogs and galleries by URL", () => {
    expect(isNoise(item("Budget day", "https://www.theguardian.com/politics/live/2026/dec/18/budget"))).toBe(true);
    expect(isNoise(item("Święta w Gdańsku", "https://example.pl/galeria/swieta-w-gdansku"))).toBe(true);
    expect(isNoise(item("Budget day", "https://example.com/politics/budget-day-live-analysis"))).toBe(false);
  });
});

describe("ingest item selection", () => {
  const now = Date.parse("2026-12-18T12:00:00Z");
  const parsed = (title: string, hoursAgo: number | null, n = 0): ParsedItem => ({
    externalId: `${title}-${n}`, url: `https://news.example/${n}`, canonicalUrl: `https://news.example/${n}`, title, snippet: "",
    publishedAt: hoursAgo === null ? null : new Date(now - hoursAgo * 3_600_000),
  });

  it("keeps recent and undated items, drops old items and noise", () => {
    const out = selectItems([parsed("Old news", 49, 1), parsed("Fresh news", 2, 2), parsed("Undated news", null, 3), parsed("LIVE: match", 1, 4)], now);
    expect(out.map((i) => i.title)).toEqual(["Fresh news", "Undated news"]);
  });

  it("keeps at most 30 items, newest first", () => {
    const out = selectItems(Array.from({ length: 40 }, (_, i) => parsed(`Story ${i}`, i, i)), now);
    expect(out).toHaveLength(30);
    expect(out[0].title).toBe("Story 0");
  });
});

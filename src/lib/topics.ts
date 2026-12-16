import type { Article } from "./types";
import { termMatcher } from "./rank";
import { normalizeForSearch } from "./text";

/**
 * Category-specific vocabulary shared by the feed filters, recap formats (extractive and AI) and the UI.
 * Matching is the same word-boundary, diacritic-insensitive matcher used by the watchlist, so it works for Polish and English.
 */

export type Label = { pl: string; en: string };

export type Subtopic = Label & { key: string; terms: string[] };

export const SUBTOPICS: Record<string, Subtopic[]> = {
  sports: [
    { key: "mma", pl: "MMA", en: "MMA", terms: ["mma", "ufc", "ksw", "pfl", "bellator", "oktagon", "dana white", "octagon"] },
    { key: "nba", pl: "NBA", en: "NBA", terms: ["nba", "lakers", "celtics", "warriors", "knicks", "bucks", "nuggets", "thunder", "cavaliers", "76ers", "mavericks", "spurs", "timberwolves", "lebron", "wembanyama", "sochan"] },
    { key: "nhl", pl: "NHL", en: "NHL", terms: ["nhl", "stanley cup", "puchar stanleya", "maple leafs", "oilers", "rangers", "bruins", "penguins", "panthers", "mcdavid", "ovechkin", "owieczkin"] },
    {
      key: "football", pl: "Piłka nożna", en: "Football",
      terms: ["premier league", "champions league", "liga mistrzow", "liga europy", "europa league", "la liga", "serie a", "bundesliga", "ekstraklasa", "uefa", "fifa", "pilka nozna", "pilkarz", "pilkarze", "lewandowski", "real madrid", "barcelona", "arsenal", "liverpool", "chelsea", "manchester city", "manchester united", "legia", "lech poznan", "mundial", "world cup"],
    },
  ],
  music: [
    { key: "release", pl: "Premiery", en: "Releases", terms: ["album", "albums", "single", "ep", "lp", "mixtape", "new song", "new music", "debut", "plyta", "plyty", "singiel", "nowy utwor", "nowa plyta", "premiera", "premiere", "tracklist"] },
    { key: "video", pl: "Teledyski", en: "Videos", terms: ["video", "music video", "teledysk", "klip", "visualizer"] },
    { key: "promo", pl: "Promocja i trasy", en: "Promotion & tours", terms: ["tour", "tours", "concert", "concerts", "festival", "lineup", "tickets", "trasa", "koncert", "koncerty", "festiwal", "bilety", "announces", "zapowiada", "teaser", "livestream"] },
  ],
  business: [
    { key: "startups", pl: "Startupy", en: "Startups", terms: ["startup", "startups", "seed", "series a", "series b", "venture", "vc", "accelerator", "founder", "founders", "y combinator", "yc"] },
    { key: "markets", pl: "Rynki i gospodarka", en: "Markets & economy", terms: ["inflation", "inflacja", "interest rates", "stopy procentowe", "gdp", "pkb", "stocks", "shares", "gielda", "wig", "wig20", "nasdaq", "dow", "fed", "nbp", "ecb", "ebc", "recession", "recesja", "economy", "gospodarka", "bonds", "obligacje", "kurs", "zloty"] },
  ],
};

export function subtopicLabel(category: string, key: string | null | undefined, lang: "pl" | "en"): string | null {
  if (!key) return null;
  const s = SUBTOPICS[category]?.find((x) => x.key === key);
  return s ? s[lang] : null;
}

const subtopicMatchers = new Map<string, { key: string; match: (t: string) => boolean }[]>(
  Object.entries(SUBTOPICS).map(([cat, list]) => [cat, list.map((s) => ({ key: s.key, match: termMatcher(s.terms)! }))]),
);

/** Source-assigned sub-topic wins; otherwise the first keyword family that matches the headline + snippet. */
export function detectSubtopic(a: Pick<Article, "category" | "title" | "snippet"> & { subtopic?: string | null }): string | null {
  if (a.subtopic) return a.subtopic;
  const list = subtopicMatchers.get(a.category);
  if (!list) return null;
  const text = normalizeForSearch(`${a.title} ${a.snippet}`);
  return list.find((s) => s.match(text))?.key ?? null;
}

/** Postgres regex (same word-boundary semantics as termMatcher) over articles.search_text for a sub-topic. */
export function subtopicPattern(category: string, key: string): string | null {
  const s = SUBTOPICS[category]?.find((x) => x.key === key);
  if (!s) return null;
  const esc = (t: string) => normalizeForSearch(t).replace(/[\\.^$|?*+()[\]{}]/g, "\\$&");
  return `(^|[^[:alnum:]])(${s.terms.map(esc).join("|")})([^[:alnum:]]|$)`;
}

// ---------------------------------------------------------------------------------------------------------------
// Recap line types per category. The AI picks a type from this list; the extractive fallback uses the keyword rules.

export type LineType = Label & { key: string; hint: string; terms?: string[]; pattern?: RegExp };

const SCORE = /(^|[^\d])\d{1,3}\s?[-–:]\s?\d{1,3}([^\d]|$)/;

export const RECAP_TYPES: Record<string, LineType[]> = {
  sports: [
    { key: "result", pl: "Wynik", en: "Result", hint: "a final score or result; include the score only if it appears in the item", pattern: SCORE, terms: ["beat", "beats", "win", "wins", "won", "defeat", "defeats", "victory", "draw", "pokonal", "pokonali", "wygral", "wygrali", "wygrywa", "przegral", "przegrali", "remis", "zwyciestwo", "porazka"] },
    { key: "transfer", pl: "Transfer", en: "Transfer", hint: "a transfer, trade, signing or contract", terms: ["transfer", "signs", "signing", "signed", "trade", "traded", "loan", "contract", "podpisal", "kontrakt", "wypozyczenie", "przechodzi", "odejdzie", "zwolniony", "fired", "sacked"] },
    { key: "standings", pl: "Tabela", en: "Standings", hint: "standings, rankings, playoff picture or title race", terms: ["standings", "table", "playoff", "playoffs", "top of the table", "leaders", "tabela", "lider", "liderem", "ranking", "awans", "spadek", "relegation", "promotion"] },
    { key: "moment", pl: "Kluczowy moment", en: "Key moment", hint: "any other key moment: injury, record, announcement, upcoming fight or match" },
  ],
  music: [
    { key: "release", pl: "Premiera", en: "New release", hint: "a new album, EP, single or song; format 'Artist – Title (type)' when known", terms: SUBTOPICS.music[0].terms },
    { key: "video", pl: "Teledysk", en: "Music video", hint: "a new music video", terms: SUBTOPICS.music[1].terms },
    { key: "promo", pl: "Promocja", en: "Promotion", hint: "an album announcement, tour, festival lineup or promotion", terms: SUBTOPICS.music[2].terms },
    { key: "news", pl: "Wiadomość", en: "News", hint: "other music news" },
  ],
  business: [
    { key: "deal", pl: "Transakcja", en: "Deal", hint: "funding round, acquisition, merger or IPO; include the amount only if stated", terms: ["raises", "raised", "funding", "acquire", "acquires", "acquisition", "merger", "takeover", "ipo", "deal", "buys", "przejecie", "przejmuje", "fuzja", "runda", "pozyskal", "inwestycja", "debiut"] },
    { key: "company", pl: "Firma", en: "Company", hint: "company results, layoffs, leadership or strategy", terms: ["earnings", "profit", "revenue", "results", "layoffs", "job cuts", "ceo", "chief executive", "zysk", "przychody", "wyniki", "zwolnienia", "prezes", "upadlosc", "bankruptcy"] },
    { key: "markets", pl: "Rynki", en: "Markets", hint: "markets, rates, inflation or the wider economy", terms: SUBTOPICS.business[1].terms },
  ],
  ai: [
    { key: "release", pl: "Premiera", en: "Release", hint: "a new model, product or version", terms: ["launches", "launch", "releases", "released", "introduces", "introducing", "unveils", "announces", "available", "model", "version", "open source", "premiera", "udostepnia", "nowy model", "wprowadza"] },
    { key: "research", pl: "Badania", en: "Research", hint: "research, paper, benchmark or study", terms: ["paper", "research", "study", "benchmark", "researchers", "badanie", "badania", "naukowcy"] },
    { key: "industry", pl: "Branża", en: "Industry", hint: "industry, policy, funding or people news" },
  ],
  programming: [
    { key: "release", pl: "Wydanie", en: "Release", hint: "a new release or version of a tool, language or framework", terms: ["release", "released", "releases", "version", "launches", "introducing", "available", "wydanie", "wersja"] },
    { key: "practice", pl: "Praktyka", en: "Practice", hint: "postmortem, guide, technique or engineering write-up", terms: ["postmortem", "incident", "outage", "how we", "guide", "deep dive", "lessons", "awaria"] },
    { key: "news", pl: "Wiadomość", en: "News", hint: "other developer news" },
  ],
  gaming: [
    { key: "release", pl: "Premiera", en: "Release", hint: "a game release, release date or early access", terms: ["release date", "launches", "launch", "out now", "early access", "released", "premiera", "debiut"] },
    { key: "update", pl: "Aktualizacja", en: "Update", hint: "a patch, update, DLC or season", terms: ["patch", "update", "dlc", "expansion", "season", "aktualizacja", "dodatek", "sezon"] },
    { key: "reveal", pl: "Zapowiedź", en: "Reveal", hint: "an announcement, trailer or reveal", terms: ["announced", "announces", "reveal", "revealed", "trailer", "teaser", "zapowiedz", "zwiastun"] },
    { key: "news", pl: "Wiadomość", en: "News", hint: "other gaming news, reviews, industry" },
  ],
};

const DEFAULT_TYPES: LineType[] = [{ key: "news", pl: "", en: "", hint: "what happened" }];

export function recapTypes(category: string): LineType[] {
  return RECAP_TYPES[category] ?? DEFAULT_TYPES;
}

/** Fallback type is the last entry (it has no keyword rules). */
export function defaultType(category: string): string {
  const list = recapTypes(category);
  return list[list.length - 1].key;
}

export function typeLabel(category: string, key: string, lang: "pl" | "en"): string {
  return recapTypes(category).find((t) => t.key === key)?.[lang] ?? "";
}

const typeMatchers = new Map<string, { key: string; match: (raw: string, norm: string) => boolean }[]>(
  Object.entries(RECAP_TYPES).map(([cat, list]) => [
    cat,
    list
      .filter((t) => t.terms || t.pattern)
      .map((t) => {
        const m = t.terms ? termMatcher(t.terms) : null;
        return { key: t.key, match: (raw: string, norm: string) => !!(t.pattern?.test(raw) || m?.(norm)) };
      }),
  ]),
);

/** Keyword classification for the extractive recap (no AI). */
export function classifyLine(a: Pick<Article, "category" | "title" | "snippet">): string {
  const list = typeMatchers.get(a.category);
  if (!list) return defaultType(a.category);
  const raw = a.title;
  const norm = normalizeForSearch(`${a.title} ${a.snippet}`);
  return list.find((t) => t.match(raw, norm))?.key ?? defaultType(a.category);
}

/**
 * Brief has no sports data API (no free, lawful source verified), so standings are linked, not scraped.
 * Official pages, checked 2026-12-16 (UFC rejects automated requests but is a normal public page).
 */
export const STANDINGS_LINKS: { label: string; url: string }[] = [
  { label: "NBA", url: "https://www.nba.com/standings" },
  { label: "NHL", url: "https://www.nhl.com/standings" },
  { label: "Premier League", url: "https://www.premierleague.com/tables" },
  { label: "Ekstraklasa", url: "https://ekstraklasa.org/tabela" },
  { label: "UFC", url: "https://www.ufc.com/rankings" },
];

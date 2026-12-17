import type { Category, Edition, EditionSection, Preferences, SourceHealth, SourceLink, Story, Take, WatchItem, WeekChoice } from "@/lib/types";
import { CATEGORIES } from "@/lib/catalog";

export const DEMO_NOW = "2026-03-05T07:30:00.000Z";

const hoursBefore = (h: number) => new Date(Date.parse(DEMO_NOW) - h * 3_600_000).toISOString();

export const demoCategories: Category[] = CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }));

const link = (id: string, title: string, source: string): SourceLink => ({ title, url: `https://example.com/brief-demo/${id}`, source });

const take = (perspective: string, text: string, links: SourceLink[]): Take => ({ perspective, text, links });

const story = (id: string, importance: Story["importance"], headline: string, summary: string, links: SourceLink[], extra: Partial<Pick<Story, "followed" | "takes">> = {}): Story => ({
  id, headline, summary, importance, links, followed: extra.followed ?? [], takes: extra.takes ?? [],
});

const daySections: EditionSection[] = [
  {
    category: "world",
    stories: [
      story("d-storm", 3, "Twelve coastal states sign a shared storm-warning network",
        "The fictional framework pools radar and buoy data across member states. Officials expect warning times for severe storms to improve by up to an hour; funding details follow in spring.",
        [link("a1", "Coastal nations agree on shared storm-warning network", "The Northern Ledger"), link("a2", "Storm-warning network deal signed by twelve coastal states", "Atlas Wire")]),
      story("d-rates", 2, "Central bank holds rates and ties next move to wage data",
        "The fictional bank kept its main rate unchanged, saying inflation is easing in line with forecasts.",
        [link("a4", "Central bank keeps rates steady, signals patience", "Atlas Wire")]),
    ],
  },
  {
    category: "poland",
    stories: [
      story("d-digital", 3, "Sejm begins work on a digital public services bill",
        "The fictional draft would let residents handle most administrative matters online by the end of next year. The first reading is scheduled for next week.",
        [link("a6", "Sejm begins work on digital offices bill", "Kurier Wiślany")],
        {
          takes: [
            take("left", "Welcomes the goal but wants a guaranteed in-person option for older residents.", [link("c1", "Digital by default must not mean digital only", "Left Bank Review")]),
            take("right", "Supports the bill but questions the cost estimate and the IT procurement timeline.", [link("c2", "Who pays for the paperless state?", "Civic Ledger")]),
          ],
        }),
      story("d-tram", 1, "New tram line in Praga opens to passengers",
        "Services started at dawn; the operator plans more frequent trams at peak hours from next week.",
        [link("a5", "New tram line in Praga opens", "Kurier Wiślany")]),
    ],
  },
  {
    category: "ai",
    stories: [
      story("d-aurelia", 3, "Aurelia Labs releases an open model for long documents",
        "The fictional lab says the model handles 400-page reports and ships with a citation-accuracy test suite. Early published evaluations show strong recall but slower responses on very long inputs.",
        [link("a8", "Aurelia Labs releases an open model tuned for long documents", "Circuit Weekly"), link("a9", "Aurelia's long-document model: what the benchmarks show", "Tensor Notes")],
        { followed: ["Aurelia Labs"] }),
    ],
  },
  {
    category: "sports",
    stories: [
      story("d-hawks", 3, "Harbor City Hawks win sixth straight, beating Northgate 104–98",
        "A late run sealed the fictional game. The Hawks now lead their conference by two games.",
        [link("a24", "Hawks beat Northgate 104–98 for a sixth straight win", "Hoops Ledger")],
        {
          followed: ["Harbor City Hawks"],
          takes: [take("expert", "The streak rests on bench minutes: the second unit outscored Northgate's by 14.", [link("c3", "Inside the Hawks' bench surge", "Touchline Analytics")])],
        }),
      story("d-vale", 2, "Riverside FC sign midfielder Tomas Vale on a three-year deal",
        "The fictional club confirmed the transfer after a medical on Sunday.",
        [link("a25", "Riverside FC sign Tomas Vale", "Arena Sports Desk")]),
    ],
  },
  {
    category: "music",
    stories: [
      story("d-lanterns", 2, "Paper Lanterns announce second album and a spring tour",
        "The fictional band released a first single from 'Low Tide' and twelve European tour dates.",
        [link("a28", "Paper Lanterns announce 'Low Tide' and spring tour", "Chord & Verse")],
        { followed: ["Paper Lanterns"] }),
    ],
  },
];

const currentWeekSections: EditionSection[] = [
  {
    category: "world",
    stories: [
      story("w-storm", 3, "Coastal storm-warning pact moves from talks to signature",
        "Negotiations that stalled last week ended with twelve fictional states signing on Wednesday. Funding is the open question for spring.",
        [link("a1", "Coastal nations agree on shared storm-warning network", "The Northern Ledger")]),
    ],
  },
  {
    category: "poland",
    stories: [
      story("w-digital", 2, "Digital public services bill enters parliament",
        "The fictional government filed the bill on Monday; the first reading is set for next week.",
        [link("a6", "Sejm begins work on digital offices bill", "Kurier Wiślany")],
        {
          takes: [
            take("left", "Focus on access: an in-person channel should stay guaranteed.", [link("c1", "Digital by default must not mean digital only", "Left Bank Review")]),
            take("right", "Focus on cost: the procurement plan needs a hard budget cap.", [link("c2", "Who pays for the paperless state?", "Civic Ledger")]),
          ],
        }),
    ],
  },
  {
    category: "sports",
    stories: [
      story("w-hawks", 3, "Hawks extend winning run to six and take the conference lead",
        "Three wins this week, including Wednesday's 104–98 against Northgate, moved the fictional Hawks two games clear.",
        [link("a24", "Hawks beat Northgate 104–98 for a sixth straight win", "Hoops Ledger")],
        { followed: ["Harbor City Hawks"] }),
    ],
  },
];

const previousWeekSections: EditionSection[] = [
  {
    category: "world",
    stories: [
      story("p-storm", 2, "Storm-warning talks stall over data-sharing rules",
        "Fictional delegations disagreed on who may access raw buoy data; talks resumed after the weekend.",
        [link("p1", "Storm-warning talks stall", "Atlas Wire")]),
    ],
  },
  {
    category: "ai",
    stories: [
      story("p-halcyon", 2, "Halcyon unveils a low-power inference accelerator",
        "The fictional chipmaker targets edge devices and claims a threefold efficiency gain over its previous card.",
        [link("a10", "Chipmaker Halcyon unveils low-power inference accelerator", "Circuit Weekly")]),
    ],
  },
];

const baseEdition = {
  language: "en" as const,
  mode: "ai" as const,
  model: null,
  generatedAt: hoursBefore(0.5),
  pending: false,
};

export const demoDay: Edition = {
  ...baseEdition,
  period: "day",
  rangeStart: hoursBefore(24),
  rangeEnd: DEMO_NOW,
  overview: "A regional storm-warning pact was signed, Poland's parliament takes up a digital services bill, and the Hawks extended their winning run to six.",
  sections: daySections,
  gaps: [],
  readingMinutes: 3,
  notes: [],
};

export const demoWeeks: Record<WeekChoice, Edition> = {
  current: {
    ...baseEdition,
    period: "week",
    rangeStart: "2026-03-01T23:00:00.000Z",
    rangeEnd: DEMO_NOW,
    overview: "The storm-warning pact was signed after last week's stall; the digital services bill reached parliament.",
    sections: currentWeekSections,
    gaps: [],
    readingMinutes: 2,
    notes: [],
  },
  previous: {
    ...baseEdition,
    period: "week",
    rangeStart: "2026-02-22T23:00:00.000Z",
    rangeEnd: "2026-03-01T23:00:00.000Z",
    overview: null,
    sections: previousWeekSections,
    gaps: ["2026-02-25", "2026-02-26"],
    readingMinutes: 1,
    notes: ["gaps", "short"],
  },
};

export const demoFollows: WatchItem[] = [
  { id: "f1", name: "Harbor City Hawks", terms: ["Hawks", "Harbor City"], exclusions: [], discoverySourceId: "s-follow-hawks" },
  { id: "f2", name: "Aurelia Labs", terms: ["Aurelia"], exclusions: [], discoverySourceId: null },
  { id: "f3", name: "Paper Lanterns", terms: ["Paper Lanterns"], exclusions: ["lantern festival"], discoverySourceId: null },
];

export const demoPrefs: Preferences = {
  theme: "system",
  language: "en",
  categoryInterest: { sports: 2, health: 0 },
  categoryCooldowns: {},
  commentary: { poland: true, world: true, sports: true },
  lastSeenAt: DEMO_NOW,
  visitBaselineAt: hoursBefore(12),
};

type DemoSource = Pick<SourceHealth, "id" | "name" | "category" | "role" | "perspective"> & Partial<SourceHealth>;

const demoSourceList: DemoSource[] = [
  { id: "s-ledger", name: "The Northern Ledger", category: "world", role: "news", perspective: null },
  { id: "s-atlas", name: "Atlas Wire", category: "world", role: "news", perspective: null },
  { id: "s-wisla", name: "Kurier Wiślany", category: "poland", role: "news", perspective: null, language: "pl" },
  { id: "s-leftbank", name: "Left Bank Review", category: "poland", role: "commentary", perspective: "left" },
  { id: "s-civic", name: "Civic Ledger", category: "poland", role: "commentary", perspective: "right" },
  { id: "s-circuit", name: "Circuit Weekly", category: "ai", role: "news", perspective: null, priority: 4 },
  { id: "s-tensor", name: "Tensor Notes", category: "ai", role: "news", perspective: null, lastError: "HTTP 503 (demo example of a failing source)", consecutiveFailures: 2, lastSuccessAt: hoursBefore(26) },
  { id: "s-hoops", name: "Hoops Ledger", category: "sports", role: "news", perspective: null },
  { id: "s-arena", name: "Arena Sports Desk", category: "sports", role: "news", perspective: null },
  { id: "s-touchline", name: "Touchline Analytics", category: "sports", role: "commentary", perspective: "expert" },
  { id: "s-follow-hawks", name: "Follow: Harbor City Hawks", category: "sports", role: "news", perspective: null, adapter: "google_news", isDiscovery: true, priority: 2 },
  { id: "s-chord", name: "Chord & Verse", category: "music", role: "news", perspective: null },
  { id: "s-paywalled", name: "Example Paywalled Daily", category: "world", role: "news", perspective: null, adapter: "unsupported", status: "unsupported", enabled: false, lastSuccessAt: null, lastAttemptAt: null, articleCount: 0, statusNote: "Demo example: no public feed, and Brief never bypasses logins or paywalls." },
];

export const demoSources: SourceHealth[] = demoSourceList.map((s) => ({
  adapter: "rss",
  feedUrl: null,
  siteUrl: null,
  status: "active",
  statusNote: null,
  isDiscovery: false,
  enabled: true,
  priority: 3,
  cooldownMinutes: null,
  lastAttemptAt: hoursBefore(0.4),
  lastSuccessAt: hoursBefore(0.4),
  lastError: null,
  consecutiveFailures: 0,
  articleCount: 6,
  language: "en",
  ...s,
}));

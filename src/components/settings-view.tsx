import { CircleCheck, CircleAlert, CircleSlash, CircleDashed, CircleHelp } from "lucide-react";
import type { Category, Preferences, SourceHealth } from "@/lib/types";
import type { ActionState } from "@/app/(app)/actions";
import { ADAPTER_LABELS } from "@/lib/feeds/adapters";
import { fullDate, minutesLabel } from "@/lib/format";
import { CATEGORIES } from "@/lib/catalog";
import { AddSourceForm, PrefsForm, ThemePicker } from "./settings-client";

const COOLDOWN_OPTIONS = [15, 30, 60, 120, 240, 360, 720, 1440, 2880];

export type SettingsActions = {
  setTheme: (t: string) => Promise<void>;
  saveInterests: (p: ActionState, f: FormData) => Promise<ActionState>;
  addSource: (p: ActionState, f: FormData) => Promise<ActionState>;
  updateSource: (f: FormData) => Promise<void>;
  deleteSource: (f: FormData) => Promise<void>;
  updateDiscoveryQuery: (f: FormData) => Promise<void>;
  logout: () => Promise<void>;
};

function Health({ s }: { s: SourceHealth }) {
  if (s.status === "unsupported") return <span className="inline-flex items-center gap-1 text-ink-3"><CircleSlash size={14} aria-hidden /> Unsupported</span>;
  if (s.status === "needs_config") return <span className="inline-flex items-center gap-1 text-warn"><CircleHelp size={14} aria-hidden /> Needs setup</span>;
  if (!s.enabled) return <span className="inline-flex items-center gap-1 text-ink-3"><CircleDashed size={14} aria-hidden /> Disabled</span>;
  if (s.lastError) return <span className="inline-flex items-center gap-1 text-err"><CircleAlert size={14} aria-hidden /> Failing{s.consecutiveFailures > 1 ? ` ×${s.consecutiveFailures}` : ""}</span>;
  if (s.lastSuccessAt) return <span className="inline-flex items-center gap-1 text-ok"><CircleCheck size={14} aria-hidden /> Healthy</span>;
  return <span className="inline-flex items-center gap-1 text-ink-3"><CircleDashed size={14} aria-hidden /> Not fetched yet</span>;
}

export function SettingsView({
  prefs, sources, categories, actions, ai, email, demo = false,
}: {
  prefs: Preferences;
  sources: SourceHealth[];
  categories: Category[];
  actions?: SettingsActions;
  ai: { configured: boolean; model: string | null; requests: number; tokens: number; limits: { requests: number; tokens: number } };
  email?: string;
  demo?: boolean;
}) {
  const defaults = new Map(CATEGORIES.map((c) => [c.slug, c.cooldownMinutes]));
  const working = sources.filter((s) => s.status === "active" && s.enabled);
  const failing = working.filter((s) => s.lastError);
  const field = "rounded-lg border border-rule bg-surface px-2 py-1.5 text-sm";
  const h2 = "headline text-[1.6rem] border-b-2 border-ink pb-2 mb-5";

  return (
    <div className="mx-auto max-w-5xl space-y-14">
      <header>
        <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">Settings</h1>
        <p className="mt-1 text-ink-2">{demo ? "Read-only in the public demo." : "Saved to your account and shared across your devices."}</p>
      </header>

      <section aria-labelledby="s-look">
        <h2 id="s-look" className={h2}>Appearance</h2>
        <ThemePicker current={prefs.theme} save={actions?.setTheme} />
        <p className="mt-2 text-sm text-ink-3">Grid or list layout is chosen from the toggle on any story list and remembered.</p>
      </section>

      <section aria-labelledby="s-int">
        <h2 id="s-int" className={h2}>Interests &amp; update frequency</h2>
        {actions ? (
          <PrefsForm action={actions.saveInterests}>
            <InterestFields prefs={prefs} categories={categories} defaults={defaults} field={field} />
          </PrefsForm>
        ) : (
          <fieldset disabled className="opacity-80"><InterestFields prefs={prefs} categories={categories} defaults={defaults} field={field} /></fieldset>
        )}
      </section>

      <section aria-labelledby="s-src">
        <h2 id="s-src" className={h2}>Sources</h2>
        <p className="mb-5 text-sm text-ink-2">
          {working.length} active · {failing.length} failing · {sources.filter((s) => s.status !== "active").length} unsupported or awaiting setup.
          Brief never claims comprehensive coverage: it only reads the feeds listed here.
        </p>
        {actions ? (
          <div className="mb-8 rounded-xl border border-rule bg-surface p-5">
            <h3 className="mb-3 font-semibold">Add a source</h3>
            <AddSourceForm action={actions.addSource} categories={categories} />
          </div>
        ) : null}

        {categories.map((c) => {
          const list = sources.filter((s) => s.category === c.slug);
          if (!list.length) return null;
          return (
            <div key={c.slug} className="mb-8">
              <h3 className="kicker mb-2 text-accent">{c.name}</h3>
              <ul className="divide-y divide-rule rounded-xl border border-rule bg-surface">
                {list.map((s) => (
                  <li key={s.id} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {s.name}
                          {s.isDiscovery ? <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[0.7rem] font-medium text-ink-2">discovery</span> : null}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-3">
                          {ADAPTER_LABELS[s.adapter as keyof typeof ADAPTER_LABELS] ?? s.adapter}
                          {s.language ? ` · ${s.language.toUpperCase()}` : ""}
                          {s.status === "active" ? ` · ${s.articleCount} stored` : ""}
                        </p>
                      </div>
                      <div className="text-sm"><Health s={s} /></div>
                    </div>
                    {s.statusNote ? <p className="mt-2 text-xs text-ink-2">{s.statusNote}</p> : null}
                    {s.status === "active" ? (
                      <p className="mt-2 text-xs text-ink-3">
                        Last success: {s.lastSuccessAt ? fullDate(s.lastSuccessAt) : "never"}
                        {s.lastAttemptAt ? ` · last attempt ${fullDate(s.lastAttemptAt)}` : ""}
                        {s.lastError ? <span className="block text-err">Error: {s.lastError}</span> : null}
                      </p>
                    ) : null}
                    {actions && s.status === "active" ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <form action={actions.updateSource} className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="id" value={s.id} />
                          <label className="inline-flex items-center gap-1.5 text-sm">
                            <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="h-4 w-4 accent-[var(--accent)]" /> Enabled
                          </label>
                          <label className="sr-only" htmlFor={`p-${s.id}`}>Priority</label>
                          <select id={`p-${s.id}`} name="priority" defaultValue={s.priority} className={field}>
                            {[5, 4, 3, 2, 1].map((p) => <option key={p} value={p}>Priority {p}</option>)}
                          </select>
                          <label className="sr-only" htmlFor={`c-${s.id}`}>Category</label>
                          <select id={`c-${s.id}`} name="category" defaultValue={s.category} className={field}>
                            {categories.map((cc) => <option key={cc.slug} value={cc.slug}>{cc.name}</option>)}
                          </select>
                          <button type="submit" className="rounded-lg border border-rule px-3 py-1.5 text-sm font-medium hover:bg-surface-2">Save</button>
                        </form>
                        <form action={actions.deleteSource}>
                          <input type="hidden" name="id" value={s.id} />
                          <button type="submit" className="px-2 py-1.5 text-sm text-err underline-offset-4 hover:underline">Remove</button>
                        </form>
                      </div>
                    ) : null}
                    {actions && s.adapter === "google_news" && !s.name.startsWith("Watch: ") ? (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs text-ink-2">Edit search query</summary>
                        <form action={actions.updateDiscoveryQuery} className="mt-2 flex flex-wrap gap-2">
                          <input type="hidden" name="id" value={s.id} />
                          <label className="sr-only" htmlFor={`q-${s.id}`}>Query</label>
                          <input id={`q-${s.id}`} name="query" required maxLength={300} defaultValue={decodeURIComponent(new URL(s.feedUrl!).searchParams.get("q") ?? "")} className={`${field} min-w-0 flex-1 basis-64`} />
                          <button type="submit" className="rounded-lg border border-rule px-3 py-1.5 text-sm">Save query</button>
                        </form>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section aria-labelledby="s-ai">
        <h2 id="s-ai" className={h2}>AI</h2>
        {demo ? (
          <p className="text-ink-2">AI is disabled in the public demo. No AI requests are made.</p>
        ) : ai.configured ? (
          <p className="text-ink-2">
            Using <strong className="text-ink">{ai.model}</strong> on the provider’s free tier. Today: {ai.requests}/{ai.limits.requests} requests,{" "}
            {ai.tokens.toLocaleString("en")}/{ai.limits.tokens.toLocaleString("en")} tokens. When the budget is reached, Brief shows the extractive digest.
          </p>
        ) : (
          <p className="text-ink-2">AI is not configured (no <code>GROQ_API_KEY</code>). The Daily Brief uses the extractive digest and article pages show publisher previews.</p>
        )}
      </section>

      {actions ? (
        <section aria-labelledby="s-acc">
          <h2 id="s-acc" className={h2}>Account</h2>
          <p className="mb-3 text-ink-2">Signed in as {email}.</p>
          <form action={actions.logout}>
            <button type="submit" className="rounded-lg border border-rule px-4 py-2 text-sm font-medium hover:bg-surface-2">Sign out on this device</button>
          </form>
        </section>
      ) : null}
    </div>
  );
}

function InterestFields({ prefs, categories, defaults, field }: { prefs: Preferences; categories: Category[]; defaults: Map<string, number>; field: string }) {
  return (
    <>
      <ul className="divide-y divide-rule border-y border-rule">
        {categories.map((c) => {
          const def = defaults.get(c.slug) ?? 360;
          const cur = prefs.categoryCooldowns[c.slug] ?? def;
          return (
            <li key={c.slug} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
              <span className="min-w-0 flex-1 basis-40 text-sm font-medium">{c.name}</span>
              <span className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-ink-3">
                  On Today
                  <select name={`interest:${c.slug}`} defaultValue={String(prefs.categoryInterest[c.slug] ?? 1)} className={field}>
                    <option value="2">More</option>
                    <option value="1">Normal</option>
                    <option value="0">Hide</option>
                  </select>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-ink-3">
                  Check every
                  <select name={`cooldown:${c.slug}`} defaultValue={String(cur)} className={field}>
                    {[...new Set([...COOLDOWN_OPTIONS, cur])].sort((x, y) => x - y).map((m) => (
                      <option key={m} value={m}>{minutesLabel(m)}{m === def ? " (default)" : ""}</option>
                    ))}
                  </select>
                </label>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-3">
        Updates happen only when you open Brief or press Refresh; the server skips sources checked more recently than this, on every device. Manual refresh can
        re-check sources after 15 minutes. Failing sources back off automatically.
      </p>
      <div>
        <label htmlFor="pt" className="mb-1 block text-sm font-medium">Priority topics</label>
        <input id="pt" name="priorityTopics" defaultValue={prefs.priorityTopics.join(", ")} maxLength={1000} placeholder="e.g. AI agents, Warsaw, Ukraine"
          className="w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm" />
        <p className="mt-1 text-xs text-ink-3">Stories mentioning these words rank higher on Today and in “Most relevant”.</p>
      </div>
    </>
  );
}

import { CircleAlert, CircleCheck, CircleDashed, CircleHelp, CircleSlash } from "lucide-react";
import type { Category, Preferences, SourceHealth } from "@/lib/types";
import type { ActionState } from "@/app/(app)/actions";
import { fullDate } from "@/lib/format";
import { tr, type Lang } from "@/lib/i18n";
import { ActionForm, LanguagePicker, ThemePicker } from "./settings-client";

type FormAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

export type SettingsActions = {
  setTheme: (theme: string) => Promise<void>;
  setLanguage: (lang: string) => Promise<void>;
  saveSections: FormAction;
  addSource: FormAction;
  updateSource: FormAction;
  deleteSource: (form: FormData) => Promise<void>;
  logout: () => Promise<void>;
};

export type AiStatus = { configured: boolean; model: string | null; requests: number; tokens: number; limits: { requests: number; tokens: number } };

const FIELD = "rounded-lg border border-rule bg-surface px-2 py-1.5 text-sm";
const H2 = "headline mb-5 border-b-2 border-ink pb-2 text-[1.6rem]";

export function SettingsView({ prefs, sources, categories, ai, lang, email, actions }: {
  prefs: Preferences;
  sources: SourceHealth[];
  categories: Category[];
  ai: AiStatus | null;
  lang: Lang;
  email?: string;
  actions?: SettingsActions;
}) {
  const t = tr(lang).settings;
  return (
    <div className="mx-auto max-w-4xl space-y-14">
      <header>
        <h1 className="headline text-[2.3rem] sm:text-[2.8rem]">{t.title}</h1>
        <p className="mt-1 text-ink-2">{actions ? t.intro : t.introDemo}</p>
      </header>

      <section aria-labelledby="s-lang">
        <h2 id="s-lang" className={H2}>{t.language}</h2>
        <LanguagePicker lang={lang} save={actions?.setLanguage} />
        <p className="mt-2 text-sm text-ink-3">{t.languageIntro}</p>
      </section>

      <section aria-labelledby="s-look">
        <h2 id="s-look" className={H2}>{t.appearance}</h2>
        <ThemePicker current={prefs.theme} lang={lang} save={actions?.setTheme} />
      </section>

      <section aria-labelledby="s-sections">
        <h2 id="s-sections" className={H2}>{t.sections}</h2>
        <p className="mb-4 text-sm text-ink-2">{t.sectionsIntro}</p>
        <ActionForm action={actions?.saveSections} submit={t.savePrefs} pendingLabel={t.saving} className="space-y-5">
          <SectionFields prefs={prefs} categories={categories} lang={lang} />
        </ActionForm>
      </section>

      <SourcesSection sources={sources} categories={categories} lang={lang} actions={actions} />

      <section aria-labelledby="s-ai">
        <h2 id="s-ai" className={H2}>{t.ai}</h2>
        <p className="text-ink-2">
          {!ai
            ? t.aiDemo
            : ai.configured
              ? t.aiOn(ai.model ?? "", ai.requests, ai.limits.requests, ai.tokens.toLocaleString(lang), ai.limits.tokens.toLocaleString(lang))
              : t.aiOff}
        </p>
      </section>

      {actions ? (
        <section aria-labelledby="s-acc">
          <h2 id="s-acc" className={H2}>{t.account}</h2>
          <p className="mb-3 text-ink-2">{t.signedInAs(email ?? "")}</p>
          <form action={actions.logout}>
            <button type="submit" className="rounded-lg border border-rule px-4 py-2 text-sm font-medium hover:bg-surface-2">{t.signOut}</button>
          </form>
        </section>
      ) : null}
    </div>
  );
}

function SectionFields({ prefs, categories, lang }: { prefs: Preferences; categories: Category[]; lang: Lang }) {
  const t = tr(lang).settings;
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {categories.map((c) => (
        <li key={c.slug} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
          <span className="min-w-0 flex-1 basis-40 text-sm font-medium">{c.name}</span>
          <span className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-3">
              {t.show}
              <select name={`show:${c.slug}`} defaultValue={String(prefs.categoryInterest[c.slug] ?? 1)} className={FIELD}>
                <option value="0">{t.hidden}</option>
                <option value="1">{t.normal}</option>
                <option value="2">{t.more}</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5 text-sm">
              <input type="checkbox" name={`commentary:${c.slug}`} defaultChecked={prefs.commentary[c.slug] === true} className="h-4 w-4 accent-[var(--accent)]" />
              {t.commentary}
            </label>
          </span>
        </li>
      ))}
    </ul>
  );
}

function SourcesSection({ sources, categories, lang, actions }: { sources: SourceHealth[]; categories: Category[]; lang: Lang; actions?: SettingsActions }) {
  const t = tr(lang).settings;
  const working = sources.filter((s) => s.status === "active" && s.enabled);
  const failing = working.filter((s) => s.lastError).length;
  const inactive = sources.filter((s) => s.status !== "active").length;
  return (
    <section aria-labelledby="s-src">
      <h2 id="s-src" className={H2}>{t.sources}</h2>
      <p className="mb-5 text-sm text-ink-2">{t.sourcesSummary(working.length, failing, inactive)} {t.sourcesNote}</p>
      {actions ? (
        <div className="mb-8 rounded-xl border border-rule bg-surface p-5">
          <h3 className="mb-3 font-semibold">{t.addSource}</h3>
          <AddSourceFields action={actions.addSource} categories={categories} lang={lang} />
        </div>
      ) : null}
      {categories.map((c) => {
        const list = sources.filter((s) => s.category === c.slug);
        if (!list.length) return null;
        return (
          <details key={c.slug} className="group mb-3">
            <summary className="flex cursor-pointer items-center justify-between rounded-lg px-1 py-2 select-none">
              <h3 className="kicker text-accent">{c.name}</h3>
              <span className="text-xs text-ink-3">{list.filter((s) => s.enabled).length}/{list.length}</span>
            </summary>
            <ul className="mt-1 divide-y divide-rule rounded-xl border border-rule bg-surface">
              {list.map((s) => <SourceRow key={s.id} source={s} lang={lang} actions={actions} />)}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

function AddSourceFields({ action, categories, lang }: { action: FormAction; categories: Category[]; lang: Lang }) {
  const t = tr(lang).settings;
  return (
    <ActionForm action={action} submit={t.addSource} pendingLabel={t.checking} resetOnOk className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <label htmlFor="src-url" className="sr-only">{t.addLabel}</label>
        <input id="src-url" name="url" required maxLength={500} placeholder={t.addPh} className={`${FIELD} min-w-0 flex-1 basis-72 px-3 py-2`} />
        <label htmlFor="src-cat" className="sr-only">{t.category}</label>
        <select id="src-cat" name="category" required defaultValue="" className={FIELD}>
          <option value="" disabled>{t.categoryPick}</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <label htmlFor="src-role" className="sr-only">{t.role}</label>
        <select id="src-role" name="role" defaultValue="news" className={FIELD}>
          <option value="news">{t.roles.news}</option>
          <option value="commentary">{t.roles.commentary}</option>
        </select>
        <label htmlFor="src-name" className="sr-only">{t.nameLabel}</label>
        <input id="src-name" name="name" maxLength={80} placeholder={t.namePh} className={`${FIELD} w-44 px-3 py-2`} />
      </div>
      <p className="text-xs text-ink-3">{t.addHint}</p>
    </ActionForm>
  );
}

function SourceRow({ source: s, lang, actions }: { source: SourceHealth; lang: Lang; actions?: SettingsActions }) {
  const t = tr(lang).settings;
  return (
    <li className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {s.name}
            {s.isDiscovery ? <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[0.7rem] font-medium text-ink-2">{t.discovery}</span> : null}
          </p>
          <p className="mt-0.5 text-xs text-ink-3">
            {t.adapters[s.adapter] ?? s.adapter}
            {s.language ? ` · ${s.language.toUpperCase()}` : ""}
            {` · ${t.roles[s.role]}`}
            {s.perspective ? ` (${s.perspective})` : ""}
            {s.status === "active" ? ` · ${t.stored(s.articleCount)}` : ""}
          </p>
        </div>
        <div className="text-sm"><Health s={s} lang={lang} /></div>
      </div>
      {s.statusNote ? <p className="mt-2 text-xs text-ink-2">{s.statusNote}</p> : null}
      {s.status === "active" ? (
        <>
          <p className="mt-2 text-xs text-ink-3">
            {t.lastSuccess(s.lastSuccessAt ? fullDate(s.lastSuccessAt, lang) : tr(lang).time.never)}
            {s.lastAttemptAt ? t.lastAttempt(fullDate(s.lastAttemptAt, lang)) : ""}
            {s.lastError ? <span className="block text-err">{t.error(s.lastError)}</span> : null}
          </p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <ActionForm action={actions?.updateSource} submit={t.save} pendingLabel={t.saving} className="flex flex-wrap items-center gap-2">
              <SourceFields s={s} lang={lang} />
            </ActionForm>
            {actions ? (
              <form action={actions.deleteSource}>
                <input type="hidden" name="id" value={s.id} />
                <button type="submit" className="px-2 py-2 text-sm text-err underline-offset-4 hover:underline">{t.remove}</button>
              </form>
            ) : null}
          </div>
        </>
      ) : null}
    </li>
  );
}

function SourceFields({ s, lang }: { s: SourceHealth; lang: Lang }) {
  const t = tr(lang).settings;
  return (
    <>
      <input type="hidden" name="id" value={s.id} />
      <label className="inline-flex items-center gap-1.5 text-sm">
        <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="h-4 w-4 accent-[var(--accent)]" /> {t.enabled}
      </label>
      <label className="sr-only" htmlFor={`p-${s.id}`}>{t.priorityLabel}</label>
      <select id={`p-${s.id}`} name="priority" defaultValue={s.priority} className={FIELD}>
        {[5, 4, 3, 2, 1].map((p) => <option key={p} value={p}>{t.priority(p)}</option>)}
      </select>
      <label className="sr-only" htmlFor={`r-${s.id}`}>{t.role}</label>
      <select id={`r-${s.id}`} name="role" defaultValue={s.role} className={FIELD}>
        <option value="news">{t.roles.news}</option>
        <option value="commentary">{t.roles.commentary}</option>
      </select>
      <label className="sr-only" htmlFor={`v-${s.id}`}>{t.perspective}</label>
      <input id={`v-${s.id}`} name="perspective" maxLength={40} defaultValue={s.perspective ?? ""} placeholder={t.perspectivePh} className={`${FIELD} w-60 max-w-full`} />
    </>
  );
}

function Health({ s, lang }: { s: SourceHealth; lang: Lang }) {
  const t = tr(lang).settings;
  const [Icon, color, label] =
    s.status === "unsupported" ? [CircleSlash, "text-ink-3", t.unsupported]
    : s.status === "needs_config" ? [CircleHelp, "text-warn", t.needsSetup]
    : !s.enabled ? [CircleDashed, "text-ink-3", t.disabled]
    : s.lastError ? [CircleAlert, "text-err", `${t.failing}${s.consecutiveFailures > 1 ? ` ×${s.consecutiveFailures}` : ""}`]
    : s.lastSuccessAt ? [CircleCheck, "text-ok", t.healthy]
    : [CircleDashed, "text-ink-3", t.notFetched];
  return <span className={`inline-flex items-center gap-1 ${color}`}><Icon size={14} aria-hidden /> {label}</span>;
}

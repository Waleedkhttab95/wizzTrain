import { Fragment, createElement, type ReactNode } from 'react';
import { formatWeekId, shiftWeekId } from '@wizzapp/shared';
import { Num } from '@/components/ui/Num';

/**
 * Display helpers.
 *
 * The handoff is explicit: numerals are Western (0-9) everywhere, never
 * Eastern-Arabic. `ar-EG` alone yields ٣ سبتمبر, so every formatter pins the
 * Latin numbering system with the `-u-nu-latn` extension.
 */
const AR_LATN = 'ar-EG-u-nu-latn';

const NBSP = ' ';

/** `null` from the API means "no data" and must never render as 0 (spec §F8). */
export function num(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function decimal(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  // Drop a trailing .0 so 68.0 reads as 68.
  const fixed = Number(value.toFixed(digits));
  return fixed.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function percent(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return '—';
  return `${Math.round(rate * 100)}%`;
}

export function signed(value: number | null | undefined, unit = ''): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${decimal(value, 1)}${unit ? NBSP + unit : ''}`;
}

/** Today as `YYYY-MM-DD` in the *viewer's* local calendar, which is what they mean by "today". */
export function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const AR_DATE = new Intl.DateTimeFormat(AR_LATN, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const AR_DAY_MONTH = new Intl.DateTimeFormat(AR_LATN, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const AR_WEEKDAY = new Intl.DateTimeFormat(AR_LATN, { weekday: 'long', timeZone: 'UTC' });

export function longDate(iso: string): string {
  return AR_DATE.format(new Date(`${iso}T00:00:00Z`));
}

export function shortDate(iso: string): string {
  return AR_DAY_MONTH.format(new Date(`${iso}T00:00:00Z`));
}

export function weekday(iso: string): string {
  return AR_WEEKDAY.format(new Date(`${iso}T00:00:00Z`));
}

export function relativeDay(iso: string): string {
  const today = todayIso();
  if (iso === today) return 'اليوم';
  if (iso === addDaysIso(today, -1)) return 'أمس';
  return `${weekday(iso)} ${shortDate(iso)}`;
}

/**
 * The week (`2026-W35`) containing a local date.
 *
 * Both of these delegate to `@wizzapp/shared`, which the API uses too — the
 * web used to carry its own copy, and a copy is a disagreement waiting to
 * happen. `WEEK_START_DAY` lives there.
 */
export function isoWeekOf(iso: string): string {
  return formatWeekId(new Date(`${iso}T00:00:00Z`));
}

export function shiftIsoWeek(week: string, delta: number): string {
  try {
    return shiftWeekId(week, delta);
  } catch {
    // The week picker steps blindly; an identifier that does not exist (week
    // 53 of a 52-week year) leaves the caller where it was rather than
    // throwing inside a click handler.
    return week;
  }
}

export function weekLabel(week: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(week);
  return match ? `الأسبوع ${Number(match[2])} · ${match[1]}` : week;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('');
}

/**
 * Arabic agrees a counted noun with its number: singular at one, dual at two,
 * plural from three to ten, and singular again from eleven. `4 تمرين` and
 * `1 أيام` both read as bugs to anyone fluent, so no screen writes a fixed
 * noun beside a count — it names the forms and lets this pick between them.
 *
 * Each form is the finished phrase. `#` marks where the digits belong and is
 * replaced by a `Num`, so the isolate that stops bidi from scrambling the run
 * wraps the digits alone and never the Arabic word next to them (DESIGN.md,
 * "Right-to-left"). A form without a `#` renders as plain text, which is what
 * the singular and the dual usually want: Arabic says `تمرين واحد`, not
 * `1 تمرين`.
 *
 *     counted(n, {
 *       one: 'تمرين واحد',
 *       two: 'تمرينان',
 *       few: '# تمارين',
 *       many: '# تمرينًا',
 *     })
 *
 * The dual is the form that moves with its position in the sentence: a bare
 * count reads `يومان`, but after a preposition it is `من يومين`. That is the
 * caller's call, which is why the copy stays at the call site.
 */
export type CountedForms = {
  /**
   * Zero falls back to the plural (`0 أيام`, which is correct) — give this
   * only to say something better, like "nothing yet".
   */
  zero?: string;
  /** 1 */
  one: string;
  /** 2 */
  two: string;
  /** 3-10, and 103-110: the plural. */
  few: string;
  /** 11-99: singular again, with the accusative tanween — `11 يومًا`. */
  many: string;
  /**
   * 100, 101, 200, 1,000: singular with no tanween — `100 يوم`. Worth giving
   * only where a count can actually reach a round hundred; `many` stands in
   * otherwise, and its noun is already singular.
   */
  other?: string;
};

const COUNT_SLOT = '#';

/** CLDR's Arabic plural categories, which hold past the first hundred. */
function countedForm(value: number, forms: CountedForms): string {
  const count = Math.abs(Math.trunc(value));
  if (count === 0) return forms.zero ?? forms.few;
  if (count === 1) return forms.one;
  if (count === 2) return forms.two;

  const within = count % 100;
  if (within >= 3 && within <= 10) return forms.few;
  if (within >= 11) return forms.many;
  // A round hundred (and 101, 102) takes the genitive singular, not the
  // accusative one 11-99 takes — a different ending on the same noun.
  return forms.other ?? forms.many;
}

/** The counted phrase for `value`, digits isolated. See {@link CountedForms}. */
export function counted(value: number, forms: CountedForms): ReactNode {
  const phrase = countedForm(value, forms);
  if (!phrase.includes(COUNT_SLOT)) return phrase;

  const digits = num(value);
  const children: ReactNode[] = phrase
    .split(COUNT_SLOT)
    .flatMap((part, index) =>
      index === 0 ? [part] : [createElement(Num, { key: index, children: digits }), part],
    )
    .filter((child) => child !== '');

  return createElement(Fragment, null, ...children);
}

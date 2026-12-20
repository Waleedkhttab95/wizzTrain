import { parseEntry } from './logWizard';

const MAX_KG = 1000;

export type WeightEntry =
  | { ok: true; kg: number | null }
  | { ok: false; problem: string };

/**
 * The weight a client typed for a set. Blank is fine — bodyweight work has
 * none — but text that isn't a number must be refused: sent on, it turned into
 * "no weight" behind a success message.
 */
export function parseWeight(raw: string): WeightEntry {
  if (raw.trim() === '') return { ok: true, kg: null };
  const kg = parseEntry({ decimals: 2 }, raw.trim());
  if (kg === null) return { ok: false, problem: 'اكتب الوزن كرقم، مثل 60 أو 62.5' };
  if (kg > MAX_KG) return { ok: false, problem: 'الوزن يجب أن يكون 1,000 كجم أو أقل' };
  return { ok: true, kg };
}

const MAX_REPS = 1000;

export type RepsEntry = { ok: true; count: number | null } | { ok: false; problem: string };

/**
 * The reps a client typed for one set.
 *
 * Whole numbers only: half a rep is not a thing, and accepting "9.5" would
 * put a number in the database that no one can act on. Blank is fine — it is
 * how a client says they did not do that set.
 */
export function parseReps(raw: string): RepsEntry {
  if (raw.trim() === '') return { ok: true, count: null };

  // Parsed at two decimals rather than zero so that a fraction survives to be
  // refused here. Asking parseEntry for a whole number makes it *round*, and
  // 9.5 would be stored as 10 — a figure the client never typed, under a
  // success message.
  const count = parseEntry({ decimals: 2 }, raw.trim());
  if (count === null) return { ok: false, problem: 'اكتب التكرارات كرقم، مثل 10' };
  if (!Number.isInteger(count)) {
    return { ok: false, problem: 'التكرارات يجب أن تكون رقمًا صحيحًا، مثل 10' };
  }
  if (count > MAX_REPS) return { ok: false, problem: 'التكرارات يجب أن تكون 1,000 أو أقل' };
  return { ok: true, count };
}

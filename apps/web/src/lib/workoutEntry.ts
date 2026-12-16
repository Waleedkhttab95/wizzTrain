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
  if (kg > MAX_KG) return { ok: false, problem: 'الوزن لازم يكون 1,000 كجم أو أقل' };
  return { ok: true, kg };
}

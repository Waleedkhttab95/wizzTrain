/**
 * Normalising an exercise name so that two spellings of the same exercise land
 * on the same library entry (v0.5 F11).
 *
 * Shared rather than API-local because the web app compares names too — the
 * autocomplete has to know whether what the trainer is typing is already in
 * the library before the request goes out.
 */

/** Arabic diacritics (U+064B–U+0652) plus tatweel (U+0640), which carry no meaning for matching. */
const STRIP = /[ً-ْـ]/g;

/**
 * Letter variants that Arabic typists use interchangeably. Folding them means
 * "ضغط البنش" matches whether the alef was typed with a hamza or not.
 *
 * `ة → ه` is the aggressive one, and it is deliberate: trainers write both,
 * and no two distinct exercises in a library differ only by that letter.
 */
const FOLD: Record<string, string> = {
  'أ': 'ا', // أ → ا
  'إ': 'ا', // إ → ا
  'آ': 'ا', // آ → ا
  'ٱ': 'ا', // ٱ → ا
  'ى': 'ي', // ى → ي
  'ة': 'ه', // ة → ه
};

const FOLD_RE = new RegExp(`[${Object.keys(FOLD).join('')}]`, 'g');

/**
 * The matching key for an exercise name. Stored as `nameKey` and uniquely
 * indexed per trainer, so adding "بنش  برس" when "بنش برس" already exists
 * updates that entry instead of creating a second one.
 *
 * Returns an empty string for input that is only whitespace — callers decide
 * whether that is an error; this function does not throw.
 */
export function exerciseNameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(STRIP, '')
    .replace(FOLD_RE, (char) => FOLD[char] ?? char)
    .replace(/\s+/g, ' ')
    .trim();
}

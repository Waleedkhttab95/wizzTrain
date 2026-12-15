/** Checks shared by the add-client wizard and the edit dialog. */

/** Numeric-range check; undefined when the value is fine or blank. */
export function rangeError(
  raw: string,
  min: number,
  max: number,
  label: string,
): string | undefined {
  if (!raw.trim()) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) return `${label} يجب أن يكون رقمًا`;
  if (value < min || value > max) return `${label} يجب أن يكون بين ${min} و ${max}`;
  return undefined;
}

export function nameError(raw: string): string | undefined {
  return raw.trim().length < 2 ? 'الاسم مطلوب' : undefined;
}

/** Blank is fine — a phone number is optional. */
export function phoneError(raw: string): string | undefined {
  const phone = raw.trim();
  return phone && !/^[+0-9\s()-]{7,20}$/.test(phone) ? 'رقم الهاتف غير صالح' : undefined;
}

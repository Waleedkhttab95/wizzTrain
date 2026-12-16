'use client';

import { useEffect, useState } from 'react';
import { parseEntry, rangeProblem } from '@/lib/logWizard';

/**
 * A figure that can be typed as well as stepped. What is typed reaches the
 * caller only once it is a number in range; until then the text stays as it is
 * and `onProblem` says why, so nothing is corrected behind the trainer's back.
 */
export function NumberEntry({
  value,
  min,
  max,
  decimals,
  label,
  invalid,
  onChange,
  onProblem,
  className,
}: {
  value: number;
  min: number;
  max: number;
  decimals: number;
  label: string;
  invalid: boolean;
  onChange: (value: number) => void;
  onProblem: (problem: string | null) => void;
  className?: string;
}) {
  /** The text being typed; null once it has settled into `value`. */
  const [raw, setRaw] = useState<string | null>(null);

  // The steppers moved the figure: whatever was half-typed no longer applies.
  useEffect(() => {
    setRaw((current) =>
      current !== null && parseEntry({ decimals }, current) === value ? current : null,
    );
  }, [value, decimals]);

  function type(text: string) {
    setRaw(text);
    const parsed = parseEntry({ decimals }, text);
    const problem = parsed === null ? 'اكتب رقمًا' : rangeProblem({ min, max }, parsed);
    onProblem(problem);
    if (parsed !== null && problem === null) onChange(parsed);
  }

  return (
    <input
      dir="ltr"
      inputMode={decimals === 0 ? 'numeric' : 'decimal'}
      autoComplete="off"
      aria-label={label}
      aria-invalid={invalid}
      value={raw ?? value.toLocaleString('en-US', { maximumFractionDigits: decimals })}
      onFocus={(event) => event.target.select()}
      onChange={(event) => type(event.target.value)}
      onBlur={() => {
        if (!invalid) setRaw(null);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
      className={className}
    />
  );
}

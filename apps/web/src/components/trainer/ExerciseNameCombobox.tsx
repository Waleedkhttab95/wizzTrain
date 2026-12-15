'use client';

import { exerciseNameKey, type ExerciseLibraryItemView } from '@wizzapp/shared';
import { useId, useState, type KeyboardEvent } from 'react';
import { Field } from '@/components/ui/Field';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';
import { MUSCLE_GROUP_LABELS, useExerciseSuggestions } from '@/lib/exerciseLibrary';

interface Props {
  value: string;
  onChange: (name: string) => void;
  /**
   * Fires when an entry is chosen from the list, so the caller can link the
   * exercise to it. Typing a name by hand never fires it — the API files that
   * one away on its own.
   */
  onPick: (item: ExerciseLibraryItemView) => void;
  /** With a label the field wears the usual `Field` shell; without, a bare input. */
  label?: string;
  hint?: string;
  placeholder?: string;
  required?: boolean;
  /** Styling for the bare-input form, where the caller owns the layout. */
  className?: string;
  /**
   * Styling for the positioning wrapper. In a flex row the basis has to sit
   * here, not on the input, or the field stops sharing the row correctly.
   */
  wrapperClassName?: string;
  /** Passed through to the bare input — `data-role` for the row's arrow-key nav. */
  inputProps?: Record<string, string>;
}

/**
 * The exercise-name field, backed by the trainer's library (v0.5 F11).
 *
 * One component for both call sites, because the keyboard and ARIA wiring is
 * the part that is easy to get subtly wrong, and two copies of it would drift.
 */
export function ExerciseNameCombobox({
  value,
  onChange,
  onPick,
  label,
  hint,
  placeholder,
  required,
  className,
  wrapperClassName,
  inputProps,
}: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const { items } = useExerciseSuggestions(value, open);

  // What is typed already names an entry, so there is nothing to suggest and
  // nothing new to file away.
  const typedKey = exerciseNameKey(value);
  const exactMatch = items.some((item) => exerciseNameKey(item.name) === typedKey);
  const suggestions = exactMatch && items.length === 1 ? [] : items;
  const showList = open && suggestions.length > 0;

  function pick(item: ExerciseLibraryItemView) {
    onChange(item.name);
    onPick(item);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && open) {
      // Stop here: the row and the modal both listen for Escape, and closing
      // the suggestions is what the trainer meant by the first press.
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
      return;
    }

    if (!showList) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      // The template editor moves between rows with the arrows; while the list
      // is open the arrows belong to the list.
      event.stopPropagation();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => {
        const next = current + step;
        if (next < 0) return suggestions.length - 1;
        if (next >= suggestions.length) return 0;
        return next;
      });
      return;
    }

    if (event.key === 'Enter' && active >= 0) {
      // Without this the form submits with the half-typed name.
      event.preventDefault();
      event.stopPropagation();
      pick(suggestions[active]);
    }
  }

  const shared = {
    value,
    onChange: (event: { target: { value: string } }) => {
      onChange(event.target.value);
      setOpen(true);
      setActive(-1);
    },
    onFocus: () => setOpen(true),
    // A click on a suggestion blurs the input first, so the close is deferred
    // past the pick. 120ms is below the threshold where it reads as lag.
    onBlur: () => setTimeout(() => setOpen(false), 120),
    onKeyDown,
    placeholder,
    required,
    role: 'combobox' as const,
    'aria-expanded': showList,
    'aria-controls': showList ? listId : undefined,
    'aria-activedescendant': active >= 0 ? `${listId}-${active}` : undefined,
    'aria-autocomplete': 'list' as const,
    autoComplete: 'off',
  };

  return (
    <div className={cn('relative', wrapperClassName)}>
      {label ? (
        <Field label={label} hint={hint} {...shared} />
      ) : (
        <input aria-label={placeholder} className={className} {...inputProps} {...shared} />
      )}

      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="تمارين من مكتبتك"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-[280px] overflow-y-auto rounded-[14px] border border-line bg-surface py-1 shadow-[0_24px_48px_-24px_rgba(11,16,51,.45)]"
        >
          {suggestions.map((item, index) => (
            <li
              key={item.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // mousedown, not click: the input's blur would otherwise close
              // the list before the click landed.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(item);
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-[14.5px]',
                index === active ? 'bg-accent-tint' : 'bg-transparent',
              )}
            >
              <span className="min-w-0 truncate font-semibold text-text">{item.name}</span>
              <span className="flex shrink-0 items-center gap-2 text-[12px] text-text-faint">
                {item.videoUrl && <span title="فيه فيديو توضيحي">▶</span>}
                {item.muscleGroup !== 'OTHER' && (
                  <span className="rounded-full bg-surface-alt px-2 py-0.5">
                    {MUSCLE_GROUP_LABELS[item.muscleGroup]}
                  </span>
                )}
                {item.usageCount > 0 && (
                  // The × goes inside the isolate with the digits: left
                  // outside, bidi reordering puts it on the wrong side.
                  <Num title="عدد مرات استخدامه">{`${item.usageCount}×`}</Num>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

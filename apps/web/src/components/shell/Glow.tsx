/**
 * The quiet ground: a dot grid one step up from the page, fading out
 * downward, with a single blurred bloom behind it. Purely decorative —
 * behind everything, never interactive, and never under body text at a
 * strength that would fight it.
 *
 * The bloom is the accent at a tenth of its strength and blurred past any
 * edge. On the near-white build it was a flat disc of a lifted surface,
 * which only passed for atmosphere because the step above white is almost
 * nothing; on ink the same disc reads as an object someone forgot to
 * remove. Ten percent is the ceiling: spend the accent on the page and
 * there is nothing left for the primary action.
 */
export function Glow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="brand-dots absolute inset-0" />
      <div
        className="absolute -top-[160px] size-[520px] rounded-full bg-accent/10 blur-[90px]"
        style={{ insetInlineEnd: '-180px' }}
      />
    </div>
  );
}

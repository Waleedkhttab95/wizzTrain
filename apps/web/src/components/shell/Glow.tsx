/**
 * The brand's quiet ground, the same device the landing hero uses: a mist dot
 * grid that fades out downward, with one soft mist circle behind it. Purely
 * decorative — behind everything, never interactive, and never under body
 * text at a strength that would fight it.
 *
 * It replaces the multi-colour blur of the previous identity: the Trainmee
 * palette has one accent, and spending it on atmosphere would leave nothing
 * for the primary action.
 */
export function Glow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="brand-dots absolute inset-0" />
      <div
        className="absolute -top-[160px] size-[520px] rounded-full bg-surface-alt opacity-60"
        style={{ insetInlineEnd: '-180px' }}
      />
    </div>
  );
}

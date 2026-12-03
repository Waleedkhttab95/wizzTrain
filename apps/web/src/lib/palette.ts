/**
 * Literal colours for the few places that cannot read a CSS variable.
 *
 * SVG presentation attributes (`stroke="…"`, `fill="…"`) do not resolve
 * `var()`, so charts, dots and rings need real values. Everything else should
 * use a Tailwind token class and let `globals.css` decide — this file mirrors
 * that stylesheet and must be edited alongside it.
 *
 * Values marked "brand" are taken verbatim from the Trainmee guidelines.
 */
export const palette = {
  /** brand — the three colours everything else is built from */
  lime: '#c6ff00',
  navy: '#0b1033',
  ink: '#00004f',

  /** brand — neutrals */
  bg: '#f7f9fa',
  surface: '#ffffff',
  surfaceAlt: '#e4f5f9',
  surface3: '#d6ecf2',
  border: '#c9d6dc',
  borderDashed: '#c9d6dc',

  /** Deep Ink, stepped down */
  text: '#00004f',
  textMuted: '#4a4e72',
  textFaint: '#6b6f8f',

  /** The primary action: lime fills, navy writes on it. `accent` is never a
      stroke or a thin bar on a light surface — it scores 1.2:1 on white. */
  accent: '#c6ff00',
  accentHover: '#b6ec00',
  /** The accent's text form. On a light ground navy carries the emphasis. */
  accentPressed: '#0b1033',
  accentInk: '#0b1033',
  accentTint: '#e4f5f9',
  accentTint2: '#d6ecf2',
  accentTintInk: '#00004f',

  /** The three states the brand names no colour for. Each clears 4.5:1 on
      white and on the chip it pairs with. */
  success: '#146b4b',
  successStrong: '#0f5639',
  successTint: '#e8f6f0',
  successInk: '#11543b',

  warn: '#8a5600',
  warnFill: '#e0a21f',
  warnTint: '#fdf1dc',

  bad: '#b4262b',
  badTint: '#fdecec',
} as const;

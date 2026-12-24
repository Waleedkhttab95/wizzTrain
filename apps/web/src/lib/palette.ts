/**
 * Literal colours for the few places that cannot read a CSS variable.
 *
 * SVG presentation attributes (`stroke="…"`, `fill="…"`) do not resolve
 * `var()`, so charts, dots and rings need real values. Everything else should
 * use a Tailwind token class and let `globals.css` decide — this file mirrors
 * that stylesheet and must be edited alongside it.
 *
 * The app has one theme and it is dark: see the header of `globals.css` for
 * why, and for how the ladder below is spaced.
 */
export const palette = {
  /** brand — the four colours everything else is built from */
  ink: '#00002b',
  navy: '#081136',
  cyan: '#16d3ff',
  magenta: '#ec2193',

  /** the ground ladder, one hue stepped in L* */
  bg: '#00002b',
  surface: '#081136',
  surfaceAlt: '#1a1f46',
  surface3: '#282c54',
  border: '#373962',
  borderDashed: '#373962',

  /** white, stepped down to a cool grey */
  text: '#ffffff',
  textMuted: '#b3b6ce',
  textFaint: '#9598b8',

  /** The primary action. Unlike the lime it replaced, this one can be text:
      11.4:1 on the ground, so `accent` both fills and writes. */
  accent: '#16d3ff',
  accentHover: '#5fdfff',
  /** The accent's text form — the same cyan, named for the call sites that
      still ask for it by role. */
  accentPressed: '#16d3ff',
  accentInk: '#00002b',
  accentTint: '#0a2b41',
  accentTint2: '#103a52',
  accentTintInk: '#8ce5ff',

  /** The three states, in their dark-ground cuts: the colour is the ink and
      the tint is the deep chip behind it, which is the way round the light
      build had them. Each pair clears 4.5:1. */
  success: '#35d99a',
  successStrong: '#63e6b4',
  successTint: '#07301f',
  successInk: '#7cefc4',

  warn: '#ffb648',
  warnTint: '#3b2708',

  bad: '#ff6f76',
  badTint: '#3e121a',
} as const;

/**
 * The sidebar's section dots.
 *
 * The design distinguishes nav sections by colour rather than by icon, so
 * these nine are identity and nothing else — they never mean good, late or
 * wrong. They used to be deep cuts for a mist rail; on the dark rail each is
 * a light one, and every value here clears 3:1 against it, the floor for a
 * graphic that carries information. The accent is not among them: a cyan dot
 * on a nav row would read as "selected", which is the one thing a dot that
 * only identifies a section must not say.
 */
export const sectionDot = {
  indigo: '#8ea0ff',
  green: '#35d99a',
  amber: '#ffb648',
  teal: '#5fd0e6',
  moss: '#7fcf9b',
  grey: '#b3b6ce',
  violet: '#c9a7ff',
  tan: '#d9a877',
  blue: '#6fb6e8',
} as const;

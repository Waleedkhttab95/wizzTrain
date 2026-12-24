# Design system — ترين مي / Trainmee

The rules behind `apps/web/src/app/globals.css`. Read the first section before
you add a colour to anything; the rest is reference.

Source of truth for the identity itself: `trainmee-redesign/HANDOFF.md`, with
`tokens/tokens.css` and the rendered `reference/index.html` beside it.

---

## The one rule

**One ground. One accent. The accent both fills and writes.**

The app has a single theme and it is dark: `#00002B` end to end, with cards a
few steps up from it. There is no light mode to fall back to, and no
`prefers-color-scheme` branch — `color-scheme: dark` is declared once on
`<html>` so the browser's own furniture (scrollbars, date pickers, autofill,
number spinners) follows.

That is a reversal, and it is worth knowing why. The previous build was
near-white with Lime Pulse `#C6FF00` as the accent, and lime scores **1.19:1
on white**. It could fill and it could never write, so every accent needed two
tokens — one to paint, a navy one to carry the text — and a coach staring at
the roster for an hour was staring at a lit page. Cyan `#16D3FF` on ink is
**11.40:1**, so one token does both jobs:

```
✅  bg-accent text-accent-ink    cyan button, ink label          11.40:1
✅  text-accent                  cyan link or active label       11.40:1
✅  bg-accent                    cyan progress bar on any track
✅  stroke={palette.accent}      cyan chart line on a card
✅  border-accent                cyan hairline

❌  bg-accent on a whole card    a panel-sized block of accent — see below
❌  text-white on bg-accent      white on cyan is 1.74:1
❌  bg-brand-navy on a card      the navy *is* the card; it will not show
```

**Size is the constraint now, not legibility.** A saturated colour that reads
at any size will also glare at any size, and a card-sized field of cyan on ink
is a lamp. So the accent is spent on *small* things — a button, a bar, a dot,
a line of link text — and anything panel-sized takes `accent-tint` with an
`border-accent/35` hairline, which is how the two hero cards on `/client` and
`/client/nutrition` are built.

**One accent per screen.** It marks the single action you want taken; a second
cancels the first. Everything else that needs weight takes `surface-3` with a
border, which is what `Button`'s `solid` variant is.

---

## Palette

### Brand, exact

| Token | Value | Where |
|---|---|---|
| `--color-brand-ink` | `#00002b` | the ground, everywhere |
| `--color-brand-navy` | `#081136` | the card step above it |
| `--color-brand-cyan` | `#16d3ff` | the primary action, progress, links — a few percent of a screen |
| `--color-brand-magenta` | `#ec2193` | reserved. Punctuation on the wordmark and nothing else |
| `--color-brand-mist` | `#1a1f46` | chips, quiet fills |

Magenta carries no meaning and never carries text — white on it is 4.03:1.
It is in the palette so that nobody reaches for a second accent.

### Surfaces

Six steps of one hue, spaced evenly in **L\*** rather than by contrast ratio.
On a ground this dark a ratio between neighbouring panels says nothing —
`#081136` over `#00002B` is 1.11:1 and is still plainly a card — so the ladder
is built on ΔL\*, and the border sits 19 above the card it outlines.

| Token | Value | L\* | Use |
|---|---|---|---|
| `--color-bg` | `#00002b` | 1.6 | the page |
| `--color-surface` | `#081136` | 6.5 | cards |
| `--color-line-soft` | `#10173d` | 9.5 | a line you are meant to feel, not see |
| `--color-input-bg` | `#121940` | 10.5 | field backgrounds |
| `--color-surface-alt` | `#1a1f46` | 13.5 | quiet fills: chips, rails, form controls |
| `--color-surface-3` | `#282c54` | 19.6 | one step deeper, and the `solid` button |
| `--color-border` | `#373962` | 25.6 | the visible line |

### Text

Every one clears 4.5:1 on all five grounds above — `placeholder` included,
which it did not manage on the light build. `--color-text-faint` sets the
floor at 4.73 on surface-3, the lightest panel there is.

| Token | Value | on bg | on surface | on input | on alt | on surface-3 |
|---|---|---|---|---|---|---|
| `--color-text` | `#ffffff` | 20.29 | 18.36 | 16.95 | 15.81 | 13.30 |
| `--color-text-2` | `#d9dbec` | 14.78 | 13.37 | 12.35 | 11.51 | 9.69 |
| `--color-text-muted` | `#b3b6ce` | 10.15 | 9.18 | 8.48 | 7.90 | 6.65 |
| `--color-text-faint` | `#9598b8` | 7.21 | 6.52 | 6.02 | 5.62 | 4.73 |
| `--color-placeholder` | `#878aa4` | 5.99 | 5.42 | 5.01 | 4.67 | 3.93 |

A placeholder still never appears on surface-3, and **is never the only
label**: every field in `Field.tsx` and `PillField.tsx` carries a visible
`<label>` and the placeholder only shows the format.

### Accent

| Token | Value | Use |
|---|---|---|
| `--color-accent` | `#16d3ff` | the fill, the bar, the line |
| `--color-accent-hover` | `#5fdfff` | its hover |
| `--color-accent-disabled` | `#1b4256` | its disabled fill |
| `--color-accent-ink` | `#00002b` | what you write **on** the fill — 11.40:1 |
| `--color-accent-pressed` | `#16d3ff` | the accent as **text**. The same value: on ink it reads |
| `--color-accent-tint` | `#0a2b41` | the quiet accent surface, and what a panel-sized accent becomes |
| `--color-accent-tint-2 / -3` | `#103a52` / `#1a4e69` | deeper steps of it |
| `--color-accent-tint-ink` | `#8ce5ff` | what you write on those tints — 10.29 / 8.44 / 6.32 |

`accent` and `accent-pressed` holding one value is not an oversight waiting to
be tidied. Both names stay because the call sites mean different things by
them, and a future ground might split them again — but on this one, the colour
that paints is the colour that writes.

### State

The brand names no colour for good, warn or bad. These four are the **only**
values in `globals.css` from outside the palette, and all four are inverted
from the light build: the colour is now the **ink** and the tint is the deep
chip behind it.

| Role | Ink | Ghost surface | on bg | on its ghost |
|---|---|---|---|---|
| good | `#35d99a` | `#07301f` | 11.15 | 7.95 |
| warn | `#ffb648` | `#3b2708` | 11.63 | 8.13 |
| bad | `#ff6f76` | `#3e121a` | 7.52 | 5.96 |
| info | `#6fcbe9` | `#0b2b3c` | 11.01 | 8.00 |

Used as a **fill** — a `bg-good` chip, a `bg-warn` badge — the label on it is
`text-accent-ink`, never white: white on these is between 1.74 and 2.70:1.

**`good` means a target was met.** It is not a decoration. A stat tile tinted
green that reads "0%" says the opposite of what it means — that bug was in the
app and is why `StatTile`'s `tone` values are steps of the accent tint, not
greens. For *achievement* specifically — a logged day, a finished exercise —
prefer the accent pairing over the green.

### Section dots (`lib/palette.ts`)

The sidebars distinguish sections by colour rather than by icon, so
`sectionDot` holds nine light cuts along the indigo–teal–violet axis, each
clearing 3:1 on the rail. They are identity and never meaning: none of them
strays into the green, amber or red that would read as a state, and none of
them is the accent, which on a nav row would read as "selected". The same axis
supplies `AVATAR_COLORS` in `trainer/clientStatus.ts`, which carry ink
initials rather than white ones.

---


## Type

```css
--font-display: var(--font-urbanist), var(--font-tajawal), system-ui, sans-serif;
--font-sans:    var(--font-urbanist), var(--font-tajawal), system-ui, sans-serif;
--font-num:     var(--font-urbanist), system-ui, sans-serif;
```

**Tajawal** sets Arabic. **Urbanist** sets Latin text and every numeral. The
chain is Urbanist-first on purpose: Latin letters and digits resolve to
Urbanist, and Arabic falls through to Tajawal because Urbanist has no Arabic
coverage. That is the single stack the brand book specifies — do not split it
into two families by hand.

Urbanist is given an explicit `fallback`. Without it Next inserts a renamed Arial
between the two, and Arial has Arabic letters, so Tajawal never gets used.

Both load through `next/font/google` in `app/layout.tsx`. Weight 300 belongs to
the wordmark, which ships as an image, so it is not loaded.

| Style | Size / line height | Weight |
|---|---|---|
| Landing hero | 56/68 (40/48 under 760px) | 800 |
| Display | 40/48 | 700 |
| H1 | 28/36 | 700 |
| H2 | 22/30 | 700 |
| Body | 16/26 | 400 |
| Caption | 13/20 | 500 |

Three helpers in `globals.css`:

- `.stat-num` — a headline figure. Forces `--font-num` and tabular figures.
- `.tnum` — tabular figures only, for digits that line up in a column.
- `.micro` — the small wide uppercase Latin label (section eyebrows).

---

## Right-to-left

The app is `dir="rtl"` throughout and laid out with logical properties
(`ms-`, `me-`, `ps-`, `pe-`, `inset-inline-*`) rather than left/right. The
mirroring is structural; there is no RTL override sheet.

**The recurring bug is bidi, not layout.** A number inside Arabic text needs an
isolate, and only the *digits* may go inside it:

```tsx
✅  <Num>{weight}</Num> كجم          →  82.6 كجم
❌  <Num>{`${weight} كجم`}</Num>      →  كجم 82.6   (unit on the wrong side)
✅  <N>{days}</N> أيام · <N>{moves}</N> تمرينًا
❌  <N>{'4 × 8-10 · راحة 90 ثانية'}</N>
```

`Num` (`components/ui/Num.tsx`) and the landing page's local `N` both set
`direction: ltr; unicode-bidi: isolate`. Put a digit run or a Latin word in
one. Never an Arabic word.

Forward is **leftward**: button arrows point left, and the hover nudge is
`translateX(-4px)`.

**Counting in Arabic is not `${n} noun`.** The noun agrees with the number:
singular at one, dual at two, plural from three to ten, singular again from
eleven. `4 تمرين` and `1 أيام` both read as a bug to anyone fluent.

`counted` in `lib/format.ts` holds the rule, and no screen writes a fixed noun
beside a count. A call site names the forms and nothing else; `#` marks where
the digits belong and becomes a `Num`, so the isolate still wraps the digits
alone:

```tsx
{counted(days.length, {
  one: 'يوم واحد',
  two: 'يومان',
  few: '# أيام',
  many: '# يومًا',
})}
```

The copy stays at the call site because the dual moves with its position in
the sentence: a bare count reads `يومان`, but `من` or `آخر` in front of it
makes that `يومين`. A form with no `#` renders as plain text, which is what
the singular and the dual usually want — Arabic says `تمرين واحد`, not
`1 تمرين`. Zero falls back to the plural (`0 أيام`) unless a caller gives it
copy of its own, and the optional `other` covers the round hundreds, which take
the singular without the tanween `many` carries: `100 يوم`, not `100 يومًا`.

---

## Components

**Radius** — 12 / 16 / 24 / pill. Cards 24, tiles and rows 16, small tiles 12.
Buttons are always full pills.

**Spacing** — the 4px grid: 4, 8, 12, 16, 24, 32, 48, 64.

**Touch targets** — 44×44 minimum, including the nav links on the landing page.
Where desktop wants something tighter, write `min-h-11 md:min-h-9`.

### Buttons (`components/ui/Button.tsx`)

| Variant | Looks like | Use |
|---|---|---|
| `accent` | cyan fill, ink label | the one primary action on the screen |
| `solid` | surface-3, white label, border | secondary |
| `ghost` | transparent, muted label | tertiary |
| `danger` | transparent, red label and border | destructive |

Outside `Button`, a hand-rolled primary is
`bg-accent text-accent-ink hover:bg-accent-hover`. There is no longer a
second dark-filled form of it: on the light build the navy-filled
`bg-accent-pressed text-white` button existed because lime could not be
trusted with a label, and every one of those call sites is now the cyan
fill.

Anything that deletes is red: `border-bad/40 text-bad hover:bg-bad-ghost`, or for a
bare ×, red on hover.

### Form fields (`components/ui/Field.tsx`)

`Field`, `TextArea` and `Select` share one `Shell` and one `CONTROL` class, so
a label, a hint, an error and the focus ring look identical across all three.
`Select` is a native `<select>` on purpose: on a phone it opens the system
picker, which is faster to operate and already localised.

A field that is really a listbox — the exercise-name combobox — wraps `Field`
in a `relative` div and hangs the options off `top-full`, so it inherits the
shell instead of reimplementing it.

### A builder that edits a list (`trainer/CheckInQuestionEditor.tsx`)

The check-in form builder is the one shape in the app that is neither a form
nor a table: a list of rows, each a small form of its own, where adding a row
is the primary action and the rows reorder.

Three rules make it read as one object rather than a stack of cards:

- **One card per row, not one card per field.** The row's border is the only
  border; the inputs inside it sit on the card's own ground with no second
  frame. Fields that only apply to one question type — the options list, the
  scale bounds — appear inside that same card when the type is chosen and take
  no space when it is not.
- **A disabled row explains itself.** A question that has been answered cannot
  be reworded, so it greys out *and says why* in the row. A control that is
  dead with no reason reads as a bug.
- **The row count is a sentence, not a badge.** `counted()` from
  `lib/format.ts` renders «بلا أسئلة» / «سؤال واحد» / «سؤالان» / «# أسئلة» —
  see the plural rule under Right-to-left. A bare number in a pill would be
  shorter and would read as broken Arabic.

The client's side of the same data is the opposite shape: one question at a
time, full screen, borrowed from the daily-log wizard
(`app/client/checkin/[formId]`). Use the wizard shape whenever a trainee has
to finish something; use the list shape whenever a trainer has to see
everything at once.

### A value that is a number on a scale

A bare figure never ships on its own. On the client's buttons it is an
`aria-label` («4 من 5»); on the trainer's summary it is rendered («4 من 5»).
Both exist because the scale's bounds are the trainer's choice, so the same 4
means something different on a different question.

### Progress and meters

Every bar is the accent on a `surface-3` track. `Meter.tsx` maps `tone` →
`accent: bg-accent`, `info: bg-info`, `good: bg-good`, and over-target →
`bg-warn`; its quarter ticks are `bg-surface/70` drawn over the fill, so they
read as gauge markings on both the filled and the empty part.

### A trend line (`trainer/ClientCheckInResults.tsx`, `lib/checkinSeries.ts`)

A check-in's numeric answers over time, drawn as a 2.5px accent polyline with
hollow `surface-alt` dots. Three rules, each of which was a wrong version
first:

- **Scaled to the series' own range, never to zero.** A waist going 95 → 92
  against a zero baseline is a flat line; against its own range it is the
  three centimetres the trainee earned. A single point sits on the mid-line,
  and a flat series on the mid-line too.
- **The delta arrow is colour-neutral** — `text-text-muted`, not good/bad.
  Neither direction is progress on its own: a waist going down and a lift
  going up are both wins, and the app does not know which question it is
  looking at.
- **Only the endpoints are labelled**, and only when there are two of them.
  One reading has no "from" and no "to"; printing the same number at both ends
  reads as a trend that isn't there.

Geometry lives in `lib/checkinSeries.ts` so it can be tested without a DOM;
the component only draws it. Stroke and fill are presentation attributes, so
they come from `lib/palette.ts` — see **SVG cannot read a variable**.

### Icons

Lucide, stroke 2, round caps and joins, inlined as paths rather than installed
as a package — see the `ic` map at the top of
`components/marketing/Landing.tsx`. An icon tile is an `accent-tint` square
with a cyan glyph.

### Logo (`components/shell/Brand.tsx`)

The brand's own files, not drawn in CSS. The component enforces the two floors
from the handoff: the full lock-up is never shown below **140px** wide, and
below that it falls back to the "ee" mark, which is never below **24px**.

- The app → `logo-dark.png` / `icon-dark.png`, which are the cuts *for* dark
  grounds. The whole app is one now, so these are what `Brand.tsx` ships.
- Anything on white — a PDF, an email — → `logo-light.png` / `icon-light.png`,
  which stay in `public/brand/` and must never be put on a screen.
- **Both cuts still carry Lime Pulse `#C6FF00`**, the accent the UI left
  behind. They are artwork, not tokens, so re-cutting them is a brand
  decision rather than a code change — until someone makes it, the mark is
  the one lime thing in the product.
- Favicon and app icon → generated from `brand/trainmee-app-icon-dark-1024.png`,
  served from `apps/web/src/app/icon.png` and `apple-icon.png`

Never stretch, rotate, recolour, add a shadow, put the dark-ground version on
a light surface, or put the logo on the accent.

---

## Two traps

### 1 · Unlayered CSS beats every utility

Tailwind v4 emits utilities into `@layer utilities`, and **unlayered CSS always
wins over layered CSS**, whatever the specificity. An element selector written
outside a layer will silently override a class on that element:

```css
/* unlayered — beats `text-white` on every button in the app */
button { color: inherit; }
```

That exact rule was in `globals.css` and broke `text-…` on buttons app-wide; on
the old dark ground it happened to look right, so nobody saw it. Every element
reset now lives in `@layer base`. **Keep it there.** If you add a reset for an
element, put it inside that block.

### 2 · `overflow: hidden` kills scroll-driven animation

The landing page's reveals use `animation-timeline: view()`, which resolves
against the nearest **scroll container**. `overflow: hidden` makes an element
one, so a wrapper with `overflow-x: hidden` leaves every section below it stuck
at a fraction of its opacity.

Use **`overflow: clip`**. It clips identically and does not establish a
scrollport. `landing.module.css` uses `clip` everywhere for this reason,
including on `.page` itself, which is how the page holds back its own
horizontal overflow.

---

## SVG cannot read a variable

`stroke="…"` and `fill="…"` are presentation attributes; they do not resolve
`var()`. Charts, rings, dots and inline icons take literals from
`apps/web/src/lib/palette.ts`, which mirrors `globals.css` **and has to be
edited alongside it.**

If you change a token, change both files in the same commit.

---

## Motion

Short and subtle; no animation library.

- App: `.rise` (`rise` keyframes, 0.2s) — the only app-wide animation.
- Landing: the `tm*` keyframes ported verbatim from
  `trainmee-redesign/tokens/animations.css`, scoped inside
  `landing.module.css` so CSS Modules hashes the names.
- `prefers-reduced-motion: reduce` disables everything and shows final states.
  Both stylesheets honour it. Keep it that way.

---

## Known gaps

Recorded honestly rather than quietly:

- **Input borders are below 3:1.** `--color-border` `#373962` is 1.68:1
  against a card and the field fill is 1.16:1. WCAG 1.4.11 wants 3:1 for the
  boundary of a form control, and a ratio that low is the price of a ground
  this dark — a border bright enough to clear 3:1 here would be a bright line
  around every field on the page. The gap narrowed from the light build's
  1.49:1 but it did not close. Fields are still identifiable by label, fill
  and focus ring together, and the focus ring is a 2px cyan outline at
  11.40:1. Resolve it deliberately, with the brand owner, before any
  accessibility audit.
- **The wordmark is still lime.** See Logo above: the artwork carries
  `#C6FF00` and the UI no longer does.
- **Placeholder contrast now passes** on every ground a placeholder appears
  on — 4.67:1 at the floor. It is listed here only because the light build
  shipped it at 3.33:1 and the note has moved from a gap to a fix.
- **A scale and a single-choice question are buttons with `aria-pressed`, not
  a radiogroup.** The pattern is acceptable, but `role="radiogroup"` with
  arrow-key navigation is the better fit for a one-of-many control. It wants
  one decision across the whole app rather than a patch on the check-in
  screen, so it is recorded here instead of half-applied.
- **No component tests.** Every web test is a pure function in `lib/`; there
  is no DOM environment and no testing library. Components now carry real
  behaviour — which control a question type renders, the skipped and
  not-submitted states — and none of it is covered.

---

## When you add a screen

1. Backgrounds from `bg` / `surface` / `surface-alt`. Never invent a grey.
2. Text from the four text tokens. Never a raw hex.
3. One accent element. If you need a second emphatic control, it is
   `solid` — surface-3 with a border.
4. Nothing panel-sized in the accent itself; a panel takes `accent-tint`
   with an `border-accent/35` hairline.
5. Numbers in `Num`, with only the digits inside the isolate.
6. If you touch an SVG colour, touch `palette.ts` too.

### A session that ends

`FinishWorkout` is the client's full-width action under the exercise list, and
the card that replaces it once pressed. Three things it deliberately does:

- **It is available from zero.** A client who trained without entering a single
  weight has still trained. Greying the button until everything is logged would
  make the app's record of the session depend on the client's patience for data
  entry.
- **It warns once, in numbers, and does not argue.** Finishing with exercises
  left asks `سجّلت 4 من 6. تبي تنهي تمرين اليوم وتترك الباقي؟` — phrased with
  the counts either side of «من» so no Arabic plural has to agree with them —
  and then does as it is told.
- **It is reversible.** `رجّعه مفتوح` undoes it, because the button is easy to
  press by accident and nothing good comes of a client who cannot correct that.

On the trainer's side the same fact is three chip states rather than two:
finished (accent, ✓), started but never ended (accent tint), and untrained
(grey).
Each carries its state in its accessible name as well as its colour, and the
headline counts a day as trained if it was either logged or finished — a ✓ chip
above a headline calling the day missed would just look broken.

### A grid of sets

The client's exercise card is a row per planned set: set number, weight, reps.
Decisions worth keeping:

- **Every set stands alone.** Typing in one row never changes another. An
  earlier draft carried the weight down into the blank rows below it to save
  typing; it was cut on purpose. A set is a record of what happened, and
  prefilling rows the client has not reached puts numbers in the database that
  nobody entered — the saving is a few keystrokes, the cost is not being able
  to trust the figures.
- **Blank means "did not do it".** An empty row is dropped rather than stored
  as two nulls, so skipping set 3 and doing set 3 badly are different facts.
  The rows are not renumbered to close the gap.
- **The grid grows but never shrinks.** If four sets are recorded against a
  plan that asks for three, the fourth stays on screen — saving replaces the
  day, so a row that is not shown is a row that would be deleted.
- **Errors name the set.** `الجولة 2: اكتب الوزن كرقم` with `aria-invalid` on
  that one field, rather than a count of problems.
- **Fractions are refused, not rounded.** The shared number parser rounds to
  the requested precision, which would have turned `9.5` reps into `10` under
  a success message. Reps are parsed at two decimals purely so a fraction
  survives long enough to be rejected.

On the trainer's side a session shows one line per exercise with a chip per
set — `100 كجم × 10` · `100 كجم × 9` · `100 كجم × 9`. Progress between dates is
measured on the **heaviest** set, not the first, so the bench does not appear
to jump because a warm-up went unlogged.

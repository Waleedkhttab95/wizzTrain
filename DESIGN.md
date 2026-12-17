# Design system — ترين مي / Trainmee

The rules behind `apps/web/src/app/globals.css`. Read the first section before
you add a colour to anything; the rest is reference.

Source of truth for the identity itself: `trainmee-redesign/HANDOFF.md`, with
`tokens/tokens.css` and the rendered `reference/index.html` beside it.

---

## The one rule

**Lime fills. Navy writes.**

Lime Pulse `#C6FF00` scores **1.19:1 on white**, 1.12 on cloud and 1.06 on
mist. It is not a colour you can read anything in. So on a light surface it is
never text, never an icon, never a chart line, never a progress fill, never a
border.

It fills — and whatever sits on that fill is navy, which gives the pair
**15.58:1**.

```
✅  bg-accent text-accent-ink        lime button, navy label      15.58:1
✅  bg-accent text-accent-ink        lime chip, navy label        15.58:1
✅  bg-accent-pressed               navy progress bar on mist     16.48:1
✅  stroke={palette.accentPressed}  navy chart line on white

❌  text-accent                     lime text                      1.19:1
❌  bg-accent (bar on mist track)   lime progress bar              1.06:1
❌  stroke={palette.accent}         lime chart line on white
❌  border-accent                   lime border
```

That is why two tokens that sound like one colour are not:

| Token | Value | Job |
|---|---|---|
| `--color-accent` | `#c6ff00` | **paints** — button fills, chips, achievement markers |
| `--color-accent-pressed` | `#0b1033` | **writes** — the accent's text form: active labels, selected states, bars, chart lines |

On navy the rule inverts: there lime is the only thing that reads, and it
carries numbers, ticks and the focus ring.

**One lime per screen.** Lime marks the single action you want taken. A second
lime element on the same screen cancels the first. Everything else that needs
weight takes the brand's secondary: `bg-accent-pressed text-white`.

---

## Palette

### Brand, exact

| Token | Value | Where |
|---|---|---|
| `--color-brand-lime` | `#c6ff00` | the primary action, progress and achievement — about 10% of a screen |
| `--color-brand-navy` | `#0b1033` | top bars, dark cards and panels, the footer — about 30% |
| `--color-brand-ink` | `#00004f` | all text and icons on light surfaces. Never pure black |
| `--color-brand-cloud` | `#f7f9fa` | the app background |
| `--color-brand-mist` | `#e4f5f9` | borders, chips, quiet highlights |

White, cloud and mist together carry about 60%. That ratio is the brand's, not
a suggestion — a screen that is mostly navy is off-identity even if every
individual pair passes contrast.

### Surfaces

| Token | Value | Use |
|---|---|---|
| `--color-bg` | `#f7f9fa` | the page |
| `--color-surface` | `#ffffff` | cards |
| `--color-surface-alt` | `#e4f5f9` | quiet fills: input backgrounds, chips, rails |
| `--color-surface-3` | `#d6ecf2` | one step deeper, for a tile that must separate from `surface-alt` |
| `--color-border` | `#c9d6dc` | the visible line |
| `--color-line-soft` | `#e4f5f9` | a line you are meant to feel, not see |

### Text

Every one clears 4.5:1 on all four light surfaces — white, cloud, mist and
surface-3. `--color-text-faint` is the step that sets the floor.

| Token | Value | on white | on mist | on surface-3 |
|---|---|---|---|---|
| `--color-text` | `#00004f` | 18.87 | 16.83 | 15.40 |
| `--color-text-2` | `#262a57` | 13.54 | — | — |
| `--color-text-muted` | `#4a4e72` | 8.00 | 7.14 | 6.53 |
| `--color-text-faint` | `#626684` | 5.60 | 4.99 | 4.57 |
| `--color-placeholder` | `#878bab` | **3.33** | — | — |

`placeholder` is the one deliberate exception. A placeholder dark enough to
clear 4.5:1 reads as a filled value, which is worse than a faint hint — so
**a placeholder is never the only label.** Every field in `Field.tsx` and
`PillField.tsx` carries a visible `<label>`; the placeholder only shows the
format.

### Accent

| Token | Value | Use |
|---|---|---|
| `--color-accent` | `#c6ff00` | the fill |
| `--color-accent-hover` | `#b6ec00` | its hover |
| `--color-accent-disabled` | `#e8f7b3` | its disabled fill |
| `--color-accent-ink` | `#0b1033` | what you write **on** the fill |
| `--color-accent-pressed` | `#0b1033` | the accent as **text**, and every bar and line |
| `--color-accent-tint` | `#e4f5f9` | the quiet accent surface (= mist) |
| `--color-accent-tint-2 / -3` | `#d6ecf2` / `#c2e0e9` | deeper steps of it |
| `--color-accent-tint-ink` | `#00004f` | what you write on those tints |

### State

The brand names no colour for good, warn or bad. These four are the **only**
values in `globals.css` from outside the palette. Each clears 4.5:1 on white
and on the ghost it pairs with.

| Role | Text | Ghost surface | on white | on its ghost |
|---|---|---|---|---|
| good | `#146b4b` | `#e8f6f0` | 6.49 | 5.83 |
| warn | `#8a5600` | `#fdf1dc` | 6.16 | 5.51 |
| bad | `#b4262b` | `#fdecec` | 6.46 | 5.65 |
| info | `#1d6b7a` | `#e4f5f9` | 6.11 | — |

**`good` means a target was met.** It is not a decoration. A stat tile tinted
green that reads "0%" says the opposite of what it means — that bug was in the
app and is why `StatTile`'s `tone` values are steps of mist now, not greens.
If you want visual variety across a row of tiles, use `surface` /
`accent-tint` / `accent-tint-2`.

For *achievement* specifically — a logged day, a finished exercise — prefer the
brand's own pairing over the green: a lime chip with a navy label.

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
| `accent` | lime fill, navy label | the one primary action on the screen |
| `solid` | surface-3, ink label, border | secondary |
| `ghost` | transparent, muted label | tertiary |
| `danger` | transparent, red label and border | destructive |

Outside `Button`, a hand-rolled secondary is
`bg-accent-pressed text-white hover:bg-brand-ink`.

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

Every bar on a light surface is navy on a mist track. `Meter.tsx` maps
`tone` → `accent: bg-accent-pressed`, `info: bg-info`, `good: bg-good`, and
over-target → `bg-warn`. Inside a navy panel the fill goes back to lime.

### Icons

Lucide, stroke 2, round caps and joins, inlined as paths rather than installed
as a package — see the `ic` map at the top of
`components/marketing/Landing.tsx`. On a light surface an icon tile is a navy
square with a lime glyph.

### Logo (`components/shell/Brand.tsx`)

The brand's own files, not drawn in CSS. The component enforces the two floors
from the handoff: the full lock-up is never shown below **140px** wide, and
below that it falls back to the "ee" mark, which is never below **24px**.

- Light surfaces → `logo-light.png` / `icon-light.png`
- Navy surfaces → `logo-dark.png` / `icon-dark.png`
- Favicon and app icon → generated from `brand/trainmee-app-icon-dark-1024.png`,
  served from `apps/web/src/app/icon.png` and `apple-icon.png`

Never stretch, rotate, recolour, add a shadow, put the dark version on a light
surface, or put the logo on lime.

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

- **Input borders are below 3:1.** `--color-border` `#c9d6dc` is 1.49:1 against
  white, and the mist field fill is 1.12:1. WCAG 1.4.11 wants 3:1 for the
  boundary of a form control. The brand specifies mist borders, so this is a
  conflict between the identity and the guideline, not an oversight. Fields are
  still identifiable by label, fill and focus ring together, and the focus ring
  is a 2px ink outline at 18.87:1. Resolve it deliberately, with the brand
  owner, before any accessibility audit.
- **Placeholder contrast is 3.33:1**, for the reason given above. Mitigated by
  every field having a real label.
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
3. One lime element. If you need a second emphatic control, it is navy.
4. No lime on anything thin or anything you have to read.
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
finished (lime, ✓), started but never ended (pale lime), and untrained (grey).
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

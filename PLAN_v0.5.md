# v0.5 — implementation plan

Against `TECH_SPEC_v0.5_EN.md` (11 Dec 2026), which supersedes
[`TECH_SPEC_EN.md`](TECH_SPEC_EN.md).

Everything below was checked against the code as it stands on `main`, not
against the v0 spec — in several places we have already gone past v0, and in
one place we built something v0.5 defers.

**Progress:** Phases 0–3 are done and on `main`, and so is **Phase 4a** — the
five check-in tables and the form/question CRUD behind them. **Phase 4b**
(assignment) is next and needs nothing settled first.

**Decision B** (which day the week starts) is already parameterised:
`WEEK_START_DAY` lives in `packages/shared/src/week.ts` and is Monday until
the trainer says otherwise. It must be settled before **4c**, which writes
`periodStart` rows against it — changing it after that means rewriting stored
data, not editing a constant. **Decision C** (what the first form asks) is
only needed to seed a default form in Phase 5; the trainer can build their own
form through the API today.

---

## 1 · Where we actually stand

| Spec | Status | What is missing |
|---|---|---|
| **F1** Login | Built | Invite gating: a client with `passwordHash = null` must be refused with the *same* generic 401 as a wrong password |
| **F2** Client management | Built, **past spec** | `inviteStatus` per client; `password` becomes optional on create. We also have archive + restore, which v0.5 does not mention |
| **F3** Program CRUD | Built | `libraryItemId` on exercises; **409 when deleting an exercise that has logs** (today it deletes, taking the logs with it); day delete guarded the same way |
| **F4** Nutrition plan | Built | — |
| **F5** Client program view | Built | Must filter to published programs only |
| **F6** Nutrition view | Built | — |
| **F7** Daily log | Built | — |
| **F8** Weekly summary | Built | A check-ins section for the selected week |
| **F9** Weekly check-ins | **Not built** | All of it — 5 tables, a module, two UIs |
| **F10** Templates + status | **Half built** | Templates exist and work (`ProgramTemplate`, apply-on-create, an editor). Missing: `DRAFT`/`PUBLISHED`, publish rules, save-an-existing-program-as-a-template, `sourceTemplateId` |
| **F11** Exercise library | **Not built** | All of it |
| **F12** Invite links | **Not built** | All of it |

**Three things we have that v0.5 does not ask for.** None of them conflicts;
all three stay:

- **Client archive/restore** — archived clients keep their history, leave the
  roster, and are refused at login.
- **Exercise videos** — `videoUrl` *and* uploaded `videoFile`, with the API
  serving `/uploads`. §14 lists "exercise videos" as out of scope; we shipped
  them in v0. F11's library item has a `videoUrl` field, which fits.
- **Trainer-issued client password reset.** Worth noticing: F12 says
  "*resetting the password of an already-active Client is out of scope for
  v0.5 (regenerate returns 409)*" — **we already solved that**. So implement
  F12's 409 on *regenerating an invite*, and let the trainer's reset button
  handle an active client who forgot their password. The hole the spec accepts
  does not exist here.

Also already in place and reusable: ISO-week helpers
(`apps/api/src/common/utils/date.util.ts`), `@nestjs/throttler`, a
`ClientAccessService` that is the single ownership rule, and a global
`RolesGuard`.

---

## 2 · Three decisions before any code

### Decision A — the shape of templates (**I recommend deviating from the spec**)

The spec models a template as a `WorkoutProgram` row with `isTemplate = true`,
`clientId = null`, `startDate = null`. We already have `ProgramTemplate` /
`TemplateDay` / `TemplateExercise` as their own tables, tested, with a working
editor and apply-on-create.

**Recommendation: keep our tables.** Every acceptance criterion in F10 is
reachable with one new endpoint and one nullable column:

| F10 requires | With our shape |
|---|---|
| Save a program as a template | New `POST /programs/:id/save-as-template` — copy into `ProgramTemplate` |
| Apply a template to a client | Already works: `POST /clients/:id/programs { templateId }` |
| `sourceTemplateId` provenance | Add the nullable column to `WorkoutProgram` |
| Rename / delete / list templates | Already works |
| Deleting a template leaves derived programs alone | Already true — apply copies, it does not link |

Against that, adopting the spec's shape costs a data migration, a rewrite of
`TemplatesModule` and its UI, and leaves `WorkoutProgram` carrying three
nullable columns and a self-relation that exist only to host templates — after
which *every* program query has to remember `isTemplate = false`, and the one
that forgets is the bug that shows a template inside a client's app.

The deviation goes in the README's existing "Deviations from the spec"
section, so the next reader finds it where the other six already live.

**If you want the spec's shape exactly, say so** — it is roughly one extra
phase of work and it is a migration, so it should happen before F9, not after.

### Decision B — which day the week starts

The spec's §13 flags this itself, and it is the only decision that gets more
expensive with time. Our summary already ships on **ISO weeks (Monday)** and
its tests assume it. Check-ins (F9) add a second consumer of the same rule.

Pull it into one `WEEK_START_DAY` constant **in Phase 0, before F9 exists**,
and ask the trainer which day his weekly review actually happens — in this
region it is often Saturday or Sunday. Changing it later means touching the
summary, the check-in period key, and every stored `periodStart`.

### Decision C — the first check-in form

§13 again: ask the trainer to list the questions he asks in his weekly voice
note, and seed those as the default form. That costs one conversation and
decides the shape of the F9 UI. Keep it to **≤ 7 questions** — the spec makes
submission rate a success metric, and long forms are how that metric dies.

---

## 3 · Phases

Ordered so that the two **breaking schema changes land while the data is still
small**, the self-contained feature sits in the middle, and the largest
feature arrives last on a stable base.

### Phase 0 · Foundations — S

- `APP_TIMEZONE` (default `Asia/Riyadh`) and `WEB_BASE_URL` in
  `.env.example`, the Joi schema, `app.config.ts` and `docker-compose.yml`.
- `WEEK_START_DAY` constant in `date.util.ts`; make `isoWeekOf` /
  `parseIsoWeek` read it instead of hardcoding Monday. Tests for both a
  Monday and a Saturday start.
- Commit `TECH_SPEC_v0.5_EN.md` to the repo and point `README.md` at it, so
  the spec is not only in Drive.

### Phase 1 · F10 program status + F3 delete guards — M

The first breaking change, and the one that protects the client from
half-built programs.

- Schema: `ProgramStatus` enum, `WorkoutProgram.status` (default `DRAFT`),
  nullable `sourceTemplateId`.
- **Migration:** set `status = 'PUBLISHED'` for every existing program, so
  current clients keep seeing theirs. Non-negotiable — the default is `DRAFT`,
  and without the backfill every live client loses their program on deploy.
- `PATCH /programs/:id/status`. Publish refuses (400) a program with no day
  that has an exercise; publishing deactivates that client's other programs.
- `GET /programs/active` filters to published + active.
- `DELETE /exercises/:id` → 409 when logs exist; `DELETE /days/:id` → 409 when
  any of its exercises has logs. (Today both delete, and the logs cascade away
  with them — a silent loss of a client's history.)
- `POST /programs/:id/save-as-template`.
- Web: a draft/published badge on the program, a publish button with the
  reason it is disabled, and a client-side guard so a draft never renders.

### Phase 2 · F12 invite links — M

Removes the manual password handoff, which is the most immediately useful
thing in v0.5.

- Schema: `Client.passwordHash` nullable; `inviteTokenHash` (unique),
  `inviteExpiresAt`.
- `crypto.randomBytes(32).toString('base64url')`, store `sha256`, compare in
  constant time, 7-day expiry, single use.
- `GET /auth/invite/:token` and `POST /auth/accept-invite`, both public and
  throttled at 10/min/IP (the throttler is already wired for login).
- `POST /clients` makes `password` optional and returns `inviteUrl` once;
  `POST /clients/:id/invite` regenerates, 409 if already active.
- Login refuses a null `passwordHash` with the **same** generic 401 as a wrong
  password — no account enumeration.
- Web: `/invite/[token]` page (name → choose password → signed in), an
  `INVITED` / `ACTIVE` chip on the roster, and the add-client wizard loses its
  generated-password step in favour of "copy invite link".

### Phase 3 · F11 exercise library — M

Self-contained; nothing else depends on it.

- Schema: `ExerciseLibraryItem` with `MuscleGroup` enum and
  `@@unique([trainerId, nameKey])`; nullable `ExerciseItem.libraryItemId`
  (`onDelete: SetNull`).
- `ExerciseLibraryModule`: CRUD + `GET /exercise-library?q=&muscleGroup=`,
  max 20 results.
- `POST /days/:id/exercises` accepts `libraryItemId` / `saveToLibrary`
  (default true) and auto-adds unknown names with `muscleGroup = OTHER`.
- Optional migration: seed the library from the distinct exercise names
  already in use — the trainer's library is useful from the first keystroke
  rather than after ten.
- Web: autocomplete on the exercise name field in the program builder and the
  template editor; a library screen for editing muscle group, equipment and
  video URL.

### Phase 4 · F9 weekly check-ins — **L** (split into four)

The headline feature and by far the largest. Each sub-phase ends somewhere
shippable.

**4a · Schema and forms.** `QuestionType` enum and the five tables
(`CheckInForm`, `CheckInQuestion`, `CheckInAssignment`, `CheckInSubmission`,
`CheckInAnswer`). `CheckInsModule` with form and question CRUD, including the
immutability rule: a question that has answers accepts only `isRequired`,
`orderIndex`, `isArchived` (409 otherwise) and archives instead of deleting.

**4b · Assignment.** `PUT /clients/:id/checkin-assignments` (upsert by client
+ form) with `dueDayOfWeek`, and the trainer UI for building a form and
assigning it.

**4c · Client side.** The period key — Monday (or whatever Decision B
settles) of the current week in `APP_TIMEZONE` — then `GET /checkins/pending`
with `UPCOMING` / `DUE` / `OVERDUE`, `GET /checkins/:formId`,
`POST /checkins/:formId/submit`. Submission validates every answer against
its question (type, required, scale bounds, option membership) and upserts in
one transaction, replacing a previous submission for the same period. The
client's home screen grows a pending-check-ins block; the form itself should
reuse the daily-log wizard's one-question-at-a-time shape, which is already
the part of the app trainees finish.

**4d · F8 integration.** The weekly summary gains
`checkIns: [{ formId, title, submittedAt | null, answers: [...] }]`, and the
trainer's weekly screen shows the answers beside the numbers. This is what
makes the feature worth building — numbers and words on one screen.

### Phase 5 · Close out — S

- Seed: a default check-in form (Decision C), a few library items, one client
  left in `INVITED` state so the invite flow is explorable.
- `README.md` — screens table, the new deviation, the spec link.
- `DESIGN.md` — any new component patterns (the form builder is the one new
  shape).
- Smoke test in `DEPLOYMENT.md` extended to cover invite → draft → publish →
  check-in.

---

## 4 · The migrations, in one place

Three of the five phases change the schema. In order, with the step that
matters:

1. **Phase 1** — add `status` (default `DRAFT`) and `sourceTemplateId`, then
   **`UPDATE workout_programs SET status = 'PUBLISHED'`** before the API ships.
   Forget this and every client's program disappears.
2. **Phase 2** — make `passwordHash` nullable, add the two invite columns.
   Existing clients keep their passwords and read as `ACTIVE`. Safe in both
   directions.
3. **Phase 3** — add `exercise_library_items` and the nullable
   `libraryItemId`. Additive.
4. **Phase 4a** — add the five check-in tables. Additive.

The API container runs `prisma migrate deploy` on start-up, so each of these
applies before the new code serves a request. Rolling back the code does not
roll back the schema — for Phase 1 that is the one combination worth taking a
backup before.

---

## 5 · Testing

Every phase carries its own tests; CI already runs all three suites on each
push.

- **Unit** — publish rules, the delete-with-logs guards, invite token
  hash/expiry/single-use, library `nameKey` normalisation, the whole check-in
  answer validator (type by type, scale bounds, option membership, required,
  archived), and the period-key calculation across a timezone boundary.
- **e2e** — the four flows from §7.3 end to end: invite → accept → login;
  template → draft → publish → client sees it; check-in assign → submit →
  resubmit replaces; weekly summary returns answers alongside numbers.
- **Ownership** — one case per new endpoint confirming a trainer gets 404 for
  another trainer's resource and a client gets 403. `ClientAccessService` is
  the single rule; new modules must go through it rather than re-deriving it.

---

## 6 · Sizing and order

| Phase | Size | Why here |
|---|---|---|
| 0 · Foundations | S | `WEEK_START_DAY` has to exist before F9 writes `periodStart` rows |
| 1 · Status + guards | M | Breaking; cheapest while the data is small. Also stops real history loss today |
| 2 · Invite links | M | Breaking; highest immediate value to the trainer |
| 3 · Exercise library | M | Self-contained, no dependents |
| 4 · Check-ins | L ×4 | Largest; wants a stable base and Decisions B and C settled |
| 5 · Close out | S | Seed, docs, smoke test |

Phases 1–3 are each about one working session. Phase 4 is four.

**Recommended start:** settle Decision A (one line from you), run Phase 0 and
Phase 1 together — they are small and Phase 1 fixes a real data-loss bug —
and get Decision B in front of the trainer while that is in flight.

---

## 7 · What I would push back on

- **No reminders, and check-ins are the whole feature.** §13 already names
  this risk: the trainer sees "Not submitted" and chases manually. With one
  pilot trainer that is survivable, and a reminder is the first v1 item. Worth
  saying out loud before building: if the trainer will not chase, the
  submission-rate metric will not be met no matter how good the form is.
- **`MULTI_CHOICE` and `SCALE` in the first version.** `TEXT`, `NUMBER` and
  `SINGLE_CHOICE` cover most weekly check-ins, and each extra type is its own
  validator branch, its own input and its own cell in the summary. If Phase 4
  starts to run long, these two are the first thing to cut without touching
  the acceptance criteria that matter.

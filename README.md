# منصة إدارة التدريب الشخصي — Personal Training Management Platform

MVP v0, implementing [`TECH_SPEC_EN.md`](TECH_SPEC_EN.md).

**v0.5 is specified and planned, not yet built.** `TECH_SPEC_v0.5_EN.md` adds
weekly check-in forms, program draft/published status, an exercise library and
client invite links. [`PLAN_v0.5.md`](PLAN_v0.5.md) is the implementation plan:
where the code stands against that spec, three decisions to settle first, and
the phases in order.

A single personal trainer manages their clients: builds a workout program and a
nutrition plan for each one, and reviews their daily and weekly adherence from
one place — replacing an Excel + WhatsApp + PDF workflow.

**Status:** both apps are built and verified — the NestJS API and the Next.js
web app (landing page + Trainer + Client, Arabic RTL).

---

## Stack

| Layer | Choice |
|---|---|
| API | NestJS 11 + TypeScript |
| ORM | Prisma 5 |
| Database | PostgreSQL 16 |
| Auth | JWT via `passport-jwt`, bcrypt password hashing |
| Validation | `class-validator` + `class-transformer`, Joi for environment config |
| Web | Next.js 16 (App Router) + React 19 + Tailwind CSS 4 |
| Deployment | Docker Compose (api + postgres), reverse proxy for HTTPS |

## Layout

```
apps/
  api/                  NestJS backend
    prisma/             schema, migrations, seed
    src/
      auth/             login, JWT strategy, password hashing
      clients/          client CRUD + the single ownership rule
      programs/         programs, days, exercises, exercise logs
      nutrition/        nutrition plans and meals
      daily-logs/       one record per client per date (upsert)
      summary/          weekly aggregation, computed live
      common/           guards, filters, decorators, date utilities
      config/           namespaced config + boot-time validation
    test/               e2e suite (supertest against a real database)
  web/                  Next.js frontend — one app, two role sections
    src/
      app/
        login/          shared sign-in, routes on the JWT role
        trainer/        roster, client profile, program builder, plan editor
        client/         program, nutrition, daily log, progress
      components/
        ui/             Button, Card, Field, Meter, Stat, Modal, Toast, Tabs
        shell/          role-aware nav: side rail for the trainer; the client app
                        is a phone column with a bottom bar, and widens to a
                        top-bar layout from 1024px up
        trainer/        the trainer-only screens
        client/         the exercise card with inline logging
        marketing/      the public landing page at /
      lib/              api client, auth context, formatters
packages/
  shared/               TypeScript contracts shared by api and web
scripts/
  backup.sh             daily pg_dump with retention
```

Feature modules are self-contained. The only thing a feature module imports from
another is `ClientAccessService` — the single answer to "may this caller touch
this client's data?" — which keeps the authorisation rule in one testable place
and stops the modules forming a dependency cycle.

---

## Getting started

Everything below assumes **Node 20+** and a **PostgreSQL 14 or newer**. From a
fresh clone it is five commands and about two minutes.

### 1. Environment

```bash
cp .env.example .env
```

Three values need your attention before anything boots:

| Variable | What to put there |
|---|---|
| `JWT_SECRET` | 32 characters or more — `openssl rand -base64 48` |
| `SEED_TRAINER_PASSWORD` | the password you will sign in with |
| `SEED_DEMO_PASSWORD` | the password the demo clients share |

`DATABASE_URL` works as shipped if you use the bundled Postgres. Every variable
is validated at start-up, so a missing or malformed one fails the boot with a
clear message rather than surfacing on some later request.

### 2. Database

With Docker:

```bash
docker compose up -d postgres
```

Or point `DATABASE_URL` at a PostgreSQL you already run. The database named in
the URL must exist; the migration creates the tables, not the database.

### 3. Install, migrate, seed

```bash
npm install
npm run build --workspace @wizzapp/shared   # the API and web both compile against it
npm run prisma:migrate
npm run seed
```

### 4. Run

Two processes, two terminals:

```bash
npm run dev:api     # http://localhost:4000/api/v1
```

```bash
npm run dev:web     # http://localhost:3000
```

Open **http://localhost:3000**. That is the public landing page; the sign-in
link is in its header.

If port 3000 is taken, move the web app and tell the API about the new origin —
it rejects any origin it was not given:

```bash
WEB_PORT=3001 npm run dev:web     # then, in .env: add http://localhost:3001 to CORS_ORIGINS
                                  # and set WEB_BASE_URL to it, or invite links go to port 3000
```

---

## Seed data

`npm run seed` always creates the single pilot trainer. With `SEED_DEMO=true`
in your `.env` — which `.env.example` ships with — it also creates a worked
example, so no screen opens empty:

| | |
|---|---|
| **A workout template** | «تقسيم دفع/سحب/أرجل», three days, four exercises each |
| **An exercise library** | ten items across five muscle groups, so the picker and its filter have something to work with |
| **A starting check-in form** | «مراجعة الأسبوع», five questions — a suggestion, not a prescription; the trainer edits or deletes it |
| **Three clients** | each with a program copied from that template, a nutrition plan with four meals, and three weeks of daily logs |
| **One invited client** | no password, a live invite link, so the accept flow is explorable without minting one |
| **Exercise logs** | on the most recent training days, so the weekly summary has an adherence rate to report |

The three clients deliberately sit in the three different adherence states the
roster colours by, so the dashboard is not a wall of one status:

| Client | Email | State |
|---|---|---|
| ريم القحطاني | `reem@wizzapp.local` | منتظم — logs almost every day |
| فهد الحربي | `fahad@wizzapp.local` | متقطع — about half the week |
| نور إبراهيم | `nour@wizzapp.local` | متأخر — stopped two weeks ago |

A fourth, سارة العتيبي (`sara@wizzapp.local`), is still mid-invite: no
password, so she cannot sign in. Open her link instead, which the seed prints
and which is fixed rather than random so you do not have to read it out of the
database:

```
/invite/seed-invite-token-for-local-exploration
```

That token is a known value on purpose, which is only safe because it is
created behind `SEED_DEMO` — see the warning at the end of this section.

**Signing in.** The trainer uses `SEED_TRAINER_EMAIL` / `SEED_TRAINER_PASSWORD`.
All three clients use their email above with `SEED_DEMO_PASSWORD`. The API
routes you to the trainer console or the client app based on the role in the
JWT — same login screen for both.

**A trainer who forgot their password.** Clients get a new one from their
trainer, but nobody in the app can reset the trainer, and the platform sends no
email. Whoever runs the server does it, with the same `DATABASE_URL` as the API:

```bash
npm run trainer:password -- trainer@wizzapp.local     # asks for the new password
```

The seed is idempotent. Re-running it keeps the trainer's password and rebuilds each
demo client from scratch rather than stacking a second program onto the same
person, so it is safe to run whenever you want the data back to a known state.

**Leave `SEED_DEMO` unset anywhere real data lives.** The demo half deletes and
recreates any client holding one of those four emails, replaces the check-in
form titled «مراجعة الأسبوع», and seeds an invite token whose value is written
down in this file.

## Interactive API docs

| | |
|---|---|
| **Swagger UI** | http://localhost:4000/api/docs |
| **OpenAPI JSON** | http://localhost:4000/api/docs/json |

To try a request: call `POST /auth/login` with your `SEED_TRAINER_EMAIL` /
`SEED_TRAINER_PASSWORD` (or a demo client's email and `SEED_DEMO_PASSWORD` to
see the client-side routes), copy `accessToken`, click **Authorize**, paste it.
The token persists across page reloads.

Schemas are generated from the DTOs by the `@nestjs/swagger` CLI plugin, so
validation rules (min/max, patterns, required fields) and doc comments appear in
the docs automatically — there are no `@ApiProperty` decorators to keep in sync.

Docs are **on outside production and off inside it** — a public schema listing
every route on a health-data API is an unnecessary gift to anyone probing the
deployment. Override with `SWAGGER_ENABLED=true|false`.

---

## API

All routes are served under **`/api/v1`** (the prefix is `API_PREFIX`, the
version is a URI segment). Every route requires a `Bearer` JWT except
`POST /auth/login` and `GET /health`.

The JWT payload is `{ sub, role }` where role is `trainer` or `client`. A global
`JwtAuthGuard` rejects unauthenticated requests by default — a route is only
public if it is explicitly marked `@Public()`.

The tables below are a summary; `/api/docs` is the authoritative reference.

### Auth
| Method | Route | Role | Notes |
|---|---|---|---|
| POST | `/auth/login` | — | `{ email, password }` → `{ accessToken, role, user }` |
| GET | `/auth/me` | any | Restores a session on page reload |
| PATCH | `/auth/password` | any | Change your own password |
| GET | `/auth/invite/:token` | — | Public (F12). Who the invite is for, without spending it |
| POST | `/auth/accept-invite` | — | Public (F12). `{ token, password }` → a signed-in session |

### Clients
| Method | Route | Role |
|---|---|---|
| GET | `/clients` | trainer |
| POST | `/clients` | trainer |
| GET | `/clients/:id` | trainer |
| PATCH | `/clients/:id` | trainer |
| PATCH | `/clients/:id/password` | trainer |
| PATCH | `/clients/:id/archive` | trainer |
| POST | `/clients/:id/invite` | trainer |

`POST /clients/:id/invite` reissues the one-time activation link (F12). It is a
409 once the client has set a password — resetting an active client's password
is what `PATCH /clients/:id/password` is for.

`GET /clients/:id` returns the profile plus the active program, the active
nutrition plan and the latest daily log in one query — the trainer's detail view
without a request waterfall.

### Programs
| Method | Route | Role |
|---|---|---|
| GET / POST | `/clients/:id/programs` | trainer |
| GET | `/programs/:id` | trainer, owning client |
| PATCH / DELETE | `/programs/:id` | trainer |
| PATCH | `/programs/:id/status` | trainer |
| POST | `/programs/:id/save-as-template` | trainer |
| POST | `/programs/:id/days` | trainer |
| PATCH / DELETE | `/days/:id` | trainer |
| POST | `/days/:id/exercises` | trainer |
| PATCH / DELETE | `/exercises/:id` | trainer |
| GET | `/programs/active` | client |
| POST | `/exercises/:id/logs` | client |
| DELETE | `/exercises/logs/:logId` | trainer, owning client |

`PATCH /programs/:id/status` is the F10 publish switch: a programme is `DRAFT`
until it flips to `PUBLISHED`, and `GET /programs/active` only ever returns a
published one. Publishing an empty programme is a 400.

`POST /days/:id/exercises` also accepts `libraryItemId` and `saveToLibrary`
(default `true`) — see the exercise library below.

### Templates
| Method | Route | Role |
|---|---|---|
| GET / POST | `/templates` | trainer |
| GET / PUT / DELETE | `/templates/:id` | trainer |

Applying a template **copies** it into a programme rather than linking, so
editing either one never disturbs the other.

### Exercise library
| Method | Route | Role |
|---|---|---|
| GET | `/exercise-library?q=&muscleGroup=` | trainer |
| POST | `/exercise-library` | trainer |
| PATCH / DELETE | `/exercise-library/:id` | trainer |

Each trainer's private catalogue (F11). It fills itself: every exercise written
into a programme is filed under its normalised name, so the next programme
autocompletes it. `q` is matched against that normalised form, so Arabic
diacritics, tatweel and alef variants make no difference; at most 20 rows come
back, most-used first.

### Check-in forms
| Method | Route | Role |
|---|---|---|
| GET | `/checkin-forms?includeArchived=` | trainer |
| POST | `/checkin-forms` | trainer |
| GET / PATCH / DELETE | `/checkin-forms/:id` | trainer |
| POST | `/checkin-forms/:id/questions` | trainer |
| PATCH / DELETE | `/checkin-forms/:id/questions/:questionId` | trainer |

The questions the trainer asks week after week (F9). A form is the trainer's,
not the client's: one form is assigned to many clients, so editing it changes
what everyone is asked next week.

Two rules are worth knowing before reading the code. **A question that already
has answers is frozen** — only `isRequired`, `orderIndex` and `isArchived` may
still move, and anything else is a 409. Changing a prompt or a scale's bounds
would silently rewrite what past answers meant, so last month's "7" would start
reading against a different scale. For the same reason **delete archives
instead of deleting** once there are answers; the response says which of the
two happened, because the trainer pressed "delete" and deserves to be told
their form is still on the shelf. A form holds at most seven live questions —
the spec makes submission rate a success metric, and long forms are how that
metric dies.

### Check-in assignments
| Method | Route | Role |
|---|---|---|
| GET | `/clients/:clientId/checkin-assignments` | trainer |
| PUT | `/clients/:clientId/checkin-assignments` | trainer |
| DELETE | `/clients/:clientId/checkin-assignments/:formId` | trainer |

Which review a client is asked for, and on which day. `PUT` is idempotent by
client and form, so assigning the same form twice moves the day rather than
filing a second check-in. A form with no live questions, or an archived one,
is refused. Unassigning deactivates when the client has already answered at
least once — those weeks keep the context that explains them — and removes the
row when they never did.

### Trainer settings
| Method | Route | Role |
|---|---|---|
| GET / PATCH | `/trainer/settings` | trainer |

`weekStartDay` (1 = Monday … 7 = Sunday) is the day the trainer's week begins.
It is a setting rather than a constant because the trainer is the one who
knows when their weekly review happens — in this region usually Saturday or
Sunday. It decides which seven days the weekly summary adds up, and a client's
summary is sliced by **their trainer's** day, so the two of them never read
different weeks. `WeeklySummaryView.weekStart` therefore is not always a
Monday: read the day from the field rather than assuming.

The client's side of the form, and the check-in column on the weekly summary,
are phases 4c–4d and are not built yet.

Nothing here is a constraint on a programme. An exercise keeps its own name,
sets and video, so editing a library entry never rewrites a plan already
written, and deleting one only clears the back-reference.

### Nutrition
| Method | Route | Role |
|---|---|---|
| GET / POST | `/clients/:id/nutrition-plan` | trainer |
| PATCH | `/nutrition-plan/:id` | trainer |
| GET | `/nutrition-plan/active` | client |

### Daily logs
| Method | Route | Role |
|---|---|---|
| POST | `/daily-logs` | client |
| GET | `/daily-logs/me` | client |
| GET | `/daily-logs/me/:date` | client |
| GET | `/clients/:id/daily-logs?from=&to=` | trainer |

### Summary
| Method | Route | Role |
|---|---|---|
| GET | `/clients/:id/weekly-summary?week=YYYY-Www` | trainer |
| GET | `/summary/weekly?week=YYYY-Www` | client |

### Errors

Every failure returns the same body:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "المتدرب غير موجود",
  "timestamp": "2026-08-29T16:47:29.967Z",
  "path": "/api/v1/clients/…"
}
```

Validation failures put an array of Arabic messages in `message`. Unexpected
errors are logged with a stack trace server-side and return a generic message,
so internals never reach the client.

---

## How it behaves

A few decisions worth knowing before building the frontend.

**One active program, one active plan.** Creating a program or a nutrition plan
retires the client's previous one, inside a transaction. `GET /programs/active`
and `GET /nutrition-plan/active` therefore always resolve to exactly one record,
or 404 when the trainer has not set one up yet.

**Daily logs are a full-day upsert.** `POST /daily-logs` is keyed on
`clientId + logDate`. Re-posting the same date **replaces** the record — a field
omitted on the second submission is cleared, not retained. Send the complete day
each time. Dates are `YYYY-MM-DD` in UTC and stored as a `DATE` column, so a
client's "today" does not shift with their timezone.

**Weekly summary is computed live**, with no stored aggregate (spec §F8):

- `week` looks like an ISO-8601 week (`2026-W35`) but is sliced on **the
  trainer's** `weekStartDay`, not on Monday. The identifier means nothing
  without that calendar: ask for `2026-W51` and a Sunday-start trainer's server
  answers with a different seven days than a Monday-start one. Clients must
  build their week math from `GET /trainer/settings` rather than assuming ISO —
  the web app got this wrong once and silently showed the week after. Omit the
  parameter and the server answers with its own current week, which is the
  safest way to start.
- Nutrition `target` is the daily target × 7; `remaining` is floored at 0.
- Averages divide by the days that carry a value for *that* metric, not by 7 — a
  client who weighed in on 3 days gets the average of those 3, not one diluted
  by 4 blank days.
- `adherence.rate` is distinct exercises logged ÷ exercises planned in one pass
  through the active program, capped at 1. It is `null` (not 0) when nothing was
  planned, so the UI can distinguish "no program" from "missed everything".
- `null` consistently means "no data", never zero. Render it as such.

**A client's status is about silence, not totals.** Three days without a log is
*behind*; someone who logged today never is. Otherwise it is the share of the
last seven days they logged: five in seven is *committed*, less is *partial*.
A client who has not accepted their invite, or is in their first three days, is
*new*: no verdict, and left out of the roster's average. See `adherence.ts`.

**A log row is one set.** Until v0.5 an exercise was one row and every set
lived in a free-form string — `10/9/9`. That could not answer the questions a
training app exists to answer (did the third set drop off? did the weight move
this week?), and in practice the field also collected `10-9-9`, `8` and
`20 دقيقة` as if they were the same kind of thing. Each set is now its own row
with a `setNumber` and a numeric `actualReps`; the client gets one line per
planned set. **Planned** reps stay free text on the exercise — `8-10`,
`AMRAP`, `20 دقيقة` — because that is the trainer's instruction, not a count.
`PUT /exercises/:id/sets` replaces the whole day in one request, so correcting
set 2 and clearing set 3 is a single save; a set with neither weight nor reps
is dropped rather than stored, and gaps are kept rather than renumbered,
because "skipped the second" is a fact worth keeping.

**Ending a workout is something the client says, not something the app works
out.** Logging an exercise says they started; ending the session says they
stopped. The two are stored separately — exercise logs, and `workoutDayId` +
`workoutFinishedAt` on that date's daily log — because they genuinely differ:
a client can finish having logged four of six, or having logged none at all
and written nothing down. The trainer's week shows all three states, so a
single logged exercise no longer reads the same as a completed session. It can
be reopened, and `logged < planned` is a deliberate partial, not an error.

**Check-in answers freeze once given.** A question that has been answered
accepts changes only to `isRequired`, `orderIndex` and `isArchived`; editing
its prompt or its options is a 409. Rewording a question people have already
answered would silently rewrite what they said. Deleting becomes archiving for
the same reason, and `DELETE` reports which it did with `{ archived: boolean }`.

**A check-in belongs to a week, and the server decides which.** The period key
is the first day of the trainer's week, computed in `APP_TIMEZONE` — the
request never says which week it is for. Re-submitting replaces that week
rather than filing a second one, in a transaction that clears the previous
answers first. Nothing carries forward: a week that went unanswered stays a
week with no submission, and the new week asks about the new week.

**Authorisation is checked per resource, not per route.** A trainer reaching a
client they do not own gets **404**, not 403 — a trainer should not be able to
probe which client IDs exist elsewhere. A client reaching another client's data
gets 403.

**Login is rate-limited** to `LOGIN_RATE_LIMIT` attempts per IP per
`LOGIN_RATE_TTL_MS` (default 5/minute); everything else to 120/minute. Raise the
login limit only for testing. An unknown email costs the same time as a wrong
password, so response timing does not reveal which emails are registered.

---

## Testing

```bash
npm test                      # 286 unit tests (106 API + 180 web), no database needed
npm run test:e2e              # 50 e2e tests, needs a running migrated database
npm run lint
```

The e2e suite boots the real application with the same pipes, guards and filters
as production, walks the three end-to-end flows in spec §7.3 and the full role
matrix, then deletes everything it created. It raises the login rate limit for
itself in `test/e2e-env.ts`, because it signs in far more than five times a
minute. Run it against a scratch database:

```bash
DATABASE_URL=postgresql://…/wizzapp_test npm run test:e2e
```

---

## The web app

One Next.js app serves both roles, with a shared login that routes on the JWT
role. Arabic throughout, `dir="rtl"`, laid out with logical properties so the
mirroring is structural rather than a stack of overrides.

**Screens**

| Trainer | Client |
|---|---|
| Roster, add client | Today's workout, log each exercise |
| Client profile — 5 tabs | Nutrition plan with macro split |
| Program builder (days → exercises) | Daily log (full-day form) |
| Workout templates · exercise library | Weekly progress |
| Nutrition plan editor | Weekly check-in, one question at a time |
| Weekly summary · daily-log history · check-in answers | |
| Check-in forms — build, assign, set the week's start day | |

**Design.** The Trainmee identity (ترين مي), from
`trainmee-redesign/HANDOFF.md`. White, cloud `#F7F9FA` and mist `#E4F5F9` carry
about 60% of every screen, Midnight Navy `#0B1033` takes the top bars, the dark
cards and the footer at about 30%, and Lime Pulse `#C6FF00` is rationed to the
last 10%. Deep Ink `#00004F` sets all text and icons on light surfaces.

One rule shapes the whole stylesheet: **lime scores 1.2:1 on white**, so it
never sets text, an icon or a thin bar on a light surface. It fills — one
primary button per screen, chips, and progress on navy — and whatever sits on
it is navy, which gives the pair 15.5:1. That is why `--color-accent` paints
and `--color-accent-pressed` writes: progress bars, chart lines, stat figures
and selected toggles are all navy, and the lime is saved for the single action
you want taken.

The brand names no colour for good, warn or bad, so those three are the only
values in `globals.css` from outside the palette. Each clears 4.5:1 on white
and on the chip it pairs with.

Tajawal sets Arabic and Urbanist sets Latin text and every numeral, chained
Urbanist-first so digits resolve to Urbanist and Arabic falls through. The
logo, the icon mark and the favicon are the brand's own files, under
`apps/web/public/brand` and `apps/web/src/app`.

**[`DESIGN.md`](DESIGN.md) is the working reference** — the rules, the token
tables with their measured contrast, the component patterns, and two traps that
have already cost a day each (Tailwind's layer order, and `overflow: hidden`
versus scroll-driven animation). Read it before adding a colour to anything.

All tokens live in `apps/web/src/app/globals.css`. The handful of places that
cannot read a CSS variable — SVG `stroke` and `fill` attributes — take their
values from `apps/web/src/lib/palette.ts`, which mirrors that stylesheet and
has to be edited alongside it.

**Three behaviours worth knowing before you change them:**

1. **The daily-log form loads the date before it renders.** `POST /daily-logs`
   replaces the whole day, so the form fetches `GET /daily-logs/me/:date` first,
   prefills every field, and always submits all of them. A partial submit would
   silently null out whatever the client entered earlier.
2. **The exercise-name field is a combobox, not an input.**
   `ExerciseNameCombobox` backs all three places a trainer types an exercise
   name — the program builder, the template editor and the modal form — with
   their library. One component, because the keyboard and ARIA wiring is the
   part that is easy to get subtly wrong and three copies would drift. While
   the suggestion list is open it owns the arrow keys, `Enter` and the first
   `Escape`; the template editor's own row navigation gets them back as soon as
   the list closes.
3. **The client picks their workout day.** `WorkoutDay` carries a label and an
   order but no weekday, so the backend cannot say which day is "today".
   `lib/workoutDay.ts` reads it off the exercise logs instead: something logged
   today opens that day however much of it is left, otherwise it opens the one
   after whatever was trained most recently. Reading the logs rather than
   `localStorage` is what makes the suggestion survive a second device, and
   what lets it tell a session still under way from one finished yesterday. It
   is a suggestion either way — the client can always pick another day.

**Auth.** The API issues Bearer tokens and the web app is a static client, so the
token lives in `localStorage` and every request carries it. A 401 from anywhere
clears it and bounces to login. No server-side session to keep in sync.

## Deployment

```bash
docker compose up -d --build
```

Two containers: `api` and `postgres`. The API applies pending migrations at
start-up, so application code can never run against an older schema. Both bind
to `127.0.0.1` — put Nginx or Caddy in front for HTTPS, which spec §5 requires
in production.

`docker stop` sends SIGTERM, `dumb-init` forwards it, and Nest's shutdown hooks
close the HTTP server and disconnect Prisma before the container dies.

### Backups

Spec §5 and §12 call for a daily backup from day one — this is real health data
for a live pilot partner.

```bash
crontab -e
15 3 * * * /path/to/wizzapp/scripts/backup.sh >> /var/log/wizzapp-backup.log 2>&1
```

The script writes a gzipped `pg_dump` under `backups/`, keeps 14 days, and only
publishes the final filename once the dump completes, so a crashed run never
leaves a truncated file that looks valid. **Test a restore before you rely on
it** — the command is in the script's comments.

---

## Not built yet

- **A host.** Everything needed to deploy is committed — Dockerfiles for both
  apps, a three-service `docker-compose.yml`, a `Caddyfile` for TLS, CI, and a
  backup script — but nothing is running anywhere yet.
  [`DEPLOYMENT.md`](DEPLOYMENT.md) is the runbook: the hosting decision, the
  steps in order, a smoke test, and the limits to accept at this stage.
- **No mail provider**, anywhere in the stack. A trainer who loses their
  password cannot recover it; a client asks their trainer, and the trainer has
  no one. This is the biggest hole in the product.
- **Videos live on a disk volume** — no object storage, and not covered by
  `scripts/backup.sh`.
- Everything listed as out of scope in spec §1: WhatsApp, payments, multi-tenant,
  progress photos, push notifications, wearables

### Before a pilot

- Change `SEED_TRAINER_PASSWORD`. The value in `.env.example` is a placeholder
  and the one in a developer's `.env` is not a secret.
- Unset `SEED_DEMO` and remove the three demo clients.

## Deviations from the spec

Small, deliberate, all in the same direction — making the described behaviour
unambiguous:

1. **Routes are prefixed `/api/v1`.** The spec lists bare paths. `packages/shared`
   exports `ApiRoutes` so the frontend never hardcodes them.
2. **`DailyLog.logDate` is a `DATE` column**, not a timestamp. The spec's
   "one record per client per date" is only well-defined without a time
   component.
3. **Cascade deletes and indexes** were added to the schema — deleting a program
   should not strand its days and exercises.
4. **Extra routes** beyond spec §9: `PATCH`/`DELETE` for days and exercises
   (required by §F3's "edit/delete an exercise or a day", but not listed),
   `GET /auth/me`, `GET /health`, and client-side read routes for their own
   history.
5. **Swagger UI at `/api/docs`** — not in the spec, but the frontend work ahead
   needs a live reference. Note it sits at `/api/docs`, outside the `/v1`
   version segment.
6. **NestJS 11, not 10.** NestJS 10's dependency tree carries open advisories,
   including an injection advisory in `@nestjs/core`. `npm audit` reports zero
   vulnerabilities on the current tree.
7. **Templates are their own tables**, not `WorkoutProgram` rows flagged
   `isTemplate = true` as v0.5 §F10 describes. Every F10 acceptance criterion
   is reachable with our shape at the cost of one endpoint and one nullable
   column. The spec's shape would instead leave `WorkoutProgram` carrying
   nullable columns that exist only to host templates — after which every
   programme query has to remember `isTemplate = false`, and the one that
   forgets is the bug that shows a template inside a client's app.

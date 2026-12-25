# Staging deployment — DigitalOcean + Vercel

A runbook for putting **ترين مي / Trainmee** on the internet as a staging
environment the team can use internally.

Written against the repo as it stands. Every path, variable name, command and
test count below was checked against the code, not assumed.

---

## What staging is, and is not

**It is:** a real deployment on a real domain over HTTPS, with real data you
can type into, so you can use the product the way a coach would and find out
what is wrong with it before anyone outside the team sees it.

**It is not a pilot.** Do not put a paying client's health data in it. There is
no password recovery (see [Accepted limits](#accepted-limits)), no monitoring,
and no one on call. Say so to anyone you invite.

**The landing page is hidden here by default.** `/` redirects to the sign-in
form and `robots.txt` disallows everything, so staging cannot be stumbled into
or indexed. Both are deliberate build-time choices — see
[The flags that bake at build time](#the-flags-that-bake-at-build-time).

---

## Where staging actually is

The walkthrough below uses `staging.trainmee.example` throughout. That is a
placeholder for the day a real domain is bought; **no such host exists.** What
is deployed today:

| | |
|---|---|
| Front end | <https://wizzapp-web-waleed-khattabs-projects.vercel.app> (Vercel project `wizzapp-web`, root dir `apps/web`, Node 22.x) |
| API | <https://142-93-228-4.sslip.io/api/v1> (droplet `trainmee-staging-api`, ams3, `s-1vcpu-2gb`) |
| Deploying | API: pull and `docker compose up -d --build` on the droplet. Front end: `./scripts/deploy-web.sh` — **not** a git push. See [Deploying an update](#deploying-an-update). |

---

## The shape

```
                      ┌─────────────────────────────────────┐
  browser  ────────▶  │ Vercel                              │
                      │ staging.trainmee.example            │
                      │ Next.js — apps/web                  │
                      └─────────────────────────────────────┘
                                     │  XHR with a Bearer token
                                     ▼
                      ┌─────────────────────────────────────┐
                      │ DigitalOcean droplet                │
                      │ api.staging.trainmee.example        │
                      │                                     │
                      │  Caddy :443  (TLS, the only port    │
                      │      │        the internet reaches) │
                      │      ▼                              │
                      │  api container :4000  ──┐           │
                      │      │                  │           │
                      │      ▼                  ▼           │
                      │  postgres :5432    uploads volume   │
                      │  (127.0.0.1 only)  (exercise videos)│
                      └─────────────────────────────────────┘
```

Two origins instead of one. That is the single structural difference from a
one-box deployment, and nearly every way this setup fails traces back to it —
see [The three settings that must agree](#the-three-settings-that-must-agree).

The good news is the code was already built for it: `apps/api/src/main.ts`
relaxes helmet's `crossOriginResourcePolicy` to `cross-origin` precisely so a
web app on another origin can load videos, and the auth token is a Bearer
token in `localStorage`, not a cookie — so there are no `SameSite` problems and
no third-party-cookie exposure.

### Why the API cannot be serverless

Exercise videos are written to disk: `apps/api/src/programs/video-storage.service.ts`
writes into `UPLOAD_DIR` and `main.ts` serves that directory statically. The
API therefore needs a persistent volume and a long-running process, which is
what the droplet is for. Object storage (S3/R2) is what would remove this
constraint — see [After staging is up](#after-staging-is-up).

---

## Cost

| Line | Monthly | Notes |
|---|---|---|
| DO droplet, 2 GB | ~$12 | Recommended. 1 GB is ~$6 and works **only** with swap added — the API image build is the tight spot, not running it |
| Vercel | $0 or $20/user | See the licensing note below |
| Domain | ~$1 | ~$12/year, or free if you point a subdomain at it |
| Postgres | $0 | Runs in a container on the droplet. DO Managed Postgres is ~$15/mo and not worth it for staging |

Treat the figures as approximate and confirm them at checkout.

> **Vercel licensing, honestly:** the Hobby plan is free but its terms do not
> permit commercial use, and a product you intend to sell is commercial even
> while only your team is testing it. Pro is ~$20 per user per month. Hobby
> will work technically and plenty of teams quietly use it this way; just make
> it a decision rather than an accident.

**Note the droplet got cheaper than the all-in-one plan.** The old runbook
demanded 2 GB minimum because the Next.js build was OOM-killed on 1 GB. Vercel
does that build now, so the droplet only compiles the API.

---

## Before you start

- [ ] **DigitalOcean account**, with an SSH key uploaded.
- [ ] **Vercel account**, connected to the GitHub repo.
- [ ] **A domain**, with access to its DNS. You need two names:
      `staging.trainmee.example` (Vercel) and `api.staging.trainmee.example`
      (the droplet).
- [ ] **A password manager.** The seeded passwords cannot be recovered.

---

# Part A — the API droplet

### A1 · Create the droplet

Ubuntu 24.04 LTS, Basic plan, **2 GB RAM**, SSH-key authentication (not a
password). Frankfurt (`fra1`) is the usual choice for a Gulf audience and is
where you will also point Vercel's functions; Bangalore (`blr1`) is
geographically closer if latency turns out to matter.

If you pick the 1 GB droplet to save $6, add swap before building anything, or
`docker compose build` will be killed partway through:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### A2 · Point DNS at it

An `A` record for `api.staging.trainmee.example` → the droplet's IPv4 (and
`AAAA` for IPv6 if it has one). Wait for it to resolve **before** installing
Caddy, or the certificate request fails:

```bash
dig +short api.staging.trainmee.example
```

### A3 · Harden the box

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

Postgres (5432) and the API (4000) are bound to `127.0.0.1` in
`docker-compose.yml`, so they are not exposed even if the firewall were off.
Keep it that way.

### A4 · Install Docker and Node

Docker Engine plus the compose plugin, and **Node 20+ with npm on the host** —
the seed and admin scripts cannot run inside the container, explained in
[A9](#a9--create-the-first-accounts).

### A5 · Get the code onto the droplet

```bash
git clone https://github.com/Waleedkhttab95/wizzTrain.git ~/trainmee
cd ~/trainmee
npm ci          # needed on the host for step A9
```

### A6 · Generate the secrets

Run these **on the droplet**, and paste each value straight into `.env`:

```bash
openssl rand -base64 48   # JWT_SECRET        (must be ≥ 32 chars)
openssl rand -base64 18   # POSTGRES_PASSWORD
openssl rand -base64 18   # SEED_TRAINER_PASSWORD
openssl rand -base64 18   # SEED_DEMO_PASSWORD
```

Put all four in your password manager **now**.

### A7 · Write `.env`

`cp .env.example .env`, then set every value below. `.env` is gitignored and
must never be committed.

| Variable | Staging value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Also turns Swagger off by default |
| `PORT` | `4000` | |
| `API_PREFIX` | `api` | Must match the Caddyfile's `/api/*` |
| `APP_TIMEZONE` | `Asia/Riyadh` | The only thing that answers "what day is it" |
| `CORS_ORIGINS` | `https://staging.trainmee.example` | **The Vercel origin.** No trailing slash |
| `WEB_BASE_URL` | `https://staging.trainmee.example` | **The Vercel origin.** Invite and coach-setup links are built from it |
| `PUBLIC_URL` | `https://api.staging.trainmee.example` | **The droplet origin.** Video URLs are built from it |
| `POSTGRES_USER` | `trainmee` | |
| `POSTGRES_PASSWORD` | *(generated)* | |
| `POSTGRES_DB` | `trainmee` | |
| `DATABASE_URL` | `postgresql://trainmee:<pw>@127.0.0.1:5432/trainmee?schema=public` | **Host-side value**, for the seed and `psql`. The container builds its own and points at `postgres`, not `127.0.0.1` |
| `JWT_SECRET` | *(generated, ≥32 chars)* | Boot fails loudly if shorter |
| `JWT_EXPIRES_IN` | `7d` | |
| `BCRYPT_SALT_ROUNDS` | `12` | |
| `LOGIN_RATE_LIMIT` / `LOGIN_RATE_TTL_MS` | `5` / `60000` | Per IP per window. Leave tight |
| `UPLOAD_DIR` | `uploads` | The container overrides it to `/app/uploads` on a volume |
| `SWAGGER_ENABLED` | `true` *(optional)* | Useful in staging. Leave unset for production |
| `SEED_TRAINER_NAME` | the coach's real name | |
| `SEED_TRAINER_EMAIL` | a real address you control | A login id only — **no mail is ever sent** |
| `SEED_TRAINER_PASSWORD` | *(generated)* | |
| `SEED_DEMO` | `true` | Keep the demo clients in staging; they make every screen explorable |
| `SEED_DEMO_PASSWORD` | *(generated)* | One password for all demo clients |

`WEB_BASE_URL` and `PUBLIC_URL` were the same value when one box served both
apps. **They are different now** and swapping them produces two separate,
confusing failures: invite links that land on the API and 404, and videos that
never load.

### A8 · Bring it up

```bash
docker compose up -d --build
docker compose ps            # postgres and api healthy
docker compose logs -f api   # watch it boot
```

This starts **postgres and api only**. The `web` service is still defined but
sits behind an `all-in-one` profile, because Vercel serves the front end — see
[If we ever leave Vercel](#if-we-ever-leave-vercel).

Migrations run automatically: the container's command is
`prisma migrate deploy && node dist/main.js`, so application code can never
start against an older schema. You should see all **14** migrations apply,
then `API listening on …`.

Then install Caddy, edit the domain at the top of `Caddyfile`, and point it at
the file. It fetches a certificate on first start:

```bash
sudo apt install caddy
sudo cp Caddyfile /etc/caddy/Caddyfile      # edit the domain first
sudo systemctl reload caddy
curl -fsS https://api.staging.trainmee.example/api/v1/health
```

### A9 · Create the first accounts

> **Why not in the container:** the runtime image is built with
> `npm prune --omit=dev`, and these scripts run through `ts-node`, a dev
> dependency. `docker compose exec api npm run seed` will fail. They run from
> the host, which is why A5 installs node modules there.

Compose publishes Postgres on `127.0.0.1:5432`, so the host's `DATABASE_URL`
reaches it:

```bash
cd ~/trainmee
npm run seed           # the coach, a template, and the demo clients
npm run admin:create   # the platform admin — prompts for a password
```

`seed` is idempotent: re-running it updates the coach and rebuilds the demo
clients rather than duplicating them. `admin:create` prompts for a password
that is **not echoed and not trimmed** — type it exactly as you will type it at
the login form, and store it before pressing enter. There is no admin reset
route; a lost admin password means deleting the row by hand.

---

# Part B — the Vercel front end

### B1 · Import the repository

New Project → import `wizzTrain`. Then, before the first deploy:

| Setting | Value |
|---|---|
| **Root Directory** | `apps/web` |
| **Include files outside the root directory** | **enabled** — `packages/shared` lives above it and the build fails without this |
| **Framework Preset** | Next.js |
| **Node version** | 20 (matches CI and the Docker image) |
| **Build Command** *(override)* | `cd ../.. && npm run build --workspace @wizzapp/shared && cd apps/web && next build` |
| **Install Command** | leave default — Vercel installs from the workspace root |
| **Function region** | `fra1`, to sit near the droplet |

The build-command override exists because `@wizzapp/shared` is consumed as
compiled output (`main: dist/index.js`) and `dist/` is gitignored, so it must
be built on every host before the app that imports it. The sequence above is
the one CI and the Dockerfile already use, and it was verified from the
`apps/web` working directory.

`next.config.ts` turns off `output: 'standalone'` when `VERCEL` is set —
Vercel produces its own output and does not need it.

### B2 · Set the environment variables

In Vercel → Settings → Environment Variables, for **Production and Preview**:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.staging.trainmee.example/api/v1` |
| `LANDING_ENABLED` | leave unset — staging hides the landing page |
| `SITE_INDEXABLE` | leave unset — staging blocks every crawler |

### B3 · Add the domain

Add `staging.trainmee.example` in Vercel and create the DNS record it asks
for. Then make sure `CORS_ORIGINS` and `WEB_BASE_URL` on the droplet are that
exact origin, and restart the API:

```bash
docker compose up -d api
```

---

## The three settings that must agree

A split origin has one failure mode, and it wears three different masks. If
something is broken after deploy, check this table before anything else.

| Setting | Lives on | Must be | Symptom when wrong |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Vercel (**build time**) | `https://api.staging…/api/v1` | Every request fails; the app calls `localhost:4000` |
| `CORS_ORIGINS` | droplet `.env` | `https://staging…` exactly, no trailing slash | Preflight fails; the app looks broken with nothing in the API log |
| `WEB_BASE_URL` | droplet `.env` | `https://staging…` | Invite and coach-setup links point at the API and 404 |
| `PUBLIC_URL` | droplet `.env` | `https://api.staging…` | Videos 404 with nothing else looking wrong |

### The flags that bake at build time

`NEXT_PUBLIC_API_URL`, `LANDING_ENABLED` and `SITE_INDEXABLE` are all read
**while the front end is built** and their answers are baked into the output.
`/` and `/robots.txt` are prerendered, so changing any of these on a running
server does nothing. This was verified by starting a build made without the
flags and setting them anyway: `/` still redirected and `robots.txt` still
disallowed everything.

**On Vercel:** change the variable, then **redeploy**. A restart is not a thing.

**On Docker:** they are build args in `apps/web/Dockerfile`, so
`docker compose up -d --build web`, never `restart`.

### Preview deployments and CORS

Vercel gives every preview deployment its own URL, and `CORS_ORIGINS` is an
exact-match list (`apps/api/src/config/app.config.ts` splits it on commas).
**Preview deployments therefore cannot call the staging API** unless you add
their origin. That is a reasonable default — it keeps half-finished branches
away from staging data. If you want one working preview, add its exact origin
to `CORS_ORIGINS` and restart the API.

Vercel serves previews with `X-Robots-Tag: noindex` of its own accord, so they
will not be indexed regardless of `SITE_INDEXABLE`.

---

## Check CI before you deploy

`.github/workflows/ci.yml` runs lint, type-check, all three suites and a
production build on every push to `main` and every pull request. A green tick
on the commit you are deploying is the signal.

To reproduce it locally — the same sequence the workflow runs:

```bash
npm run build --workspace @wizzapp/shared
npm run prisma:generate
npm run lint && npm run typecheck
npm run test:api && npm run test:web && npm run test:e2e
npm run build
```

Current totals: **294** API unit, **310** web, **220** e2e.

---

## Smoke test after deploy

Do all of it, in order, in a real browser. It walks the whole product and takes
about ten minutes. You need two windows, one of them private, because half of
it is checking that the coach and the trainee see different things.

- [ ] `https://staging.trainmee.example/` — **redirects to the sign-in form.**
      The landing page is hidden; seeing it means `LANDING_ENABLED` leaked into
      the build.
- [ ] `https://staging.trainmee.example/robots.txt` — disallows everything.
- [ ] Sign in as the coach. **This is the first real cross-origin call** — if it
      fails, read the three-settings table above.
- [ ] The roster lists the demo clients with their status chips.
- [ ] Open a client → the profile shows the program and the nutrition plan.
- [ ] "متدرب جديد" → create a client through all three wizard steps, **without
      setting a password** — copy the invite link it gives you. **Check the link
      points at the Vercel domain, not the API.** That is `WEB_BASE_URL`.
- [ ] Open that invite link in a private window → the accept screen loads, set
      a password, and you land in the trainee app as them. Open the same link a
      second time → it is refused. A used invite is spent.
- [ ] Back as the coach: that client's chip has moved off "مدعو".
- [ ] Apply a template to that client, then edit one exercise in their copy and
      confirm the template itself is unchanged.
- [ ] The program starts as **مسودة**. Open the client's app in the other
      window — the program is not there yet. Publish it, reload, it is.
- [ ] Upload a short video on an exercise, save, reload — **the video plays.**
      This is the one that catches a wrong `PUBLIC_URL`, and the one most
      likely to break in this topology.
- [ ] Build a nutrition plan for them.
- [ ] Sign in as that client. Complete the daily log wizard end to end.
- [ ] "المراجعة الأسبوعية" as the coach → set your week's start day, assign the
      seeded form «مراجعة الأسبوع» to that client.
- [ ] As the client: the check-in is on their home screen with the right state
      — "اليوم" on the due day, "متأخرة" after it. Answer it end to end.
- [ ] Back as the coach: the weekly summary shows that log **and** the answers
      underneath it. Check the week it opens on is the week that just happened
      — if it is showing next week, the client and server disagree about where
      a week begins.
- [ ] Step back one week → the numbers change and the check-in section is gone,
      because the assignment did not exist then.
- [ ] Sign in as the admin → the platform dashboard, the coach list, the
      trainee list, and the audit log all load.
- [ ] Change your own password, sign out, sign in with the new one.
- [ ] Phone browser: the trainee app is a phone column, the bottom tab bar
      works, nothing scrolls sideways.
- [ ] Wrong password six times in a minute → the sixth is throttled. This also
      proves Caddy's `X-Forwarded-For` is reaching the API, since the throttle
      counts real client IPs.

---

## Running it

### Backups — from day one

`scripts/backup.sh` dumps through `docker compose exec postgres`, compresses,
and prunes past `RETENTION_DAYS` (14):

```bash
crontab -e
15 3 * * * /home/<user>/trainmee/scripts/backup.sh >> /var/log/trainmee-backup.log 2>&1
```

**It backs up the database only.** Uploaded videos live in the `uploads`
volume and are not included — add them, or accept that a lost droplet means
lost videos (acceptable for staging, not for a pilot):

```bash
docker run --rm -v trainmee_uploads:/data -v "$PWD/backups:/out" \
  alpine tar czf /out/uploads-$(date -u +%Y%m%d).tar.gz -C /data .
```

**Test a restore once, now**, while nothing matters. A backup you have never
restored is a hope, not a backup.

### Deploying an update

The two halves deploy separately, and that is the main day-to-day change from
a one-box setup.

**Front end:**

```bash
./scripts/deploy-web.sh
```

Pushing to `main` does **not** deploy: the Vercel project has no Git
connection, so every release is a CLI deploy.

And a plain `vercel --prod` from this repo does not work either. The CLI reads
git metadata from the working directory and attributes the deployment to the
HEAD commit's author; GitHub's merge button authors merge commits as
`42227481+Waleedkhttab95@users.noreply.github.com`, which is not an email on
the Vercel account. Vercel then answers `TEAM_ACCESS_REQUIRED` and the
deployment sits at status `UNKNOWN` **forever — never building, and never
failing loudly**. `vercel ls` shows it with no duration. Every release merged
through GitHub's UI hits this.

`scripts/deploy-web.sh` uploads a `git archive` export instead, which carries
no `.git` directory, so there is no commit author to check and the deployment
is attributed to the logged-in user. It also exports only *tracked* files, so
`.env` and `TEST-ACCOUNTS.local.md` cannot ride along.

**To stop needing the script at all** — one of these, both needing a Vercel
login:

1. **Connect the project to the repository** (Vercel → `wizzapp-web` →
   Settings → Git → Connect). Pushing to `main` then deploys on its own, and
   the script becomes obsolete. `vercel git connect` from the CLI fails until
   the Vercel GitHub App is authorised for `Waleedkhttab95/wizzTrain`, which
   is a one-time grant only the repository owner can make.
2. **Add the noreply address above** to the Vercel account's emails
   (Vercel → Settings → Emails), which satisfies the author check.

Option 1 also removes the manual step from every release, so prefer it.

**API:**

```bash
cd ~/trainmee
git pull
docker compose up -d --build
docker compose logs -f api
```

Migrations apply on start-up. Brief downtime (seconds) is fine for staging.

**When a change touches both** — a new API field the UI reads — deploy the API
first. Vercel's build is the slower of the two anyway, and a front end calling
a field that does not exist yet fails louder than the reverse.

### Rolling back

```bash
git checkout <previous-commit>
docker compose up -d --build
```

Vercel rolls back from its dashboard — Deployments → the previous one →
Promote to Production.

**Caveat: this rolls back code, not the database.** `prisma migrate deploy`
does not undo migrations. If a release added a migration, rolling back the code
leaves a newer schema underneath it — usually harmless (added columns), but
restore the matching backup if anything looks wrong.

### Logs

```bash
docker compose logs -f api
docker compose logs --since 1h postgres
sudo journalctl -u caddy -f
```

Vercel's own logs are in its dashboard. No aggregation, no alerting. For
staging, looking when something is reported is enough.

---

## Accepted limits

Known and deliberate for this stage. Tell anyone you invite:

1. **No password recovery.** There is no mail provider wired in, anywhere in
   the stack. A lost coach password needs `npm run trainer:password` on the
   droplet; a lost admin password needs deleting the row by hand. Password
   manager, today.
2. **Clients cannot reset their own password** — their coach does it from the
   client's profile. That is by design (spec §2: no public sign-up).
3. **Videos live on one disk.** No object storage, no CDN, not in the database
   backup. A large upload will be slow from the Gulf to a European droplet.
4. **One droplet, no redundancy.** It reboots, the API is down — and with it
   the whole app, since Vercel is only serving the shell.
5. **No monitoring or alerting.** You find out it is down when someone says so.
6. **Preview deployments cannot reach the API** unless their origin is added
   to `CORS_ORIGINS`.
7. **Swagger exposes every route** if you set `SWAGGER_ENABLED=true`. Fine for
   staging; turn it off before a pilot.

---

## After staging is up

In the order they unblock things:

1. **A mail provider** (Resend / SES) — unblocks password recovery, which is
   the single biggest hole in the product.
2. **Object storage for videos** (S3 / R2) — removes the volume constraint,
   makes the API stateless, puts videos inside a backup, and opens up every
   hosting option this runbook had to rule out.
3. **Error monitoring** (Sentry) — on both halves. Right now you find out it is
   broken when someone tells you.
4. **A separate production environment**, once anyone depends on staging
   staying up. Staging and production must not share a droplet or a database.
5. **Deploy the API from CI** rather than `git pull` on the box — worth it once
   that is weekly rather than twice.

### If we ever leave Vercel

The all-in-one topology still works and is one flag away: the `web` service in
`docker-compose.yml` sits behind an `all-in-one` profile, and the `Caddyfile`
carries the single-origin block commented at the bottom.

```bash
docker compose --profile all-in-one up -d --build
```

Serving both apps from one origin removes CORS from the picture entirely, and
`WEB_BASE_URL`, `PUBLIC_URL` and the site origin collapse back to one value.

---

## Checklist

**Accounts** — [ ] DO droplet · [ ] Vercel project · [ ] domain with both DNS
records · [ ] password manager ready

**Droplet** — [ ] Ubuntu 24.04, 2 GB (or 1 GB + swap) · [ ] SSH key only · [ ]
ufw 22/80/443 · [ ] Docker + compose · [ ] Node 20+ · [ ] `dig` resolves

**Secrets** — [ ] `JWT_SECRET` ≥32 · [ ] `POSTGRES_PASSWORD` · [ ]
`SEED_TRAINER_PASSWORD` · [ ] `SEED_DEMO_PASSWORD` · [ ] admin password · [ ]
all five in a password manager · [ ] `.env` not committed

**The four origins** — [ ] `NEXT_PUBLIC_API_URL` → api origin, **on Vercel** ·
[ ] `CORS_ORIGINS` → Vercel origin, no trailing slash · [ ] `WEB_BASE_URL` →
Vercel origin · [ ] `PUBLIC_URL` → api origin

**Vercel** — [ ] Root Directory `apps/web` · [ ] files outside root enabled ·
[ ] build command overridden · [ ] Node 20 · [ ] `LANDING_ENABLED` and
`SITE_INDEXABLE` left unset

**Deploy** — [ ] CI green on this commit · [ ] `docker compose up -d --build` ·
[ ] 14 migrations applied · [ ] `/api/v1/health` 200 over https · [ ] Caddy
certificate valid · [ ] seed and admin created from the host

**After** — [ ] full smoke test passed · [ ] backup cron installed · [ ] one
restore tested · [ ] limits communicated to everyone invited

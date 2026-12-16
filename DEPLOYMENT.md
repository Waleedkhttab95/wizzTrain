# First deployment — sandbox

A runbook for putting **ترين مي / Trainmee** on the internet for the first
time, as a sandbox you and a few invited people can try.

Written against the repo as it stands. Every path, variable name and command
below was checked against the code, not assumed.

---

## What a sandbox is, and is not

**It is:** a real deployment on a real domain over HTTPS, with real data you
can type into, so you can use the product the way a trainer would and find out
what is wrong with it.

**It is not a pilot.** Do not put a paying client's health data in it. There is
no password recovery (see [Accepted limits](#accepted-limits)), no monitoring,
and no one on call. Say so to anyone you invite.

**Target:** one trainer account, up to ~5 invented clients, one small server,
one domain, one command to deploy.

---

## The decision: where it runs

**Recommendation: a single small VPS running `docker compose`, with Caddy in
front for TLS.**

The repo is already built for this and for nothing else: `docker-compose.yml`
defines postgres + api with named volumes and healthchecks,
`apps/api/Dockerfile` is a multi-stage build that applies migrations on
start-up, and `scripts/backup.sh` shells into `docker compose exec postgres`.
Taking a different route means rewriting all three on day one.

The deciding constraint is **exercise videos**: they are written to disk
(`UPLOAD_DIR`, served from `/uploads`), so the API needs a persistent volume.
That rules out anything serverless for the API until object storage lands.

| Option | Verdict |
|---|---|
| **One VPS + docker compose + Caddy** | **Recommended.** ~$6–12/month (Hetzner CX22, DigitalOcean, Vultr). Everything already fits it. One domain, no CORS, backup script works unchanged. |
| Vercel (web) + Railway/Render (API + DB) | Workable, more moving parts, two dashboards, two sets of secrets, and the video volume needs a paid add-on. Reach for it when you want zero server admin. |
| Fly.io | Fine technically; volumes and regions add concepts you do not need for a sandbox. |

Everything below assumes the recommended option. Call the domain
`sandbox.trainmee.example` and replace it throughout.

---

## What is already in the repo

Everything the sandbox needs is committed. Nothing in this section is work —
it is a map, so you know what each file is for when you read it.

| File | What it does |
|---|---|
| `apps/api/Dockerfile` | Two-stage API image. Applies migrations on start-up, so code can never run against an older schema |
| `apps/web/Dockerfile` | Two-stage web image, from Next's `standalone` output |
| `docker-compose.yml` | `postgres` + `api` + `web`, named volumes, healthchecks, everything bound to `127.0.0.1` |
| `Caddyfile` | TLS and the reverse proxy. Edit the domain at the top |
| `apps/web/src/app/robots.ts` | Keeps crawlers off the sandbox. **Delete it at the real launch** |
| `.github/workflows/ci.yml` | Lint, types, 106 + 180 + 50 tests and a production build, on every push and PR |
| `scripts/backup.sh` | Nightly `pg_dump`, compressed, pruned after 14 days |
| `.env.example` | Every variable, annotated |

Three of those carry a trap worth knowing before you touch them.

**`NEXT_PUBLIC_API_URL` is a build argument, not an environment variable.**
`apps/web/next.config.ts` passes it through `env`, which inlines it into the
client bundle **at build time**. Setting it on the running container does
nothing. Compose passes it as a build arg; if you change it, you rebuild the
image — `docker compose up -d --build web`, not `restart`. Get this wrong and
the deployed app quietly calls `http://localhost:4000`.

**The proxy must not strip `/api`.** The API's own global prefix *is* `/api`,
so the `Caddyfile` uses `handle`, never `handle_path`. Stripping it turns every
route into a 404.

**The seed cannot run inside the container.** The runtime image is built with
`npm prune --omit=dev` and the seed runs through `ts-node`, a dev dependency.
It runs from the host instead — see step 7.

## Before you start

- [ ] A domain, with access to its DNS.
- [ ] A VPS: **2 GB RAM minimum.** 1 GB is enough to *run* this but the Next.js
      build will likely be OOM-killed on the box. Ubuntu 24.04 LTS.
- [ ] An SSH key on the server, password login disabled.
- [ ] Docker Engine + the compose plugin, and **Node 20+ with npm** on the host
      (the seed script needs it — see step 7 for why it cannot run in the
      container).
- [ ] A password manager. The trainer password cannot be recovered if lost.

---

## Steps

### 1 · Point DNS at the server

An `A` record for `sandbox.trainmee.example` → the server's IPv4 (and `AAAA`
for IPv6 if it has one). Wait for it to resolve before installing Caddy, or the
certificate request fails:

```bash
dig +short sandbox.trainmee.example
```

### 2 · Harden the box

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

### 3 · Get the code onto the server

```bash
git clone https://github.com/Waleedkhttab95/wizzTrain.git ~/trainmee
cd ~/trainmee
npm ci          # needed on the host for the seed in step 7
```

### 4 · Generate the secrets

Run these **on the server**, and paste each value straight into `.env`:

```bash
openssl rand -base64 48   # JWT_SECRET        (must be ≥ 32 chars)
openssl rand -base64 18   # POSTGRES_PASSWORD
openssl rand -base64 18   # SEED_TRAINER_PASSWORD
```

Put all three in your password manager **now**. There is no way to recover the
trainer password later.

### 5 · Write `.env`

`cp .env.example .env`, then set every value below. `.env` is gitignored and
must never be committed.

| Variable | Sandbox value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Also turns Swagger off by default |
| `PORT` | `4000` | |
| `API_PREFIX` | `api` | Must match the Caddyfile's `/api/*` |
| `CORS_ORIGINS` | `https://sandbox.trainmee.example` | No trailing slash |
| `POSTGRES_USER` | `trainmee` | |
| `POSTGRES_PASSWORD` | *(generated)* | |
| `POSTGRES_DB` | `trainmee` | |
| `DATABASE_URL` | `postgresql://trainmee:<pw>@127.0.0.1:5432/trainmee?schema=public` | **Host-side value**, for the seed and for `psql`. The container builds its own from the parts above and points at `postgres`, not `127.0.0.1` |
| `JWT_SECRET` | *(generated, ≥32 chars)* | Boot fails loudly if shorter |
| `JWT_EXPIRES_IN` | `7d` | |
| `BCRYPT_SALT_ROUNDS` | `12` | |
| `LOGIN_RATE_LIMIT` | `5` | Per IP per window. Leave tight |
| `LOGIN_RATE_TTL_MS` | `60000` | |
| `UPLOAD_DIR` | `uploads` | The container overrides it to `/app/uploads` on a volume |
| `PUBLIC_URL` | `https://sandbox.trainmee.example` | **Critical** — video URLs are built from it. Wrong value = videos that 404 |
| `SWAGGER_ENABLED` | `true` *(optional)* | Useful in a sandbox. Leave unset to keep it off in production |
| `SEED_TRAINER_NAME` | the trainer's real name | |
| `SEED_TRAINER_EMAIL` | a real address you control | Used only as a login id — **no mail is ever sent** |
| `SEED_TRAINER_PASSWORD` | *(generated)* | |
| `SEED_DEMO` | `true` | Keep the demo clients in a sandbox; they make every screen explorable. Remove before a pilot |
| `SEED_DEMO_PASSWORD` | *(generated)* | One password for all demo clients |

Also set, for the web build arg:
`NEXT_PUBLIC_API_URL=https://sandbox.trainmee.example/api/v1`

### 6 · Bring it up

```bash
docker compose up -d --build
docker compose ps          # all services healthy
docker compose logs -f api # watch it boot
```

Migrations run automatically — the API container's command is
`prisma migrate deploy && node dist/main.js`, so application code can never
start against an older schema. You should see the five migrations apply, then
`API listening on …`.

Install Caddy and point it at the `Caddyfile`; it will fetch a certificate on
first start. Confirm:

```bash
curl -fsS https://sandbox.trainmee.example/api/v1/health
```

### 7 · Seed the trainer

> **Why not in the container:** the runtime image is built with
> `npm prune --omit=dev`, and the seed runs through `ts-node`, a dev
> dependency. `docker compose exec api npm run seed` will fail. Run it from the
> host, which is why step 3 installs node modules there.

Compose publishes Postgres on `127.0.0.1:5432`, so the host's `DATABASE_URL`
reaches it:

```bash
cd ~/trainmee
npm run seed
```

Expected output: `✔ Trainer ready: …`, then the template and the three demo
clients. The script is idempotent — re-running it updates the trainer and
rebuilds the demo clients rather than duplicating them.

### 8 · Check CI before you deploy

`.github/workflows/ci.yml` runs lint, type-check, all three suites (106 + 180 +
50) and a production build on every push to `main` and every pull request. A
green tick on the commit you are deploying is the signal.

To reproduce it locally — the same sequence the workflow runs:

```bash
npm run build --workspace @wizzapp/shared
npm run prisma:generate
npm run lint && npm run typecheck
npm run test:api && npm run test:web && npm run test:e2e
npm run build
```

---

## Smoke test after deploy

Do all of it, in order, in a real browser. It walks the whole product —
invite, draft, publish, daily log, check-in — and takes about ten minutes. You
need two windows, one of them private, because half of it is checking that the
trainer and the trainee see different things.

- [ ] `https://sandbox.trainmee.example/` — the landing page loads, the logo
      appears, the lime CTA works, the certificate is valid.
- [ ] "تسجيل دخول" → the login screen. Sign in as the trainer.
- [ ] The roster lists the three demo clients with their status chips.
- [ ] Open a client → the profile shows the program and the nutrition plan.
- [ ] "متدرب جديد" → create a client through all three wizard steps, **without
      setting a password** — copy the invite link it gives you.
- [ ] Open that invite link in a private window → the accept screen loads, set
      a password, and you land in the trainee app as them. Open the same link a
      second time → it is refused. A used invite is spent.
- [ ] Back as the trainer: that client's chip has moved off "مدعو".
- [ ] Apply a template to that client, then edit one exercise in their copy and
      confirm the template itself is unchanged.
- [ ] The program starts as **مسودة**. Open the client's app in the other
      window — the program is not there yet. Publish it, reload, it is.
- [ ] Upload a short video on an exercise, save, reload — **the video plays.**
      This is the one that catches a wrong `PUBLIC_URL`.
- [ ] Build a nutrition plan for them.
- [ ] Sign out. Sign in as the client you just created (the password the wizard
      generated).
- [ ] Complete the daily log wizard end to end.
- [ ] "المراجعة الأسبوعية" as the trainer → the seeded form «مراجعة الأسبوع» is
      there. Set your week's start day, then assign the form to that client.
- [ ] As the client: the check-in is on their home screen with the right state
      — "اليوم" on the due day, "متأخرة" after it. Answer it end to end,
      including a scale, a choice and the free-text question.
- [ ] Back as the trainer: the weekly summary shows that log **and** the
      answers underneath it, each beside its own question. Check the week it
      opens on is the week that just happened — if it is showing next week,
      the client and server disagree about where a week begins.
- [ ] Step back one week → the numbers change and the check-in section is
      gone, because the assignment did not exist then.
- [ ] As the client again: re-open the check-in. The previous answers are
      there. Change one and send it. As the trainer, the summary shows the new
      answer and only one submission.
- [ ] Change your own password, sign out, sign in with the new one.
- [ ] Phone browser: the trainee app is a phone column, the bottom tab bar
      works, nothing scrolls sideways.
- [ ] `https://sandbox.trainmee.example/robots.txt` disallows everything.
- [ ] Wrong password six times in a minute → the sixth is throttled.

---

## Running it

### Backups — from day one

`scripts/backup.sh` already exists, dumps through
`docker compose exec postgres`, compresses, and prunes past
`RETENTION_DAYS` (14):

```bash
crontab -e
15 3 * * * /home/<user>/trainmee/scripts/backup.sh >> /var/log/trainmee-backup.log 2>&1
```

**It backs up the database only.** Uploaded videos live in the `uploads` Docker
volume and are not included — add them, or accept that a lost server means lost
videos (acceptable for a sandbox, not for a pilot):

```bash
docker run --rm -v trainmee_uploads:/data -v "$PWD/backups:/out" \
  alpine tar czf /out/uploads-$(date -u +%Y%m%d).tar.gz -C /data .
```

**Test a restore once, now**, while nothing matters. A backup you have never
restored is a hope, not a backup.

### Deploying an update

```bash
cd ~/trainmee
git pull
docker compose up -d --build
docker compose logs -f api
```

Migrations apply on start-up. Brief downtime (seconds) is fine for a sandbox.

### Rolling back

```bash
git checkout <previous-commit>
docker compose up -d --build
```

**Caveat: this rolls back code, not the database.** Prisma's `migrate deploy`
does not undo migrations. If a release added a migration, rolling back the code
leaves a newer schema underneath it — usually harmless (added columns), but
restore the matching backup if anything looks wrong.

### Logs

```bash
docker compose logs -f api
docker compose logs --since 1h web
```

No aggregation, no alerting. For a sandbox, looking when something is reported
is enough.

---

## Accepted limits

Known and deliberate for this stage. Tell anyone you invite:

1. **No password recovery for the trainer.** There is no mail provider wired
   in, anywhere in the stack. If the trainer password is lost, the only fix is
   `npm run trainer:password` on the server. Re-running the seed does not touch
   an existing trainer's password. Password manager, today.
2. **Clients cannot reset their own password** — their trainer does it from the
   client's profile. That is by design (spec §2: no public sign-up), and it
   works because the trainer is a real person they know.
3. **Videos live on one disk.** No object storage, no CDN, not in the database
   backup. A big upload will be slow from the Gulf to a European server.
4. **One server, no redundancy.** It reboots, the sandbox is down.
5. **No monitoring or alerting.** You find out it is down when someone says so.
6. **Swagger exposes every route** if you set `SWAGGER_ENABLED=true`. Fine for
   a sandbox you control; turn it off before a pilot.

---

## After the sandbox is up

In the order they unblock things:

1. **A mail provider** (Resend / SES) — unblocks trainer password recovery,
   which is the single biggest hole in the product.
2. **Object storage for videos** (S3 / R2) — removes the volume constraint,
   makes the API stateless, and puts videos inside a backup. It also opens up
   every hosting option this runbook had to rule out.
3. **Error monitoring** (Sentry) — on both apps. Right now you find out it is
   broken when someone tells you.
4. **A staging URL separate from the sandbox**, once anyone depends on the
   sandbox staying up.
5. **Deploy from CI** rather than `git pull` on the box — worth it once the
   deploy is something you do weekly instead of twice.

---

## Checklist

**Code** — all committed. [ ] domain set in `Caddyfile`

**Infra** — [ ] domain resolving · [ ] VPS ≥2 GB · [ ] SSH key only · [ ] ufw
22/80/443 · [ ] Docker + compose · [ ] Node 20+

**Secrets** — [ ] `JWT_SECRET` ≥32 · [ ] `POSTGRES_PASSWORD` · [ ]
`SEED_TRAINER_PASSWORD` · [ ] `SEED_DEMO_PASSWORD` · [ ] all four in a password
manager · [ ] `.env` not committed

**Config** — [ ] `PUBLIC_URL` is the https origin · [ ] `NEXT_PUBLIC_API_URL`
passed as a **build** arg · [ ] `CORS_ORIGINS` has no trailing slash · [ ]
`NODE_ENV=production`

**Deploy** — [ ] CI green on this commit · [ ] `docker compose up -d --build` · [ ]
migrations applied · [ ] `/api/v1/health` returns 200 over https · [ ] seed run
from the host

**After** — [ ] full smoke test passed · [ ] backup cron installed · [ ] one
restore tested · [ ] limits communicated to everyone invited

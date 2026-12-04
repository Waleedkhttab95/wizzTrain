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

## Close these gaps first

Five things are missing from the repo. None is large, and the sandbox cannot
go up without the first four.

### 1 · The web app has no Dockerfile

`docker-compose.yml` has `postgres` and `api` only. Next.js needs its own
image.

Add `output: 'standalone'` to `apps/web/next.config.ts` first — without it the
image has to carry the whole `node_modules`:

```ts
const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  env: { NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1' },
};
```

Then `apps/web/Dockerfile`, mirroring the API's two-stage shape: install from
the lockfile, build `@wizzapp/shared` then `@wizzapp/web`, and copy
`.next/standalone`, `.next/static` and `public` into a `node:20-alpine` runner.

> **Trap.** `next.config.ts` passes `NEXT_PUBLIC_API_URL` through `env:`, which
> **inlines it at build time**. Setting it in the container's environment at
> runtime does nothing. It must be a build argument. Get this wrong and the
> deployed app will quietly call `http://localhost:4000`.

### 2 · No `web` service in compose

Add one next to `api`: build from `apps/web/Dockerfile`, pass
`NEXT_PUBLIC_API_URL=https://sandbox.trainmee.example/api/v1` as a build arg,
publish on `127.0.0.1:3000`, `restart: unless-stopped`.

### 3 · No reverse proxy or TLS

Both services bind to `127.0.0.1` on purpose — nothing is reachable from
outside until something terminates TLS in front. Caddy does it with automatic
certificates. A `Caddyfile` at the repo root:

```caddyfile
sandbox.trainmee.example {
	encode gzip

	# The API's own prefix is /api — do not strip it.
	handle /api/* {
		reverse_proxy 127.0.0.1:4000
	}

	# Exercise videos are served by the API from disk.
	handle /uploads/* {
		reverse_proxy 127.0.0.1:4000
	}

	handle {
		reverse_proxy 127.0.0.1:3000
	}
}
```

One origin for both apps means **CORS stops mattering** — the browser's calls
to `/api/v1/...` are same-origin. Set `CORS_ORIGINS` correctly anyway.

### 4 · The sandbox will be indexed by Google

A public URL with real-looking content and no `robots.txt`. Add
`apps/web/src/app/robots.ts`:

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } };
}
```

Delete it when the real launch comes. Note this discourages crawlers; it does
not restrict access — anyone with the link can open the landing page, which is
what a landing page is for.

### 5 · No CI

Not a blocker for a sandbox, but it means nothing checks the tests before a
deploy. Until it exists, **run the suites locally before every deploy** (step 8
below).

---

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

### 8 · Before every deploy, from now on

Until CI exists, run the suites on your machine and only deploy if all three
are green:

```bash
npm run test:api     # 106
npm run test:e2e     # 50
npm run test:web     # 180
npm run build        # shared → api → web
```

---

## Smoke test after deploy

Do all of it, in order, in a real browser. It walks the whole product and takes
about five minutes.

- [ ] `https://sandbox.trainmee.example/` — the landing page loads, the logo
      appears, the lime CTA works, the certificate is valid.
- [ ] "تسجيل دخول" → the login screen. Sign in as the trainer.
- [ ] The roster lists the three demo clients with their status chips.
- [ ] Open a client → the profile shows the program and the nutrition plan.
- [ ] "متدرب جديد" → create a client through all three wizard steps.
- [ ] Apply a template to that client, then edit one exercise in their copy and
      confirm the template itself is unchanged.
- [ ] Upload a short video on an exercise, save, reload — **the video plays.**
      This is the one that catches a wrong `PUBLIC_URL`.
- [ ] Build a nutrition plan for them.
- [ ] Sign out. Sign in as the client you just created (the password the wizard
      generated).
- [ ] Complete the daily log wizard end to end.
- [ ] Back as the trainer: the weekly summary shows that log.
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
   to re-run the seed with a new `SEED_TRAINER_PASSWORD`. Password manager,
   today.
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

1. **CI** — a GitHub Actions workflow running the three suites on every push.
   Cheapest insurance in the project.
2. **A mail provider** (Resend / SES) — unblocks trainer password recovery,
   which is the single biggest hole.
3. **Object storage for videos** (S3 / R2) — removes the volume constraint and
   makes the API stateless, which makes every other hosting option open up.
4. **Error monitoring** (Sentry) — on both apps.
5. **A staging URL separate from the sandbox**, once other people depend on the
   sandbox staying up.

---

## Checklist

**Code** — [ ] `output: 'standalone'` · [ ] `apps/web/Dockerfile` · [ ] `web`
service in compose · [ ] `Caddyfile` · [ ] `robots.ts`

**Infra** — [ ] domain resolving · [ ] VPS ≥2 GB · [ ] SSH key only · [ ] ufw
22/80/443 · [ ] Docker + compose · [ ] Node 20+

**Secrets** — [ ] `JWT_SECRET` ≥32 · [ ] `POSTGRES_PASSWORD` · [ ]
`SEED_TRAINER_PASSWORD` · [ ] `SEED_DEMO_PASSWORD` · [ ] all four in a password
manager · [ ] `.env` not committed

**Config** — [ ] `PUBLIC_URL` is the https origin · [ ] `NEXT_PUBLIC_API_URL`
passed as a **build** arg · [ ] `CORS_ORIGINS` has no trailing slash · [ ]
`NODE_ENV=production`

**Deploy** — [ ] three suites green · [ ] `docker compose up -d --build` · [ ]
migrations applied · [ ] `/api/v1/health` returns 200 over https · [ ] seed run
from the host

**After** — [ ] full smoke test passed · [ ] backup cron installed · [ ] one
restore tested · [ ] limits communicated to everyone invited

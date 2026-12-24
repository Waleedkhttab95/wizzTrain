# ── Build stage ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Manifests first, so `npm ci` is cached until a dependency actually changes.
COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN npm ci

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

# The shared contracts must be compiled before the app that imports them.
RUN npm run build --workspace @wizzapp/shared

# The origin the browser will call. `next.config.ts` passes this through
# `env`, which INLINES it into the client bundle at build time — so it has to
# be an argument here, not an environment variable on the running container.
# Leave it unset and the deployed app calls localhost:4000.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# The same trap, for the same reason. `/` and `/robots.txt` are prerendered,
# so both flags are read while this build runs and their answers are baked
# into the output. Setting either on the running container changes nothing —
# verified by starting a build made without them and setting them anyway.
#
# Unset means: the landing page is hidden and `/` redirects to the sign-in
# form, and robots.txt disallows everything. That is what a staging box
# wants, so neither has to be passed until the platform opens to the public.
# When that day comes, pass them here and REBUILD — `up -d --build web`,
# never `restart`.
ARG LANDING_ENABLED
ENV LANDING_ENABLED=$LANDING_ENABLED
ARG SITE_INDEXABLE
ENV SITE_INDEXABLE=$SITE_INDEXABLE

RUN npm run build --workspace @wizzapp/web

# ── Runtime stage ────────────────────────────────────────────────────────
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
# Without this Next binds to localhost inside the container and the port
# publish has nothing to forward to.
ENV HOSTNAME=0.0.0.0

# dumb-init reaps zombies and forwards SIGTERM, so `docker stop` is a clean
# shutdown rather than a kill.
RUN apk add --no-cache dumb-init

# `output: 'standalone'` emits a server carrying only the modules the app
# traced. It keeps the workspace's shape, so the entry point sits at
# apps/web/server.js and node_modules at the root — hence the paths below.
COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
# Static assets and public files are deliberately left out of the trace.
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public

USER node
EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "apps/web/server.js"]

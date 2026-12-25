#!/usr/bin/env bash
#
# Deploy the front end to Vercel production.
#
# Why this exists rather than `vercel --prod` in the repo:
#
# The Vercel CLI reads git metadata from the working directory and attributes
# the deployment to the HEAD commit's author. GitHub's merge button authors
# merge commits as `<id>+<user>@users.noreply.github.com`, which is not an
# email on the Vercel account — so Vercel answers TEAM_ACCESS_REQUIRED and the
# deployment sits at status UNKNOWN forever, never building and never failing
# loudly. Every merge made through GitHub's UI hits this.
#
# So the upload carries no git metadata at all: `git archive` exports exactly
# the committed tree with no .git directory, and with no repository to read
# the CLI attributes the deployment to the logged-in user instead.
#
# `git archive` also only exports *tracked* files, which is stricter than
# copying the working tree: .env, node_modules and TEST-ACCOUNTS.local.md are
# untracked and cannot leak into the upload by accident.
#
# THE REAL FIX, which needs a Vercel login and so cannot live in a script:
# connect the project to the repository (Vercel → wizzapp-web → Settings → Git),
# after which pushing to main deploys on its own and this script is obsolete.
# Failing that, add the GitHub noreply address above to the Vercel account's
# emails. See DEPLOYMENT.md § Deploying an update.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT=$(pwd)

if [[ ! -f .vercel/project.json ]]; then
  echo "No .vercel/project.json — run \`npx vercel link\` here first." >&2
  exit 1
fi

REF=${1:-HEAD}
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

echo "Exporting $REF ($(git rev-parse --short "$REF")) with no git metadata…"
git archive --format=tar "$REF" | tar -x -C "$STAGE"

# The project link is gitignored, so it is not in the archive.
mkdir -p "$STAGE/.vercel"
cp "$ROOT/.vercel/project.json" "$STAGE/.vercel/project.json"

echo "Deploying to production…"
cd "$STAGE"
npx --yes vercel --prod --yes

echo
echo "Done. Confirm it is live:"
echo "  curl -sI https://wizzapp-web-waleed-khattabs-projects.vercel.app/login | head -1"

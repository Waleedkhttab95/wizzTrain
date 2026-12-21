/**
 * Is the public landing page part of this deployment?
 *
 * While the platform is being tested internally there is nothing for a
 * visitor to read: everyone who opens the site is one of us, on the way to
 * sign in. So `/` sends them straight to `/login` and the marketing page sits
 * out of the way — kept, not deleted, because it is finished work that we
 * want back the day the platform opens to coaches who did not build it.
 *
 * `LANDING_ENABLED=true` brings it back. Anything else — a typo, a missing
 * variable, a copied `.env` — keeps it hidden, so a deployment never shows a
 * sales page to a room of testers by accident. Hidden is the default because
 * showing it is the deliberate act, the same way round as `SITE_INDEXABLE`.
 *
 * Read at module scope: "does this deployment have a front door" is a
 * property of the deployment, not of a request, so the value is baked in at
 * build time and every request answers the same way.
 */
export const landingEnabled = process.env.LANDING_ENABLED === 'true';

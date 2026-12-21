import type { MetadataRoute } from "next";
import { landingEnabled } from "@/lib/siteMode";

/**
 * Crawlers are blocked unless someone deliberately says otherwise.
 *
 * This file used to disallow everything unconditionally, with a comment
 * telling the next person to delete it at launch. Deleting it is the wrong
 * shape of change: it turns a sandbox with real-looking content into an
 * indexable site the moment anyone merges it, and indexing is effectively
 * irreversible — once the caches fill, "please forget this" is a weeks-long
 * errand across several search engines rather than a revert.
 *
 * So launch is a deploy-time decision instead. `SITE_INDEXABLE=true`, set on
 * the production host and nowhere else, opens the page. Anything else — a
 * typo, a missing variable, a copied .env, a preview deployment — keeps every
 * crawler out. The safe state is the default, which is the only way round for
 * a one-way door.
 *
 * Read at module scope, so the value is baked in when the app is built. That
 * is deliberate: "is this deployment the live site" is a property of the
 * deployment, not of a request.
 *
 * It discourages indexing; it does not restrict access. Anyone with the link
 * can still open the landing page, which is what a landing page is for.
 */
const indexable = process.env.SITE_INDEXABLE === "true";

export default function robots(): MetadataRoute.Robots {
  // `landingEnabled` is the second lock, and the reason is not caution twice
  // over: while the landing page is hidden, `/` is a redirect to the sign-in
  // form and there is no public page left to index. Were indexing switched on
  // in that state, every crawler would be invited to a login screen filed
  // under our own brand name.
  if (!indexable || !landingEnabled) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Everything behind a sign-in. All of it already 401s or redirects, so
      // this saves crawl budget rather than protecting anything — and keeps a
      // bare login form out of the results for our own brand name.
      //
      // `/coach-setup/` carries a single-use token in the path, which is the one
      // entry here that would be a real leak rather than wasted crawl budget.
      disallow: [
        "/trainer/",
        "/client/",
        "/admin/",
        "/coach-setup/",
        "/login",
        "/invite/",
      ],
    },
  };
}

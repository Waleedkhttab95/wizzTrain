import type { MetadataRoute } from 'next';

/**
 * The sandbox is a real URL with real-looking content, and nothing about it is
 * ready to be a search result. This keeps crawlers off it.
 *
 * It discourages indexing; it does not restrict access. Anyone with the link
 * can still open the landing page, which is what a landing page is for.
 *
 * **Delete this file for the real launch** — with it in place the marketing
 * page can never rank.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', disallow: '/' },
  };
}

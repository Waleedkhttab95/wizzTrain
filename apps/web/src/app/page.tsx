import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Landing } from '@/components/marketing/Landing';
import { landingEnabled } from '@/lib/siteMode';

/**
 * Written for the coach, who is the only person this page is addressed to.
 *
 * It avoids the two things the page itself avoids: a download the product
 * does not have, and a number nobody has earned. The `opengraph-image.tsx`
 * beside this file supplies the picture; `metadataBase` in the root layout
 * makes its URL absolute.
 */
const title = 'ترين مي — متدربوك في شاشة واحدة، لا في ثلاثين محادثة';
const description =
  'منصة عربية للمدرب الشخصي: اكتب الجدول مرة وطبّقه على من شئت، واربط خطته الغذائية بأهدافه، ثم افتح لوحتك فتعرف من التزم ومن صمت ثلاثة أيام.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    title,
    description,
    url: '/',
    siteName: 'ترين مي',
    locale: 'ar',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
  },
};

/**
 * The front door.
 *
 * While we are testing internally (`LANDING_ENABLED` unset — see
 * `lib/siteMode.ts`) there is no one to sell to, so `/` goes straight to the
 * sign-in form and the landing page waits. `redirect` answers 307, not 308:
 * a permanent redirect is cached by browsers and proxies, and we would be
 * fighting that cache on every tester's machine the day we switch the page
 * back on.
 *
 * With the page enabled it behaves as written: a visitor who is convinced can
 * ask for an account from the page itself, and a signed-in trainer or client
 * is sent to their own dashboard. Anyone sent on to `/login` while already
 * signed in is forwarded to their dashboard from there, so the extra hop
 * costs a redirect and nothing else.
 */
export default function Home() {
  if (!landingEnabled) {
    redirect('/login');
  }

  return <Landing />;
}

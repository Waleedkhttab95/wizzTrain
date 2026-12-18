import type { Metadata } from 'next';
import { Landing } from '@/components/marketing/Landing';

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
 * The public front door. It no longer bounces straight to /login — a visitor
 * who is convinced can ask for an account from the page itself, and a
 * signed-in trainer or client is sent to their own dashboard.
 */
export default function Home() {
  return <Landing />;
}

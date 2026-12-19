import type { Metadata, Viewport } from 'next';
import { Tajawal, Urbanist } from 'next/font/google';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/lib/auth';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

/**
 * The Trainmee pair, per trainmee-redesign/HANDOFF.md: Tajawal sets Arabic,
 * Urbanist sets Latin text and every numeral. They are chained Urbanist-first
 * in `globals.css`, so Latin and digits resolve to Urbanist and Arabic falls
 * through to Tajawal — the single stack the brand book specifies.
 *
 * Weight 300 is reserved for the wordmark, which ships as an image, so it is
 * not loaded.
 *
 * Urbanist must not get the fallback face Next generates (Arial under another
 * name). Arial covers Arabic, so sitting ahead of Tajawal in the chain it set
 * every Arabic word in the app. `adjustFontFallback: false` is the documented
 * switch, but Turbopack ignores it and only an explicit `fallback` stops it.
 *
 * The previous identity's Brando Arabic and IBM Plex are gone
 * with it; the .otf files stay in src/fonts untouched, unloaded.
 */
const tajawal = Tajawal({
  subsets: ['arabic'],
  weight: ['400', '500', '700', '800'],
  variable: '--font-tajawal',
  display: 'swap',
});

const urbanist = Urbanist({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-urbanist',
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Tajawal'],
});

/**
 * Absolute-URL base for every relative path in metadata — the Open Graph
 * image above all. Without it Next cannot build an absolute `og:image`, and a
 * WhatsApp preview with a relative image URL shows no image at all, which in
 * this market is most of the page's first impressions.
 */
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/**
 * The root title and description are what every page that sets none of its
 * own inherits — /login, /invite, the whole trainer app. They used to
 * describe the *trainee* product («برنامجك التدريبي وخطتك…»), which is the
 * wrong reader for a tab the coach spends his day in, and the wrong preview
 * for a link to the sign-in page. The landing page overrides both with its
 * own, sharper pair.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'ترين مي — منصة إدارة التدريب الشخصي',
  description:
    'لوحة المدرب العربي: البرنامج والتغذية والمتابعة اليومية في مكان واحد، بالعربية ومن اليمين لليسار.',
  openGraph: {
    siteName: 'ترين مي',
    locale: 'ar',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const viewport: Viewport = {
  /* The sticky bar is the page's own white; the browser chrome follows it. */
  themeColor: '#FFFFFF',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${tajawal.variable} ${urbanist.variable}`}
    >
      <body>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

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

export const metadata: Metadata = {
  title: 'ترين مي — منصة التدريب الشخصي',
  description: 'برنامجك التدريبي وخطتك الغذائية ومتابعة تقدمك اليومي',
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

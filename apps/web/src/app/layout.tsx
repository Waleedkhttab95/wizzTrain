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
 * not loaded. The previous identity's Brando Arabic and IBM Plex are gone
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
});

export const metadata: Metadata = {
  title: 'ترين مي — منصة التدريب الشخصي',
  description: 'برنامجك التدريبي وخطتك الغذائية ومتابعة تقدمك اليومي',
};

export const viewport: Viewport = {
  /* The top bar and the footer are Midnight Navy; the browser chrome follows. */
  themeColor: '#0B1033',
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

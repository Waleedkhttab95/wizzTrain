import type { Metadata } from 'next';
import { Landing } from '@/components/marketing/Landing';

const description =
  'منصة عربية لإدارة التدريب الشخصي: جداول تمارين جاهزة، خطط غذائية، وتسجيل يومي يخلّصه المتدرب في أقل من دقيقة.';

export const metadata: Metadata = {
  title: 'ترين مي — برامج تدريب ومتابعة يومية في مكان واحد',
  description,
  openGraph: {
    title: 'ترين مي — برامج تدريب ومتابعة يومية في مكان واحد',
    description,
    siteName: 'Trainmee',
    locale: 'ar',
    type: 'website',
  },
};

/**
 * The public front door. It no longer bounces straight to /login — every
 * call to action here routes a visitor to the login screen and a signed-in
 * trainer or client to their own dashboard.
 */
export default function Home() {
  return <Landing />;
}

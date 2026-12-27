import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';

import { CongratsPopup } from '@/components/app/congrats-popup';
import { OfflineNotice } from '@/components/app/offline-notice';
import { Splash } from '@/components/app/splash';
import { LANG_COOKIE, SPLASH_COOKIE, isLang } from '@/lib/i18n';
import { SAMAJ } from '@/lib/org';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SAMAJ.site),
  title: 'સમાજ સેતુ · ગુજરાતી ખત્રી સમાજ',
  description: 'ગુજરાતી ખત્રી સમાજ (Gujarati Khatri Samaj): જીવનસાથી મેરેજ બ્યુરો અને સમાજ ડિરેક્ટરી.',
  icons: { icon: '/favicon.svg', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'Samaj Setu', statusBarStyle: 'default' },
  // Spec §9: a shared link must not leak anything about a candidate, so a page
  // is kept out of Google unless it opts in. Only the public pages do
  // (opening screen, jivansathi, samaj directory, jobs, programs, business catalogs, help, donate), and none of
  // them shows a candidate.
  robots: { index: false, follow: false },
};

/**
 * `viewport-fit=cover` is what lets env(safe-area-inset-*) resolve, so the
 * top bar and tab bar clear the notch and home indicator on a real phone.
 * Zoom is deliberately left enabled.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The language lives in a cookie, so the server knows it before rendering.
  // That removed the prototype's boot script, its `data-booting` flag and the
  // hydration mismatch that came with them — there is no longer a moment where
  // the client knows something about the visitor that the server did not.
  const jar = await cookies();
  const cookie = jar.get(LANG_COOKIE)?.value;
  const lang = isLang(cookie) ? cookie : 'gu';

  return (
    <html lang={lang}>
      <body>
        {!jar.has(SPLASH_COOKIE) && <Splash lang={lang} />}
        {children}
        <CongratsPopup lang={lang} />
        <OfflineNotice lang={lang} />
      </body>
    </html>
  );
}

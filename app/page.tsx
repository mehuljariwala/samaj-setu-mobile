import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { JsonLd } from '@/components/app/json-ld';
import { ProgramBanner } from '@/components/app/program-banner';
import { AppShell } from '@/components/app/shell';
import { Choose } from '@/components/onboarding/choose';
import { loadPublicPage, homeFor } from '@/lib/data/guards';
import { SAMAJ, TRUST } from '@/lib/org';

export const metadata: Metadata = {
  title: 'ગુજરાતી ખત્રી સમાજ | Gujarati Khatri Samaj · સમાજ સેતુ',
  description:
    'ગુજરાતી ખત્રી સમાજ: સમાજમાં જ જીવનસાથીની શોધ અને ડૉક્ટર, વકીલ, શિક્ષક અને બીજા સભ્યોની સમાજ ડિરેક્ટરી. '
    + 'Gujarati Khatri Samaj, Surat: marriage bureau and samaj directory, supported by Chandan Charitable Trust.',
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
};

/** The name Google shows for the site in its results. */
const SITE = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SAMAJ.name.gu,
  alternateName: [SAMAJ.name.en, 'Khatri Samaj', 'ખત્રી સમાજ', 'Samaj Setu', 'સમાજ સેતુ'],
  url: SAMAJ.site,
  publisher: { '@type': 'Organization', name: TRUST.name.en, alternateName: TRUST.name.gu },
};

/**
 * The opening screen, for a visitor who is not signed in: the samaj's next
 * program and a tile for each thing it offers (lib/samaj-sections.ts).
 *
 * A signed-in account never sees this: the server already knows its access
 * state, so it is sent to the screen that state owns. The prototype had to do
 * the same thing from localStorage after hydration, which is why it needed a
 * boot script to avoid showing this screen and then yanking it away.
 */
export default async function WelcomePage() {
  const { context, lang } = await loadPublicPage();
  if (context.access_state !== 'signed_out') redirect(homeFor(context));

  return (
    <AppShell lang={lang} context={context}>
      <JsonLd data={SITE} />
      <Choose lang={lang} banner={<ProgramBanner lang={lang} />} />
    </AppShell>
  );
}

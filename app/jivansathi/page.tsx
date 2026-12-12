import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app/shell';
import { Intro } from '@/components/onboarding/intro';
import { loadPublicPage, homeFor } from '@/lib/data/guards';

export const metadata: Metadata = {
  title: 'જીવનસાથી · ગુજરાતી ખત્રી સમાજ મેરેજ બ્યુરો | Khatri Samaj marriage bureau',
  description:
    'ગુજરાતી ખત્રી સમાજનું મેરેજ બ્યુરો: નોંધણી, ચકાસાયેલા બાયોડેટા અને પરિવારોની સંમતિથી પરિચય. '
    + 'The Gujarati Khatri Samaj marriage bureau: verified biodata and introductions with both families\' consent.',
  alternates: { canonical: '/jivansathi' },
  robots: { index: true, follow: true },
};

/**
 * જીવનસાથી, the marriage bureau's welcome: the slides, then registration or
 * log in. Reached from the opening screen; a signed-in account goes home.
 *
 * The slides themselves are in `Intro`; they need state, this page does not.
 */
export default async function JivansathiPage() {
  const { context, lang } = await loadPublicPage();
  if (context.access_state !== 'signed_out') redirect(homeFor(context));

  return (
    <AppShell lang={lang} context={context}>
      <Intro lang={lang} />
    </AppShell>
  );
}

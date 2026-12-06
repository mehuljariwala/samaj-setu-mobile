import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app/shell';
import { Intro } from '@/components/onboarding/intro';
import { loadPublicPage, homeFor } from '@/lib/data/guards';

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

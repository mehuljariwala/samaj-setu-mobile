import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app/shell';
import { Choose } from '@/components/onboarding/choose';
import { loadPublicPage, homeFor } from '@/lib/data/guards';

/**
 * The opening screen, for a visitor who is not signed in: two choices, the
 * marriage bureau (/jivansathi) and the samaj directory (/samaj).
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
      <Choose lang={lang} />
    </AppShell>
  );
}

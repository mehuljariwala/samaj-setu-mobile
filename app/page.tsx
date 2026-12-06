import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app/shell';
import { SamajDirectory } from '@/components/app/samaj-directory';
import { Intro } from '@/components/onboarding/intro';
import { directoryCounts } from '@/lib/data/directory';
import { loadPublicPage, homeFor } from '@/lib/data/guards';

/**
 * The welcome screen, for a visitor who is not signed in.
 *
 * A signed-in account never sees this: the server already knows its access
 * state, so it is sent to the screen that state owns. The prototype had to do
 * the same thing from localStorage after hydration, which is why it needed a
 * boot script to avoid showing this screen and then yanking it away.
 *
 * The slides themselves are in `Intro`; they need state, this page does not.
 * Under them is the samaj directory, which the samaj asked to be open to
 * everyone without logging in (20261206000200); the slides link down to it.
 */
export default async function WelcomePage() {
  const { context, lang } = await loadPublicPage();
  if (context.access_state !== 'signed_out') redirect(homeFor(context));
  // Extra: if it cannot be read, the welcome screen still opens without it.
  const counts = await directoryCounts().catch((error: unknown) => {
    console.error('samaj directory unavailable', error);
    return null;
  });

  return (
    <AppShell lang={lang} context={context}>
      <Intro lang={lang} directory={!!counts} />
      {counts && (
        <section className="samaj-public-screen">
          <SamajDirectory lang={lang} counts={counts} />
        </section>
      )}
    </AppShell>
  );
}

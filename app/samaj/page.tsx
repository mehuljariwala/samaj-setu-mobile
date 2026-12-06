import Link from 'next/link';
import { ArrowLeft, CircleHelp } from 'lucide-react';

import { AppShell } from '@/components/app/shell';
import { SamajDirectory } from '@/components/app/samaj-directory';
import { directoryCounts } from '@/lib/data/directory';
import { homeFor, loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';

/**
 * The samaj directory, open to everyone with or without an account
 * (20261206000200). Reached from the opening screen; its address can be
 * shared on its own. Only the counts are read here; a kind's people are read
 * when it is opened.
 */
export default async function SamajDirectoryPage() {
  const { context, lang, acting } = await loadPublicPage();
  const t = translator(lang);
  const counts = await directoryCounts().catch((error: unknown) => {
    console.error('samaj directory unavailable', error);
    return null;
  });

  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-gold">
        {counts ? (
          // Its own back arrow: to the opening screen from the tiles, to the tiles from a list.
          <SamajDirectory lang={lang} counts={counts} backHref={homeFor(context)} />
        ) : (
          <>
          <div className="admin-detail-top">
            <Link className="round-button" href={homeFor(context)} aria-label={t('પાછા', 'Back')}>
              <ArrowLeft size={20} />
            </Link>
            <span>{t('સમાજ ડિરેક્ટરી', 'Samaj directory')}</span>
          </div>
          <p className="samaj-dir-empty">
            <CircleHelp size={18} />
            {t('ડિરેક્ટરી હાલ ખૂલી શકી નહીં. થોડી વાર પછી ફરી પ્રયાસ કરો.', 'The directory could not be opened just now. Please try again in a little while.')}
          </p>
          </>
        )}
      </section>
    </AppShell>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CircleHelp } from 'lucide-react';

import { AppShell } from '@/components/app/shell';
import { SamajDirectory } from '@/components/app/samaj-directory';
import { directoryCounts, listDirectory } from '@/lib/data/directory';
import { homeFor, loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';
import { SAMAJ_DIRECTORY } from '@/lib/samaj-directory';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Open to Google, one page per kind of work, so a search for someone's name can find their list. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { k } = await searchParams;
  const kind = SAMAJ_DIRECTORY.find((c) => c.id === k);
  return {
    title: kind
      ? `${kind.label.gu} · સમાજ ડિરેક્ટરી · ગુજરાતી ખત્રી સમાજ | ${kind.label.en}, Khatri Samaj directory`
      : 'સમાજ ડિરેક્ટરી · ગુજરાતી ખત્રી સમાજ | Gujarati Khatri Samaj directory',
    description: kind
      ? `ગુજરાતી ખત્રી સમાજના ${kind.label.gu}: નામ, કામ અને સંપર્ક. ${kind.label.en} of the Gujarati Khatri Samaj, with their work and number.`
      : 'ગુજરાતી ખત્રી સમાજની ડિરેક્ટરી: ડૉક્ટર, વકીલ, શિક્ષક, સીએ, વેપારી અને બીજા સભ્યોના નામ અને નંબર. '
        + 'The Gujarati Khatri Samaj directory of doctors, lawyers, teachers, accountants, business people and more.',
    alternates: { canonical: kind ? `/samaj?k=${kind.id}` : '/samaj' },
    robots: { index: true, follow: true },
  };
}

/**
 * The samaj directory, open to everyone with or without an account
 * (20261206000200). Reached from the opening screen; its address can be
 * shared on its own. Only the counts are read here, and the people of the kind
 * in the address (?k=); another kind's people are read when it is opened.
 */
export default async function SamajDirectoryPage({ searchParams }: Props) {
  const { context, lang, acting } = await loadPublicPage();
  const t = translator(lang);
  const { k } = await searchParams;
  const kind = SAMAJ_DIRECTORY.find((c) => c.id === k);
  const fail = (error: unknown) => {
    console.error('samaj directory unavailable', error);
    return null;
  };
  // A shared or searched list comes with its people in the page; a tap on a tile still reads it then.
  const [counts, people] = await Promise.all([
    directoryCounts().catch(fail),
    kind ? listDirectory(kind.id).catch(fail) : null,
  ]);

  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-gold">
        {counts ? (
          // Its own back arrow: to the opening screen from the tiles, to the tiles from a list.
          <SamajDirectory
            lang={lang}
            counts={counts}
            backHref={homeFor(context)}
            initial={kind && people ? { [kind.id]: people } : undefined}
          />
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

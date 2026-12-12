import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app/shell';
import { DirectoryReview } from '@/components/app/directory-review';
import { listWaitingDirectory } from '@/lib/data/directory';
import { isAdmin, loadAdminPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';

/**
 * Names suggested for the samaj directory, waiting for an admin. Anyone may
 * suggest one without logging in (20261206000200), so each is checked here
 * before it shows on the opening screen: approve it, or delete it.
 */
export default async function DirectoryReviewPage() {
  const { context, lang } = await loadAdminPage();
  if (!isAdmin(context)) redirect('/admin');
  const t = translator(lang);
  const waiting = await listWaitingDirectory();

  return (
    <AppShell lang={lang} context={context} admin>
      <section className="admin-screen tone-gold">
        <div className="admin-detail-top">
          <Link className="round-button" href="/admin" aria-label={t('ડેશબોર્ડ પર પાછા', 'Back to dashboard')}>
            <ArrowLeft size={20} />
          </Link>
          <span>{t('સમાજ ડિરેક્ટરી', 'Samaj directory')}</span>
        </div>
        <p className="admin-alert">
          <ShieldAlert size={18} />
          {t(
            'કોઈ પણ લૉગ ઇન વગર નામ મોકલી શકે છે. નંબર સાચો અને વ્યક્તિ સમાજની છે તેની ખાતરી કરીને જ મંજૂર કરો — મંજૂર થયા પછી નામ, નંબર અને સરનામું બધાને દેખાશે, અને Google પર શોધતાં પણ મળી શકશે.',
            'Anyone can send a name without logging in. Approve only once you are sure the number is right and the person is of the samaj — once approved, the name, number and address are shown to everyone, and Google can find them too.',
          )}
        </p>
        <h2 className="admin-h2">{t('મંજૂરી માટે બાકી નામ', 'Names waiting for approval')}</h2>
        <DirectoryReview lang={lang} waiting={waiting} />
      </section>
    </AppShell>
  );
}

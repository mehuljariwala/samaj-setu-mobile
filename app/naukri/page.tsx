import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CircleHelp } from 'lucide-react';

import { JobBoard } from '@/components/app/job-board';
import { AppShell } from '@/components/app/shell';
import { homeFor, loadPublicPage } from '@/lib/data/guards';
import { listJobs } from '@/lib/data/jobs';
import { translator } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'નોકરી · ગુજરાતી ખત્રી સમાજ | Jobs, Gujarati Khatri Samaj',
  description:
    'ગુજરાતી ખત્રી સમાજ માટે નોકરી: ફુલ ટાઇમ, પાર્ટ ટાઇમ અને ઘરેથી કામ. નોકરી શોધો અથવા જાહેરાત મૂકો. '
    + 'Jobs for the Gujarati Khatri Samaj: full time, part time and work from home. Find one or post one.',
  alternates: { canonical: '/naukri' },
  robots: { index: true, follow: true },
};

/**
 * નોકરી, the opening screen's third choice: jobs anyone can read and post
 * (20261227000100). An admin sees the ones waiting on top of the same list and
 * approves them there; the admin home says how many there are.
 */
export default async function JobsPage() {
  const { context, lang, acting } = await loadPublicPage();
  const t = translator(lang);
  const jobs = await listJobs().catch((error: unknown) => {
    console.error('jobs unavailable', error);
    return null;
  });

  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-green">
        <div className="admin-detail-top">
          <Link className="round-button" href={homeFor(context)} aria-label={t('પાછા', 'Back')}>
            <ArrowLeft size={20} />
          </Link>
          <span>{t('નોકરી', 'Jobs')}</span>
        </div>
        {jobs ? (
          <JobBoard lang={lang} jobs={jobs} />
        ) : (
          <p className="samaj-dir-empty">
            <CircleHelp size={18} />
            {t('નોકરીઓ હાલ ખૂલી શકી નહીં. થોડી વાર પછી ફરી પ્રયાસ કરો.', 'The jobs could not be opened just now. Please try again in a little while.')}
          </p>
        )}
      </section>
    </AppShell>
  );
}

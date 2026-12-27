import Link from 'next/link';
import { BookUser, Briefcase, CalendarClock, ChevronRight, CopyCheck, Megaphone, RotateCcw, Search, Shield, Store, Users } from 'lucide-react';

import { AppShell } from '@/components/app/shell';
import { FreePlanUsageCard } from '@/components/app/free-plan-usage';
import { AdminCaughtUpArt } from '@/components/onboarding/art';
import { isAdmin, loadAdminPage } from '@/lib/data/guards';
import { getFamilyCounts, getFamilyQueue, getFreePlanUsage, type FamilyFilter } from '@/lib/data/admin';
import { listWaitingDirectory } from '@/lib/data/directory';
import { listCatalogs } from '@/lib/data/catalogs';
import { listJobs } from '@/lib/data/jobs';
import { familyTag, identityStage, rowHref } from '@/lib/family-stages';
import { translator } from '@/lib/i18n';
import { PHOTO_BYTES_PER_DAY } from '@/lib/photo-link';

const FILTERS: FamilyFilter[] = ['review', 'overdue', 'family', 'live', 'all'];
/** Rows per "Show more". The whole samaj fits in a few taps. */
const PAGE = 50;

/**
 * The admin's home: one list of every family, at the stage it has really
 * reached.
 *
 * User management first, then search, one row of filters with their counts,
 * and the list, so the most families fit on a phone screen. Each row wears one tag saying where
 * the family stands across both the registration and the biodata — the two
 * used to live in separate lists, and a family approved in one looked done
 * while it waited in the other. A row opens the page that needs the admin:
 * the registration for an approval, the biodata for a biodata.
 *
 * The list never shows a certificate — not as a thumbnail, not as a filename.
 * It shows only that one exists.
 */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { context, lang } = await loadAdminPage();
  const params = await searchParams;
  const t = translator(lang);

  const filter = FILTERS.find((key) => key === params.tab) ?? 'review';
  const query = typeof params.q === 'string' && params.q.trim() ? params.q : undefined;
  const page = Math.min(10, Math.max(1, Number(params.page) || 1));
  const limit = PAGE * page;

  const [counts, rows, usage, directoryWaiting, jobsWaiting, catalogsWaiting] = await Promise.all([
    getFamilyCounts(),
    getFamilyQueue({ filter, query, limit }),
    getFreePlanUsage(),
    // Admins only; a moderator simply does not get the row.
    listWaitingDirectory().then((list) => list.length, () => null),
    isAdmin(context) ? listJobs().then((list) => list.filter((job) => job.waiting).length, () => null) : null,
    isAdmin(context) ? listCatalogs().then((list) => list.filter((catalog) => catalog.waiting).length, () => null) : null,
  ]);

  const hrefFor = (key: FamilyFilter, nextPage = 1) => {
    const search = new URLSearchParams();
    if (key !== 'review') search.set('tab', key);
    if (query) search.set('q', query);
    if (nextPage > 1) search.set('page', String(nextPage));
    const qs = search.toString();
    return qs ? `/admin?${qs}` : '/admin';
  };

  const chips: { key: FamilyFilter; label: string }[] = [
    { key: 'review', label: t('મંજૂર કરવાના', 'To approve') },
    { key: 'overdue', label: t('મોડું', 'Overdue') },
    { key: 'family', label: t('પરિવારની રાહ', 'Waiting on family') },
    { key: 'live', label: t('પ્રકાશિત', 'Live') },
    { key: 'all', label: t('બધા', 'All') },
  ];

  return (
    <AppShell lang={lang} context={context} admin>
      <section className="admin-screen admin-home tone-rose">
        {/* Account work is the other half of the admin's day, so it sits first. */}
        <Link className="admin-link-row" href="/admin/users">
          <span className="admin-account-icon"><Users size={18} /></span>
          <span>
            <b>{t('યુઝર મેનેજમેન્ટ', 'User management')}</b>
            <small>{t('ચાલુ / બંધ / બ્લૉક, પાસવર્ડ રીસેટ, પ્રવૃત્તિ', 'Enable, disable, block, reset passwords, activity')}</small>
          </span>
          <ChevronRight size={19} />
        </Link>

        {directoryWaiting !== null && (
          <Link className="admin-link-row" href="/admin/directory">
            <span className="admin-account-icon"><BookUser size={18} /></span>
            <span>
              <b>{t('સમાજ ડિરેક્ટરી', 'Samaj directory')}</b>
              <small>
                {directoryWaiting
                  ? t(`${directoryWaiting} નામ મંજૂરી માટે બાકી`, `${directoryWaiting} name(s) waiting for approval`)
                  : t('મંજૂરી માટે કોઈ નામ બાકી નથી', 'No names waiting for approval')}
              </small>
            </span>
            {directoryWaiting > 0 && <i className="admin-link-count">{directoryWaiting}</i>}
            <ChevronRight size={19} />
          </Link>
        )}

        {jobsWaiting !== null && (
          <Link className="admin-link-row" href="/naukri">
            <span className="admin-account-icon"><Briefcase size={18} /></span>
            <span>
              <b>{t('નોકરી', 'Jobs')}</b>
              <small>
                {jobsWaiting
                  ? t(`${jobsWaiting} જાહેરાત મંજૂરી માટે બાકી`, `${jobsWaiting} job(s) waiting for approval`)
                  : t('મંજૂરી માટે કોઈ જાહેરાત બાકી નથી', 'No jobs waiting for approval')}
              </small>
            </span>
            {jobsWaiting > 0 && <i className="admin-link-count">{jobsWaiting}</i>}
            <ChevronRight size={19} />
          </Link>
        )}

        {catalogsWaiting !== null && (
          <Link className="admin-link-row" href="/catalog">
            <span className="admin-account-icon"><Store size={18} /></span>
            <span>
              <b>{t('બિઝનેસ કેટલોગ', 'Business catalogs')}</b>
              <small>
                {catalogsWaiting
                  ? t(`${catalogsWaiting} કેટલોગ મંજૂરી માટે બાકી`, `${catalogsWaiting} catalog(s) waiting for approval`)
                  : t('મંજૂરી માટે કોઈ કેટલોગ બાકી નથી', 'No catalogs waiting for approval')}
              </small>
            </span>
            {catalogsWaiting > 0 && <i className="admin-link-count">{catalogsWaiting}</i>}
            <ChevronRight size={19} />
          </Link>
        )}

        {isAdmin(context) && (
          <Link className="admin-link-row" href="/admin/over-age">
            <span className="admin-account-icon"><CalendarClock size={18} /></span>
            <span>
              <b>{t('૩૨ વર્ષથી ઉપર', 'Past 32')}</b>
              <small>{t('WhatsApp ગ્રુપ માટે લિસ્ટ, પછી બંધ કરો', 'List for the WhatsApp group, then switch off')}</small>
            </span>
            <ChevronRight size={19} />
          </Link>
        )}

        {context.roles.includes('superadmin') && (
          <Link className="admin-link-row" href="/admin/announce">
            <span className="admin-account-icon"><Megaphone size={18} /></span>
            <span>
              <b>{t('બધા પરિવારોને સંદેશ', 'Message every family')}</b>
              <small>{t('મીટિંગ કે સમાજની જાહેરાત, ઍપમાં અને ફોન પર', 'A meeting or samaj notice, in the app and on phones')}</small>
            </span>
            <ChevronRight size={19} />
          </Link>
        )}

        {usage && <FreePlanUsageCard lang={lang} usage={usage} photoAllowance={PHOTO_BYTES_PER_DAY} />}

        {/* A plain GET form: works without JavaScript, and the URL is the state. */}
        <search>
          <form className="admin-search" action="/admin">
            {filter !== 'review' && <input type="hidden" name="tab" value={filter} />}
            <Search size={19} />
            <input
              name="q"
              type="search"
              defaultValue={query}
              placeholder={t('નામ, SS-કોડ અથવા નંબર શોધો', 'Search name, SS-code or phone')}
              aria-label={t('શોધો', 'Search')}
              enterKeyHint="search"
            />
          </form>
        </search>

        {/* The counts are the filters, so a tap on "Overdue" is the list. */}
        <nav className="family-chips" aria-label={t('પરિવાર ફિલ્ટર', 'Family filter')}>
          {chips.map((chip) => (
            <Link
              key={chip.key}
              href={hrefFor(chip.key)}
              className={[
                filter === chip.key ? 'on' : '',
                chip.key === 'overdue' && counts.overdue > 0 ? 'hot' : '',
              ].filter(Boolean).join(' ') || undefined}
              aria-current={filter === chip.key ? 'page' : undefined}
            >
              {chip.label}
              <i>{counts[chip.key] ?? 0}</i>
            </Link>
          ))}
        </nav>

        {counts.duplicates_open > 0 && (
          <p className="admin-alert">
            <CopyCheck size={18} />
            {t(
              `${counts.duplicates_open} સંભવિત ડુપ્લિકેટ ઉકેલવાના બાકી છે — ત્યાં સુધી તે અરજી મંજૂર થઈ શકશે નહીં.`,
              `${counts.duplicates_open} possible duplicate(s) to resolve — those applications can’t be approved until then.`,
            )}
          </p>
        )}

        {rows.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-stage"><AdminCaughtUpArt /></div>
            <h2>
              {query
                ? t('કોઈ મળ્યું નહીં', 'No one found')
                : filter === 'review' ? t('બધું પૂરું થઈ ગયું', 'You’re all caught up') : t('અહીં કોઈ નથી', 'No one here')}
            </h2>
            <p>
              {query
                ? t(`“${query}” માટે કોઈ પરિવાર નથી.`, `No family matches “${query}”.`)
                : t('નવી અરજી આવશે ત્યારે અહીં દેખાશે.', 'New applications appear here as they arrive.')}
            </p>
            {query && <Link className="intro-login" href={hrefFor(filter)}><RotateCcw size={17} /><b>{t('શોધ સાફ કરો', 'Clear search')}</b></Link>}
          </div>
        ) : (
          <ul className="queue-list">
            {rows.map((row, i) => {
              const tag = familyTag(t, lang, row);
              const href = rowHref(row);
              return (
                <li key={row.candidate_id!} style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
                  <Link className="queue-row" href={href}>
                    <span className="avatar">{row.full_name?.charAt(0)}</span>
                    <span className="queue-row-body">
                      <b>{row.full_name}</b>
                      {/* Only what changes the next step is named; a certificate
                          on file is the normal case and goes unsaid. */}
                      <small>
                        {row.public_code}
                        {row.city && ` · ${row.city}`}
                        {identityStage(row.stage) && !row.has_certificate && <> · <em>{t('પ્રમાણપત્ર નથી', 'No certificate')}</em></>}
                        {(row.open_duplicates ?? 0) > 0 && <> · <em>{t('ડુપ્લિકેટ', 'Duplicate')} {row.open_duplicates}</em></>}
                        {identityStage(row.stage) && (row.resubmit_count ?? 0) > 0 && ` · ${t(`${row.resubmit_count}× ફરી મોકલી`, `Resent ${row.resubmit_count}×`)}`}
                      </small>
                      <span className={`queue-tag ${tag.tone}`}>
                        <tag.Icon size={14} strokeWidth={2.4} />
                        {tag.label}
                      </span>
                    </span>
                    <ChevronRight size={19} className="queue-row-go" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {rows.length === limit && (
          <Link className="secondary show-more" href={hrefFor(filter, page + 1)} scroll={false}>
            {t('વધુ બતાવો', 'Show more')}
          </Link>
        )}

        <p className="admin-privacy">
          <Shield size={15} />{' '}
          {t('દસ્તાવેજ ફક્ત ચકાસણી માટે ખોલો. દરેક વખત નોંધાય છે.', 'Open documents only to verify. Every view is recorded.')}
        </p>
      </section>
    </AppShell>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ChevronRight, CircleHelp, Plus, Store } from 'lucide-react';

import { CatalogList } from '@/components/app/catalog-list';
import { AppShell } from '@/components/app/shell';
import { listCatalogs, myCatalogs } from '@/lib/data/catalogs';
import { homeFor, loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'બિઝનેસ કેટલોગ · ગુજરાતી ખત્રી સમાજ | Business catalogs, Gujarati Khatri Samaj',
  description:
    'ગુજરાતી ખત્રી સમાજના સભ્યોના બિઝનેસ: ફોટા, ભાવ અને ઓર્ડર માટે WhatsApp. તમારો કેટલોગ મફતમાં બનાવો અને શેર કરો. '
    + 'Businesses of the Gujarati Khatri Samaj, with photos, prices and WhatsApp to order. Make your own for free and share it.',
  alternates: { canonical: '/catalog' },
  robots: { index: true, follow: true },
};

/**
 * Business catalogs (20261227000300): everyone's approved ones, the ones made
 * on this phone, and the way to make one. An admin finds those waiting on top.
 */
export default async function CatalogsPage() {
  const { context, lang, acting } = await loadPublicPage();
  const t = translator(lang);
  const fail = (error: unknown) => {
    console.error('catalogs unavailable', error);
    return null;
  };
  const [catalogs, mine] = await Promise.all([listCatalogs().catch(fail), myCatalogs().catch(fail)]);

  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-blue">
        <div className="admin-detail-top">
          <Link className="round-button" href={homeFor(context)} aria-label={t('પાછા', 'Back')}>
            <ArrowLeft size={20} />
          </Link>
          <span>{t('બિઝનેસ કેટલોગ', 'Business catalogs')}</span>
        </div>
        <Link className="catalog-make" href="/catalog/new">
          <span aria-hidden="true"><Store size={26} /></span>
          <span>
            <b>{t('તમારા બિઝનેસનો કેટલોગ બનાવો', 'Make a catalog for your business')}</b>
            <small>{t('ફોટા અને ભાવ ઉમેરો, લિંક બધાને મોકલો. મફત, લૉગ ઇનની જરૂર નથી.', 'Add photos and prices, send everyone the link. Free, no login needed.')}</small>
          </span>
          <Plus size={22} />
        </Link>

        {mine?.map((catalog) => {
          const shown = catalog.draft ?? catalog.data!;
          return (
            <Link key={catalog.slug} className="admin-link-row" href={`/catalog/${catalog.slug}`}>
              <span className="admin-account-icon"><Store size={18} /></span>
              <span>
                <b>{shown.name}</b>
                <small>{catalog.draft ? t('તમારો કેટલોગ · મંજૂરી બાકી', 'Your catalog · waiting for approval') : t('તમારો કેટલોગ · બધાને દેખાય છે', 'Your catalog · everyone can see it')}</small>
              </span>
              <ChevronRight size={19} />
            </Link>
          );
        })}

        {catalogs ? (
          <CatalogList lang={lang} catalogs={catalogs} />
        ) : (
          <p className="samaj-dir-empty">
            <CircleHelp size={18} />
            {t('કેટલોગ હાલ ખૂલી શક્યા નહીં. થોડી વાર પછી ફરી પ્રયાસ કરો.', 'The catalogs could not be opened just now. Please try again in a little while.')}
          </p>
        )}
      </section>
    </AppShell>
  );
}

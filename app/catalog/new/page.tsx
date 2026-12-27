import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { CatalogForm } from '@/components/app/catalog-form';
import { AppShell } from '@/components/app/shell';
import { loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';

export default async function NewCatalogPage() {
  const { context, lang, acting } = await loadPublicPage();
  const t = translator(lang);
  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-blue">
        <div className="admin-detail-top">
          <Link className="round-button" href="/catalog" aria-label={t('પાછા', 'Back')}><ArrowLeft size={20} /></Link>
          <span>{t('નવો કેટલોગ', 'New catalog')}</span>
        </div>
        <CatalogForm lang={lang} />
      </section>
    </AppShell>
  );
}

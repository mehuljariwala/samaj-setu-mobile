import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import { CatalogForm } from '@/components/app/catalog-form';
import { AppShell } from '@/components/app/shell';
import { getCatalog } from '@/lib/data/catalogs';
import { loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';

export default async function EditCatalogPage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ context, lang, acting }, { slug }] = await Promise.all([loadPublicPage(), params]);
  const catalog = await getCatalog(slug);
  if (!catalog?.editable) notFound();
  const t = translator(lang);
  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-blue">
        <div className="admin-detail-top">
          <Link className="round-button" href={`/catalog/${slug}`} aria-label={t('પાછા', 'Back')}><ArrowLeft size={20} /></Link>
          <span>{t('કેટલોગ સુધારો', 'Change the catalog')}</span>
        </div>
        <CatalogForm lang={lang} slug={slug} initial={catalog.draft ?? catalog.data!} />
      </section>
    </AppShell>
  );
}

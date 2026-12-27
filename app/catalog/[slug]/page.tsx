import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock, MapPin, MessageCircle, Phone } from 'lucide-react';

import { CatalogTools, ShareCatalog } from '@/components/app/catalog-tools';
import { AppShell } from '@/components/app/shell';
import { catalogPhotoUrl } from '@/lib/catalog';
import { getCatalog } from '@/lib/data/catalogs';
import { loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';
import { SAMAJ, formatPhone } from '@/lib/org';

type Props = { params: Promise<{ slug: string }> };

/** What WhatsApp and Google show for its link: only ever what an admin approved. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = (await getCatalog(slug))?.data;
  if (!data) return {};
  const title = `${data.name}, ${data.place}`;
  const description = data.about || data.items.map((item) => item.name).join(', ');
  return {
    title: `${title} · ${SAMAJ.name.gu}`,
    description,
    alternates: { canonical: `/catalog/${slug}` },
    robots: { index: true, follow: true },
    openGraph: { title, description, url: `/catalog/${slug}`, siteName: SAMAJ.name.gu, images: [catalogPhotoUrl(data.items[0].photo)] },
  };
}

/**
 * One business's catalog, the page its link opens (20261227000300). Its maker
 * and an admin see what waits for approval instead, and the buttons for it.
 */
export default async function CatalogPage({ params }: Props) {
  const [{ context, lang, acting }, { slug }] = await Promise.all([loadPublicPage(), params]);
  const catalog = await getCatalog(slug);
  const shown = catalog?.draft ?? catalog?.data;
  if (!catalog || !shown) notFound();
  const t = translator(lang);
  const ask = (text: string) => `https://wa.me/91${shown.phone}?text=${encodeURIComponent(text)}`;

  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-blue">
        <div className="admin-detail-top">
          <Link className="round-button" href="/catalog" aria-label={t('બધા કેટલોગ', 'All catalogs')}><ArrowLeft size={20} /></Link>
          <span>{t('બિઝનેસ કેટલોગ', 'Business catalog')}</span>
        </div>

        {catalog.draft && (
          <p className="catalog-waiting">
            <Clock size={18} />
            {catalog.admin
              ? t('આ કેટલોગ તમારી મંજૂરીની રાહ જુએ છે.', 'This catalog is waiting for your approval.')
              : catalog.data
                ? t('તમારો સુધારો એડમિન પાસે છે. ત્યાં સુધી બધાને જૂનો કેટલોગ દેખાય છે.', 'Your change is with an admin. Until then everyone sees the earlier one.')
                : t('કેટલોગ એડમિન પાસે છે. મંજૂર થાય પછી લિંક બધાને ખૂલશે. આ જ ફોન પરથી સુધારી શકશો.', 'Your catalog is with an admin. Its link opens for everyone once approved. You can change it from this phone.')}
          </p>
        )}

        <div className="catalog-head">
          <h1>{shown.name}</h1>
          <p><MapPin size={17} />{shown.place}</p>
          {shown.about && <p className="catalog-about">{shown.about}</p>}
          <div className="job-actions">
            <a className="job-call" href={`tel:+91${shown.phone}`}><Phone size={18} />{t('ફોન કરો', 'Call')}</a>
            <a className="job-wa" href={ask(t(`નમસ્તે, સમાજ સેતુ પર “${shown.name}” નો કેટલોગ જોયો.`, `Hello, I saw the “${shown.name}” catalog on Samaj Setu.`))} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} />WhatsApp
            </a>
          </div>
          <small>{formatPhone(shown.phone)}</small>
          {catalog.data && <ShareCatalog lang={lang} name={catalog.data.name} url={`${SAMAJ.site}/catalog/${slug}`} />}
        </div>

        {catalog.editable && <CatalogTools lang={lang} slug={slug} name={shown.name} deciding={catalog.admin && !!catalog.draft} />}

        <ul className="catalog-items">
          {shown.items.map((item, i) => (
            <li key={item.photo}>
              <a href={catalogPhotoUrl(item.photo)} target="_blank" rel="noopener noreferrer" aria-label={t(`${item.name}નો ફોટો મોટો જુઓ`, `${item.name}, full photo`)}>
                {/* Already small and cached for a week by /media/catalog; next/image would only make more copies. */}
                {/* oxlint-disable-next-line nextjs/no-img-element */}
                <img src={catalogPhotoUrl(item.photo)} alt={item.name} loading={i < 2 ? 'eager' : 'lazy'} />
              </a>
              <b>{item.name}</b>
              {item.price && <span>{item.price}</span>}
              <a className="catalog-ask" href={ask(t(`નમસ્તે, મને “${item.name}” વિશે જાણવું છે.\n${SAMAJ.site}/catalog/${slug}`, `Hello, I would like to know about “${item.name}”.\n${SAMAJ.site}/catalog/${slug}`))} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={15} />{t('પૂછો', 'Ask')}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}

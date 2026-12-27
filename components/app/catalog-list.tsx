'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MapPin, Search, Store } from 'lucide-react';

import { catalogPhotoUrl } from '@/lib/catalog';
import type { CatalogCard } from '@/lib/data/catalogs';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';

/** Everyone's catalogs as cards, searched by business, place or anything sold. */
export function CatalogList({ lang, catalogs }: { lang: Lang; catalogs: CatalogCard[] }) {
  const t = translator(lang);
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = catalogs.filter((c) => {
    const text = `${c.name} ${c.place} ${c.item_names}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  if (catalogs.length === 0) {
    return <p className="samaj-dir-empty"><Store size={18} />{t('હજી કોઈ કેટલોગ નથી. પહેલો તમે બનાવો.', 'No catalogs yet. Be the first to make one.')}</p>;
  }

  return (
    <>
      <search className="admin-search">
        <Search size={19} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('કેક, મહેંદી, દુકાન કે વિસ્તાર શોધો', 'Search cakes, mehndi, shop or area')}
          aria-label={t('કેટલોગ શોધો', 'Search catalogs')}
          enterKeyHint="search"
        />
      </search>
      {shown.length === 0 && <p className="samaj-dir-empty"><Store size={18} />{t('આવો કોઈ કેટલોગ મળ્યો નહીં.', 'No catalog matches that.')}</p>}
      <ul className="catalog-items">
        {shown.map((catalog) => (
          <li key={catalog.slug} className={catalog.waiting ? 'waiting' : undefined}>
            <Link href={`/catalog/${catalog.slug}`}>
              {/* Plain <img> on purpose: already small and cached, as on the catalog's own page. */}
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img src={catalogPhotoUrl(catalog.cover)} alt="" loading="lazy" />
              {catalog.waiting && <em>{t('મંજૂરી બાકી', 'Waiting')}</em>}
              <b>{catalog.name}</b>
              <small><MapPin size={13} />{catalog.place}</small>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

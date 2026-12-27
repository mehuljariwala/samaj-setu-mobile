'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Check, Pencil, Share2, Trash2, X } from 'lucide-react';

import { decideCatalogAction, removeCatalogAction } from '@/app/actions/catalogs';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';

/** The phone's own share sheet (WhatsApp, status, Instagram…), or WhatsApp where there is none. */
export function ShareCatalog({ lang, name, url }: { lang: Lang; name: string; url: string }) {
  const t = translator(lang);
  const text = t(`${name}નો કેટલોગ જુઓ:`, `See the ${name} catalog:`);
  const share = () => {
    if (!navigator.share) {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener');
      return;
    }
    // Rejects when the person closes the sheet, which is not a failure.
    navigator.share({ title: name, text, url }).catch(() => {});
  };
  return (
    <button type="button" className="catalog-share" onClick={share}>
      <Share2 size={18} />{t('કેટલોગ શેર કરો', 'Share this catalog')}
    </button>
  );
}

/** Change and delete, for its maker and admins; approve and turn down, when an admin has one to decide. */
export function CatalogTools({ lang, slug, name, deciding }: { lang: Lang; slug: string; name: string; deciding: boolean }) {
  const t = translator(lang);
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<{ ok: boolean }>, question?: string, leave = false) => {
    if (question && !window.confirm(question)) return;
    start(async () => {
      const result = await action();
      if (!result.ok) return window.alert(t('થઈ શક્યું નહીં. ફરી પ્રયાસ કરો.', 'That did not work. Please try again.'));
      if (leave) router.push('/catalog');
    });
  };

  return (
    <div className="job-actions">
      {deciding && (
        <>
          <button type="button" className="cta" disabled={pending} onClick={() => run(() => decideCatalogAction(slug, true))}>
            <Check size={18} />{t('મંજૂર કરો', 'Approve')}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={pending}
            onClick={() => run(() => decideCatalogAction(slug, false), t(`“${name}” નામંજૂર કરવું છે?`, `Turn down “${name}”?`), true)}
          >
            <X size={18} />{t('નામંજૂર', 'Turn down')}
          </button>
        </>
      )}
      <Link className="secondary" href={`/catalog/${slug}/edit`}><Pencil size={17} />{t('સુધારો', 'Change')}</Link>
      <button
        type="button"
        className="secondary"
        disabled={pending}
        onClick={() => run(() => removeCatalogAction(slug), t(`“${name}” આખો કેટલોગ કાઢી નાખવો છે?`, `Delete the whole “${name}” catalog?`), true)}
      >
        <Trash2 size={17} />{t('કાઢી નાખો', 'Delete')}
      </button>
    </div>
  );
}

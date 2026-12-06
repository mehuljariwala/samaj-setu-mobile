'use client';

import { useState, useTransition } from 'react';
import { Check, Phone, Trash2, Users } from 'lucide-react';

import { approveDirectoryEntryAction, removeDirectoryEntryAction } from '@/app/actions/directory';
import type { WaitingDirectoryEntry } from '@/lib/data/directory';
import type { Lang } from '@/lib/i18n';
import { timeAgo, translator } from '@/lib/i18n';
import { formatPhone } from '@/lib/org';
import { SAMAJ_DIRECTORY } from '@/lib/samaj-directory';

/** The admin's approve / delete buttons for each name waiting for the samaj directory. */
export function DirectoryReview({ lang, waiting }: { lang: Lang; waiting: WaitingDirectoryEntry[] }) {
  const t = translator(lang);
  const [done, setDone] = useState<Record<string, 'approved' | 'deleted'>>({});
  const [pending, start] = useTransition();

  const act = (entry: WaitingDirectoryEntry, approve: boolean) => {
    if (!approve && !window.confirm(t(`${entry.name}નું નામ કાઢી નાખવું છે?`, `Delete ${entry.name}?`))) return;
    start(async () => {
      const result = approve ? await approveDirectoryEntryAction(entry.id) : await removeDirectoryEntryAction(entry.id);
      if (!result.ok) return window.alert(t('થઈ શક્યું નહીં. ફરી પ્રયાસ કરો.', 'That did not work. Please try again.'));
      setDone((all) => ({ ...all, [entry.id]: approve ? 'approved' : 'deleted' }));
    });
  };

  if (waiting.length === 0) {
    return <p className="samaj-dir-empty"><Users size={18} />{t('હાલ કોઈ નામ બાકી નથી.', 'No names are waiting.')}</p>;
  }

  return (
    <ul className="directory-review">
      {waiting.map((entry) => {
        const category = SAMAJ_DIRECTORY.find((c) => c.id === entry.category)!;
        const state = done[entry.id];
        return (
          <li key={entry.id} className={state}>
            <small className="directory-review-kind">
              {t(category.label.gu, category.label.en)} · {entry.fromFamily ? t('પરિવારે મોકલ્યું', 'from a family') : t('લૉગ ઇન વગર', 'without login')} · {timeAgo(entry.createdAt, lang)}
            </small>
            <b>{entry.name}</b>
            <span>{entry.role}</span>
            {entry.address && <span>{entry.address}</span>}
            {entry.phone && (
              <a href={`tel:+91${entry.phone}`}><Phone size={15} />{formatPhone(entry.phone)}</a>
            )}
            {state ? (
              <output className="directory-review-done">
                {state === 'approved' ? <><Check size={16} />{t('મંજૂર થયું', 'Approved')}</> : <><Trash2 size={16} />{t('કાઢી નાખ્યું', 'Deleted')}</>}
              </output>
            ) : (
              <div className="directory-review-actions">
                <button type="button" className="cta" disabled={pending} onClick={() => act(entry, true)}>
                  <Check size={18} />{t('મંજૂર કરો', 'Approve')}
                </button>
                <button type="button" className="secondary" disabled={pending} onClick={() => act(entry, false)}>
                  <Trash2 size={17} />{t('કાઢી નાખો', 'Delete')}
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

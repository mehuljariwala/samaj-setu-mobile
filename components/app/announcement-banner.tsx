'use client';

import { useState, useTransition } from 'react';
import { Check, Megaphone } from 'lucide-react';

import { markNotificationsReadAction } from '@/app/actions/matching';
import type { Lang } from '@/lib/i18n';
import { timeAgo, translator } from '@/lib/i18n';

/** The samaj's newest message, on top of home until the family has read it (20261212000300). */
export function AnnouncementBanner({ lang, id, message, sentAt }: {
  lang: Lang;
  id: string;
  message: string;
  sentAt: string;
}) {
  const t = translator(lang);
  const [read, setRead] = useState(false);
  const [pending, start] = useTransition();
  if (read) return null;

  return (
    <section className="announcement" aria-label={t('સમાજનો સંદેશ', 'Message from the samaj')}>
      <small><Megaphone size={15} />{t('સમાજનો સંદેશ', 'Message from the samaj')} · {timeAgo(sentAt, lang)}</small>
      <p>{message}</p>
      <button
        type="button"
        className="secondary"
        disabled={pending}
        onClick={() => start(async () => {
          const result = await markNotificationsReadAction([id]);
          if (result.ok) setRead(true);
        })}
      >
        <Check size={17} />
        {t('વાંચી લીધું', 'Got it')}
      </button>
    </section>
  );
}

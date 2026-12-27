import { MessageCircle } from 'lucide-react';

import { JOIN_AGE } from '@/lib/candidate-details';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { SAMAJ } from '@/lib/org';

/**
 * Past the samaj's age limit the site is closed, and there is a WhatsApp group
 * instead (2026-12-27). Shown when registering and on the login page, where
 * logging out also leads, never on the opening screen; `alert` once a birth date past the limit has been entered.
 */
export function AgeNotice({ lang, alert = false }: { lang: Lang; alert?: boolean }) {
  const t = translator(lang);
  return (
    <div className={`age-notice${alert ? ' alert' : ''}`} role={alert ? 'alert' : undefined}>
      <b>{t(`${JOIN_AGE.max} વર્ષથી વધુ ઉંમરના છોકરા-છોકરી માટે આ સાઇટ બંધ છે`, `This site is closed to boys and girls over ${JOIN_AGE.max}`)}</b>
      <p>{t('તેમના માટે સમાજનું અલગ WhatsApp ગ્રુપ છે. નીચેના બટનથી જોડાઓ.', 'The samaj has a separate WhatsApp group for them. Join it with the button below.')}</p>
      <a href={SAMAJ.overAgeGroup} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={18} />
        {t('WhatsApp ગ્રુપમાં જોડાઓ', 'Join the WhatsApp group')}
      </a>
    </div>
  );
}

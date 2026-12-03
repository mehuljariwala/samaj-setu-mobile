'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { PartyPopper } from 'lucide-react';

import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';

/** Change the key with the couple, so the next announcement shows to everyone again. */
const SEEN_KEY = 'engagement-popup:siddhi-jariwala';

const PEOPLE = [
  {
    role: { gu: 'છોકરીનું નામ', en: 'Bride' },
    name: { gu: 'સિદ્ધિ જરીવાલા', en: 'Siddhi Jariwala' },
    father: { gu: 'રાજેન્દ્ર અરવિંદભાઈ જરીવાલા', en: 'Rajendra Arvindbhai Jariwala' },
  },
];

const COLORS = ['#c2185b', '#b45309', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#f472b6'];

/**
 * A once-per-device announcement for an engagement fixed through Samaj Setu,
 * with confetti. It renders nothing until it opens, so every page's HTML stays
 * the same size, and it waits for the opening splash to leave first.
 */
export function EngagementPopup({ lang }: { lang: Lang }) {
  const t = translator(lang);
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Storage refused (a private window): show it, just not only once.
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {}
    // The splash leaves at about 2.9 s (globals.css .splash). Marked seen only
    // once it opens, so leaving the page before then still shows it next time.
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(SEEN_KEY, '1');
      } catch {}
      setShow(true);
    }, document.querySelector('.splash') ? 2900 : 400);
    return () => clearTimeout(timer);
  }, []);

  if (!show) return null;

  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      className="engagement-popup"
      aria-labelledby="engagement-title"
      onClose={() => setShow(false)}
    >
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 60 }, (_, i) => (
          <i
            key={i}
            style={
              {
                left: `${(i * 37) % 100}%`,
                background: COLORS[i % COLORS.length],
                width: i % 3 ? 8 : 6,
                height: i % 3 ? 14 : 6,
                borderRadius: i % 3 ? 2 : 999,
                '--dur': `${2.6 + (i % 5) * 0.4}s`,
                '--delay': `${((i * 53) % 25) / 10}s`,
                '--drift': `${((i * 29) % 120) - 60}px`,
                '--spin': `${360 + ((i * 47) % 360)}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="engagement-card">
        <div className="engagement-top">
          <span className="engagement-badge"><PartyPopper size={32} /></span>
          <p className="engagement-kicker">{t('સગાઈ નક્કી થઈ', 'Engagement fixed')}</p>
          <h2 id="engagement-title">{t('હાર્દિક અભિનંદન!', 'Heartfelt congratulations!')}</h2>
        </div>

        <div className="engagement-people">
          {PEOPLE.map((person) => (
            <div key={person.name.en} className="engagement-person">
              <small>{t(person.role.gu, person.role.en)}</small>
              <b>{t(person.name.gu, person.name.en)}</b>
              <small>{t('પિતાનું નામ', 'Father')}</small>
              <span>{t(person.father.gu, person.father.en)}</span>
            </div>
          ))}
        </div>

        <p className="engagement-text">
          {t(
            'સમાજ સેતુ દ્વારા આ સગાઈ નક્કી થઈ છે. નવા જીવનની શરૂઆત માટે ખૂબ ખૂબ શુભેચ્છાઓ!',
            'This engagement was fixed through Samaj Setu. Our best wishes for the new life ahead!',
          )}
        </p>
        <p className="engagement-sign">{t('— સમાજ સેતુ પરિવાર', '— the Samaj Setu family')}</p>

        <div className="engagement-foot">
          <button type="button" className="cta" autoFocus onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
            {t('શુભેચ્છાઓ 🎉', 'Best wishes 🎉')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

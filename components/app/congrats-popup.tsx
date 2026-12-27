'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { GraduationCap } from 'lucide-react';

import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';

/** Change the key with the news, so the next announcement shows to everyone again. */
const SEEN_KEY = 'congrats-popup:pankaj-gandhi';

const COLORS = ['#c2185b', '#b45309', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#f472b6'];

/**
 * A once-per-device congratulation from the samaj, with confetti: now Dr.
 * Pankaj Gandhi's IIM Ahmedabad diploma, from the newspaper. It renders nothing until it opens, so every page's HTML stays
 * the same size, and it waits for the opening splash to leave first.
 */
export function CongratsPopup({ lang }: { lang: Lang }) {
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
        if (el && !el.open) {
          el.showModal();
          // Focus the dialog, not the button, so no focus ring shows on open.
          el.focus();
        }
      }}
      tabIndex={-1}
      className="congrats-popup"
      aria-labelledby="congrats-title"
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

      <div className="congrats-card">
        <div className="congrats-top">
          <span className="congrats-badge" aria-hidden="true"><GraduationCap size={44} /></span>
          <p className="congrats-kicker">{t('સમાજનું ગૌરવ', 'Pride of the samaj')}</p>
          <h2 id="congrats-title">{t('હાર્દિક અભિનંદન!', 'Heartfelt congratulations!')}</h2>
        </div>

        <div className="congrats-person">
          <b>{t('ડૉ. પંકજ ગાંધી', 'Dr. Pankaj Gandhi')}</b>
          <span>{t('ડિરેક્ટર, મંત્રા', 'Director, MANTRA')}</span>
        </div>

        <p className="congrats-text">
          {t(
            'ડૉ. પંકજ ગાંધીએ IIM અમદાવાદમાંથી એડવાન્સ્ડ બિઝનેસ એનાલિટિક્સમાં પી.જી. ડિપ્લોમા પૂર્ણ કર્યો છે. ૩૪ વર્ષથી વધુના ઔદ્યોગિક-સંશોધન અનુભવમાં આ નવી સિદ્ધિ બદલ ખત્રી સમાજ તરફથી ખૂબ ખૂબ અભિનંદન!',
            'Dr. Pankaj Gandhi has completed a PG diploma in Advanced Business Analytics from IIM Ahmedabad. Warm congratulations from the Khatri samaj on this new achievement, on top of more than 34 years in industry and research!',
          )}
        </p>
        <p className="congrats-sign">{t('— સમાજ સેતુ પરિવાર', '— the Samaj Setu family')}</p>

        <div className="congrats-foot">
          <button type="button" className="cta" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
            {t('અભિનંદન 🎉', 'Congratulations 🎉')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

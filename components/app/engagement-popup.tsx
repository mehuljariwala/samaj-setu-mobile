'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Heart } from 'lucide-react';

import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';

/** Change the key with the couple, so the next announcement shows to everyone again. */
const SEEN_KEY = 'engagement-popup:ujjaval-siddhi';

/** Boy first: he stands on the left of the picture. */
const PEOPLE = [
  {
    role: { gu: 'છોકરાનું નામ', en: 'Groom' },
    name: { gu: 'ઉજ્જવલ અજયકુમાર ખત્રી', en: 'Ujjaval Ajaykumar Khatri' },
    father: { gu: 'અજયભાઈ રજનીકાંત ખત્રી', en: 'Ajaybhai Rajnikant Khatri' },
  },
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
        if (el && !el.open) {
          el.showModal();
          // Focus the dialog, not the button, so no focus ring shows on open.
          el.focus();
        }
      }}
      tabIndex={-1}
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
          <CoupleArt />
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
          <span className="engagement-and" aria-hidden="true"><Heart size={15} fill="currentColor" /></span>
        </div>

        <p className="engagement-text">
          {t(
            'સમાજ સેતુ દ્વારા ઉજ્જવલ અને સિદ્ધિની સગાઈ નક્કી થઈ છે. બંને પરિવારોને ખૂબ ખૂબ અભિનંદન અને નવા જીવન માટે શુભેચ્છાઓ!',
            'Ujjaval and Siddhi’s engagement was fixed through Samaj Setu. Warm congratulations to both families, and best wishes for the new life ahead!',
          )}
        </p>
        <p className="engagement-sign">{t('— સમાજ સેતુ પરિવાર', '— the Samaj Setu family')}</p>

        <div className="engagement-foot">
          <button type="button" className="cta" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
            {t('શુભેચ્છાઓ 🎉', 'Best wishes 🎉')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

const SKIN_BOY = '#d99a6c';
const SKIN_GIRL = '#efbf98';
const HAIR = '#2b1b17';
const KURTA = '#0e7490';
const GOLD = '#fbbf24';
const BLOUSE = '#9d174d';
/** The marigold toran: a parabola from (10, 8) to (230, 8), lowest at (120, 22). */
const sag = (x: number) => 8 + 14 * (1 - ((x - 120) / 110) ** 2);

/**
 * The couple exchanging rings under a marigold toran, drawn in place of a GIF:
 * a few hundred bytes, sharp on any screen, nothing extra to download. The
 * motion is CSS (globals.css .eng-*) and stops with reduced motion. Hidden from
 * screen readers: the names and the message below say it all.
 */
function CoupleArt() {
  return (
    <svg className="engagement-art" viewBox="0 0 240 160" aria-hidden="true">
      <circle cx="120" cy="98" r="56" fill="#fff" opacity="0.65" />
      <path d="M10 8 Q120 36 230 8" fill="none" stroke="#65a30d" strokeWidth="1.5" />
      {[30, 50, 70, 90, 110, 130, 150, 170, 190, 210].map((x) => (
        <ellipse key={x} cx={x} cy={sag(x) + 6} rx="2.3" ry="5" fill="#22c55e" />
      ))}
      {[20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={sag(x)} r="4.5" fill={i % 2 ? '#ea580c' : '#f59e0b'} />
          <circle cx={x} cy={sag(x)} r="1.6" fill="#fde68a" />
        </g>
      ))}
      <ellipse cx="120" cy="150" rx="80" ry="5" fill="#16192a" opacity="0.08" />

      <g className="eng-boy">
        <rect x="69" y="116" width="8" height="32" rx="3" fill="#f5efe0" />
        <rect x="80" y="116" width="8" height="32" rx="3" fill="#f5efe0" />
        <ellipse cx="73" cy="148" rx="7" ry="3" fill="#5b3a29" />
        <ellipse cx="85" cy="148" rx="7" ry="3" fill="#5b3a29" />
        <path d="M67 78 L62 104" stroke={KURTA} strokeWidth="8" strokeLinecap="round" />
        <circle cx="62" cy="107" r="4" fill={SKIN_BOY} />
        <path d="M66 72 Q78 66 90 72 L95 124 Q78 129 61 124 Z" fill={KURTA} />
        <path d="M78 70 L78 100" stroke={GOLD} strokeWidth="1.5" />
        <path d="M61.5 120 Q78 125 94.5 120" fill="none" stroke={GOLD} strokeWidth="2" />
        <rect x="74" y="60" width="8" height="12" rx="3" fill={SKIN_BOY} />
        <circle cx="65" cy="50" r="3" fill={SKIN_BOY} />
        <circle cx="78" cy="48" r="15" fill={SKIN_BOY} />
        <path d="M63 47 Q62 31 78 31 Q95 31 93 45 Q86 39 78 40 Q70 41 67 50 Z" fill={HAIR} />
        <path d="M79 49 q2.2 -2.8 4.4 0 M86 49 q2 -2.6 4 0" fill="none" stroke={HAIR} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M81 55 q3.5 3.5 7 0" fill="none" stroke="#7c2d12" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="89" cy="54" r="2.4" fill="#f472b6" opacity="0.45" />
        <path d="M88 77 Q100 86 110 86" fill="none" stroke={KURTA} strokeWidth="8" strokeLinecap="round" />
        <circle cx="112" cy="86" r="4.5" fill={SKIN_BOY} />
      </g>

      <g className="eng-girl">
        <path d="M170 40 Q183 50 180 84 Q175 90 169 85 Z" fill={HAIR} />
        <path d="M173 78 L178 103" stroke={BLOUSE} strokeWidth="7" strokeLinecap="round" />
        <circle cx="178" cy="106" r="4" fill={SKIN_GIRL} />
        <path d="M150 95 L174 95 L189 146 Q162 152 135 146 Z" fill="#c2185b" />
        <path d="M136.5 141 Q162 147 187.5 141" fill="none" stroke={GOLD} strokeWidth="3" />
        {[[152, 118], [162, 124], [172, 118], [156, 134], [168, 134]].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.3" fill={GOLD} />
        ))}
        <path d="M151 72 Q162 66 173 72 L174 97 L150 97 Z" fill={BLOUSE} />
        <rect x="149" y="93" width="26" height="4" rx="2" fill={GOLD} />
        <path d="M171 70 Q186 96 182 142 L176 142 Q179 100 165 72 Z" fill="#f9a8d4" opacity="0.85" />
        <rect x="158" y="60" width="8" height="12" rx="3" fill={SKIN_GIRL} />
        <path d="M157 68 Q162 74 167 68" fill="none" stroke={GOLD} strokeWidth="2" />
        <circle cx="162" cy="48" r="15" fill={SKIN_GIRL} />
        <path d="M147 49 Q146 31 162 31 Q178 31 177 49 Q172 38 162 38.5 Q152 38 147 49 Z" fill={HAIR} />
        <circle cx="176" cy="40" r="6" fill={HAIR} />
        <circle cx="171" cy="35" r="1.6" fill="#fff" />
        <circle cx="176" cy="33.5" r="1.6" fill="#fff" />
        <circle cx="181" cy="36" r="1.6" fill="#fff" />
        <circle cx="156" cy="43.5" r="1.5" fill="#dc2626" />
        <path d="M150 49 q2 -2.6 4 0 M157 49 q2.2 -2.8 4.4 0" fill="none" stroke={HAIR} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M152 55 q3.5 3.5 7 0" fill="none" stroke="#9f1239" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="151" cy="54" r="2.4" fill="#f472b6" opacity="0.45" />
        <path d="M152 77 Q140 86 130 86" fill="none" stroke={BLOUSE} strokeWidth="7" strokeLinecap="round" />
        <circle cx="128" cy="86" r="4.5" fill={SKIN_GIRL} />
      </g>

      <g className="eng-ring">
        <circle cx="120" cy="84" r="4.2" fill="none" stroke="#f59e0b" strokeWidth="2" />
        <path d="M120 74.5 L123 78 L120 80.5 L117 78 Z" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="0.8" />
      </g>
      {[[107, 72, 1], [134, 70, 0.8], [126, 60, 0.6]].map(([x, y, s], i) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <path className="eng-spark" style={{ animationDelay: `${i * 0.45}s` }} d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z" fill={GOLD} />
        </g>
      ))}
      {[
        { x: 114, y: 66, s: 0.8, fill: '#fb7185' },
        { x: 120, y: 62, s: 1, fill: '#e11d48' },
        { x: 127, y: 66, s: 0.7, fill: '#f472b6' },
      ].map(({ x, y, s, fill }, i) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <path className="eng-heart" style={{ animationDelay: `${i * 0.8}s` }} d="M0 4 C-7 -1 -5 -8 0 -4.5 C5 -8 7 -1 0 4 Z" fill={fill} />
        </g>
      ))}
    </svg>
  );
}

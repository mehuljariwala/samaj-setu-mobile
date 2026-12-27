import Link from 'next/link';
import { ArrowRight, Clock, MapPin } from 'lucide-react';

import { translator } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import { daysToGo, daysToGoLabel, upcomingPrograms } from '@/lib/programs';

const FLAGS = ['#fbbf24', '#f87171', '#60a5fa', '#4ade80'];

/** The date as on a tear-off calendar: 10 / જાન્યુ / રવિવાર. */
export function ProgramDate({ lang, start }: { lang: Lang; start: string }) {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(lang === 'gu' ? 'gu-IN' : 'en-IN', { ...options, timeZone: 'Asia/Kolkata' }).format(new Date(start));
  return (
    <time className="program-date" dateTime={start}>
      <small>{part({ month: 'short' })}</small>
      <b>{part({ day: 'numeric' })}</b>
      <span>{part({ weekday: 'long' })}</span>
    </time>
  );
}

/**
 * The samaj's next program, on top of the opening screen and home; nothing
 * when none is coming. Rendered on the server only, so the day count and the
 * date's wording cannot differ between the server and the phone.
 */
export function ProgramBanner({ lang }: { lang: Lang }) {
  const t = translator(lang);
  const program = upcomingPrograms()[0];
  if (!program) return null;
  const left = daysToGoLabel(daysToGo(program));

  return (
    <Link className="program-banner" href="/karyakram">
      <svg className="program-flags" viewBox="0 0 320 22" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <path d="M0 3 H320" stroke="#fff" strokeOpacity="0.5" />
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d={`M${i * 20 + 2} 3 h16 l-8 15 Z`} fill={FLAGS[i % FLAGS.length]} style={{ animationDelay: `${i * 0.14 - 3}s` }} />
        ))}
      </svg>
      <ProgramDate lang={lang} start={program.start} />
      <span className="program-what">
        <em>{t(left.gu, left.en)}</em>
        <b>{t(program.title.gu, program.title.en)}</b>
        <small><Clock size={14} />{t(program.time.gu, program.time.en)}</small>
        <small><MapPin size={14} />{t(program.area.gu, program.area.en)}</small>
      </span>
      <ArrowRight size={20} className="program-go" />
    </Link>
  );
}

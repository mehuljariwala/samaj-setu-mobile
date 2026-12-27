import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, Clock, MapPin, MessageCircle, Navigation, Phone, Share2 } from 'lucide-react';

import { ProgramDate } from '@/components/app/program-banner';
import { AppShell } from '@/components/app/shell';
import { homeFor, loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';
import { SAMAJ, formatPhone } from '@/lib/org';
import { daysToGo, daysToGoLabel, upcomingPrograms } from '@/lib/programs';

export const metadata: Metadata = {
  title: 'કાર્યક્રમ · ગુજરાતી ખત્રી સમાજ | Upcoming programs, Gujarati Khatri Samaj',
  description:
    'ગુજરાતી ખત્રી સમાજના આવનારા કાર્યક્રમ: તારીખ, સમય, સરનામું અને સંપર્ક. '
    + 'Upcoming programs of the Gujarati Khatri Samaj, with the date, time, place and contacts.',
  alternates: { canonical: '/karyakram' },
  robots: { index: true, follow: true },
};

/** The samaj's upcoming programs (lib/programs.ts), open to everyone. */
export default async function ProgramsPage() {
  const { context, lang, acting } = await loadPublicPage();
  const t = translator(lang);
  const programs = upcomingPrograms();
  const tones = ['rose', 'gold', 'green', 'blue', 'violet'];

  return (
    <AppShell lang={lang} context={context} acting={acting} member={context.access_state === 'approved'}>
      <section className="member-screen tone-violet">
        <div className="admin-detail-top">
          <Link className="round-button" href={homeFor(context)} aria-label={t('પાછા', 'Back')}>
            <ArrowLeft size={20} />
          </Link>
          <span>{t('કાર્યક્રમ', 'Programs')}</span>
        </div>
        <div className="samaj-grid-head">
          <h2>{t('સમાજના આવનારા કાર્યક્રમ', 'What the samaj has coming up')}</h2>
        </div>

        {programs.length === 0 && (
          <p className="samaj-dir-empty">
            <CalendarDays size={18} />
            {t('હાલ કોઈ કાર્યક્રમ નથી. નવો કાર્યક્રમ નક્કી થશે એટલે અહીં દેખાશે.', 'Nothing is planned just now. The next program will show here.')}
          </p>
        )}

        {programs.map((program) => {
          const title = t(program.title.gu, program.title.en);
          const time = t(program.time.gu, program.time.en);
          const address = t(program.address.gu, program.address.en);
          const left = daysToGoLabel(daysToGo(program));
          const day = new Intl.DateTimeFormat(lang === 'gu' ? 'gu-IN' : 'en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' })
            .format(new Date(program.start));
          const invite = `*${title}*\n${day}\n${time}\n${address}\n\n${SAMAJ.site}/karyakram`;
          return (
            <article key={program.id} className="program">
              <a className="program-poster" href={program.poster.src} target="_blank" rel="noopener noreferrer">
                <Image {...program.poster} sizes="(max-width: 480px) 100vw, 440px" priority alt={t(`${title}નું પોસ્ટર, મોટું જોવા દબાવો`, `${title} poster, tap to enlarge`)} />
              </a>
              <div className="program-body">
                <div className="program-head">
                  <ProgramDate lang={lang} start={program.start} />
                  <div>
                    <em>{t(left.gu, left.en)}</em>
                    <h3>{title}</h3>
                  </div>
                </div>
                <p><Clock size={18} />{time}</p>
                <p><MapPin size={18} />{address}</p>
                <ul className="program-tags">
                  {program.tags.map((tag) => <li key={tag.en}>{t(tag.gu, tag.en)}</li>)}
                </ul>
                <p className="program-about">{t(program.about.gu, program.about.en)}</p>
                <div className="job-actions">
                  <a className="job-call" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(program.mapQuery)}`} target="_blank" rel="noopener noreferrer">
                    <Navigation size={18} />{t('નકશો', 'Map')}
                  </a>
                  <a className="job-wa" href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noopener noreferrer">
                    <Share2 size={18} />{t('આમંત્રણ મોકલો', 'Invite')}
                  </a>
                </div>
                <h4>{t('સંપર્ક', 'Contacts')}</h4>
                <ul className="support-people">
                  {program.contacts.map((person, i) => {
                    const name = t(person.name.gu, person.name.en);
                    return (
                      <li key={person.phone} className={`tone-${tones[i % tones.length]}`}>
                        <span className="support-avatar" aria-hidden="true">{name.charAt(0)}</span>
                        <span className="support-who">
                          <b>{name}</b>
                          <small>{formatPhone(person.phone)}</small>
                        </span>
                        <a className="support-act wa" href={`https://wa.me/91${person.phone}`} target="_blank" rel="noopener noreferrer" aria-label={t(`${name}ને WhatsApp કરો`, `WhatsApp ${name}`)}>
                          <MessageCircle size={19} />
                        </a>
                        <a className="support-act call" href={`tel:+91${person.phone}`} aria-label={t(`${name}ને ફોન કરો`, `Call ${name}`)}>
                          <Phone size={19} />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </article>
          );
        })}
      </section>
    </AppShell>
  );
}

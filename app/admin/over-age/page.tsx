import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, CircleHelp, MessageCircle, Phone, Users } from 'lucide-react';

import { AppShell } from '@/components/app/shell';
import { OverAgeTools } from '@/components/app/over-age-tools';
import { listOverAge, type OverAgeRow } from '@/lib/data/admin';
import { isAdmin, loadAdminPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';
import { formatPhone } from '@/lib/org';

/**
 * The boys and girls past 32 who are still on the site (20261212000100). The
 * samaj moves them to its WhatsApp group: copy or download the list with the
 * families' numbers, then switch them off here.
 */
export default async function OverAgePage() {
  const { context, lang } = await loadAdminPage();
  if (!isAdmin(context)) redirect('/admin');
  const t = translator(lang);
  const rows = await listOverAge();

  const group = (title: string, list: OverAgeRow[]) => (
    <>
      <div className="admin-h2 with-count">
        <h2>{title}</h2>
        <span className="ok">{list.length}</span>
      </div>
      {list.length === 0 ? (
        <p className="samaj-dir-empty"><Users size={18} />{t('કોઈ નથી.', 'None.')}</p>
      ) : (
        <ul className="directory-review">
          {list.map((row) => (
            <li key={row.candidate_id}>
              <small className="directory-review-kind">
                {row.public_code} · {t(`${row.age} વર્ષ`, `${row.age} yrs`)}{row.city ? ` · ${row.city}` : ''}
              </small>
              <b>{row.full_name}</b>
              {(row.phones ?? []).map((phone) => (
                <span key={phone} className="over-age-phone">
                  <a href={`tel:+91${phone}`}><Phone size={15} />{formatPhone(phone)}</a>
                  <a href={`https://wa.me/91${phone}`} target="_blank" rel="noopener noreferrer" aria-label={t(`${formatPhone(phone)} પર WhatsApp`, `WhatsApp ${formatPhone(phone)}`)}>
                    <MessageCircle size={15} />WhatsApp
                  </a>
                </span>
              ))}
              {!row.switch_off && (
                <small className="directory-review-kind">
                  {t(
                    'આ પરિવાર નાની ઉંમરની પ્રોફાઇલ પણ ચલાવે છે, એટલે બટનથી બંધ નહીં થાય. જરૂર હોય તો યુઝર મેનેજમેન્ટમાંથી કરો.',
                    'This family also runs a younger profile, so the button leaves it on. Do it from User management if needed.',
                  )}
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <AppShell lang={lang} context={context} admin>
      <section className="admin-screen tone-gold">
        <div className="admin-detail-top">
          <Link className="round-button" href="/admin" aria-label={t('ડેશબોર્ડ પર પાછા', 'Back to dashboard')}>
            <ArrowLeft size={20} />
          </Link>
          <span>{t('૩૨ વર્ષથી ઉપર', 'Past 32')}</span>
        </div>
        <p className="admin-alert soft">
          <CircleHelp size={18} />
          {t(
            '૩૨મા જન્મદિવસ પછીના છોકરા-છોકરી, જે હજી સાઇટ પર છે. લિસ્ટ કૉપી કે ડાઉનલોડ કરીને નંબર સમાજના WhatsApp ગ્રુપમાં ઉમેરો, પછી બંધ કરો. બંધ થયેલી પ્રોફાઇલ શોધમાં દેખાતી નથી; પરિવાર પોતાનો બાયોડેટા જોઈ શકે છે, અને યુઝર મેનેજમેન્ટમાંથી ફરી ચાલુ થઈ શકે છે.',
            'Boys and girls past their 32nd birthday who are still on the site. Copy or download the list, add the numbers to the samaj’s WhatsApp group, then switch them off. A switched-off profile leaves Discover; the family can still open its own biodata, and User management can switch it back on.',
          )}
        </p>
        <OverAgeTools lang={lang} rows={rows} />
        {group(t('છોકરા', 'Boys'), rows.filter((row) => row.gender === 'male'))}
        {group(t('છોકરી', 'Girls'), rows.filter((row) => row.gender === 'female'))}
      </section>
    </AppShell>
  );
}

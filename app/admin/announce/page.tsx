import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, BellRing, Megaphone, Users } from 'lucide-react';

import { AnnounceForm } from '@/components/app/announce-form';
import { AppShell } from '@/components/app/shell';
import { getAnnouncements } from '@/lib/data/announcements';
import { loadAdminPage } from '@/lib/data/guards';
import { timeAgo, translator } from '@/lib/i18n';
import { VAPID_PUBLIC_KEY } from '@/lib/push';

/**
 * One message to every family (20261212000300): a meeting, an update, a
 * gathering. Superadmins only, the two or three people the samaj chose; the
 * RPC refuses anyone else.
 */
export default async function AnnouncePage() {
  const { context, lang } = await loadAdminPage();
  if (!context.roles.includes('superadmin')) redirect('/admin');
  const t = translator(lang);
  const page = await getAnnouncements();

  return (
    <AppShell lang={lang} context={context} admin>
      <section className="admin-screen tone-rose">
        <div className="admin-detail-top">
          <Link className="round-button" href="/admin" aria-label={t('ડેશબોર્ડ પર પાછા', 'Back to dashboard')}>
            <ArrowLeft size={20} />
          </Link>
          <span>{t('બધા પરિવારોને સંદેશ', 'Message every family')}</span>
        </div>

        <p className="admin-alert soft">
          <Users size={18} />
          {t(
            `${page.families} પરિવારોને મળશે, તેમાંથી ${page.phones} ફોન પર તરત સૂચના તરીકે. બંધ કરેલા પરિવારો (૩૨થી ઉપરના સહિત)ને નહીં.`,
            `${page.families} families get it, ${page.phones} of them at once as a phone alert. Families switched off (the over-32s too) do not.`,
          )}
        </p>
        {!VAPID_PUBLIC_KEY && (
          <p className="admin-alert">
            <BellRing size={18} />
            {t(
              'ફોન સૂચનાની ચાવી હજી સેટ નથી, એટલે સંદેશ ફક્ત ઍપમાં દેખાશે.',
              'The phone-alert keys are not set yet, so messages show in the app only.',
            )}
          </p>
        )}

        <AnnounceForm lang={lang} families={page.families} />

        <h2 className="admin-h2">{t('મોકલેલા સંદેશા', 'Messages sent')}</h2>
        {page.sent.length === 0 ? (
          <p className="samaj-dir-empty"><Megaphone size={18} />{t('હજી કોઈ સંદેશ મોકલ્યો નથી.', 'No message has been sent yet.')}</p>
        ) : (
          <ul className="directory-review">
            {page.sent.map((sent) => (
              <li key={sent.id}>
                <small className="directory-review-kind">
                  {timeAgo(sent.sent_at, lang)}{sent.sent_by ? ` · ${sent.sent_by}` : ''}
                </small>
                <span className="announcement-body">{sent.body}</span>
                <small className="directory-review-kind">
                  {t(
                    `${sent.recipients} પરિવાર · ${sent.phones ?? 0} ફોન · ${sent.read} એ વાંચ્યો`,
                    `${sent.recipients} families · ${sent.phones ?? 0} phones · read by ${sent.read}`,
                  )}
                </small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}

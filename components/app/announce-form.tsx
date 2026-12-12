'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, CircleHelp, Send } from 'lucide-react';

import { sendAnnouncementAction } from '@/app/actions/announcements';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';

const MAX = 1000;

/** Writes one message and sends it to every family, after a confirm naming how many. */
export function AnnounceForm({ lang, families }: { lang: Lang; families: number }) {
  const t = translator(lang);
  const router = useRouter();
  const [body, setBody] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = body.trim();
    if (!text) return setError(t('સંદેશ લખો.', 'Write the message.'));
    if (!window.confirm(t(
      `આ સંદેશ ${families} પરિવારોને જશે. પાછો ખેંચી શકાશે નહીં. મોકલવો છે?`,
      `This message goes to ${families} families and cannot be taken back. Send it?`,
    ))) return;
    setError(null);
    start(async () => {
      const sent = await sendAnnouncementAction(text);
      if (!sent.ok) {
        return setError(sent.code === 'conflict'
          ? t('એક મિનિટ પહેલાં જ સંદેશ ગયો છે. ફરી મોકલવો હોય તો થોડી વાર પછી.', 'A message went out less than a minute ago. Wait a moment before sending another.')
          : t('મોકલી શકાયો નહીં. ફરી પ્રયાસ કરો.', 'It could not be sent. Please try again.'));
      }
      setBody('');
      setResult(t(
        `${sent.data.recipients} પરિવારોને મોકલ્યો, તેમાંથી ${sent.data.phones} ફોન પર સૂચના તરીકે.`,
        `Sent to ${sent.data.recipients} families, ${sent.data.phones} of them as a phone alert.`,
      ));
      router.refresh();
    });
  };

  return (
    <form onSubmit={send} noValidate>
      <label className="auth-label" htmlFor="announcement-body">
        {t('સંદેશ', 'Message')} <small>· {body.trim().length}/{MAX}</small>
      </label>
      <textarea
        id="announcement-body"
        className="decide-text"
        rows={5}
        maxLength={MAX}
        value={body}
        onChange={(event) => { setBody(event.target.value); setError(null); setResult(null); }}
        placeholder={t(
          'દા.ત. રવિવાર, ૨૧ ડિસેમ્બરે સાંજે ૫ વાગે સમાજની વાડીમાં મીટિંગ છે. બધા પરિવારો જરૂર આવજો.',
          'e.g. Samaj meeting on Sunday, 21 December, 5 pm at the samaj hall. Every family please come.',
        )}
        aria-invalid={!!error}
        aria-describedby={error ? 'announcement-error' : undefined}
      />
      {error && <p className="auth-error" id="announcement-error" role="alert">{error}</p>}
      {result && <output className="member-alert"><Check size={19} /><span>{result}</span></output>}
      <p className="auth-hint">
        <CircleHelp size={15} />
        {t(
          'દરેક પરિવારના હોમ પર અને સૂચનાઓમાં દેખાશે; જે ફોને સૂચના ચાલુ કરી છે ત્યાં તરત આવશે.',
          'It shows on every family’s home and in their notifications, and arrives at once on phones that turned alerts on.',
        )}
      </p>
      <button type="submit" className="cta" disabled={pending}>
        <Send size={18} />
        {pending ? t('મોકલાય છે…', 'Sending…') : t(`${families} પરિવારોને મોકલો`, `Send to ${families} families`)}
      </button>
    </form>
  );
}

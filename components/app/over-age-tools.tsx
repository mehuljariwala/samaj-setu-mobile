'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Download, PowerOff } from 'lucide-react';

import { switchOffOverAgeAction } from '@/app/actions/admin';
import type { OverAgeRow } from '@/lib/data/admin';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { formatPhone } from '@/lib/org';

/**
 * The over-32 list as text for WhatsApp, as a spreadsheet, and the one button
 * that switches those families off (20261212000100).
 */
export function OverAgeTools({ lang, rows }: { lang: Lang; rows: OverAgeRow[] }) {
  const t = translator(lang);
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const boys = rows.filter((row) => row.gender === 'male');
  const girls = rows.filter((row) => row.gender === 'female');
  const toSwitchOff = rows.filter((row) => row.switch_off).length;

  const lines = (title: string, list: OverAgeRow[]) => [
    `${title} (${list.length})`,
    ...list.map((row, i) =>
      `${i + 1}. ${row.full_name} (${row.public_code}), ${t(`${row.age} વર્ષ`, `${row.age} yrs`)}`
      + `${row.city ? `, ${row.city}` : ''} — ${(row.phones ?? []).map(formatPhone).join(', ')}`),
  ];

  const copy = async () => {
    const text = [
      t('૩૨ વર્ષથી ઉપર', 'Past 32'),
      '',
      ...lines(t('છોકરા', 'Boys'), boys),
      '',
      ...lines(t('છોકરી', 'Girls'), girls),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setNote(t('લિસ્ટ કૉપી થયું. હવે WhatsAppમાં પેસ્ટ કરો.', 'List copied. Paste it into WhatsApp.'));
    } catch {
      setNote(t('કૉપી થઈ શક્યું નહીં. ડાઉનલોડ કરો.', 'Could not copy. Use download instead.'));
    }
  };

  const download = () => {
    const cell = (value: string | number | null) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [
      ['Gender', 'Name', 'Code', 'Age', 'Birth date', 'City', 'Phone'],
      ...rows.map((row) => [
        row.gender === 'male' ? 'Boy' : 'Girl', row.full_name, row.public_code, row.age,
        row.date_of_birth, row.city, (row.phones ?? []).join(' '),
      ]),
    ].map((r) => r.map(cell).join(',')).join('\r\n');
    // The byte-order mark makes Excel read the Gujarati names as Gujarati.
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'samaj-32-plus.csv' });
    link.click();
    URL.revokeObjectURL(url);
  };

  const switchOff = () => {
    if (!window.confirm(t(
      `${toSwitchOff} પ્રોફાઇલના પરિવારો બંધ થશે અને પ્રોફાઇલ શોધમાં દેખાશે નહીં. લિસ્ટ WhatsApp માટે કૉપી કે ડાઉનલોડ કરી લીધું છે?`,
      `The families of ${toSwitchOff} profile(s) will be switched off and leave Discover. Have you copied or downloaded the list for WhatsApp?`,
    ))) return;
    start(async () => {
      const result = await switchOffOverAgeAction();
      if (!result.ok) return setNote(t('થઈ શક્યું નહીં. ફરી પ્રયાસ કરો.', 'That did not work. Please try again.'));
      setNote(t(
        `${result.data.profiles} પ્રોફાઇલ, ${result.data.accounts} એકાઉન્ટ બંધ થયા.`,
        `${result.data.profiles} profile(s) and ${result.data.accounts} account(s) switched off.`,
      ));
      router.refresh();
    });
  };

  return (
    <>
      <div className="directory-review-actions">
        <button type="button" className="secondary" onClick={copy} disabled={rows.length === 0}>
          <Copy size={17} />{t('WhatsApp માટે કૉપી', 'Copy for WhatsApp')}
        </button>
        <button type="button" className="secondary" onClick={download} disabled={rows.length === 0}>
          <Download size={17} />{t('ડાઉનલોડ (Excel)', 'Download (Excel)')}
        </button>
      </div>
      {note && <output className="member-alert"><Check size={19} /><span>{note}</span></output>}
      <button type="button" className="cta over-age-off" onClick={switchOff} disabled={pending || toSwitchOff === 0}>
        <PowerOff size={18} />
        {t(`${toSwitchOff} પ્રોફાઇલ બંધ કરો`, `Switch off ${toSwitchOff} profile(s)`)}
      </button>
    </>
  );
}

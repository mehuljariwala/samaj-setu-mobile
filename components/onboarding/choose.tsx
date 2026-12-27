'use client';

import Link from 'next/link';
import { ArrowRight, ChevronRight, LogIn } from 'lucide-react';

import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { SAMAJ_SECTIONS } from '@/lib/samaj-sections';
import { Slogan } from './slogan';

/**
 * The opening screen: the samaj's slogan, its next program (`banner`, rendered
 * on the server), a tile for each thing the samaj offers and log in for
 * members. All but the marriage bureau work without logging in.
 * Client-side only because the slogan can be heard.
 */
export function Choose({ lang, banner }: { lang: Lang; banner: React.ReactNode }) {
  const t = translator(lang);

  return (
    <section className="member-screen choose-screen tone-rose">
      <Slogan t={t} />
      {banner}
      <h1>{t('આપને શું જોઈએ છે?', 'What would you like to do?')}</h1>
      <ul className="choose-grid">
        {SAMAJ_SECTIONS.map(({ href, tone, Icon, title, note }, i) => (
          <li key={href} style={{ '--i': i } as React.CSSProperties}>
            <Link className={`choose-tile tone-${tone}`} href={href}>
              <span className="choose-icon" aria-hidden="true"><Icon size={26} /></span>
              <b>{t(title.gu, title.en)}</b>
              <small>{t(note.gu, note.en)}</small>
              <ArrowRight size={18} className="choose-go" />
            </Link>
          </li>
        ))}
      </ul>
      <Link className="choose-login" href="/sign-in">
        <span aria-hidden="true"><LogIn size={20} /></span>
        <span>
          <b>{t('લૉગ ઇન કરો', 'Log in')}</b>
          <small>{t('પહેલેથી સભ્ય છો? તમારું એકાઉન્ટ ખોલો', 'Already a member? Open your account')}</small>
        </span>
        <ChevronRight size={19} />
      </Link>
    </section>
  );
}

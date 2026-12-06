'use client';

import Link from 'next/link';
import { ArrowRight, BookUser, HeartHandshake, LogIn } from 'lucide-react';

import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { Slogan } from './slogan';

/**
 * The opening screen: the samaj's slogan and two doors. જીવનસાથી is the
 * marriage bureau (its slides, registration and log in, /jivansathi); the
 * samaj directory is open to everyone without logging in (/samaj).
 * Client-side only because the slogan can be heard.
 */
export function Choose({ lang }: { lang: Lang }) {
  const t = translator(lang);
  const choices = [
    {
      href: '/jivansathi',
      tone: 'rose',
      Icon: HeartHandshake,
      title: t('જીવનસાથી', 'Life partner'),
      body: t('સમાજમાં જ જીવનસાથીની શોધ. નોંધણી કરો કે લૉગ ઇન કરો.', 'Find a life partner within the samaj. Register or log in.'),
    },
    {
      href: '/samaj',
      tone: 'gold',
      Icon: BookUser,
      title: t('સમાજ ડિરેક્ટરી', 'Samaj directory'),
      body: t('ડૉક્ટર, વકીલ, શિક્ષક અને બીજા સભ્યોના નંબર. લૉગ ઇનની જરૂર નથી.', 'Numbers of samaj doctors, lawyers, teachers and more. No login needed.'),
    },
  ];

  return (
    <section className="member-screen choose-screen tone-rose">
      <Slogan t={t} />
      <h1>{t('આપને શું જોઈએ છે?', 'What would you like to do?')}</h1>
      <ul className="choose-list">
        {choices.map(({ href, tone, Icon, title, body }) => (
          <li key={href}>
            <Link className={`choose-card tone-${tone}`} href={href}>
              <span className="choose-icon" aria-hidden="true"><Icon size={30} /></span>
              <span className="choose-text">
                <b>{title}</b>
                <small>{body}</small>
              </span>
              <ArrowRight size={22} className="choose-go" />
            </Link>
          </li>
        ))}
      </ul>
      <Link className="intro-login" href="/sign-in">
        <LogIn size={18} />
        <span>
          {t('પહેલેથી સભ્ય છો?', 'Already a member?')} <b>{t('લૉગ ઇન કરો', 'Log in')}</b>
        </span>
      </Link>
    </section>
  );
}

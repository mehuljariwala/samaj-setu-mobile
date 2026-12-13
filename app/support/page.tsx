import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft, BadgeIndianRupee, Camera, ChevronDown, ChevronRight, FileLock2, KeyRound, LockKeyhole,
  MessageCircle, Phone, PhoneCall, ShieldCheck,
} from 'lucide-react';

import { JsonLd } from '@/components/app/json-ld';
import { AppShell } from '@/components/app/shell';
import { SupportArt } from '@/components/onboarding/art';
import { homeFor, loadPublicPage } from '@/lib/data/guards';
import { translator } from '@/lib/i18n';
import { SAMAJ, TRUST, formatPhone } from '@/lib/org';

export const metadata: Metadata = {
  title: 'મદદ અને સંપર્ક · ગુજરાતી ખત્રી સમાજ | Gujarati Khatri Samaj contacts',
  description:
    `સંપર્ક તથા સહયોગી સભ્યો: ${TRUST.helpline.map((p) => p.name.gu).join(', ')}. `
    + `Contacts and supporting members: ${TRUST.helpline.map((p) => p.name.en).join(', ')}.`,
  alternates: { canonical: '/support' },
  robots: { index: true, follow: true },
};

/** The samaj and the people on this page, so a search for any of their names can find it. */
const ORGANIZATION = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SAMAJ.name.en,
  alternateName: [SAMAJ.name.gu, 'Khatri Samaj', 'ખત્રી સમાજ', 'Samaj Setu', 'સમાજ સેતુ'],
  url: SAMAJ.site,
  sponsor: { '@type': 'Organization', name: TRUST.name.en, alternateName: TRUST.name.gu },
  member: TRUST.helpline.map((p) => ({
    '@type': 'Person',
    name: p.name.en,
    alternateName: p.name.gu,
    ...(p.role ? { jobTitle: p.role.en } : {}),
  })),
};

/**
 * Reachable signed out, because spec §2 allows "essential policy and support
 * information" in every access state — including rejected and suspended.
 *
 * The screen leads with people, not policy: the volunteers who pick up the
 * phone come first, each with a call and a WhatsApp button, then the answers
 * families ask those volunteers most.
 */
export default async function SupportPage() {
  const { context, lang, acting } = await loadPublicPage();
  const t = translator(lang);
  const member = context.access_state === 'approved';

  // A little colour per volunteer, so a list of names is easy to scan.
  const tones = ['rose', 'gold', 'green', 'blue', 'violet'];

  const promises = [
    {
      Icon: FileLock2,
      title: t('પ્રમાણપત્ર ફક્ત એડમિન માટે', 'Certificates are for admins only'),
      body: t('લિવિંગ સર્ટિફિકેટ ફક્ત ચકાસણી એડમિન જોઈ શકે — તમે પણ નહીં.', 'Only verification admins can open your leaving certificate — not even you.'),
    },
    {
      Icon: Camera,
      title: t('ફોટા તમારી મંજૂરીથી', 'Photos need your permission'),
      body: t('તમે જેને મંજૂરી આપો તેને જ દેખાય. મંજૂરી ગમે ત્યારે પાછી ખેંચી શકાય.', 'Only people you approve see them, and you can withdraw that at any time.'),
    },
    {
      Icon: PhoneCall,
      title: t('નંબર પરસ્પર સંમતિથી', 'Numbers need mutual consent'),
      body: t('પરિચય સ્વીકારાયા પછી જ, અને તમારી પસંદગી હોય તો જ.', 'Only after an introduction is accepted, and only if you allow it.'),
    },
  ];

  // The questions volunteers are actually rung up about, answered once here.
  const questions = [
    {
      Icon: KeyRound,
      q: t('પાસવર્ડ બદલવો છે?', 'Want to change your password?'),
      a: t(
        'લૉગ ઇન કરો, પછી “પાસવર્ડ બદલો” ખોલો (નીચેનું બટન, અથવા પરિવાર પેજ પર). હાલનો પાસવર્ડ લખો અને નવો બે વાર. સ્વયંસેવકે WhatsApp પર પાસવર્ડ મોકલ્યો હોય તો પણ આ રીતે તમારો પોતાનો રાખો.',
        'Sign in, then open “Change password” (the button below, or on the Family page). Type your current password and the new one twice. If a volunteer sent you a password on WhatsApp, do this to set your own.',
      ),
      link: { href: '/account/password', label: t('પાસવર્ડ બદલો', 'Change password') },
    },
    {
      Icon: KeyRound,
      q: t('પાસવર્ડ ભૂલી ગયા છો?', 'Forgot your password?'),
      a: t(
        'તમારા નોંધાયેલા નંબરથી ઉપરના કોઈપણ સ્વયંસેવકને ફોન અથવા WhatsApp કરો. તેઓ નવો પાસવર્ડ સેટ કરીને તમને WhatsApp પર મોકલશે — પછી એનાથી લૉગ ઇન કરો.',
        'Call or WhatsApp any volunteer above from your registered number. They will set a new password and send it to you on WhatsApp — then sign in with it.',
      ),
    },
    {
      Icon: ShieldCheck,
      q: t('મંજૂરીમાં કેટલો સમય લાગે?', 'How long does approval take?'),
      a: t(
        'સામાન્ય રીતે 24 કલાકમાં. વધુ સમય લાગે તો એડમિનને આપોઆપ જાણ થાય છે — તમારે કંઈ કરવાનું નથી.',
        'Usually within 24 hours. If it takes longer an admin is alerted automatically — there is nothing you need to do.',
      ),
    },
    {
      Icon: Phone,
      q: t('OTP કેમ નથી આવતો?', 'Why is there no OTP?'),
      a: t(
        'OTP મોકલાતો નથી. સમાજના એડમિન તમારા લિવિંગ સર્ટિફિકેટ અને ઓળખપત્રથી ઓળખ ચકાસે છે.',
        'No OTP is sent. A samaj admin verifies you from your leaving certificate and photo ID instead.',
      ),
    },
    {
      Icon: LockKeyhole,
      q: t('મંજૂરી પાછી ખેંચું તો શું થાય?', 'What if I withdraw permission?'),
      a: t(
        'આગળની ઍક્સેસ તરત બંધ થાય છે. જે કોઈએ પહેલેથી જોઈ કે સાચવી લીધું હોય તે પાછું લઈ શકાતું નથી — સ્ક્રીનશૉટ રોકી શકાતા નથી.',
        'Future access stops at once. It cannot recall what someone has already seen or saved — screenshots cannot be prevented.',
      ),
    },
    {
      Icon: BadgeIndianRupee,
      q: t('કોઈ ચાર્જ છે?', 'Is there any charge?'),
      a: t(
        'ના. મુખ્ય સેવાઓ સમાજ માટે હંમેશાં નિઃશુલ્ક છે. કોઈ પૈસા માંગે તો તરત સ્વયંસેવકને જાણ કરો.',
        'No. The core service is, and stays, free for our community. If anyone asks you for money, tell a volunteer straight away.',
      ),
    },
  ];

  return (
    <AppShell lang={lang} context={context} acting={acting} member={member} help={false}>
      <JsonLd data={ORGANIZATION} />
      <section className="member-screen support-screen tone-rose">
        <div className="admin-detail-top">
          <Link className="round-button" href={homeFor(context)} aria-label={t('પાછા', 'Back')}>
            <ArrowLeft size={20} />
          </Link>
          <span>{t('મદદ અને ગોપનીયતા', 'Help & privacy')}</span>
        </div>

        <div className="review-stage support-stage">
          <SupportArt t={t} />
        </div>

        <div className="review-copy">
          <span className="review-badge">
            <i />
            {t('હંમેશાં નિઃશુલ્ક', 'Always free')}
          </span>
          <h1>{t('અમે મદદ માટે છીએ', 'We’re here to help')}</h1>
          <p>
            {t(
              'કંઈ પણ અટકે તો સમાજના કોઈપણ સ્વયંસેવકને ફોન કે WhatsApp કરો — ગુજરાતીમાં, નિરાંતે.',
              'Stuck on anything? Call or WhatsApp any samaj volunteer — in Gujarati, at your own pace.',
            )}
          </p>
        </div>

        {/* The samaj's own notice lists volunteers rather than one office line,
            so each is a row you can call from — the number is the whole point
            of the section, and on a phone reading it out to dial is absurd. */}
        <div className="admin-h2 with-count">
          <h2>{t('સંપર્ક તથા સહયોગી સભ્યો', 'Contacts and supporting members')}</h2>
          <span className="ok">{TRUST.helpline.length}</span>
        </div>
        <ul className="support-people">
          {TRUST.helpline.map((person, i) => {
            const name = t(person.name.gu, person.name.en);
            const otherName = t(person.name.en, person.name.gu);
            return (
              <li key={person.name.en} className={`tone-${tones[i % tones.length]}`} style={{ '--i': i } as React.CSSProperties}>
                <span className="support-avatar" aria-hidden="true">{name.charAt(0)}</span>
                <span className="support-who">
                  <b>{name}</b>
                  {person.role && <small>{t(person.role.gu, person.role.en)}</small>}
                  {/* The name in the other script too, so a search in either finds it. */}
                  <small lang={lang === 'gu' ? 'en' : 'gu'}>{otherName}</small>
                  {person.phone && <small>{formatPhone(person.phone)}</small>}
                </span>
                {person.phone && (
                  <>
                    <a
                      className="support-act wa"
                      href={`https://wa.me/91${person.phone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t(`${name}ને WhatsApp કરો`, `WhatsApp ${name}`)}
                    >
                      <MessageCircle size={19} />
                    </a>
                    <a className="support-act call" href={`tel:+91${person.phone}`} aria-label={t(`${name}ને ફોન કરો`, `Call ${name}`)}>
                      <Phone size={19} />
                    </a>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <h2 className="admin-h2">{t('અમારાં વચન', 'Our promises')}</h2>
        <ul className="support-promises">
          {promises.map(({ Icon, title, body }, i) => (
            <li key={title} style={{ '--i': i } as React.CSSProperties}>
              <span className="support-promise-icon"><Icon size={20} /></span>
              <span>
                <b>{title}</b>
                <small>{body}</small>
              </span>
            </li>
          ))}
        </ul>

        <h2 className="admin-h2">{t('વારંવાર પૂછાતા પ્રશ્નો', 'Common questions')}</h2>
        <div className="support-faq">
          {questions.map((item) => (
            <details key={item.q}>
              <summary>
                <span className="support-faq-icon"><item.Icon size={17} /></span>
                <b>{item.q}</b>
                <ChevronDown size={18} className="support-faq-chevron" />
              </summary>
              <p>{item.a}</p>
              {'link' in item && item.link && (
                <Link className="text-button bordered support-faq-link" href={item.link.href}>
                  {item.link.label}<ChevronRight size={17} />
                </Link>
              )}
            </details>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

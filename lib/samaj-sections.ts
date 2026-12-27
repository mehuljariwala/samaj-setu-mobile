import { BookUser, Briefcase, CalendarDays, HeartHandshake, Store } from 'lucide-react';

import type { Bilingual } from '@/lib/samaj-directory';

/**
 * What the samaj offers, in the order it is shown. The opening screen is a
 * tile for each; a member's home shows the ones without `tab`, which it
 * already has as its two tabs. A new category is one more entry here.
 */
export const SAMAJ_SECTIONS: {
  href: string;
  tone: 'rose' | 'gold' | 'green' | 'violet' | 'blue';
  Icon: typeof BookUser;
  title: Bilingual;
  note: Bilingual;
  tab?: true;
}[] = [
  {
    href: '/jivansathi',
    tone: 'rose',
    Icon: HeartHandshake,
    title: { gu: 'જીવનસાથી', en: 'Life partner' },
    note: { gu: 'સમાજમાં જ જીવનસાથીની શોધ', en: 'Find a match within the samaj' },
    tab: true,
  },
  {
    href: '/samaj',
    tone: 'gold',
    Icon: BookUser,
    title: { gu: 'સમાજ ડિરેક્ટરી', en: 'Samaj directory' },
    note: { gu: 'ડૉક્ટર, વકીલ, શિક્ષકના નંબર', en: 'Doctors, lawyers, teachers' },
    tab: true,
  },
  {
    href: '/naukri',
    tone: 'green',
    Icon: Briefcase,
    title: { gu: 'નોકરી', en: 'Jobs' },
    note: { gu: 'શોધો અથવા જાહેરાત મૂકો', en: 'Find one or post one' },
  },
  {
    href: '/karyakram',
    tone: 'violet',
    Icon: CalendarDays,
    title: { gu: 'કાર્યક્રમ', en: 'Programs' },
    note: { gu: 'સમાજના આવનારા કાર્યક્રમ', en: 'What the samaj has coming up' },
  },
  {
    href: '/catalog',
    tone: 'blue',
    Icon: Store,
    title: { gu: 'બિઝનેસ કેટલોગ', en: 'Business catalogs' },
    note: { gu: 'કેક, મહેંદી, સાડી... તમારા બિઝનેસના ફોટા અને ભાવ બધાને બતાવો', en: 'Cakes, mehndi, sarees... show everyone your photos and prices' },
  },
];

import type { Bilingual } from '@/lib/samaj-directory';

export type Program = {
  id: string;
  title: Bilingual;
  /** With India's offset, so the program ends at the same moment wherever this runs. */
  start: string;
  end: string;
  time: Bilingual;
  /** The area, for the banner; `address` is the whole of it. */
  area: Bilingual;
  address: Bilingual;
  /** What Google Maps is asked for. */
  mapQuery: string;
  about: Bilingual;
  tags: Bilingual[];
  poster: { src: string; width: number; height: number };
  /** By first name, as on the help page (the samaj asked, 2026-12-13). */
  contacts: { name: Bilingual; phone: string }[];
};

/**
 * The samaj's programs (/karyakram, and the next one on top of the opening
 * screen and home). One leaves by itself once it has ended.
 *
 * shortcut: a program is added here, with its poster in public/programs, and
 * goes live with a deploy; an admin form if they become frequent.
 */
export const PROGRAMS: Program[] = [
  {
    id: 'khatri-anand-melo-2027',
    title: { gu: 'ખત્રી આનંદ મેળો', en: 'Khatri Anand Melo (Funfair)' },
    start: '2027-01-10T19:00:00+05:30',
    end: '2027-01-10T23:00:00+05:30',
    time: { gu: 'સાંજે 7 થી 11', en: '7 to 11 pm' },
    area: { gu: 'ઉધના, સુરત', en: 'Udhna, Surat' },
    address: {
      gu: 'સાંઈ દર્શન સોસાયટીની C.O.P. માં, જીવન વિકાસ સ્કૂલની સામે, સોનલ રોડ, ઉધના, સુરત',
      en: 'Sai Darshan Society C.O.P., opposite Jivan Vikas School, Sonal Road, Udhna, Surat',
    },
    mapQuery: 'Jivan Vikas School, Sonal Road, Udhna, Surat',
    about: {
      gu: 'ખત્રી આનંદ મેળામાં વેજ / નોનવેજની નવી નવી વેરાયટીઓની ટેસ્ટ માણવા જરૂર પધારો.',
      en: 'Come and taste new veg and non-veg varieties at the Khatri Anand Melo.',
    },
    tags: [
      { gu: 'ફ્રી એન્ટ્રી', en: 'Free entry' },
      { gu: 'સર્વ જ્ઞાતિ સનાતન ધર્મ', en: 'All castes of Sanatan Dharma' },
      { gu: 'વેજ / નોનવેજ', en: 'Veg / non-veg' },
    ],
    poster: { src: '/programs/khatri-anand-melo-2027.jpg', width: 1080, height: 1339 },
    contacts: [
      { name: { gu: 'ઉમેશ', en: 'Umesh' }, phone: '9727735380' },
      { name: { gu: 'રિતેશ', en: 'Ritesh' }, phone: '9825035380' },
      { name: { gu: 'ડેનિશ', en: 'Denish' }, phone: '9712935380' },
      { name: { gu: 'જીમી', en: 'Jimmy' }, phone: '8866450001' },
    ],
  },
];

/** Programs that have not ended, the next one first. */
export function upcomingPrograms(now = new Date(), programs = PROGRAMS): Program[] {
  return programs
    .filter((program) => Date.parse(program.end) > now.getTime())
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

const DAY = 24 * 60 * 60 * 1000;
/** Which day it is in India, counted from 1970. */
const indiaDay = (time: number) => Math.floor((time + 5.5 * 60 * 60 * 1000) / DAY);

/** Days to go by India's calendar: 0 on the day itself, whatever the hour. */
export function daysToGo(program: Program, now = new Date()): number {
  return Math.max(0, indiaDay(Date.parse(program.start)) - indiaDay(now.getTime()));
}

export function daysToGoLabel(days: number): Bilingual {
  if (days === 0) return { gu: 'આજે જ', en: 'Today' };
  if (days === 1) return { gu: 'આવતી કાલે', en: 'Tomorrow' };
  return { gu: `${days} દિવસ બાકી`, en: `${days} days to go` };
}

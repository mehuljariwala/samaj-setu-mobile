/**
 * The groups of the samaj directory on home, and what each one asks for.
 * The people themselves are added by families and live in the database
 * (public.samaj_directory_entries, 20261103000100).
 */
export type Bilingual = { gu: string; en: string };

export const DIRECTORY_CATEGORY_IDS = ['teachers', 'business', 'doctors', 'lawyers', 'political', 'government'] as const;
export type DirectoryCategoryId = (typeof DIRECTORY_CATEGORY_IDS)[number];

export function isDirectoryCategory(value: unknown): value is DirectoryCategoryId {
  return (DIRECTORY_CATEGORY_IDS as readonly unknown[]).includes(value);
}

export type DirectoryCategory = {
  id: DirectoryCategoryId;
  /** Short enough for a tab. */
  tab: Bilingual;
  /** The full heading above the list. */
  title: Bilingual;
  /** What the second line of an entry holds, as the add form asks it. */
  roleLabel: Bilingual;
  rolePlaceholder: Bilingual;
};

export const SAMAJ_DIRECTORY: DirectoryCategory[] = [
  {
    id: 'teachers',
    tab: { gu: 'શિક્ષક', en: 'Teachers' },
    title: { gu: 'ખત્રી સમાજના શિક્ષક', en: 'Teachers of the Khatri samaj' },
    roleLabel: { gu: 'વિષય / શાળા', en: 'Subject / school' },
    rolePlaceholder: { gu: 'દા.ત. ગણિત, સરસ્વતી વિદ્યાલય, સુરત', en: 'e.g. Maths, Saraswati Vidyalaya, Surat' },
  },
  {
    id: 'business',
    tab: { gu: 'બિઝનેસમેન', en: 'Business' },
    title: { gu: 'ખત્રી સમાજના બિઝનેસમેન', en: 'Businesspeople of the Khatri samaj' },
    roleLabel: { gu: 'વ્યવસાય / ફર્મનું નામ', en: 'Business / firm' },
    rolePlaceholder: { gu: 'દા.ત. ખત્રી ટેક્સટાઇલ્સ, સુરત', en: 'e.g. Khatri Textiles, Surat' },
  },
  {
    id: 'doctors',
    tab: { gu: 'ડોક્ટર', en: 'Doctors' },
    title: { gu: 'ખત્રી સમાજના ડોક્ટર', en: 'Doctors of the Khatri samaj' },
    roleLabel: { gu: 'વિશેષતા / હૉસ્પિટલ', en: 'Speciality / hospital' },
    rolePlaceholder: { gu: 'દા.ત. બાળરોગ નિષ્ણાત, સુરત', en: 'e.g. Paediatrician, Surat' },
  },
  {
    id: 'lawyers',
    tab: { gu: 'વકીલ', en: 'Lawyers' },
    title: { gu: 'ખત્રી સમાજના વકીલ', en: 'Lawyers of the Khatri samaj' },
    roleLabel: { gu: 'પ્રૅક્ટિસ / કોર્ટ', en: 'Practice / court' },
    rolePlaceholder: { gu: 'દા.ત. ફોજદારી કેસ, સુરત કોર્ટ', en: 'e.g. Criminal law, Surat court' },
  },
  {
    id: 'political',
    tab: { gu: 'રાજકીય', en: 'Political' },
    title: {
      gu: 'ખત્રી સમાજના પોલિટિકલ પાર્ટીઓ સાથે જોડાયેલ વ્યક્તિઓ',
      en: 'Khatri samaj members in political parties',
    },
    roleLabel: { gu: 'પાર્ટી અને હોદ્દો', en: 'Party and post' },
    rolePlaceholder: { gu: 'દા.ત. કોર્પોરેટર, વોર્ડ નં. ૧૨', en: 'e.g. Corporator, ward 12' },
  },
  {
    id: 'government',
    tab: { gu: 'સરકારી કચેરી', en: 'Government' },
    title: { gu: 'સરકારી કચેરીઓમાં કામ કરતા વ્યક્તિઓ', en: 'People working in government offices' },
    roleLabel: { gu: 'કચેરી અને હોદ્દો', en: 'Office and post' },
    rolePlaceholder: { gu: 'દા.ત. ક્લાર્ક, મામલતદાર કચેરી', en: 'e.g. Clerk, Mamlatdar office' },
  },
];

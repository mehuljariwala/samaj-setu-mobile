/**
 * The groups of the samaj directory, and what each one asks for. The people
 * themselves are added by anyone, approved by an admin, and live in the
 * database (public.samaj_directory_entries; app.is_directory_category lists
 * the same ids, 20261206000200).
 *
 * The order is the order of the grid on the opening screen.
 */
export type Bilingual = { gu: string; en: string };

export const DIRECTORY_CATEGORY_IDS = [
  'committee', 'doctors', 'lawyers', 'teachers', 'accountants', 'engineers',
  'textile', 'zari', 'brokers', 'chemical', 'home_business',
  'business', 'political', 'government', 'other',
] as const;
export type DirectoryCategoryId = (typeof DIRECTORY_CATEGORY_IDS)[number];

export function isDirectoryCategory(value: unknown): value is DirectoryCategoryId {
  return (DIRECTORY_CATEGORY_IDS as readonly unknown[]).includes(value);
}

export type DirectoryCategory = {
  id: DirectoryCategoryId;
  /** On the group's tile and above its list. */
  label: Bilingual;
  /** What the second line of an entry holds, as the add form asks it. */
  roleLabel: Bilingual;
  rolePlaceholder: Bilingual;
};

const FIRM = { gu: 'ફર્મ / કામ', en: 'Firm / work' };

export const SAMAJ_DIRECTORY: DirectoryCategory[] = [
  {
    id: 'committee',
    label: { gu: 'સમાજના પ્રમુખ / કમિટી મેમ્બર', en: 'Samaj president / committee' },
    roleLabel: { gu: 'હોદ્દો / સંસ્થા', en: 'Post / organisation' },
    rolePlaceholder: { gu: 'દા.ત. પ્રમુખ, ખત્રી સમાજ, સુરત', en: 'e.g. President, Khatri Samaj, Surat' },
  },
  {
    id: 'doctors',
    label: { gu: 'ડૉક્ટર', en: 'Doctors' },
    roleLabel: { gu: 'વિશેષતા / હૉસ્પિટલ', en: 'Speciality / hospital' },
    rolePlaceholder: { gu: 'દા.ત. બાળરોગ નિષ્ણાત, સુરત', en: 'e.g. Paediatrician, Surat' },
  },
  {
    id: 'lawyers',
    label: { gu: 'વકીલ', en: 'Lawyers' },
    roleLabel: { gu: 'પ્રૅક્ટિસ / કોર્ટ', en: 'Practice / court' },
    rolePlaceholder: { gu: 'દા.ત. ફોજદારી કેસ, સુરત કોર્ટ', en: 'e.g. Criminal law, Surat court' },
  },
  {
    id: 'teachers',
    label: { gu: 'શિક્ષક', en: 'Teachers' },
    roleLabel: { gu: 'વિષય / શાળા', en: 'Subject / school' },
    rolePlaceholder: { gu: 'દા.ત. ગણિત, સરસ્વતી વિદ્યાલય, સુરત', en: 'e.g. Maths, Saraswati Vidyalaya, Surat' },
  },
  {
    id: 'accountants',
    label: { gu: 'સીએ / એકાઉન્ટન્ટ', en: 'CA / accountants' },
    roleLabel: FIRM,
    rolePlaceholder: { gu: 'દા.ત. જીએસટી, ઇન્કમ ટેક્સ', en: 'e.g. GST, income tax' },
  },
  {
    id: 'engineers',
    label: { gu: 'એન્જિનિયર / આર્કિટેક્ટ', en: 'Engineers / architects' },
    roleLabel: { gu: 'ક્ષેત્ર / કંપની', en: 'Field / company' },
    rolePlaceholder: { gu: 'દા.ત. સિવિલ એન્જિનિયર', en: 'e.g. Civil engineer' },
  },
  {
    id: 'textile',
    label: { gu: 'કાપડ ઉદ્યોગ / વિવર્સ', en: 'Textiles / weavers' },
    roleLabel: { gu: 'ફર્મ / માર્કેટ', en: 'Firm / market' },
    rolePlaceholder: { gu: 'દા.ત. સાડી, રિંગ રોડ માર્કેટ', en: 'e.g. Sarees, Ring Road market' },
  },
  {
    id: 'zari',
    label: { gu: 'જરી / લેસ / ઝાલર ઉદ્યોગ', en: 'Zari / lace / borders' },
    roleLabel: FIRM,
    rolePlaceholder: { gu: 'દા.ત. જરી ઉત્પાદન', en: 'e.g. Zari maker' },
  },
  {
    id: 'brokers',
    label: { gu: 'બ્રોકર', en: 'Brokers' },
    roleLabel: { gu: 'શેનું કામ / વિસ્તાર', en: 'What and where' },
    rolePlaceholder: { gu: 'દા.ત. મકાન-જમીન, અડાજણ', en: 'e.g. Property, Adajan' },
  },
  {
    id: 'chemical',
    label: { gu: 'કેમિકલ', en: 'Chemicals' },
    roleLabel: FIRM,
    rolePlaceholder: { gu: 'દા.ત. ડાઇંગ કેમિકલ, સચિન GIDC', en: 'e.g. Dyeing chemicals, Sachin GIDC' },
  },
  {
    id: 'home_business',
    label: { gu: 'ગૃહિણી / દીકરીઓનો બિઝનેસ', en: 'Home businesses of women' },
    roleLabel: { gu: 'શેનું કામ', en: 'What they make or do' },
    rolePlaceholder: { gu: 'દા.ત. ટિફિન, મહેંદી, બ્યુટી પાર્લર', en: 'e.g. Tiffin, mehndi, beauty parlour' },
  },
  {
    id: 'business',
    label: { gu: 'બિઝનેસમેન', en: 'Business' },
    roleLabel: { gu: 'વ્યવસાય / ફર્મનું નામ', en: 'Business / firm' },
    rolePlaceholder: { gu: 'દા.ત. ખત્રી ટેક્સટાઇલ્સ, સુરત', en: 'e.g. Khatri Textiles, Surat' },
  },
  {
    id: 'political',
    label: { gu: 'રાજકીય પાર્ટી', en: 'Political parties' },
    roleLabel: { gu: 'પાર્ટી અને હોદ્દો', en: 'Party and post' },
    rolePlaceholder: { gu: 'દા.ત. કોર્પોરેટર, વોર્ડ નં. ૧૨', en: 'e.g. Corporator, ward 12' },
  },
  {
    id: 'government',
    label: { gu: 'સરકારી કચેરી', en: 'Government offices' },
    roleLabel: { gu: 'કચેરી અને હોદ્દો', en: 'Office and post' },
    rolePlaceholder: { gu: 'દા.ત. ક્લાર્ક, મામલતદાર કચેરી', en: 'e.g. Clerk, Mamlatdar office' },
  },
  {
    id: 'other',
    label: { gu: 'અન્ય સેવા', en: 'Other services' },
    roleLabel: { gu: 'શેનું કામ / ક્યાં', en: 'Work / where' },
    rolePlaceholder: { gu: 'દા.ત. ઇલેક્ટ્રિશિયન, વરાછા', en: 'e.g. Electrician, Varachha' },
  },
];

export type DirectoryCounts = Partial<Record<DirectoryCategoryId, number>>;

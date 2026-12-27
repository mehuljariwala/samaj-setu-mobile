/**
 * The charitable trust that supports Samaj Setu.
 *
 * Its credit line closes every screen and its postal address is printed on the
 * support screen, so the details live here rather than being retyped into each
 * place that shows them — a registration number printed two different ways is
 * worse than not printing it at all.
 *
 * Any field left empty is simply left out of the screens that use it.
 */
type TrustDetails = {
  name: { gu: string; en: string };
  /** Public charity registration number, printed under the credit line. */
  registrationNumber: { gu: string; en: string };
  /** Postal address. Line breaks are preserved as written. */
  address: { gu: string; en: string };
  /** Landline or mobile, digits only, without the +91. */
  phone: string;
  email: string;
  /**
   * The samaj volunteers who take calls, in the order the community's own
   * notice prints them, by first name only (the samaj asked, 2026-12-13).
   * Ten digits, no +91 — `formatPhone` adds it; someone without a number is
   * listed without the call and WhatsApp buttons.
   * `role` is printed under the name when the notice gives one.
   */
  helpline: { name: { gu: string; en: string }; phone?: string; role?: { gu: string; en: string } }[];
  /**
   * Where a family can give to the trust (/donate), as on the bank's own UPI
   * card and cheque book. The QR is that card's, cropped, in
   * public/donate/chandan-trust-upi-qr.png; it reads the same UPI ID.
   */
  donation: {
    upiId: string;
    accountName: string;
    bank: { gu: string; en: string };
    branch: { gu: string; en: string };
    accountNumber: string;
    ifsc: string;
  };
};

export const TRUST: TrustDetails = {
  name: { gu: 'ચંદન ચેરીટેબલ ટ્રસ્ટ', en: 'Chandan Charitable Trust' },
  registrationNumber: { gu: 'ઈ/૧૦૪૨૫/સુરત', en: 'E/10425/Surat' },
  address: { gu: '', en: '' },
  phone: '',
  email: '',
  helpline: [
    { name: { gu: 'મેહુલભાઈ', en: 'Mehulbhai' }, role: { gu: 'સોફ્ટવેર ડેવલપર', en: 'Software developer' } },
    { name: { gu: 'ઉમેશભાઈ', en: 'Umeshbhai' }, phone: '9727735380' },
    { name: { gu: 'હિરેન', en: 'Hiren' }, phone: '8460261781' },
    { name: { gu: 'રિતેશ', en: 'Ritesh' }, phone: '9825035380' },
    { name: { gu: 'સંદીપ', en: 'Sandeep' }, phone: '7567703113' },
    { name: { gu: 'ભારતીબેન', en: 'Bhartiben' }, phone: '9825905532' },
    { name: { gu: 'નયનાબેન', en: 'Nayanaben' }, phone: '9825566172' },
    { name: { gu: 'ધર્મિષ્ઠાબેન', en: 'Dharmishthaben' }, phone: '9879045767' },
    { name: { gu: 'હીનાબેન', en: 'Hinaben' }, phone: '9586187013' },
    { name: { gu: 'કીર્તિબેન', en: 'Kirtiben' }, phone: '9408626436' },
    {
      name: { gu: 'મુકેશ', en: 'Mukesh' },
      phone: '9909599945',
      role: { gu: 'ટ્રસ્ટી, ચંદન ચેરીટેબલ ટ્રસ્ટ (સહયોગી સંસ્થા)', en: 'Trustee, Chandan Charitable Trust (supporting organisation)' },
    },
  ],
  donation: {
    upiId: '20261013000210-qrp@cbin',
    accountName: 'CHANDAN CHARITABLE TRUST',
    bank: { gu: 'સેન્ટ્રલ બેંક ઑફ ઇન્ડિયા', en: 'Central Bank of India' },
    branch: { gu: 'રુસ્તમપુરા, સુરત, ગુજરાત 395002', en: 'Rustompura, Surat, Gujarat 395002' },
    accountNumber: '4149357963',
    ifsc: 'CBIN0280513',
  },
};

/**
 * The samaj the app serves. Its name sits under the app's own in the header,
 * and its slogan opens the app and can be heard on the welcome screen.
 *
 * The slogan is the samaj's own wording, so like the rules it is shown in
 * Gujarati in both languages.
 */
export const SAMAJ = {
  name: { gu: 'ગુજરાતી ખત્રી સમાજ', en: 'Gujarati Khatri Samaj' },
  /** The live address, for Google (sitemap, canonical links) and phone alerts. */
  site: 'https://www.gujaratikhatrisamaj.com',
  /** The WhatsApp group for boys and girls past the age limit (JOIN_AGE). */
  overAgeGroup: 'https://chat.whatsapp.com/LEVLF0ozeUdGofqiOAuJaE',
  slogan: ['એક ખત્રી એક સમાજ', 'ગુજરાતી ખત્રી એક સમાજ'],
  /** The same words in Devanagari, for a phone with a Hindi voice but no Gujarati one. */
  sloganDevanagari: ['एक खत्री एक समाज', 'गुजराती खत्री एक समाज'],
} as const;

/** `9909599945` → `+91 99095 99945`, the way an Indian mobile is read aloud. */
export function formatPhone(phone: string): string {
  return phone.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : `+91 ${phone}`;
}

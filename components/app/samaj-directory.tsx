'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, Briefcase, Building2, Calculator, Camera, Car, Check, CircleHelp, FlaskConical, GraduationCap, HardHat,
  Heart, Landmark, MessageCircle, Phone, PiggyBank, Plane, Plus, Scale, Shirt, Sparkles, Stethoscope, Trash2, Users,
  Vote, Wrench, X, Zap,
} from 'lucide-react';

import { addDirectoryEntryAction, listDirectoryAction, removeDirectoryEntryAction } from '@/app/actions/directory';
import type { DirectoryEntry } from '@/lib/data/directory';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { formatPhone } from '@/lib/org';
import { isValidLocalPhone } from '@/lib/phone';
import { SAMAJ_DIRECTORY, isDirectoryCategory } from '@/lib/samaj-directory';
import type { Bilingual, DirectoryCategoryId, DirectoryCounts } from '@/lib/samaj-directory';

const ICONS: Record<DirectoryCategoryId, typeof Briefcase> = {
  committee: Users,
  doctors: Stethoscope,
  lawyers: Scale,
  teachers: GraduationCap,
  accountants: Calculator,
  finance: PiggyBank,
  engineers: HardHat,
  electrical: Zap,
  textile: Shirt,
  zari: Sparkles,
  brokers: Landmark,
  chemical: FlaskConical,
  home_business: Heart,
  business: Briefcase,
  media: Camera,
  travel: Plane,
  vehicles: Car,
  political: Vote,
  government: Building2,
  other: Wrench,
};

type Field = 'category' | 'name' | 'role' | 'phone' | 'address';

/**
 * The samaj directory: a tile per kind of work with how many people it lists,
 * the people of a kind when its tile is tapped (each with a call and a
 * WhatsApp button), and a form anyone can use to add someone. What is added
 * waits for an admin (20261206000200), so the form says so rather than
 * showing the name.
 *
 * The open kind is in the address (?k=doctors), so the phone's back button
 * returns to the tiles and one kind's list can be shared on its own.
 *
 * At /samaj it stands alone, with `backHref` for the way out. On home it sits
 * beside the marriage bureau (the rest of home, passed in as children) under
 * two tabs.
 */
export function SamajDirectory({ lang, counts, backHref, initial, children }: {
  lang: Lang;
  counts: DirectoryCounts;
  backHref?: string;
  /** Lists the server already read (a shared /samaj?k= link), so they arrive in the page itself. */
  initial?: Partial<Record<DirectoryCategoryId, DirectoryEntry[]>>;
  children?: React.ReactNode;
}) {
  const t = translator(lang);
  const opened = useSearchParams().has('k');
  const [tab, setTab] = useState<'bureau' | 'directory'>(opened ? 'directory' : 'bureau');
  const directory = <Directory lang={lang} counts={counts} backHref={backHref} initial={initial} />;
  if (!children) return directory;

  return (
    <div className="samaj-dir">
      <div className="member-chips" role="tablist" aria-label={t('શું જોવું છે', 'What to show')}>
        {([
          ['bureau', Heart, t('મેરેજ બ્યુરો', 'Marriage bureau')],
          ['directory', Users, t('સમાજ ડિરેક્ટરી', 'Samaj directory')],
        ] as const).map(([key, Icon, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`samaj-dir-tab-${key}`}
            aria-selected={tab === key}
            aria-controls="samaj-dir-panel"
            className={`chip${tab === key ? ' on' : ''}`}
            onClick={() => setTab(key)}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      <div className="samaj-dir-bureau" role="tabpanel" id="samaj-dir-panel" aria-labelledby={`samaj-dir-tab-${tab}`}>
        {tab === 'bureau' ? children : directory}
      </div>
    </div>
  );
}

function Directory({ lang, counts, backHref, initial = {} }: {
  lang: Lang;
  counts: DirectoryCounts;
  backHref?: string;
  initial?: Partial<Record<DirectoryCategoryId, DirectoryEntry[]>>;
}) {
  const t = translator(lang);
  const say = (text: Bilingual) => t(text.gu, text.en);
  const router = useRouter();
  const pathname = usePathname();
  const k = useSearchParams().get('k');
  const open = isDirectoryCategory(k) ? k : null;
  /** Lists this page put on the browser's history, so its back arrow can take them off again. */
  const pushed = useRef(0);
  /** Kinds already asked for, so a list is read once however often it is opened. */
  const asked = useRef(new Set(Object.keys(initial) as DirectoryCategoryId[]));
  // Each kind is read the first time it is opened, then kept for the visit.
  const [lists, setLists] = useState(initial);
  const [loadFailed, setLoadFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ category: '', name: '', role: '', phone: '', address: '', website: '' });
  const [error, setError] = useState<{ field?: Field; message: string } | null>(null);
  const [sent, setSent] = useState('');
  const [pending, start] = useTransition();

  const category = SAMAJ_DIRECTORY.find((c) => c.id === open);
  const formCategory = SAMAJ_DIRECTORY.find((c) => c.id === form.category);
  const people = open ? lists[open] : undefined;

  // Opened by a tap, the phone's back or forward button, or a shared link.
  useEffect(() => {
    if (!open || asked.current.has(open)) return;
    asked.current.add(open);
    start(async () => {
      const result = await listDirectoryAction(open);
      if (result.ok) return setLists((all) => ({ ...all, [open]: result.data }));
      asked.current.delete(open);
      setLoadFailed(true);
    });
  }, [open, start]);

  const show = (id: DirectoryCategoryId | null) => {
    setLoadFailed(false);
    setSent('');
    if (id) {
      pushed.current += 1;
      window.history.pushState(null, '', `?k=${id}`);
    } else if (pushed.current > 0) {
      pushed.current -= 1;
      window.history.back();
    } else {
      window.history.replaceState(null, '', pathname);
    }
    // The list replaces the tiles, so bring its heading into view.
    document.getElementById('samaj-directory')?.scrollIntoView({ block: 'start' });
  };

  const openForm = () => {
    setForm((f) => ({ ...f, category: open ?? f.category }));
    setSent('');
    setAdding(true);
  };

  const closeForm = () => {
    setAdding(false);
    setForm({ category: '', name: '', role: '', phone: '', address: '', website: '' });
    setError(null);
  };

  const set = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [field]: event.target.value }));
    setError(null);
  };

  const submit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fail = (field: Field, message: string) => setError({ field, message });
    if (!formCategory) return fail('category', t('કયું કામ છે તે પસંદ કરો.', 'Choose the kind of work.'));
    if (form.name.trim().length < 2) return fail('name', t('નામ લખો.', 'Enter the name.'));
    if (form.role.trim().length < 2) return fail('role', t(`${formCategory.roleLabel.gu} લખો.`, `Enter the ${formCategory.roleLabel.en.toLowerCase()}.`));
    if (!isValidLocalPhone(form.phone)) return fail('phone', t('દસ અંકનો મોબાઇલ નંબર લખો.', 'Enter a ten-digit mobile number.'));
    setError(null);
    start(async () => {
      const result = await addDirectoryEntryAction(form);
      if (result.ok) {
        const id = formCategory.id;
        closeForm();
        if (result.data.live) {
          setSent(t('ઉમેરાઈ ગયું.', 'Added.'));
          const fresh = await listDirectoryAction(id);
          if (fresh.ok) setLists((all) => ({ ...all, [id]: fresh.data }));
          router.refresh();
        } else {
          setSent(t(
            'આભાર! એડમિન વિગત ચકાસીને થોડા સમયમાં યાદીમાં ઉમેરશે.',
            'Thank you! An admin will check the details and add it to the list soon.',
          ));
        }
        return;
      }
      const field = result.detail[0];
      setError({
        field: (['name', 'role', 'phone', 'address', 'category'] as const).find((f) => f === field),
        message: result.code === 'conflict'
          ? t('આ નામ કે નંબર આ યાદીમાં પહેલેથી છે.', 'This name or number is already on this list.')
          : field === 'phone'
            ? t('દસ અંકનો મોબાઇલ નંબર લખો.', 'Enter a ten-digit mobile number.')
            : field === 'limit'
              ? t('એક પરિવાર વધુમાં વધુ ૫૦ નામ ઉમેરી શકે.', 'A family can add at most 50 names.')
              : field === 'busy'
                ? t('હાલ ઘણાં નામ ચકાસણી માટે બાકી છે. થોડા દિવસ પછી ફરી પ્રયાસ કરો.', 'Many names are waiting to be checked. Please try again in a few days.')
                : t('ઉમેરી શકાયું નહીં. ફરી પ્રયાસ કરો.', 'Could not add. Please try again.'),
      });
    });
  };

  const remove = (entry: DirectoryEntry) => {
    if (!open || !window.confirm(t(`${entry.name}ને યાદીમાંથી કાઢી નાખવું છે?`, `Remove ${entry.name} from the list?`))) return;
    const id = open;
    start(async () => {
      const result = await removeDirectoryEntryAction(entry.id);
      if (!result.ok) return window.alert(t('કાઢી શકાયું નહીં. ફરી પ્રયાસ કરો.', 'Could not remove. Please try again.'));
      setLists((all) => ({ ...all, [id]: all[id]?.filter((e) => e.id !== entry.id) }));
      router.refresh();
    });
  };

  const invalid = (field: Field) => (error?.field === field ? ' invalid' : '');

  return (
    <div className="samaj-public" id="samaj-directory">
      {category ? (
        <div className="samaj-list-head">
          <button type="button" className="round-button" aria-label={t('બધાં કામ', 'All kinds of work')} onClick={() => show(null)}>
            <ArrowLeft size={20} />
          </button>
          <h2>{say(category.label)}</h2>
        </div>
      ) : (
        <>
        {backHref && (
          <div className="admin-detail-top">
            <Link className="round-button" href={backHref} aria-label={t('પાછા', 'Back')}>
              <ArrowLeft size={20} />
            </Link>
            <span>{t('સમાજ ડિરેક્ટરી', 'Samaj directory')}</span>
          </div>
        )}
        <div className="samaj-grid-head">
          <h2>{t('કયા કામવાળા જોઈએ છે?', 'Who are you looking for?')}</h2>
          <p>{t('કામ પર દબાવો. એ કામ કરતા સમાજના સભ્યોની યાદી ખૂલશે.', 'Tap a kind of work to see the samaj members who do it.')}</p>
        </div>
        </>
      )}

      {sent && <output className="samaj-sent"><Check size={18} strokeWidth={2.6} />{sent}</output>}

      {!category ? (
        <ul className="samaj-grid">
          {SAMAJ_DIRECTORY.map((c) => {
            const Icon = ICONS[c.id];
            const count = counts[c.id] ?? 0;
            return (
              <li key={c.id}>
                <button type="button" onClick={() => show(c.id)}>
                  <span className="samaj-grid-icon" aria-hidden="true"><Icon size={22} /></span>
                  <b>{say(c.label)}</b>
                  <small>{count ? t(`${count} નામ`, `${count} ${count === 1 ? 'name' : 'names'}`) : t('હજી કોઈ નથી', 'None yet')}</small>
                </button>
              </li>
            );
          })}
        </ul>
      ) : loadFailed ? (
        <p className="samaj-dir-empty"><CircleHelp size={18} />{t('યાદી ખૂલી શકી નહીં. ફરી પ્રયાસ કરો.', 'The list could not be opened. Please try again.')}</p>
      ) : !people ? (
        <p className="samaj-dir-empty" aria-busy="true">{t('યાદી ખૂલી રહી છે…', 'Opening the list…')}</p>
      ) : people.length === 0 ? (
        <p className="samaj-dir-empty"><Users size={18} />{t('હજી કોઈ નામ નથી. પહેલું નામ તમે ઉમેરો.', 'No names yet. Be the first to add one.')}</p>
      ) : (
        <ul className="support-people samaj-people">
          {people.map((person, i) => (
            <li key={person.id} className={`tone-${['rose', 'gold', 'green', 'blue', 'violet'][i % 5]}`}>
              <span className="support-avatar" aria-hidden="true">{person.name.trim().charAt(0)}</span>
              <span className="support-who">
                <b>{person.name}</b>
                <small>{person.role}</small>
                {person.address && <small>{person.address}</small>}
                {person.phone && <small>{formatPhone(person.phone)}</small>}
              </span>
              {person.phone && (
                <>
                  <a
                    className="support-act wa"
                    href={`https://wa.me/91${person.phone}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t(`${person.name}ને WhatsApp કરો`, `WhatsApp ${person.name}`)}
                  >
                    <MessageCircle size={19} />
                  </a>
                  <a className="support-act call" href={`tel:+91${person.phone}`} aria-label={t(`${person.name}ને ફોન કરો`, `Call ${person.name}`)}>
                    <Phone size={19} />
                  </a>
                </>
              )}
              {person.removable && (
                <button
                  type="button"
                  className="samaj-dir-remove"
                  aria-label={t(`${person.name}ને કાઢો`, `Remove ${person.name}`)}
                  disabled={pending}
                  onClick={() => remove(person)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <form className="samaj-dir-form" noValidate onSubmit={submit}>
          <div className="samaj-dir-form-head">
            <b>{t('નવું નામ ઉમેરો', 'Add a name')}</b>
            <button type="button" className="samaj-dir-remove" aria-label={t('બંધ કરો', 'Close')} onClick={closeForm}>
              <X size={18} />
            </button>
          </div>
          <p className="samaj-dir-note">
            {t('લૉગ ઇનની જરૂર નથી. એડમિન ચકાસે પછી નામ યાદીમાં દેખાશે.', 'No login needed. The name shows once an admin has checked it.')}
          </p>
          <div className="auth-field">
            <label className="auth-label" htmlFor="samaj-dir-category">{t('કામ', 'Kind of work')}</label>
            <div className={`auth-input select${invalid('category')}`}>
              <select id="samaj-dir-category" value={form.category} onChange={set('category')}>
                <option value="" disabled>{t('પસંદ કરો', 'Choose')}</option>
                {SAMAJ_DIRECTORY.map((c) => <option key={c.id} value={c.id}>{say(c.label)}</option>)}
              </select>
            </div>
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="samaj-dir-name">{t('નામ', 'Name')}</label>
            <div className={`auth-input${invalid('name')}`}>
              <input id="samaj-dir-name" value={form.name} maxLength={80} autoComplete="off" placeholder={t('પૂરું નામ', 'Full name')} onChange={set('name')} />
            </div>
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="samaj-dir-role">{formCategory ? say(formCategory.roleLabel) : t('શું કામ કરે છે', 'What they do')}</label>
            <div className={`auth-input${invalid('role')}`}>
              <input
                id="samaj-dir-role"
                value={form.role}
                maxLength={120}
                autoComplete="off"
                placeholder={formCategory ? say(formCategory.rolePlaceholder) : ''}
                onChange={set('role')}
              />
            </div>
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="samaj-dir-phone">{t('મોબાઇલ નંબર', 'Mobile number')}</label>
            <div className={`auth-phone${invalid('phone')}`}>
              <span>+91</span>
              <input
                id="samaj-dir-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="off"
                maxLength={14}
                placeholder="98765 43210"
                value={form.phone}
                onChange={set('phone')}
              />
            </div>
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="samaj-dir-address">
              {t('સરનામું', 'Address')} <span className="muted">{t('(ન લખો તો ચાલે)', '(optional)')}</span>
            </label>
            <div className={`auth-input${invalid('address')}`}>
              <input
                id="samaj-dir-address"
                value={form.address}
                maxLength={200}
                autoComplete="off"
                placeholder={t('દુકાન / દવાખાનું / ઓફિસ, વિસ્તાર', 'Shop / clinic / office, area')}
                onChange={set('address')}
              />
            </div>
          </div>
          {/* Hidden from people; a bot that fills every box fills this one too. */}
          <input className="samaj-dir-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} />
          {error && <p role="alert" className="auth-error"><CircleHelp size={18} /><span>{error.message}</span></p>}
          <button type="submit" className="cta" disabled={pending}>
            {pending ? t('મોકલાઈ રહ્યું છે…', 'Sending…') : t('નામ મોકલો', 'Send the name')}
          </button>
        </form>
      ) : (
        <button type="button" className="samaj-dir-add" onClick={openForm}>
          <Plus size={17} strokeWidth={2.6} />
          {category ? t(`${category.label.gu}માં નામ ઉમેરો`, `Add a name to ${category.label.en}`) : t('નામ ઉમેરો', 'Add a name')}
        </button>
      )}
    </div>
  );
}

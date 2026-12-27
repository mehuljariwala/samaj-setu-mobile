'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CircleHelp, ImagePlus, Trash2 } from 'lucide-react';

import { saveCatalogAction, uploadCatalogPhotoAction } from '@/app/actions/catalogs';
import { MAX_CATALOG_ITEMS, catalogPhotoUrl } from '@/lib/catalog';
import type { CatalogData, CatalogItem } from '@/lib/catalog';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { isValidLocalPhone } from '@/lib/phone';
import { shrinkCatalogPhoto } from '@/lib/shrink-image';

type Field = 'name' | 'place' | 'phone' | 'items';
type Item = CatalogItem & { preview: string };

/**
 * Makes or changes a business catalog (20261227000300). A photo is made small
 * on the phone and sent as soon as it is chosen, one after another, so a weak
 * signal loses one photo rather than the whole form.
 */
export function CatalogForm({ lang, slug, initial }: { lang: Lang; slug?: string; initial?: CatalogData }) {
  const t = translator(lang);
  const router = useRouter();
  const [form, setForm] = useState({ name: initial?.name ?? '', place: initial?.place ?? '', phone: initial?.phone ?? '', about: initial?.about ?? '' });
  const [items, setItems] = useState<Item[]>(() => (initial?.items ?? []).map((item) => ({ ...item, preview: catalogPhotoUrl(item.photo) })));
  const [sending, setSending] = useState(0);
  const [error, setError] = useState<{ field?: Field; message: string } | null>(null);
  const [pending, start] = useTransition();

  const say: Record<string, string> = {
    name: t('બિઝનેસનું નામ લખો.', 'Enter the name of the business.'),
    place: t('શહેર કે વિસ્તાર લખો.', 'Enter the city or area.'),
    phone: t('દસ અંકનો મોબાઇલ નંબર લખો.', 'Enter a ten-digit mobile number.'),
    items: items.length ? t('દરેક ફોટા નીચે તેનું નામ લખો.', 'Write a name under every photo.') : t('ઓછામાં ઓછો એક ફોટો ઉમેરો.', 'Add at least one photo.'),
    photo: t('આ ફોટો લઈ શકાયો નહીં. બીજો ફોટો પસંદ કરો.', 'That photo could not be used. Please choose another.'),
    full: t('હાલ ફોટા માટે જગ્યા ભરાઈ ગઈ છે. મદદ પેજ પરથી સ્વયંસેવકને જણાવો.', 'There is no room for more photos just now. Please tell a volunteer from the Help page.'),
    busy: t('હાલ ઘણા કેટલોગ ચકાસણી માટે બાકી છે. થોડા દિવસ પછી ફરી પ્રયાસ કરો.', 'Many catalogs are waiting to be checked. Please try again in a few days.'),
  };
  const failed = t('મોકલી શકાયું નહીં. ફરી પ્રયાસ કરો.', 'Could not send. Please try again.');

  const set = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [field]: event.target.value }));
    setError(null);
  };
  const setItem = (photo: string, change: Partial<Item>) => {
    setItems((all) => all.map((item) => (item.photo === photo ? { ...item, ...change } : item)));
    setError(null);
  };

  const addPhotos = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])].slice(0, MAX_CATALOG_ITEMS - items.length);
    event.target.value = '';
    setError(null);
    setSending(files.length);
    for (const file of files) {
      const body = new FormData();
      const small = await shrinkCatalogPhoto(file);
      body.set('photo', small);
      // A lost connection rejects rather than answering.
      const result = await uploadCatalogPhotoAction(body).catch(() => null);
      if (result?.ok) {
        const { photo } = result.data;
        setItems((all) => [...all, { photo, name: '', price: '', preview: URL.createObjectURL(small) }]);
      } else {
        setError({ message: say[result?.detail[0] ?? ''] ?? failed });
      }
      setSending((n) => n - 1);
    }
  };

  const submit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const bad: Field | undefined = form.name.trim().length < 2 ? 'name'
      : form.place.trim().length < 2 ? 'place'
        : !isValidLocalPhone(form.phone) ? 'phone'
          : items.length === 0 || items.some((item) => item.name.trim().length < 2) ? 'items' : undefined;
    if (bad) return setError({ field: bad, message: say[bad] });
    setError(null);
    start(async () => {
      const data = { ...form, items: items.map(({ photo, name, price }) => ({ photo, name, price })) };
      const result = await saveCatalogAction(data, slug);
      if (result.ok) return router.push(`/catalog/${result.data.slug}`);
      const field = result.detail[0];
      setError({ field: (['name', 'place', 'phone', 'items'] as const).find((f) => f === field), message: say[field] ?? failed });
    });
  };

  const invalid = (field: Field) => (error?.field === field ? ' invalid' : '');
  const input = (field: 'name' | 'place', label: string, placeholder: string, maxLength: number) => (
    <div className="auth-field">
      <label className="auth-label" htmlFor={`catalog-${field}`}>{label}</label>
      <div className={`auth-input${invalid(field)}`}>
        <input id={`catalog-${field}`} value={form[field]} maxLength={maxLength} autoComplete="off" placeholder={placeholder} onChange={set(field)} />
      </div>
    </div>
  );

  return (
    <form className="samaj-dir-form catalog-form" noValidate onSubmit={submit}>
      <p className="samaj-dir-note">
        {t('એડમિન મંજૂર કરે પછી કેટલોગ અને નંબર બધાને દેખાશે, Google પર પણ.', 'Once an admin approves it, everyone can see the catalog and the number, on Google too.')}
      </p>
      {input('name', t('બિઝનેસનું નામ', 'Name of the business'), t('દા.ત. રીના કેક', 'e.g. Reena Cakes'), 60)}
      {input('place', t('શહેર / વિસ્તાર', 'City / area'), t('દા.ત. ઉધના, સુરત', 'e.g. Udhna, Surat'), 80)}
      <div className="auth-field">
        <label className="auth-label" htmlFor="catalog-phone">{t('ઓર્ડર માટે મોબાઇલ નંબર', 'Mobile number for orders')}</label>
        <div className={`auth-phone${invalid('phone')}`}>
          <span>+91</span>
          <input id="catalog-phone" type="tel" inputMode="numeric" autoComplete="off" maxLength={14} placeholder="98765 43210" value={form.phone} onChange={set('phone')} />
        </div>
      </div>
      <div className="auth-field">
        <label className="auth-label" htmlFor="catalog-about">{t('બિઝનેસ વિશે', 'About the business')} <span className="muted">{t('(ન લખો તો ચાલે)', '(optional)')}</span></label>
        <textarea
          id="catalog-about"
          className="decide-text"
          rows={4}
          maxLength={600}
          value={form.about}
          onChange={set('about')}
          placeholder={t('શું બનાવો છો, ઓર્ડર કેટલા દિવસ પહેલાં, ડિલિવરી…', 'What you make, how early to order, delivery…')}
        />
      </div>

      <h2 className="auth-label catalog-form-items">{t('ફોટા અને ભાવ', 'Photos and prices')} <small>{items.length}/{MAX_CATALOG_ITEMS}</small></h2>
      <ul className={`catalog-edit${invalid('items')}`}>
        {items.map((item, i) => (
          <li key={item.photo}>
            {/* Plain <img> on purpose: a photo still on this phone. */}
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img src={item.preview} alt="" />
            <div>
              <input value={item.name} maxLength={60} autoComplete="off" aria-label={t(`ફોટા ${i + 1}નું નામ`, `Name of photo ${i + 1}`)} placeholder={t('નામ, દા.ત. ચૉકલેટ કેક', 'Name, e.g. Chocolate cake')} onChange={(event) => setItem(item.photo, { name: event.target.value })} />
              <input value={item.price} maxLength={40} autoComplete="off" aria-label={t(`ફોટા ${i + 1}નો ભાવ`, `Price of photo ${i + 1}`)} placeholder={t('ભાવ, દા.ત. ₹450', 'Price, e.g. ₹450')} onChange={(event) => setItem(item.photo, { price: event.target.value })} />
            </div>
            <button type="button" className="samaj-dir-remove" aria-label={t(`ફોટો ${i + 1} કાઢો`, `Remove photo ${i + 1}`)} onClick={() => setItems((all) => all.filter((other) => other.photo !== item.photo))}>
              <Trash2 size={17} />
            </button>
          </li>
        ))}
      </ul>
      {items.length < MAX_CATALOG_ITEMS && (
        <label className="samaj-dir-add catalog-add">
          <ImagePlus size={19} />
          {sending > 0 ? t(`${sending} ફોટા મોકલાય છે…`, `Sending ${sending} photo(s)…`) : t('ફોટા ઉમેરો', 'Add photos')}
          <input type="file" accept="image/*" multiple disabled={sending > 0} onChange={addPhotos} />
        </label>
      )}

      {error && <p role="alert" className="auth-error"><CircleHelp size={18} /><span>{error.message}</span></p>}
      <button type="submit" className="cta" disabled={pending || sending > 0}>
        {pending ? t('મોકલાઈ રહ્યું છે…', 'Sending…') : slug ? t('સુધારો મોકલો', 'Send the change') : t('કેટલોગ બનાવો', 'Make the catalog')}
      </button>
    </form>
  );
}

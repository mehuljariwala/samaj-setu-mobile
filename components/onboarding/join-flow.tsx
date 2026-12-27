'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, Check, CircleHelp, Eye, EyeOff, FileCheck2, FileStack, Heart, LockKeyhole,
  MessageSquareText, ShieldCheck, Smartphone, Upload, UserRound, Users, X,
} from 'lucide-react';

import { signUpAction } from '@/app/actions/auth';
import { registerMediaAction } from '@/app/actions/matching';
import {
  attachCertificateAction, attachIdentityDocumentAction, setSanatanAction, startRegistrationAction,
  updateRegistrationAction,
} from '@/app/actions/registration';
import { AgeNotice } from '@/components/app/age-notice';
import { DocumentCapture } from '@/components/app/document-capture';
import { RulesSheet } from '@/components/onboarding/rules-sheet';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { photoThumbnail, shrinkDocument, shrinkPhoto } from '@/lib/shrink-image';
import {
  BUCKETS, CERTIFICATE_TYPES, MAX_PDF_BYTES, MAX_PHOTO_BYTES, MAX_UPLOAD_BYTES, PHOTO_TYPES, objectPath, thumbnailPath,
} from '@/lib/storage';
import type { AttachedDocuments, IdentityType } from '@/lib/data/registration';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { formatPhone } from '@/lib/org';
import { JOIN_STEPS } from '@/lib/join-steps';
import { isValidLocalPhone } from '@/lib/phone';
import { RULES_VERSION } from '@/lib/rules';
import { CITIES, EARLIEST_BIRTH_DATE, JOIN_AGE, LATEST_BIRTH_DATE, joinAgeOk } from '@/lib/candidate-details';
import { sanatanLabel } from '@/components/biodata/model';

const MIN_PASSWORD = 8;

export type ExistingApplication = {
  applicationId: string;
  candidateId: string;
  fullName: string;
  dateOfBirth: string;
  fatherName: string;
  city: string;
  gender: 'male' | 'female';
  /** Ticked as સનાતન: a son or daughter from another Hindu caste. */
  isSanatan: boolean;
  relationship: string;
  documents: AttachedDocuments;
  /** A profile photo is already on file. */
  hasPhoto: boolean;
  correctionFields: string[];
  decisionReason: string | null;
};

type Field =
  | 'phone' | 'password' | 'fullName' | 'dateOfBirth' | 'fatherName' | 'city'
  | 'certificate' | 'identityFront' | 'identityBack' | 'photo';

/** Which screen owns each field, so an error can send the member straight to it. */
const STEP_OF: Record<Field, number> = {
  phone: 0, password: 0, fullName: 1, dateOfBirth: 1, fatherName: 1, city: 1,
  certificate: 2, identityFront: 2, identityBack: 2, photo: 2,
};

/** The database names fields in snake_case; the form in camelCase. */
const FROM_SERVER: Record<string, Field> = {
  full_name: 'fullName', date_of_birth: 'dateOfBirth', father_name: 'fatherName', city: 'city',
  birth_certificate: 'certificate', identity_front: 'identityFront', identity_back: 'identityBack',
  photo: 'photo',
};

const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';

/** A chosen file, with a preview URL when it is a photo. */
type Picked = { file: File; preview: string | null };

/** Swaps in a new pick, releasing the old preview's memory. */
function pick(file: File | null | undefined, previous: Picked | null): Picked | null {
  if (previous?.preview) URL.revokeObjectURL(previous.preview);
  if (!file) return null;
  return { file, preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null };
}

/**
 * Joining, start to finish, as three screens:
 *
 *   1. your account      mobile number and password
 *   2. who it is for     relationship, name, birth date, father's name, city
 *   3. documents         the school or college leaving certificate, and both
 *                        sides of an Aadhaar card or voter ID
 *
 * It used to be five screens on two pages — three on /sign-up for the
 * account, then a separate two-step /register that felt like being asked to
 * register again. Now it is one page, /register, and one counter.
 *
 * Screen 1 creates the account the moment it is left, because screens 2 and 3
 * need a signed-in account to save anything. Someone who stops after screen 1
 * is signed in with no application, so the next time they open the app they
 * land back here at screen 2.
 *
 * Leaving screen 3 is a sequence rather than one call, because the files go
 * to a bucket keyed on a candidate id that does not exist until the
 * application has been saved:
 *
 *   start_registration  →  upload + attach, once per file  →  /biodata?apply=1
 *
 * Nothing is sent from here. The biodata comes next, and its last screen
 * sends the registration and the biodata together, for the one admin
 * approval. An interruption partway leaves a draft, which is exactly what the
 * member returns to, with whatever already went up marked as attached.
 */
export function JoinFlow({
  lang,
  signedIn,
  existing,
  initialStep,
  accountPhone = null,
  member = false,
}: {
  lang: Lang;
  signedIn: boolean;
  /** The open draft or correction, if the account already has one. */
  existing: ExistingApplication | null;
  /** The screen the address asked for; the first one that applies otherwise. */
  initialStep?: number;
  /** The signed-in account's number, shown on the first screen once it exists. */
  accountPhone?: string | null;
  /** An approved family adding another child: Back on the first screen goes to Family. */
  member?: boolean;
}) {
  const t = translator(lang);
  const router = useRouter();

  // Once the account exists, screen 1 only says so; it is not made again.
  const [hasAccount, setHasAccount] = useState(signedIn);
  /** Where a visit opens when the address names no screen. */
  const defaultStep = hasAccount ? 1 : 0;
  // Nothing past screen 1 can be saved without an account.
  const [step, setStep] = useState(() => (signedIn ? initialStep ?? 1 : 0));
  const [direction, setDirection] = useState<'next' | 'back'>('next');
  /** Screens this page has put on the browser's history, so Back can take them off again. */
  const pushed = useRef(0);

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [relationship, setRelationship] = useState(existing?.relationship ?? 'son');
  const [gender, setGender] = useState<'male' | 'female'>(existing?.gender ?? 'female');
  const [fullName, setFullName] = useState(existing?.fullName ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(existing?.dateOfBirth ?? '');
  const [fatherName, setFatherName] = useState(existing?.fatherName ?? '');
  const [city, setCity] = useState(existing?.city || 'Surat');
  const [certificate, setCertificate] = useState<Picked | null>(null);
  const [idType, setIdType] = useState<IdentityType>(existing?.documents.identityType ?? 'aadhaar');
  const [idFront, setIdFront] = useState<Picked | null>(null);
  const [idBack, setIdBack] = useState<Picked | null>(null);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [sanatan, setSanatanBox] = useState(Boolean(existing?.isSanatan));

  const [error, setError] = useState<{ field?: Field; message: string; conflict?: boolean } | null>(null);
  const [busy, setBusy] = useState('');
  const [shake, setShake] = useState(0);

  const firstStep = hasAccount ? 1 : 0;

  const phoneRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const birthRef = useRef<HTMLInputElement>(null);
  const fatherRef = useRef<HTMLInputElement>(null);
  const rulesRef = useRef<HTMLDialogElement>(null);

  // The account screen opens with the keyboard already up for its first box, the name.
  useEffect(() => {
    if (step === 0 && !hasAccount) nameRef.current?.focus({ preventScroll: true });
  }, [step, hasAccount]);

  // The phone's back and forward buttons: the address changed, so follow it.
  useEffect(() => {
    const onPop = () => {
      const named = JOIN_STEPS.indexOf(new URLSearchParams(window.location.search).get('step') as never);
      const to = hasAccount ? (named === -1 ? defaultStep : named) : 0;
      pushed.current = Math.max(0, pushed.current + (to < step ? -1 : 1));
      setError(null);
      setDirection(to < step ? 'back' : 'next');
      setStep(to);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [step, hasAccount, defaultStep]);

  const phoneOk = isValidLocalPhone(phone);
  const passwordOk = password.length >= MIN_PASSWORD;
  const docs = existing?.documents;
  // A side already on file only counts if it is the kind of ID chosen now;
  // switching kind supersedes it on the server too.
  const sameCard = docs?.identityType === idType;
  // Only the leaving certificate is asked for now. One sent before that
  // (a birth certificate) still counts, so a family fixing something else is
  // not made to replace it; an admin who wants the leaving certificate asks
  // for it as a correction.
  const birthOnFile = Boolean(docs?.certificate) && docs?.certificateType !== 'leaving';
  const onFile = {
    certificate: Boolean(docs?.certificate),
    identityFront: Boolean(docs?.identityFront && sameCard),
    identityBack: Boolean(docs?.identityBack && sameCard),
    photo: Boolean(existing?.hasPhoto),
  };

  /** son/daughter answer the gender question; "myself" has to be asked. */
  const impliedGender = relationship === 'son' ? 'male' : relationship === 'daughter' ? 'female' : null;
  const effectiveGender = impliedGender ?? gender;

  const screens = [
    {
      Icon: Smartphone,
      title: t('તમારું ખાતું બનાવો', 'Create your account'),
      lead: t(
        `છોકરા કે છોકરીનું નામ, મોબાઇલ નંબર અને જન્મ તારીખ લખો. ઉંમર ${JOIN_AGE.max} વર્ષ સુધીની હોય તો જ પાસવર્ડ બનશે.`,
        `Enter the boy’s or girl’s name, the mobile number and the date of birth. A password can be made only if they are ${JOIN_AGE.max} or younger.`,
      ),
    },
    {
      Icon: Users,
      title: t('પ્રોફાઇલ કોના માટે છે?', 'Who is this profile for?'),
      lead: t('ઉમેદવારની વિગતો — લિવિંગ સર્ટિફિકેટ મુજબ.', 'The candidate’s details, as on the leaving certificate.'),
    },
    {
      Icon: FileStack,
      title: t('દસ્તાવેજ જોડો', 'Add the documents'),
      lead: t('પ્રમાણપત્ર, ઓળખપત્ર અને પ્રોફાઇલ ફોટો — એડમિન બધું એકસાથે જોઈને ચકાસશે.', 'Certificate, photo ID and a profile photo. An admin checks them together.'),
    },
  ];
  const screen = screens[step];

  const invalid = (field: Field, dbName?: string) =>
    error?.field === field || (dbName && existing?.correctionFields.includes(dbName)) ? ' invalid' : '';

  const refs: Partial<Record<Field, React.RefObject<HTMLInputElement | null>>> = {
    phone: phoneRef, password: passwordRef, fullName: nameRef, dateOfBirth: birthRef, fatherName: fatherRef,
  };

  /** Opens another screen as a new entry in the browser's history. */
  const go = (to: number) => {
    setDirection(to < step ? 'back' : 'next');
    setStep(to);
    pushed.current += 1;
    window.history.pushState(null, '', `?step=${JOIN_STEPS[to]}`);
  };

  const fail = (field: Field | undefined, message: string, conflict = false) => {
    if (field && STEP_OF[field] < step && STEP_OF[field] >= firstStep) go(STEP_OF[field]);
    setError({ field, message, conflict });
    setShake((n) => n + 1);
    if (field) requestAnimationFrame(() => refs[field]?.current?.focus());
  };

  // A birth date already on an application stays allowed: the age limit is
  // for new registrations, not for families who registered before it.
  const birthOk = joinAgeOk(dateOfBirth) || (!!existing && dateOfBirth === existing.dateOfBirth);
  const tooOld = !birthOk && !!dateOfBirth && dateOfBirth < EARLIEST_BIRTH_DATE;
  const ageMessage = tooOld
    ? t(`${JOIN_AGE.max} વર્ષથી વધુ ઉંમરના છોકરા-છોકરીની નોંધણી થતી નથી.`, `Boys and girls over ${JOIN_AGE.max} cannot be registered.`)
    : t(`${JOIN_AGE.min} વર્ષથી ઓછી ઉંમરના છોકરા-છોકરીની નોંધણી થતી નથી.`, `Boys and girls under ${JOIN_AGE.min} cannot be registered.`);

  /** Checks one screen; the server re-validates everything. */
  const problem = (at: number): [Field, string] | null => {
    if (at <= 1) {
      if (fullName.trim().length < 2) return ['fullName', t('ઉમેદવારનું પૂરું નામ લખો.', 'Enter the candidate’s full name.')];
    }
    if (at === 0 && !phoneOk) return ['phone', t('દસ અંકનો મોબાઇલ નંબર લખો.', 'Enter a ten-digit mobile number.')];
    if (at <= 1) {
      if (!dateOfBirth) return ['dateOfBirth', t('જન્મ તારીખ પસંદ કરો.', 'Choose the date of birth.')];
      if (!birthOk) return ['dateOfBirth', ageMessage];
    }
    if (at === 0 && !passwordOk) return ['password', t('પાસવર્ડ ઓછામાં ઓછા 8 અક્ષરનો રાખો.', 'Use at least 8 characters.')];
    if (at === 1) {
      if (!fatherName.trim()) return ['fatherName', t('પિતાનું પૂરું નામ લખો.', 'Enter the father’s full name.')];
    }
    if (at === 2) {
      const files: [Field, Picked | null, boolean, string][] = [
        ['certificate', certificate, onFile.certificate, t('લિવિંગ સર્ટિફિકેટ જોડો.', 'Add the leaving certificate.')],
        ['identityFront', idFront, onFile.identityFront, t('ઓળખપત્રની આગળની બાજુનો ફોટો જોડો.', 'Add a photo of the front of the ID.')],
        ['identityBack', idBack, onFile.identityBack, t('ઓળખપત્રની પાછળની બાજુનો ફોટો જોડો.', 'Add a photo of the back of the ID.')],
      ];
      for (const [field, picked, attached, missing] of files) {
        if (!picked && !attached) return [field, missing];
        if (picked && !CERTIFICATE_TYPES.includes(picked.file.type)) {
          return [field, t('PDF અથવા ફોટો જ ચાલશે.', 'Only a PDF or a photo can be uploaded.')];
        }
        if (picked && picked.file.size > MAX_UPLOAD_BYTES) {
          return [field, t('ફાઇલ 10 MB કરતાં નાની હોવી જોઈએ.', 'The file must be under 10 MB.')];
        }
        if (picked && picked.file.type === 'application/pdf' && picked.file.size > MAX_PDF_BYTES) {
          return [field, t(
            'PDF 2 MB કરતાં નાની હોવી જોઈએ. તેના બદલે પાનાનો ફોટો પાડો.',
            'A PDF must be under 2 MB. Take a photo of the page instead.',
          )];
        }
      }
      // Required to send (20261004000600): families see the face before the biodata.
      if (!photo && !onFile.photo) return ['photo', t('પ્રોફાઇલ ફોટો જોડો.', 'Add a profile photo.')];
      if (photo && !PHOTO_TYPES.includes(photo.file.type)) {
        return ['photo', t('ફક્ત JPG, PNG કે WebP ફોટો ચાલશે.', 'Only a JPG, PNG or WebP photo.')];
      }
      if (photo && photo.file.size > MAX_PHOTO_BYTES) {
        return ['photo', t('ફોટો 5 MB કરતાં નાનો હોવો જોઈએ.', 'The photo must be under 5 MB.')];
      }
    }
    return null;
  };

  /**
   * The screen before. When this page put it on the history, step back
   * through the history, so the phone's forward button can return; when the
   * visit opened partway (from the biodata, say), replace the address instead.
   */
  const back = () => {
    setError(null);
    if (pushed.current > 0) {
      window.history.back();
      return;
    }
    setDirection('back');
    setStep(step - 1);
    window.history.replaceState(null, '', `?step=${JOIN_STEPS[step - 1]}`);
  };

  async function createAccount() {
    setBusy(t('ખાતું બની રહ્યું છે…', 'Creating your account…'));
    const formData = new FormData();
    formData.set('phone', phone);
    formData.set('password', password);
    formData.set('dateOfBirth', dateOfBirth);
    formData.set('rulesVersion', RULES_VERSION);
    const result = await signUpAction(null, formData);
    if (!result.ok) {
      setBusy('');
      if (result.code === 'conflict') {
        return fail('phone', t('આ નંબરનું ખાતું પહેલેથી છે.', 'That number already has an account.'), true);
      }
      // The server wants the rules accepted (say, a page open from before the
      // rules existed): show them again rather than a message with no way on.
      if (result.detail[0] === 'rules') {
        rulesRef.current?.showModal();
        rulesRef.current?.focus();
        return;
      }
      const field = (result.detail[0] as Field | undefined) ?? 'phone';
      return fail(field, field === 'dateOfBirth' ? ageMessage : result.message);
    }
    // Signed in now: carry on to screen 2 on the same page. The refresh only
    // re-renders the server parts, such as the top bar's sign-out button; this
    // component and what has been typed are kept.
    setBusy('');
    setHasAccount(true);
    go(1);
    router.refresh();
  }

  /** The database names the field; a refused birth date is the age rule (app.join_age_ok). */
  const failFromServer = (result: { detail: string[]; message: string }) => {
    const field = FROM_SERVER[result.detail[0] ?? ''];
    return fail(field, field === 'dateOfBirth' ? ageMessage : result.message);
  };

  async function submitApplication() {
    try {
      setBusy(t('વિગતો સચવાઈ રહી છે…', 'Saving the details…'));

      let applicationId = existing?.applicationId;
      let candidateId = existing?.candidateId;
      const details = {
        fullName, dateOfBirth, gender: effectiveGender, fatherName, city, nativePlace: city,
      };

      if (existing) {
        const updated = await updateRegistrationAction(existing.applicationId, details);
        if (!updated.ok) return failFromServer(updated);
      } else {
        const formData = new FormData();
        for (const [key, value] of Object.entries({ relationship, ...details })) formData.set(key, value);
        const created = await startRegistrationAction(null, formData);
        if (!created.ok) return failFromServer(created);
        applicationId = created.data.applicationId;
        candidateId = created.data.candidateId;
      }

      if (!applicationId || !candidateId) {
        return fail(undefined, t('કંઈક ખોટું થયું. ફરી પ્રયાસ કરો.', 'Something went wrong. Please try again.'));
      }

      // Before the biodata, which asks different things of a Sanatan profile.
      const wantSanatan = sanatan;
      if (wantSanatan !== Boolean(existing?.isSanatan)) {
        const marked = await setSanatanAction(candidateId, wantSanatan);
        if (!marked.ok) return fail(undefined, marked.message);
      }

      // Each file: straight to the private bucket from the browser, then
      // recorded by an RPC. The next one starts only when this one is in.
      const uploads: [Field, Picked | null, string][] = [
        ['certificate', certificate, t('પ્રમાણપત્ર અપલોડ થઈ રહ્યું છે…', 'Uploading the certificate…')],
        ['identityFront', idFront, t('ઓળખપત્રની આગળની બાજુ…', 'Uploading the ID front…')],
        ['identityBack', idBack, t('ઓળખપત્રની પાછળની બાજુ…', 'Uploading the ID back…')],
      ];
      for (const [field, picked, label] of uploads) {
        if (!picked) continue;
        setBusy(label);
        const file = await shrinkDocument(picked.file);
        const path = objectPath(candidateId, file.name);
        const { error: uploadError } = await getSupabaseBrowserClient()
          .storage.from(BUCKETS.certificates)
          .upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) {
          return fail(field, t(
            'ફાઇલ અપલોડ થઈ શકી નથી. ફરી પ્રયાસ કરો.',
            'The file could not be uploaded. Please try again.',
          ));
        }

        const upload = { applicationId, candidateId, storagePath: path, mimeType: file.type, sizeBytes: file.size };
        const attached = field === 'certificate'
          ? await attachCertificateAction({ ...upload, certificateType: 'leaving' })
          : await attachIdentityDocumentAction({
            ...upload, side: field === 'identityFront' ? 'front' : 'back', identityType: idType,
          });
        if (!attached.ok) return fail(field, attached.message);
      }

      // The profile photo goes to its own bucket and is recorded as the
      // primary photo; it is approved together with the registration.
      if (photo) {
        setBusy(t('ફોટો અપલોડ થઈ રહ્યો છે…', 'Uploading the photo…'));
        const small = await shrinkPhoto(photo.file);
        const path = objectPath(candidateId, small.name);
        const photos = getSupabaseBrowserClient().storage.from(BUCKETS.photo);
        const { error: photoError } = await photos.upload(path, small, { contentType: small.type, upsert: false });
        if (photoError) {
          return fail('photo', t('ફોટો અપલોડ થઈ શક્યો નથી. ફરી પ્રયાસ કરો.', 'The photo could not be uploaded. Please try again.'));
        }
        // The copy the Discover cards show. Without it they show the photo itself.
        const thumbnail = await photoThumbnail(small);
        if (thumbnail) {
          await photos.upload(thumbnailPath(path), thumbnail, { contentType: thumbnail.type, upsert: false });
        }
        const registered = await registerMediaAction({
          candidateId, kind: 'photo', storagePath: path,
          mimeType: small.type, sizeBytes: small.size, isPrimary: true,
        });
        if (!registered.ok) return fail('photo', registered.message);
      }

      // `apply`: the biodata for this registration, even when the account
      // already acts for an approved child.
      router.push('/biodata?apply=1');
    } catch (caught) {
      fail(undefined, caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy('');
    }
  }

  const onSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    // The account already exists: its screen only says so.
    if (step === 0 && hasAccount) return go(1);
    const found = problem(step);
    if (found) return fail(...found);
    setError(null);
    // The rules come first: the account is created from inside the sheet.
    if (step === 0) {
      rulesRef.current?.showModal();
      rulesRef.current?.focus();
      return;
    }
    if (step === 1) return go(2);
    // Screen 3 also re-checks screen 2, in case a correction emptied a field.
    const earlier = problem(1);
    if (earlier) return fail(...earlier);
    void submitApplication();
  };

  const ctaLabel = step === 0
    ? hasAccount ? t('આગળ', 'Continue') : t('ખાતું બનાવો', 'Create account')
    : step === 1
      ? t('આગળ', 'Continue')
      : t('આગળ: બાયોડેટા', 'Next: biodata');

  return (
    <>
      <form className="auth" noValidate onSubmit={onSubmit}>
        <div className="auth-top">
          {step > 0 ? (
            <button type="button" className="round-button" aria-label={t('પાછળ', 'Back')} onClick={back}>
              <ArrowLeft size={20} />
            </button>
          ) : !hasAccount || member ? (
            // A visitor came from the marriage bureau's slides; a member adding a child, from Family.
            <Link className="round-button" href={member ? '/family' : '/jivansathi'} aria-label={t('પાછળ', 'Back')}>
              <ArrowLeft size={20} />
            </Link>
          ) : (
            // The account is the first thing there is, so there is nothing before it.
            <span className="round-button done" aria-hidden="true"><Check size={20} strokeWidth={2.6} /></span>
          )}
          <div className="auth-progress">
            <p>
              <b>{t(`પગલું ${step + 1}`, `Step ${step + 1}`)}</b> {t('/ 3', 'of 3')}
            </p>
            <ol aria-hidden="true">
              {screens.map((item, i) => <li key={item.title} className={i <= step ? 'on' : undefined}><i /></li>)}
            </ol>
          </div>
        </div>

        <div key={step} className={`auth-step from-${direction}`}>
          <span className="auth-badge"><screen.Icon size={26} /></span>
          <h1>{step === 0 && hasAccount ? t('તમારું ખાતું તૈયાર છે', 'Your account is ready') : screen.title}</h1>
          <p className="auth-lead">
            {step === 0 && hasAccount
              ? t('આ નંબર અને પાસવર્ડથી તમે લૉગ ઇન કરો છો.', 'You log in with this number and password.')
              : screen.lead}
          </p>
        </div>

        {/* What the admin asked for, above the fields they flagged. */}
        {step > 0 && existing?.decisionReason && (
          <p className="auth-correction">
            <MessageSquareText size={18} />
            <span><b>{t('એડમિનનો સંદેશ', 'Message from the admin')}</b>{existing.decisionReason}</span>
          </p>
        )}

        <div className={`auth-fields${shake ? ` shake${shake % 2 ? '' : ' again'}` : ''}`}>
          {step === 0 && hasAccount && (
            <div key="account-ready" className="bio-identity">
              <span className="bio-identity-icon"><ShieldCheck size={20} /></span>
              <div>
                <small>{t('ખાતું બની ગયું છે', 'Account created')}</small>
                <b>{accountPhone || phone ? formatPhone((accountPhone || phone).replace(/^\+?91(?=\d{10}$)/, '')) : t('તમારો નંબર', 'Your number')}</b>
                <span>{t('હવે ઉમેદવારની વિગતો અને દસ્તાવેજ.', 'Next, the candidate’s details and documents.')}</span>
              </div>
            </div>
          )}

          {step === 0 && !hasAccount && (
            <div key="account" className="auth-field">
              <label className="auth-label" htmlFor="candidate-name">{t('છોકરા / છોકરીનું પૂરું નામ', 'The boy’s or girl’s full name')}</label>
              <div className={`auth-input${invalid('fullName')}`}>
                <input
                  ref={nameRef}
                  id="candidate-name"
                  autoComplete="off"
                  enterKeyHint="next"
                  maxLength={160}
                  placeholder={t('પ્રમાણપત્ર મુજબ', 'As on the certificate')}
                  value={fullName}
                  onChange={(event) => { setFullName(event.target.value); setError(null); }}
                />
              </div>

              <label className="auth-label spaced" htmlFor="phone">{t('મોબાઇલ નંબર', 'Mobile number')}</label>
              <div className={`auth-phone${invalid('phone')}${phoneOk ? ' valid' : ''}`}>
                <span>+91</span>
                <input
                  ref={phoneRef}
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  enterKeyHint="next"
                  maxLength={14}
                  placeholder="98765 43210"
                  value={phone}
                  onChange={(event) => { setPhone(event.target.value); setError(null); }}
                  aria-invalid={error?.field === 'phone'}
                />
                <i className="auth-tick" aria-hidden="true"><Check size={16} strokeWidth={3} /></i>
              </div>

              <label className="auth-label spaced" htmlFor="birth">{t('જન્મ તારીખ', 'Date of birth')}</label>
              <div className={`auth-input${invalid('dateOfBirth')}`}>
                <input
                  ref={birthRef}
                  id="birth"
                  type="date"
                  // No `min`: Android's picker would not let an older date be chosen, so its notice would never show.
                  max={LATEST_BIRTH_DATE}
                  value={dateOfBirth}
                  onChange={(event) => { setDateOfBirth(event.target.value); setError(null); }}
                />
              </div>
              {/* The password is offered only once the age is allowed (the samaj's rule). */}
              {dateOfBirth && !birthOk && !tooOld && !error && (
                <p role="alert" className="auth-error"><CircleHelp size={18} /><span>{ageMessage}</span></p>
              )}
              {!birthOk && <AgeNotice lang={lang} alert={tooOld} />}

              {birthOk && (<>
              <label className="auth-label spaced" htmlFor="password">{t('પાસવર્ડ બનાવો', 'Create a password')}</label>
              <div className={`auth-input${invalid('password')}`}>
                <input
                  ref={passwordRef}
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  enterKeyHint="go"
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setError(null); }}
                  aria-invalid={error?.field === 'password'}
                />
                <button
                  type="button"
                  className="auth-eye"
                  aria-label={showPassword ? t('પાસવર્ડ છુપાવો', 'Hide password') : t('પાસવર્ડ બતાવો', 'Show password')}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((s) => !s)}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {/* Ticks as they type, so the rule is met rather than failed. */}
              <p className={`auth-rule${passwordOk ? ' met' : ''}`}>
                <span><Check size={13} strokeWidth={3} /></span>
                {t('ઓછામાં ઓછા 8 અક્ષર', 'At least 8 characters')}
              </p>
              </>)}
            </div>
          )}

          {step === 1 && (
            <div key="candidate" className="auth-field">
              {/* A correction cannot change who the profile is for. */}
              {!existing && (
                <fieldset className="auth-choices">
                  <legend className="auth-label">{t('પ્રોફાઇલ કોના માટે?', 'Profile for')}</legend>
                  {([
                    ['self', t('મારા માટે', 'Myself'), UserRound],
                    ['son', t('પુત્ર માટે', 'My son'), Users],
                    ['daughter', t('પુત્રી માટે', 'My daughter'), Heart],
                  ] as const).map(([value, label, Icon]) => (
                    <label key={value} className={`auth-choice${relationship === value ? ' on' : ''}`}>
                      <input
                        type="radio"
                        name="relationship"
                        value={value}
                        checked={relationship === value}
                        onChange={() => setRelationship(value)}
                      />
                      <Icon size={22} strokeWidth={1.8} />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>
              )}

              {relationship === 'self' && (
                <fieldset className="auth-choices two">
                  <legend className="auth-label">{t('લિંગ', 'Gender')}</legend>
                  {([
                    ['female', t('સ્ત્રી', 'Female')],
                    ['male', t('પુરુષ', 'Male')],
                  ] as const).map(([value, label]) => (
                    <label key={value} className={`auth-choice${gender === value ? ' on' : ''}`}>
                      <input
                        type="radio"
                        name="gender"
                        value={value}
                        checked={gender === value}
                        onChange={() => setGender(value)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>
              )}

              {/* Off by default; for a son or a daughter once the gender is known. */}
              {effectiveGender && (
                <label className={`bio-confirm sanatan-box${sanatan ? ' on' : ''}`}>
                  <input type="checkbox" checked={sanatan} onChange={(event) => setSanatanBox(event.target.checked)} />
                  <i aria-hidden="true"><Check size={14} strokeWidth={3.5} /></i>
                  <span>
                    <b>{t(...sanatanLabel(effectiveGender))}</b>
                    <small>
                      {effectiveGender === 'male'
                        ? t(
                          'ખત્રી સમાજ બહારનો, અન્ય હિન્દુ જ્ઞાતિનો દીકરો હોય તો જ ટિક કરો. બાયોડેટામાં જ્ઞાતિ જેવી થોડી વધુ વિગતો પૂછાશે.',
                          'Tick only if the boy is from another Hindu caste, outside the Khatri samaj. The biodata then asks a few more details, like caste.',
                        )
                        : t(
                          'ખત્રી સમાજ બહારની, અન્ય હિન્દુ જ્ઞાતિની દીકરી હોય તો જ ટિક કરો. બાયોડેટામાં જ્ઞાતિ જેવી થોડી વધુ વિગતો પૂછાશે.',
                          'Tick only if the girl is from another Hindu caste, outside the Khatri samaj. The biodata then asks a few more details, like caste.',
                        )}
                    </small>
                  </span>
                </label>
              )}

              <label className="auth-label spaced" htmlFor="candidate-name">
                {relationship === 'self' ? t('તમારું પૂરું નામ', 'Your full name') : t('ઉમેદવારનું પૂરું નામ', 'Candidate’s full name')}
              </label>
              <div className={`auth-input${invalid('fullName', 'full_name')}`}>
                <input
                  ref={nameRef}
                  id="candidate-name"
                  autoComplete={relationship === 'self' ? 'name' : 'off'}
                  enterKeyHint="next"
                  maxLength={160}
                  placeholder={t('પ્રમાણપત્ર મુજબ', 'As on the certificate')}
                  value={fullName}
                  onChange={(event) => { setFullName(event.target.value); setError(null); }}
                />
              </div>

              <label className="auth-label spaced" htmlFor="birth">{t('જન્મ તારીખ', 'Date of birth')}</label>
              <div className={`auth-input${invalid('dateOfBirth', 'date_of_birth')}`}>
                <input
                  ref={birthRef}
                  id="birth"
                  type="date"
                  max={LATEST_BIRTH_DATE}
                  value={dateOfBirth}
                  onChange={(event) => { setDateOfBirth(event.target.value); setError(null); }}
                />
              </div>
              {tooOld && <AgeNotice lang={lang} alert />}

              <label className="auth-label spaced" htmlFor="father">{t('પિતાનું પૂરું નામ', 'Father’s full name')}</label>
              <div className={`auth-input${invalid('fatherName', 'father_name')}`}>
                <input
                  ref={fatherRef}
                  id="father"
                  enterKeyHint="next"
                  maxLength={160}
                  placeholder={t('પિતાનું નામ', 'Father’s name')}
                  value={fatherName}
                  onChange={(event) => { setFatherName(event.target.value); setError(null); }}
                />
              </div>

              <label className="auth-label spaced" htmlFor="city">{t('શહેર', 'City')}</label>
              <div className={`auth-input select${invalid('city', 'city')}`}>
                {/* A native select: the phone's own picker is the easiest one to use. */}
                <select id="city" value={city} onChange={(event) => setCity(event.target.value)}>
                  {CITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div key="documents" className="auth-field">
              {/* The proof of birth date is the school or college leaving
                  certificate, which carries the birth date and the father's
                  name. The samaj does not ask for birth certificates for now. */}
              <p className="auth-label">
                {t('લિવિંગ સર્ટિફિકેટ', 'Leaving certificate')}
                <small> {t('— સ્કૂલ / કૉલેજનું', '— school or college')}</small>
              </p>
              <UploadTile
                id="certificate"
                picked={certificate}
                attached={onFile.certificate}
                invalid={Boolean(invalid('certificate', 'birth_certificate'))}
                title={certificate?.file.name
                  ?? (birthOnFile ? t('જન્મ પ્રમાણપત્ર જોડાયેલું છે', 'Birth certificate attached')
                    : onFile.certificate ? t('લિવિંગ સર્ટિફિકેટ જોડાયેલું છે', 'Leaving certificate attached')
                      : t('ફાઇલ અથવા ફોટો પસંદ કરો', 'Choose a file or photo'))}
                detail={onFile.certificate && !certificate
                  ? birthOnFile
                    ? t('લિવિંગ સર્ટિફિકેટ મોકલવા માટે નવી ફાઇલ પસંદ કરો.', 'Choose a new file to send the leaving certificate instead.')
                    : t('બદલવા માટે નવી ફાઇલ પસંદ કરો.', 'Choose a new file to replace it.')
                  : t('ઓરિજિનલનો ફોટો, ઝેરોક્સ નહીં. PDF અથવા ફોટો, 10 MB સુધી.', 'Of the original, not a photocopy. PDF or photo, up to 10 MB.')}
                clearLabel={t('દૂર કરો', 'Remove')}
                onPick={(next) => { setCertificate(pick(next, certificate)); setError(null); }}
              />

              {/* Most people will photograph the certificate, but a PDF from a
                  municipal portal is common too; neither is the fallback. */}
              <DocumentCapture
                lang={lang}
                facing="environment"
                label={t('કૅમેરાથી ફોટો લો', 'Take a photo with the camera')}
                onCapture={(captured) => { setCertificate(pick(captured, certificate)); setError(null); }}
              />

              {/* Either card will do; both sides, so the admin sees the photo,
                  the name and the address together. */}
              <fieldset className="auth-choices two spaced">
                <legend className="auth-label">
                  {t('સરનામાવાળું ઓળખપત્ર', 'Photo ID with address')}
                  <small> {t('— બંને બાજુ', '— both sides')}</small>
                </legend>
                {([
                  ['aadhaar', t('આધાર કાર્ડ', 'Aadhaar card')],
                  ['voter_id', t('મતદાર ઓળખપત્ર', 'Voter ID')],
                ] as const).map(([value, label]) => (
                  <label key={value} className={`auth-choice${idType === value ? ' on' : ''}`}>
                    <input
                      type="radio"
                      name="identity-type"
                      value={value}
                      checked={idType === value}
                      onChange={() => { setIdType(value); setError(null); }}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>

              <div className="auth-id-sides">
                {([
                  ['identityFront', idFront, setIdFront, t('આગળની બાજુ', 'Front side')],
                  ['identityBack', idBack, setIdBack, t('પાછળની બાજુ', 'Back side')],
                ] as const).map(([field, picked, setPicked, side]) => (
                  <UploadTile
                    key={field}
                    id={field}
                    compact
                    picked={picked}
                    attached={onFile[field]}
                    invalid={Boolean(invalid(field, 'identity_document'))}
                    title={side}
                    detail={picked?.file.name
                      ?? (onFile[field] ? t('જોડાયેલું છે', 'Attached') : t('ફોટો લો અથવા પસંદ કરો', 'Take or choose a photo'))}
                    clearLabel={t(`${side} દૂર કરો`, `Remove ${side.toLowerCase()}`)}
                    onPick={(next) => { setPicked(pick(next, picked)); setError(null); }}
                  />
                ))}
              </div>

              <p className="auth-hint">
                <LockKeyhole size={14} />
                {t(
                  'ફક્ત ચકાસણી કરનાર એડમિન જ આ ફાઇલો જોઈ શકે છે. અહીં લીધેલો ફોટો ગૅલેરીમાં સચવાતો નથી.',
                  'Only the verifying admin can open these files. A photo taken here is not saved to your gallery.',
                )}
              </p>

              {/* Unlike the documents, this one is for families to see. */}
              <p className="auth-label spaced">
                {t('પ્રોફાઇલ ફોટો', 'Profile photo')}
                <small> {t('— ચહેરો સ્પષ્ટ દેખાય એવો', '— with the face clearly visible')}</small>
              </p>
              <UploadTile
                id="photo"
                accept={PHOTO_TYPES.join(',')}
                picked={photo}
                attached={onFile.photo}
                invalid={error?.field === 'photo'}
                title={photo?.file.name
                  ?? (onFile.photo ? t('ફોટો જોડાયેલો છે', 'Photo attached') : t('ફોટો પસંદ કરો', 'Choose a photo'))}
                detail={onFile.photo && !photo
                  ? t('બદલવા માટે નવો ફોટો પસંદ કરો.', 'Choose a new photo to add another.')
                  : t('તાજેતરનો ફોટો. JPG, PNG કે WebP, 5 MB સુધી.', 'A recent photo. JPG, PNG or WebP, up to 5 MB.')}
                clearLabel={t('દૂર કરો', 'Remove')}
                onPick={(next) => { setPhoto(pick(next, photo)); setError(null); }}
              />
              <DocumentCapture
                lang={lang}
                facing="user"
                label={t('કૅમેરાથી ફોટો લો', 'Take a photo with the camera')}
                onCapture={(captured) => { setPhoto(pick(captured, photo)); setError(null); }}
              />
              <p className="auth-hint">
                <Eye size={14} />
                {t('મંજૂરી પછી આ ફોટો ચકાસાયેલા સભ્યોને દેખાશે.', 'Once approved, verified members can see this photo.')}
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="auth-error">
              <CircleHelp size={18} />
              <span>
                {error.message}
                {error.conflict && <> <Link href="/sign-in">{t('લૉગ ઇન કરો', 'Log in')}</Link></>}
              </span>
            </p>
          )}
        </div>

        <div className="auth-actions">
          {step === 0 && !hasAccount && (
            <p className="auth-note">
              <ShieldCheck size={16} />
              {t(
                'કોઈ OTP નથી — એડમિન તમારા દસ્તાવેજથી ઓળખ ચકાસે છે.',
                'No OTP. An admin verifies you from your documents.',
              )}
            </p>
          )}

          <button className="cta" type="submit" disabled={busy !== ''}>
            {busy ? (
              <><span className="cta-spinner" aria-hidden="true" />{busy}</>
            ) : (
              <>{ctaLabel}<ArrowRight size={20} /></>
            )}
          </button>

          {step === 0 && !hasAccount && (
            <p className="auth-switch">
              {t('પહેલેથી ખાતું છે?', 'Already have an account?')}{' '}
              <Link href="/sign-in">{t('લૉગ ઇન કરો', 'Log in')}</Link>
            </p>
          )}
          {step === 2 && (
            <p className="auth-note muted">
              {t('પછી બાયોડેટા ભરીને બધું એકસાથે મોકલો. એડમિન એક વાર મંજૂરી આપે એટલે પ્રોફાઇલ તૈયાર.', 'Then fill in the biodata and send everything together. One admin approval and the profile is live.')}
            </p>
          )}
        </div>
      </form>
      <RulesSheet lang={lang} dialogRef={rulesRef} onAgree={() => void createAccount()} />
    </>
  );
}

/**
 * One document: a big tap target that opens the phone's picker — which on a
 * phone offers the camera too — and, once chosen, a preview of the photo and
 * a way to take it back out.
 */
function UploadTile({
  id, accept = ACCEPT, picked, attached, invalid, compact = false, title, detail, clearLabel, onPick,
}: {
  id: string;
  /** Narrower than documents for the profile photo, which must be an image. */
  accept?: string;
  picked: Picked | null;
  /** Already on the server from an earlier visit. */
  attached: boolean;
  invalid: boolean;
  compact?: boolean;
  title: string;
  detail: string;
  clearLabel: string;
  onPick: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const has = Boolean(picked || attached);

  return (
    <>
      <label
        className={`auth-upload${compact ? ' compact' : ''}${has ? ' attached' : ''}${invalid ? ' invalid' : ''}`}
        htmlFor={id}
      >
        {picked?.preview ? (
          <span className="auth-upload-thumb" style={{ backgroundImage: `url(${picked.preview})` }} />
        ) : (
          <span>{has ? <FileCheck2 size={22} /> : <Upload size={22} />}</span>
        )}
        <span>
          <b>{title}</b>
          <small>{detail}</small>
        </span>
        {picked && (
          <button
            type="button"
            className="auth-upload-clear"
            aria-label={clearLabel}
            onClick={(event) => {
              event.preventDefault();
              onPick(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
          >
            <X size={18} />
          </button>
        )}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => onPick(event.target.files?.[0] ?? null)}
      />
    </>
  );
}

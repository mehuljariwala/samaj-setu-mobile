'use client';

import { useState, useTransition } from 'react';
import {
  Banknote, Briefcase, Building2, Check, CircleHelp, MapPin, MessageCircle, Phone, Plus, Search, ShieldAlert, Trash2, X,
} from 'lucide-react';

import { addJobAction, approveJobAction, removeJobAction } from '@/app/actions/jobs';
import type { Job, NewJob } from '@/lib/data/jobs';
import { timeAgo, translator } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import { JOB_KINDS } from '@/lib/jobs';
import type { JobKind } from '@/lib/jobs';
import { formatPhone } from '@/lib/org';
import { isValidLocalPhone } from '@/lib/phone';

const KINDS = Object.keys(JOB_KINDS) as JobKind[];

type Field = keyof NewJob;

/**
 * The jobs (20261227000100): search and kind filters over the whole list,
 * which is in the page already, a card per job with call and WhatsApp, and a
 * form anyone can send. An admin is also given the jobs that are waiting, with
 * the buttons to approve or delete each.
 */
export function JobBoard({ lang, jobs }: { lang: Lang; jobs: Job[] }) {
  const t = translator(lang);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<JobKind | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [sent, setSent] = useState('');
  const [pending, start] = useTransition();

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = jobs.filter((job) => {
    const text = `${job.title} ${job.company} ${job.place} ${job.details ?? ''}`.toLowerCase();
    return (!kind || job.kind === kind) && words.every((word) => text.includes(word));
  });

  const messages: Record<string, string> = {
    title: t('કયા કામ માટે નોકરી છે તે લખો.', 'Enter what the job is.'),
    company: t('દુકાન, ફર્મ કે કંપનીનું નામ લખો.', 'Enter the shop, firm or company.'),
    place: t('નોકરીની જગ્યા લખો.', 'Enter where the job is.'),
    phone: t('દસ અંકનો મોબાઇલ નંબર લખો.', 'Enter a ten-digit mobile number.'),
    pay: t('પગાર થોડો ટૂંકમાં લખો.', 'Write the pay more briefly.'),
    details: t('વિગત ૬૦૦ અક્ષરમાં લખો.', 'Keep the details within 600 characters.'),
    busy: t('હાલ ઘણી જાહેરાત ચકાસણી માટે બાકી છે. થોડા દિવસ પછી ફરી પ્રયાસ કરો.', 'Many jobs are waiting to be checked. Please try again in a few days.'),
  };

  const submit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const job = Object.fromEntries(new FormData(event.currentTarget)) as NewJob;
    const bad = (['title', 'company', 'place'] as const).find((field) => job[field].trim().length < 2)
      ?? (isValidLocalPhone(job.phone) ? undefined : 'phone');
    if (bad) return setError({ field: bad, message: messages[bad] });
    setError(null);
    start(async () => {
      const result = await addJobAction(job);
      if (result.ok) {
        setAdding(false);
        setSent(result.data.live
          ? t('જાહેરાત મુકાઈ ગઈ.', 'The job is posted.')
          : t('આભાર! એડમિન ચકાસીને થોડા સમયમાં જાહેરાત મૂકશે.', 'Thank you! An admin will check the job and post it soon.'));
        return;
      }
      setError({
        field: result.detail[0],
        message: result.code === 'conflict'
          ? t('આ નોકરી આ નંબરથી પહેલેથી મોકલેલી છે.', 'This job has already been sent from this number.')
          : messages[result.detail[0]] ?? t('મોકલી શકાયું નહીં. ફરી પ્રયાસ કરો.', 'Could not send. Please try again.'),
      });
    });
  };

  const act = (job: Job, approve: boolean) => {
    if (!approve && !window.confirm(t(`“${job.title}” કાઢી નાખવી છે?`, `Delete “${job.title}”?`))) return;
    start(async () => {
      const result = approve ? await approveJobAction(job.id) : await removeJobAction(job.id);
      if (!result.ok) window.alert(t('થઈ શક્યું નહીં. ફરી પ્રયાસ કરો.', 'That did not work. Please try again.'));
    });
  };

  const input = (name: Field, label: string, placeholder: string, maxLength: number, optional = false) => (
    <div className="auth-field">
      <label className="auth-label" htmlFor={`job-${name}`}>
        {label} {optional && <span className="muted">{t('(ન લખો તો ચાલે)', '(optional)')}</span>}
      </label>
      <div className={`auth-input${error?.field === name ? ' invalid' : ''}`}>
        <input id={`job-${name}`} name={name} maxLength={maxLength} autoComplete="off" placeholder={placeholder} />
      </div>
    </div>
  );

  return (
    <div className="jobs">
      <div className="samaj-grid-head">
        <h2>{t('નોકરી શોધો અથવા આપો', 'Find a job, or offer one')}</h2>
        <p>{t('સમાજ માટે નોકરીઓ. ગમે તે પર સીધો ફોન કે WhatsApp કરો.', 'Jobs for the samaj. Call or WhatsApp about any of them directly.')}</p>
      </div>

      {sent && <output className="samaj-sent"><Check size={18} strokeWidth={2.6} />{sent}</output>}

      {adding ? (
        <form className="samaj-dir-form" noValidate onSubmit={submit} onChange={() => setError(null)}>
          <div className="samaj-dir-form-head">
            <b>{t('નોકરીની જાહેરાત', 'Post a job')}</b>
            <button type="button" className="samaj-dir-remove" aria-label={t('બંધ કરો', 'Close')} onClick={() => { setAdding(false); setError(null); }}>
              <X size={18} />
            </button>
          </div>
          <p className="samaj-dir-note">
            {t(
              'લૉગ ઇનની જરૂર નથી. એડમિન ચકાસે પછી જાહેરાત અને નંબર ૩૦ દિવસ બધાને દેખાશે.',
              'No login needed. Once an admin has checked it, everyone sees the job and the number for 30 days.',
            )}
          </p>
          {input('title', t('કયું કામ?', 'What is the job?'), t('દા.ત. એકાઉન્ટન્ટ, સેલ્સમેન', 'e.g. Accountant, salesman'), 80)}
          {input('company', t('દુકાન / ફર્મ / કંપની', 'Shop / firm / company'), t('નામ', 'Name'), 80)}
          {input('place', t('ક્યાં?', 'Where?'), t('દા.ત. રીંગ રોડ, સુરત', 'e.g. Ring Road, Surat'), 80)}
          <div className="auth-field">
            <label className="auth-label" htmlFor="job-kind">{t('સમય', 'Hours')}</label>
            <div className="auth-input select">
              <select id="job-kind" name="kind">
                {KINDS.map((key) => <option key={key} value={key}>{t(JOB_KINDS[key].gu, JOB_KINDS[key].en)}</option>)}
              </select>
            </div>
          </div>
          {input('pay', t('પગાર', 'Pay'), t('દા.ત. ₹15,000 – 20,000 મહિને', 'e.g. ₹15,000 – 20,000 a month'), 60, true)}
          <div className="auth-field">
            <label className="auth-label" htmlFor="job-details">
              {t('વધુ વિગત', 'More details')} <span className="muted">{t('(ન લખો તો ચાલે)', '(optional)')}</span>
            </label>
            <textarea
              id="job-details"
              name="details"
              className="decide-text"
              rows={4}
              maxLength={600}
              placeholder={t('અનુભવ, ભણતર, કામનો સમય…', 'Experience, education, working hours…')}
            />
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="job-phone">{t('મોબાઇલ નંબર', 'Mobile number')}</label>
            <div className={`auth-phone${error?.field === 'phone' ? ' invalid' : ''}`}>
              <span>+91</span>
              <input id="job-phone" name="phone" type="tel" inputMode="numeric" autoComplete="off" maxLength={14} placeholder="98765 43210" />
            </div>
          </div>
          {/* Hidden from people; a bot that fills every box fills this one too. */}
          <input className="samaj-dir-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          {error && <p role="alert" className="auth-error"><CircleHelp size={18} /><span>{error.message}</span></p>}
          <button type="submit" className="cta" disabled={pending}>
            {pending ? t('મોકલાઈ રહ્યું છે…', 'Sending…') : t('જાહેરાત મોકલો', 'Send the job')}
          </button>
        </form>
      ) : (
        <button type="button" className="samaj-dir-add" onClick={() => { setSent(''); setAdding(true); }}>
          <Plus size={17} strokeWidth={2.6} />
          {t('નોકરીની જાહેરાત મૂકો', 'Post a job')}
        </button>
      )}

      {jobs.length > 0 && (
        <>
          <search className="admin-search">
            <Search size={19} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('કામ, કંપની કે શહેર શોધો', 'Search work, company or city')}
              aria-label={t('નોકરી શોધો', 'Search jobs')}
              enterKeyHint="search"
            />
          </search>
          <fieldset className="member-chips" aria-label={t('નોકરીનો સમય', 'Kind of job')}>
            {[null, ...KINDS].map((key) => (
              <button key={key ?? 'all'} type="button" className="chip" aria-pressed={kind === key} onClick={() => setKind(key)}>
                {key ? t(JOB_KINDS[key].gu, JOB_KINDS[key].en) : t('બધી', 'All')}
              </button>
            ))}
          </fieldset>
        </>
      )}

      {shown.length === 0 ? (
        <p className="samaj-dir-empty">
          <Briefcase size={18} />
          {jobs.length === 0
            ? t('હજી કોઈ નોકરી નથી. પહેલી જાહેરાત તમે મૂકો.', 'No jobs yet. Be the first to post one.')
            : t('આવી કોઈ નોકરી મળી નહીં.', 'No job matches that.')}
        </p>
      ) : (
        <ul className="job-list">
          {shown.map((job) => {
            const hello = t(
              `નમસ્તે, સમાજ સેતુ પર “${job.title}” નોકરીની જાહેરાત જોઈ. મને રસ છે.`,
              `Hello, I saw the “${job.title}” job on Samaj Setu and I am interested.`,
            );
            return (
              <li key={job.id} className={job.waiting ? 'waiting' : undefined}>
                <div className="job-top">
                  <span className="job-kind">{t(JOB_KINDS[job.kind].gu, JOB_KINDS[job.kind].en)}</span>
                  <small>{job.waiting ? t('મંજૂરી બાકી', 'Waiting for approval') : timeAgo(job.posted_at, lang)}</small>
                  {job.removable && !job.waiting && (
                    <button type="button" className="samaj-dir-remove" aria-label={t(`“${job.title}” કાઢો`, `Delete “${job.title}”`)} disabled={pending} onClick={() => act(job, false)}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <h3>{job.title}</h3>
                <p><Building2 size={16} />{job.company}</p>
                <p><MapPin size={16} />{job.place}</p>
                {job.pay && <p className="job-pay"><Banknote size={16} />{job.pay}</p>}
                {job.details && <p className="job-details">{job.details}</p>}
                {job.waiting && <p><Phone size={16} /><a href={`tel:+91${job.phone}`}>{formatPhone(job.phone)}</a></p>}
                <div className="job-actions">
                  {job.waiting ? (
                    <>
                      <button type="button" className="cta" disabled={pending} onClick={() => act(job, true)}>
                        <Check size={18} />{t('મંજૂર કરો', 'Approve')}
                      </button>
                      <button type="button" className="secondary" disabled={pending} onClick={() => act(job, false)}>
                        <Trash2 size={17} />{t('કાઢી નાખો', 'Delete')}
                      </button>
                    </>
                  ) : (
                    <>
                      <a className="job-call" href={`tel:+91${job.phone}`}>
                        <Phone size={18} />{t('ફોન કરો', 'Call')}
                      </a>
                      <a className="job-wa" href={`https://wa.me/91${job.phone}?text=${encodeURIComponent(hello)}`} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={18} />WhatsApp
                      </a>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="job-safety">
        <ShieldAlert size={16} />
        {t(
          'નોકરી માટે કોઈને પૈસા ન આપો. કોઈ માંગે તો મદદ પેજ પરથી સ્વયંસેવકને જણાવો.',
          'Never pay anyone to get a job. If someone asks, tell a volunteer from the Help page.',
        )}
      </p>
    </div>
  );
}

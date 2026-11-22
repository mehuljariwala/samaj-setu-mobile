'use client';

import { useState, useTransition } from 'react';
import { Briefcase, Building2, CircleHelp, GraduationCap, Heart, Plus, Scale, Stethoscope, Trash2, Users, Vote, X } from 'lucide-react';

import { addDirectoryEntryAction, removeDirectoryEntryAction } from '@/app/actions/directory';
import type { DirectoryEntry } from '@/lib/data/directory';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';
import { SAMAJ_DIRECTORY } from '@/lib/samaj-directory';
import type { Bilingual, DirectoryCategoryId } from '@/lib/samaj-directory';

const ICONS: Record<DirectoryCategoryId, typeof Briefcase> = {
  teachers: GraduationCap,
  business: Briefcase,
  doctors: Stethoscope,
  lawyers: Scale,
  political: Vote,
  government: Building2,
};

/**
 * The filter at the top of home. The first tab is the marriage bureau (the
 * rest of home, passed in as children), then one tab per group of the samaj
 * directory; the chosen group's people show underneath, with a form to add
 * someone to that group. Families fill it in themselves, and each may remove
 * what it added.
 */
export function SamajDirectory({ lang, entries, children }: { lang: Lang; entries: DirectoryEntry[]; children: React.ReactNode }) {
  const t = translator(lang);
  const say = (text: Bilingual) => t(text.gu, text.en);
  const [selected, setSelected] = useState<DirectoryCategoryId | 'bureau'>('bureau');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [pending, start] = useTransition();
  const category = SAMAJ_DIRECTORY.find((c) => c.id === selected) ?? SAMAJ_DIRECTORY[0];
  const people = entries.filter((entry) => entry.category === category.id);

  const choose = (id: DirectoryCategoryId | 'bureau') => {
    setSelected(id);
    setError(null);
  };

  const closeForm = () => {
    setAdding(false);
    setName('');
    setRole('');
    setError(null);
  };

  const submit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      return setError({ field: 'name', message: t('નામ લખો.', 'Enter the name.') });
    }
    if (role.trim().length < 2) {
      return setError({ field: 'role', message: t(`${category.roleLabel.gu} લખો.`, `Enter the ${category.roleLabel.en.toLowerCase()}.`) });
    }
    setError(null);
    start(async () => {
      const result = await addDirectoryEntryAction({ category: category.id, name, role });
      if (result.ok) return closeForm();
      setError({
        field: result.detail[0],
        message: result.code === 'conflict'
          ? t('આ વ્યક્તિ આ યાદીમાં પહેલેથી છે.', 'This person is already on this list.')
          : result.detail[0] === 'limit'
            ? t('એક પરિવાર વધુમાં વધુ ૫૦ નામ ઉમેરી શકે.', 'A family can add at most 50 names.')
            : t('ઉમેરી શકાયું નહીં. ફરી પ્રયાસ કરો.', 'Could not add. Please try again.'),
      });
    });
  };

  const remove = (entry: DirectoryEntry) => {
    if (!window.confirm(t(`${entry.name}ને યાદીમાંથી કાઢી નાખવું છે?`, `Remove ${entry.name} from the list?`))) return;
    start(async () => {
      const result = await removeDirectoryEntryAction(entry.id);
      if (!result.ok) window.alert(t('કાઢી શકાયું નહીં. ફરી પ્રયાસ કરો.', 'Could not remove. Please try again.'));
    });
  };

  return (
    <div className="samaj-dir">
      <div className="member-chips" role="tablist" aria-label={t('શું જોવું છે', 'What to show')}>
        <button
          type="button"
          role="tab"
          id="samaj-dir-tab-bureau"
          aria-selected={selected === 'bureau'}
          aria-controls="samaj-dir-panel"
          className={`chip${selected === 'bureau' ? ' on' : ''}`}
          onClick={() => choose('bureau')}
        >
          <Heart size={16} />
          {t('મેરેજ બ્યુરો', 'Marriage bureau')}
        </button>
        {SAMAJ_DIRECTORY.map((c) => {
          const Icon = ICONS[c.id];
          const on = c.id === selected;
          const count = entries.filter((entry) => entry.category === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              id={`samaj-dir-tab-${c.id}`}
              aria-selected={on}
              aria-controls="samaj-dir-panel"
              className={`chip${on ? ' on' : ''}`}
              onClick={() => choose(c.id)}
            >
              <Icon size={16} />
              {say(c.tab)}
              {count > 0 && <i>{count}</i>}
            </button>
          );
        })}
      </div>

      {selected === 'bureau' ? (
        <div className="samaj-dir-bureau" role="tabpanel" id="samaj-dir-panel" aria-labelledby="samaj-dir-tab-bureau">{children}</div>
      ) : (
      <div className="samaj-dir-panel" role="tabpanel" id="samaj-dir-panel" aria-labelledby={`samaj-dir-tab-${category.id}`}>
        <h3>{say(category.title)}</h3>

        {people.length > 0 ? (
          <ul>
            {people.map((person) => (
              <li key={person.id}>
                <span aria-hidden="true">{person.name.trim().charAt(0)}</span>
                <div>
                  <b>{person.name}</b>
                  <small>{person.role}</small>
                </div>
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
        ) : (
          <p className="samaj-dir-empty">
            <Users size={18} />
            {t('હજી કોઈ નામ નથી. પહેલું નામ તમે ઉમેરો.', 'No names yet. Be the first to add one.')}
          </p>
        )}

        {adding ? (
          <form className="samaj-dir-form" noValidate onSubmit={submit}>
            <div className="samaj-dir-form-head">
              <b>{t('નવું નામ ઉમેરો', 'Add a name')}</b>
              <button type="button" className="samaj-dir-remove" aria-label={t('બંધ કરો', 'Close')} onClick={closeForm}>
                <X size={18} />
              </button>
            </div>
            <div className="auth-field">
              <label className="auth-label" htmlFor="samaj-dir-name">{t('નામ', 'Name')}</label>
              <div className={`auth-input${error?.field === 'name' ? ' invalid' : ''}`}>
                <input
                  id="samaj-dir-name"
                  value={name}
                  maxLength={80}
                  autoComplete="off"
                  placeholder={t('પૂરું નામ', 'Full name')}
                  onChange={(event) => { setName(event.target.value); setError(null); }}
                />
              </div>
            </div>
            <div className="auth-field">
              <label className="auth-label" htmlFor="samaj-dir-role">{say(category.roleLabel)}</label>
              <div className={`auth-input${error?.field === 'role' ? ' invalid' : ''}`}>
                <input
                  id="samaj-dir-role"
                  value={role}
                  maxLength={120}
                  autoComplete="off"
                  placeholder={say(category.rolePlaceholder)}
                  onChange={(event) => { setRole(event.target.value); setError(null); }}
                />
              </div>
            </div>
            {error && <p role="alert" className="auth-error"><CircleHelp size={18} /><span>{error.message}</span></p>}
            <button type="submit" className="cta" disabled={pending}>
              {pending ? t('ઉમેરાઈ રહ્યું છે…', 'Adding…') : t(`${say(category.tab)}માં ઉમેરો`, `Add to ${category.tab.en}`)}
            </button>
          </form>
        ) : (
          <button type="button" className="samaj-dir-add" onClick={() => setAdding(true)}>
            <Plus size={17} strokeWidth={2.6} />
            {t('નામ ઉમેરો', 'Add a name')}
          </button>
        )}
      </div>
      )}
    </div>
  );
}

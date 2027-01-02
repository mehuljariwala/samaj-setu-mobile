/**
 * Shared by the two places a family enters the candidate's registration
 * details: the registration itself, and the biodata screen once approved.
 */

export const CITIES = ['Surat', 'Ahmedabad', 'Vadodara', 'Rajkot', 'Mumbai'];

/** Today in India, YYYY-MM-DD: a birthday turns at midnight in Surat, not in UTC. */
function indiaToday(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
}

/**
 * The same day `years` years ago. 18 years before a leap year is never one, so
 * 29 February becomes the 28th, as Postgres makes it.
 */
function yearsAgo(years: number, now: Date): string {
  const today = indiaToday(now);
  return `${Number(today.slice(0, 4)) - years}${today.slice(4).replace('-02-29', '-02-28')}`;
}

/** The samaj's youngest age for a new registration. There is no oldest (since 2027-01-02). */
export const JOIN_AGE = 18;

/**
 * Whether a new registration may use this birth date. The database checks the
 * same rule (app.join_age_ok).
 */
export function joinAgeOk(iso: string, now = new Date()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso <= yearsAgo(JOIN_AGE, now);
}

/**
 * Computed once at module load rather than per render: calling Date.now()
 * during render makes the output depend on when React happens to re-run, which
 * the React compiler flags as impure. A day's drift in the selectable birth
 * dates is not worth an unstable render.
 */
const LOADED = new Date();
export const LATEST_BIRTH_DATE = yearsAgo(JOIN_AGE, LOADED);

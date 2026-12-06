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
 * The same day `years` years ago. Only the year changes, which stays a real
 * date for these offsets: 18 and 32 keep 29 February on a leap year until 2100.
 */
function yearsAgo(years: number, now: Date): string {
  const today = indiaToday(now);
  return `${Number(today.slice(0, 4)) - years}${today.slice(4)}`;
}

/** The samaj's ages for a new registration: 18 at least, and the 32nd birthday is the last day (2026-12-06). */
export const JOIN_AGE = { min: 18, max: 32 } as const;

/**
 * Whether a new registration may use this birth date. The database checks the
 * same rule (app.join_age_ok); families registered before it keep their access.
 */
export function joinAgeOk(iso: string, now = new Date()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= yearsAgo(JOIN_AGE.max, now) && iso <= yearsAgo(JOIN_AGE.min, now);
}

/**
 * Computed once at module load rather than per render: calling Date.now()
 * during render makes the output depend on when React happens to re-run, which
 * the React compiler flags as impure. A day's drift in the selectable birth
 * dates is not worth an unstable render.
 */
const LOADED = new Date();
export const LATEST_BIRTH_DATE = yearsAgo(JOIN_AGE.min, LOADED);
export const EARLIEST_BIRTH_DATE = yearsAgo(JOIN_AGE.max, LOADED);

import { describe, expect, it } from 'vitest';

import { joinAgeOk } from '@/lib/candidate-details';

// 6 Dec 2026, 01:00 in India, which is still 5 Dec in UTC.
const now = new Date('2026-12-05T19:30:00Z');

describe('joinAgeOk', () => {
  it('needs 18 years, by India’s date', () => {
    expect(joinAgeOk('2008-12-06', now)).toBe(true);
    expect(joinAgeOk('2008-12-07', now)).toBe(false);
  });

  it('has no oldest age', () => {
    expect(joinAgeOk('1996-12-05', now)).toBe(true);
    expect(joinAgeOk('1980-01-01', now)).toBe(true);
  });

  it('treats 29 February as the 28th in the years that have none, as the database does', () => {
    const leapDay = new Date('2028-02-29T06:00:00Z');
    expect(joinAgeOk('2010-02-28', leapDay)).toBe(true);
    expect(joinAgeOk('2010-03-01', leapDay)).toBe(false);
  });

  it('refuses anything that is not a date', () => {
    expect(joinAgeOk('', now)).toBe(false);
    expect(joinAgeOk('06/12/1999', now)).toBe(false);
  });
});

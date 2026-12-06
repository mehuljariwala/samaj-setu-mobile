import { describe, expect, it } from 'vitest';

import { joinAgeOk } from '@/lib/candidate-details';

// 6 Dec 2026, 01:00 in India, which is still 5 Dec in UTC.
const now = new Date('2026-12-05T19:30:00Z');

describe('joinAgeOk', () => {
  it('lets a new registration in up to and including the 32nd birthday, by India’s date', () => {
    expect(joinAgeOk('1994-12-06', now)).toBe(true);
    expect(joinAgeOk('1994-12-05', now)).toBe(false);
  });

  it('needs 18 years', () => {
    expect(joinAgeOk('2008-12-06', now)).toBe(true);
    expect(joinAgeOk('2008-12-07', now)).toBe(false);
  });

  it('refuses anything that is not a date', () => {
    expect(joinAgeOk('', now)).toBe(false);
    expect(joinAgeOk('06/12/1999', now)).toBe(false);
  });
});

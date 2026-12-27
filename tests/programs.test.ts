import { describe, expect, it } from 'vitest';

import { PROGRAMS, daysToGo, upcomingPrograms } from '@/lib/programs';

const [melo] = PROGRAMS;
const at = (iso: string) => new Date(`${iso}+05:30`);

describe('programs', () => {
  it('shows a program until it ends, then drops it', () => {
    expect(upcomingPrograms(at('2027-01-10T22:59:00'), [melo])).toEqual([melo]);
    expect(upcomingPrograms(at('2027-01-10T23:00:00'), [melo])).toEqual([]);
  });

  it('puts the next one first', () => {
    const later = { ...melo, id: 'later', start: '2027-02-01T10:00:00+05:30', end: '2027-02-01T12:00:00+05:30' };
    expect(upcomingPrograms(at('2026-12-27T12:00:00'), [later, melo]).map((p) => p.id)).toEqual([melo.id, 'later']);
  });

  it("counts days by India's midnight", () => {
    expect(daysToGo(melo, at('2026-12-27T12:00:00'))).toBe(14);
    expect(daysToGo(melo, at('2027-01-09T23:59:00'))).toBe(1);
    expect(daysToGo(melo, at('2027-01-10T00:01:00'))).toBe(0);
    expect(daysToGo(melo, at('2027-01-10T21:00:00'))).toBe(0);
  });

  it('every program ends after it starts and lists callable numbers', () => {
    for (const program of PROGRAMS) {
      expect(Date.parse(program.end)).toBeGreaterThan(Date.parse(program.start));
      for (const { phone } of program.contacts) expect(phone).toMatch(/^[6-9]\d{9}$/);
    }
  });
});

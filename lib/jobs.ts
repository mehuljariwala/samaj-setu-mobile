import type { Bilingual } from '@/lib/samaj-directory';

/** The kinds of job, as public.job_posts checks them (20261227000100), in the order they are offered. */
export const JOB_KINDS = {
  full_time: { gu: 'ફુલ ટાઇમ', en: 'Full time' },
  part_time: { gu: 'પાર્ટ ટાઇમ', en: 'Part time' },
  from_home: { gu: 'ઘરેથી કામ', en: 'Work from home' },
} satisfies Record<string, Bilingual>;

export type JobKind = keyof typeof JOB_KINDS;

import 'server-only';

import type { JobKind } from '@/lib/jobs';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { unwrap } from './errors';

/**
 * Jobs offered to the samaj (20261227000100). The RPCs check every field and
 * decide who may read, post, approve and remove; reading and posting work
 * signed out.
 */

export type Job = {
  id: string;
  title: string;
  company: string;
  place: string;
  kind: JobKind;
  pay: string | null;
  details: string | null;
  phone: string;
  posted_at: string;
  /** Not approved yet; only an admin is given these. */
  waiting: boolean;
  removable: boolean;
};

export type NewJob = Record<'title' | 'company' | 'place' | 'kind' | 'pay' | 'details' | 'phone', string>;

export async function listJobs(): Promise<Job[]> {
  const supabase = await createSupabaseServerClient();
  return unwrap(await supabase.rpc('job_posts')) as Job[];
}

/** True when it shows at once (an admin posted it), false when it waits for an admin. */
export async function addJob(job: NewJob): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  return unwrap(
    await supabase.rpc('add_job_post', {
      p_title: job.title, p_company: job.company, p_place: job.place, p_kind: job.kind,
      p_phone: job.phone, p_pay: job.pay, p_details: job.details,
    }),
  );
}

export async function approveJob(id: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('admin_approve_job_post', { p_id: id }));
}

export async function removeJob(id: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('remove_job_post', { p_id: id }));
}

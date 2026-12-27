'use server';

import { revalidatePath } from 'next/cache';

import { actionResult, type ActionResult } from '@/lib/data/errors';
import { addJob, approveJob, removeJob, type NewJob } from '@/lib/data/jobs';

/**
 * Jobs at /naukri. Anyone may post one signed out; the database checks the
 * fields and holds it back until an admin approves it. Only the pages that
 * show jobs are revalidated, as for the directory.
 */

function revalidateJobs() {
  revalidatePath('/naukri');
  revalidatePath('/admin');
}

/** `website` is a field people never see; a bot that fills every field fills it. */
export async function addJobAction(input: NewJob & { website?: string }): Promise<ActionResult<{ live: boolean }>> {
  return actionResult(async () => {
    if (input.website) return { live: false };
    const live = await addJob(input);
    revalidateJobs();
    return { live };
  });
}

export async function approveJobAction(id: string): Promise<ActionResult> {
  return actionResult(async () => {
    await approveJob(id);
    revalidateJobs();
    return null;
  });
}

export async function removeJobAction(id: string): Promise<ActionResult> {
  return actionResult(async () => {
    await removeJob(id);
    revalidateJobs();
    return null;
  });
}

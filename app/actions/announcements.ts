'use server';

import { revalidatePath } from 'next/cache';

import { actionResult, type ActionResult } from '@/lib/data/errors';
import * as announcements from '@/lib/data/announcements';

/** The RPCs re-check the caller: only a superadmin sends, only a signed-in phone saves. */

export async function sendAnnouncementAction(body: string): Promise<ActionResult<{ recipients: number; phones: number }>> {
  return actionResult(async () => {
    const result = await announcements.sendAnnouncement(body);
    revalidatePath('/', 'layout');
    return result;
  });
}

export async function savePushSubscriptionAction(subscription: unknown): Promise<ActionResult<null>> {
  return actionResult(async () => {
    await announcements.savePushSubscription(subscription);
    return null;
  });
}

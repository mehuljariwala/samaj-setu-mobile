import 'server-only';

import { SAMAJ } from '@/lib/org';
import { pushToPhones, type PushTarget } from '@/lib/push';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AppError, unwrap } from './errors';
import { requireAccountId, requireStaff } from './session';

/**
 * One message from the samaj to every family (20261212000300). Only a
 * superadmin sends; the RPCs refuse anyone else.
 */

export type SentAnnouncement = {
  id: string;
  body: string;
  sent_at: string;
  recipients: number;
  phones: number | null;
  read: number;
  sent_by: string | null;
};

export type AnnouncementPage = { families: number; phones: number; sent: SentAnnouncement[] };

export async function getAnnouncements(): Promise<AnnouncementPage> {
  await requireStaff();
  const supabase = await createSupabaseServerClient();
  return unwrap(await supabase.rpc('admin_announcements')) as unknown as AnnouncementPage;
}

/** In every family's notifications first, then on the phones that allowed alerts. */
export async function sendAnnouncement(body: string): Promise<{ recipients: number; phones: number }> {
  await requireStaff();
  const supabase = await createSupabaseServerClient();
  const sent = unwrap(await supabase.rpc('admin_send_announcement', { p_body: body })) as unknown as {
    id: string;
    recipients: number;
    subscriptions: PushTarget[];
  };

  const { delivered, gone } = await pushToPhones(sent.subscriptions, {
    title: SAMAJ.name.gu,
    body: body.trim(),
    url: '/notifications',
  });

  // The message is already out; a failed count must not read as a failed send and be sent again.
  const { error } = await supabase.rpc('admin_finish_announcement', { p_id: sent.id, p_phones: delivered, p_gone: gone });
  if (error) console.error('announcement count not saved', error.message);

  return { recipients: sent.recipients, phones: delivered };
}

/** This phone's push address, from the browser's PushSubscription. */
export async function savePushSubscription(subscription: unknown): Promise<void> {
  await requireAccountId();
  const sub = subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (typeof endpoint !== 'string' || typeof p256dh !== 'string' || typeof auth !== 'string') {
    throw new AppError('invalid', 'Not a push subscription.');
  }
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('save_push_subscription', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth }));
}

/** The newest message this family has not read yet, for the top of home. */
export async function unreadAnnouncement(): Promise<{ id: string; message: string; created_at: string } | null> {
  const supabase = await createSupabaseServerClient();
  const row = unwrap(
    await supabase
      .from('notifications')
      .select('id, payload, created_at')
      .eq('kind', 'announcement')
      .is('read_at', null)
      .order('created_at', { ascending: false })
      .limit(1),
  )[0];
  const message = (row?.payload as { message?: unknown } | undefined)?.message;
  return row && typeof message === 'string' ? { id: row.id, message, created_at: row.created_at } : null;
}

import 'server-only';

import { after } from 'next/server';

import { PHOTO_BYTES_PER_DAY } from '@/lib/photo-link';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

/*
 * A stored photo as a response the phone and the Vercel CDN keep, so storage is
 * asked only when the CDN has no copy.
 *
 * Every byte fetched from storage is counted against a daily allowance
 * (public.file_egress). Once today is over it, families see a plain tile
 * instead of photos until tomorrow, rather than the project being switched off
 * for the rest of the month as it was in October 2026.
 */

const PLACEHOLDER =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 5"><rect width="4" height="5" fill="#ece7e1"/></svg>';

export const refuse = (status: number) =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

/** Today's storage egress, or 0 if it cannot be read — a missing counter must not hide every photo. */
async function spentToday(): Promise<number> {
  const { data, error } = await createSupabaseAdminClient().rpc('file_egress', { p_add: 0 });
  if (error) console.error('file_egress unreadable', error.message);
  return error ? 0 : (data ?? 0);
}

/** The first of `objects` that exists in the bucket, kept for `seconds`. */
export async function photoResponse(bucket: string, objects: string[], seconds: number): Promise<Response> {
  if ((await spentToday()) >= PHOTO_BYTES_PER_DAY) {
    console.warn('file_egress: daily allowance used, serving placeholders');
    return new Response(PLACEHOLDER, {
      headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' },
    });
  }

  const storage = createSupabaseAdminClient().storage.from(bucket);
  for (const object of objects) {
    const { data } = await storage.download(object);
    if (!data) continue;

    after(async () => {
      const { error } = await createSupabaseAdminClient().rpc('file_egress', { p_add: data.size });
      if (error) console.error('file_egress not recorded', error.message);
    });

    return new Response(data, {
      headers: {
        'Content-Type': data.type || 'image/jpeg',
        'Cache-Control': `public, max-age=${seconds}, immutable`,
        'Vercel-CDN-Cache-Control': `max-age=${seconds}`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return refuse(404);
}

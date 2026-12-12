import 'server-only';

import webpush from 'web-push';

import { SAMAJ } from '@/lib/org';

/**
 * Phone alerts (web push, free). A phone that allowed notifications gave the
 * app a push address; this sends to those addresses through the browser's
 * own push service (Google's for Chrome on Android, Apple's for an iPhone
 * with the site on its home screen).
 *
 * The keys are generated once (`npx web-push generate-vapid-keys`) and set as
 * VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY. Without them, nothing is sent and
 * messages still reach every family in the app.
 */
export const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY ?? '';

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

/** How many the push services took, and the addresses gone for good (404, 410), to forget. */
export async function pushToPhones(
  targets: PushTarget[],
  message: { title: string; body: string; url: string },
): Promise<{ delivered: number; gone: string[] }> {
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!VAPID_PUBLIC_KEY || !privateKey || targets.length === 0) return { delivered: 0, gone: [] };

  const options = {
    vapidDetails: { subject: SAMAJ.site, publicKey: VAPID_PUBLIC_KEY, privateKey },
    // A phone that is off keeps it waiting at the push service for three days.
    TTL: 3 * 24 * 60 * 60,
    timeout: 10_000,
  };
  const payload = JSON.stringify(message);

  // shortcut: all at once; send in batches if the samaj passes a few thousand phones.
  const results = await Promise.allSettled(
    targets.map((target) =>
      webpush.sendNotification({ endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } }, payload, options)),
  );

  const gone: string[] = [];
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') return;
    const status = (result.reason as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) gone.push(targets[i].endpoint);
    else console.error('phone alert not sent', status ?? result.reason);
  });

  return { delivered: results.filter((result) => result.status === 'fulfilled').length, gone };
}

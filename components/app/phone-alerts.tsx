'use client';

import { useEffect, useState, useTransition } from 'react';
import { BellOff, BellRing, Check } from 'lucide-react';

import { savePushSubscriptionAction } from '@/app/actions/announcements';
import type { Lang } from '@/lib/i18n';
import { translator } from '@/lib/i18n';

/** The base64url key from the server as the bytes PushManager.subscribe wants. */
function keyBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** Which account this phone's alerts were last saved for, so a phone shared by two accounts follows whoever signed in. */
const SAVED_FOR = 'ss-alerts-account';

/**
 * Asks once whether this phone may show the samaj's messages as alerts
 * (20261212000300). Shown only where the browser can (Chrome on Android, an
 * iPhone with the site on its home screen) and only until the family says yes.
 */
export function PhoneAlerts({ lang, publicKey, accountId }: { lang: Lang; publicKey: string; accountId: string }) {
  const t = translator(lang);
  const [state, setState] = useState<'hidden' | 'ask' | 'on' | 'blocked'>('hidden');
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!publicKey || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    // A family that said no has chosen; it can still change that in the browser.
    if (Notification.permission === 'denied') return;
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => registration.pushManager.getSubscription())
      .then(async (subscription) => {
        if (!subscription) return setState('ask');
        if (localStorage.getItem(SAVED_FOR) === accountId) return;
        // Allowed before, under another account or before it was saved: save it for this one.
        const result = await savePushSubscriptionAction(subscription.toJSON());
        if (result.ok) localStorage.setItem(SAVED_FOR, accountId);
      })
      .catch((error: unknown) => console.error('phone alerts unavailable', error));
  }, [publicKey, accountId]);

  const turnOn = () =>
    start(async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(publicKey),
        });
        const result = await savePushSubscriptionAction(subscription.toJSON());
        if (!result.ok) return setState('ask');
        localStorage.setItem(SAVED_FOR, accountId);
        setState('on');
      } catch {
        setState(Notification.permission === 'denied' ? 'blocked' : 'ask');
      }
    });

  if (state === 'hidden') return null;

  if (state === 'on') {
    return (
      <output className="member-alert">
        <Check size={19} />
        <span>{t('આ ફોન પર સમાજના સંદેશા આવશે.', 'Samaj messages will now come to this phone.')}</span>
      </output>
    );
  }

  if (state === 'blocked') {
    return (
      <output className="member-alert">
        <BellOff size={19} />
        <span>
          {t(
            'આ ફોને સૂચનાઓ બંધ રાખી છે. બ્રાઉઝરના સેટિંગમાં આ સાઇટ માટે Notifications ચાલુ કરો.',
            'Notifications are blocked on this phone. Allow them for this site in the browser settings.',
          )}
        </span>
      </output>
    );
  }

  return (
    <button type="button" className="member-alert" onClick={turnOn} disabled={pending}>
      <BellRing size={19} />
      <span>
        {t(
          'મીટિંગ અને સમાજના સંદેશા આ ફોન પર મેળવો — અહીં દબાવો અને “Allow” કરો.',
          'Get meetings and samaj messages on this phone — tap here and choose “Allow”.',
        )}
      </span>
    </button>
  );
}

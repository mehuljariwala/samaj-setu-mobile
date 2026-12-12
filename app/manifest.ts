import type { MetadataRoute } from 'next';

import { SAMAJ } from '@/lib/org';

/**
 * Lets a phone add the site to its home screen. An iPhone shows phone alerts
 * only for a site added this way (components/app/phone-alerts.tsx).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `સમાજ સેતુ · ${SAMAJ.name.gu}`,
    short_name: 'સમાજ સેતુ',
    description: `${SAMAJ.name.gu}: જીવનસાથી અને સમાજ ડિરેક્ટરી`,
    lang: 'gu',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}

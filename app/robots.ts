import type { MetadataRoute } from 'next';

import { SAMAJ } from '@/lib/org';

/** Crawling is open; each page's own robots tag decides what Google may list (app/layout.tsx). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: ['/', '/media/catalog/'], disallow: ['/api/', '/media/'] },
    sitemap: `${SAMAJ.site}/sitemap.xml`,
  };
}

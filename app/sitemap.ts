import type { MetadataRoute } from 'next';

import { SAMAJ } from '@/lib/org';
import { DIRECTORY_CATEGORY_IDS } from '@/lib/samaj-directory';

/** The public pages, one per directory list, so Google finds each kind's people. */
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number) => ({ url: `${SAMAJ.site}${path}`, priority });
  return [
    page('/', 1),
    page('/samaj', 0.9),
    ...DIRECTORY_CATEGORY_IDS.map((k) => page(`/samaj?k=${k}`, 0.7)),
    page('/jivansathi', 0.8),
    page('/naukri', 0.8),
    page('/karyakram', 0.8),
    page('/catalog', 0.8),
    page('/support', 0.6),
    page('/donate', 0.5),
  ];
}

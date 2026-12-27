import { CATALOG_PHOTO } from '@/lib/catalog';
import { photoResponse, refuse } from '@/lib/media-response';
import { BUCKETS } from '@/lib/storage';

/*
 * A photo in a business catalog. Unsigned, because catalogs are public and
 * their links have to keep working in a WhatsApp preview; a photo's name is a
 * random id, so one still waiting for an admin cannot be guessed. A week in
 * the cache, so a deleted photo is gone everywhere within one.
 */
export async function GET(request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  if (new URL(request.url).search) return refuse(400);
  if (!CATALOG_PHOTO.test(file)) return refuse(404);
  return photoResponse(BUCKETS.catalog, [file], 7 * 24 * 60 * 60);
}

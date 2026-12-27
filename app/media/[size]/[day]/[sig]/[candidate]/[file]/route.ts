import { photoResponse, refuse } from '@/lib/media-response';
import { openPhotoLink } from '@/lib/photo-link';
import { BUCKETS } from '@/lib/storage';

/*
 * A photo, by the /media link lib/photo-link.ts signed for it.
 *
 * The database decided who may see the photo before the link was signed, so
 * this checks the signature and reads no session. Without a cookie the answer
 * is the same for everyone, and the Vercel CDN keeps it and gives it to the
 * next family without running this again (proxy.ts leaves /media alone for the
 * same reason).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ size: string; day: string; sig: string; candidate: string; file: string }> },
) {
  // A query string would make a new CDN entry, and so a new download, for the
  // same photo. Nothing the app links to has one.
  if (new URL(request.url).search) return refuse(400);

  const { size, day, sig, candidate, file } = await context.params;
  const link = openPhotoLink(size, day, sig, `${candidate}/${file}`);
  if (!link) return refuse(404);

  // The phone keeps it for as long as the link works; so does the CDN.
  return photoResponse(BUCKETS.photo, link.objects, link.secondsLeft);
}

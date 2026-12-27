import 'server-only';

import { cookies } from 'next/headers';
import { cache } from 'react';

import { MAX_CATALOG_PHOTO_BYTES, type CatalogData } from '@/lib/catalog';
import { COOKIE_MAX_AGE } from '@/lib/i18n';
import { BUCKETS } from '@/lib/storage';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AppError, unwrap, unwrapMaybe } from './errors';

/**
 * Business catalogs (20261227000300). The RPCs check every field and decide
 * who may see, change and approve one.
 *
 * Someone who makes one without logging in is known by a key, which stays in
 * this phone's cookie, one cookie per catalog.
 */

export type CatalogCard = {
  slug: string;
  name: string;
  place: string;
  cover: string;
  item_names: string;
  items: number;
  /** Something in it waits for an admin; only an admin is told. */
  waiting: boolean;
};

export type Catalog = {
  slug: string;
  /** What everyone sees; null until it is first approved. */
  data: CatalogData | null;
  /** What waits for an admin; only its maker and an admin are given it. */
  draft: CatalogData | null;
  editable: boolean;
  admin: boolean;
};

const KEY_COOKIE = 'catalog-';
const isSlug = (slug: string) => /^[0-9a-f]{8}$/.test(slug);
const keyFor = async (slug: string) => (await cookies()).get(KEY_COOKIE + slug)?.value;

export async function listCatalogs(): Promise<CatalogCard[]> {
  const supabase = await createSupabaseServerClient();
  return unwrap(await supabase.rpc('catalogs')) as CatalogCard[];
}

/** Once per request, for the page and its metadata. */
export const getCatalog = cache(async (slug: string): Promise<Catalog | null> => {
  if (!isSlug(slug)) return null;
  const supabase = await createSupabaseServerClient();
  return unwrapMaybe(await supabase.rpc('catalog', { p_slug: slug, p_key: await keyFor(slug) })) as Catalog | null;
});

/** The catalogs made on this phone. */
export async function myCatalogs(): Promise<Catalog[]> {
  const slugs = (await cookies()).getAll()
    .filter(({ name }) => name.startsWith(KEY_COOKIE))
    .map(({ name }) => name.slice(KEY_COOKIE.length));
  const found = await Promise.all(slugs.slice(0, 5).map((slug) => getCatalog(slug)));
  return found.filter((catalog): catalog is Catalog => !!catalog?.editable);
}

export async function saveCatalog(data: CatalogData, slug?: string): Promise<{ slug: string; live: boolean }> {
  const supabase = await createSupabaseServerClient();
  const saved = unwrap(await supabase.rpc('save_catalog', {
    p_data: data as unknown as Json, p_slug: slug, p_key: slug && (await keyFor(slug)),
  })) as unknown as { slug: string; key?: string; live: boolean };
  if (saved.key) {
    (await cookies()).set(KEY_COOKIE + saved.slug, saved.key, {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: COOKIE_MAX_AGE, path: '/',
    });
  }
  return { slug: saved.slug, live: saved.live };
}

export async function decideCatalog(slug: string, approve: boolean): Promise<void> {
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('admin_decide_catalog', { p_slug: slug, p_approve: approve }));
}

export async function removeCatalog(slug: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('remove_catalog', { p_slug: slug, p_key: await keyFor(slug) }));
  (await cookies()).delete(KEY_COOKIE + slug);
}

/**
 * Stores one photo and returns its name. A visitor has no session a storage
 * policy could go by, so the app server stores it, after checking it is a
 * small JPEG and that there is room.
 */
export async function storeCatalogPhoto(file: unknown): Promise<string> {
  if (!(file instanceof File) || file.size > MAX_CATALOG_PHOTO_BYTES) throw new AppError('invalid', 'photo', ['photo']);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new AppError('invalid', 'photo', ['photo']);

  const admin = createSupabaseAdminClient();
  if (!unwrap(await admin.rpc('catalog_room'))) throw new AppError('invalid', 'full', ['full']);
  const photo = `${crypto.randomUUID()}.jpg`;
  const { error } = await admin.storage.from(BUCKETS.catalog).upload(photo, bytes, { contentType: 'image/jpeg' });
  if (error) throw error;
  return photo;
}

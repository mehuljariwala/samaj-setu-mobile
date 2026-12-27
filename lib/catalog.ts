/** A business catalog as public.catalogs keeps it (20261227000300), which checks all of this again. */
export type CatalogItem = { photo: string; name: string; price: string };
export type CatalogData = { name: string; place: string; phone: string; about: string; items: CatalogItem[] };

export const MAX_CATALOG_ITEMS = 10;
/** The bucket's own limit; a shrunk photo is about 100 KB. */
export const MAX_CATALOG_PHOTO_BYTES = 600 * 1024;

export const CATALOG_PHOTO = /^[0-9a-f-]{36}\.jpg$/;
export const catalogPhotoUrl = (photo: string) => `/media/catalog/${photo}`;

'use server';

import { revalidatePath } from 'next/cache';

import type { CatalogData } from '@/lib/catalog';
import { decideCatalog, removeCatalog, saveCatalog, storeCatalogPhoto } from '@/lib/data/catalogs';
import { actionResult, type ActionResult } from '@/lib/data/errors';

/** Business catalogs at /catalog. They work signed out; the database decides who may change what. */

function revalidateCatalogs() {
  revalidatePath('/catalog');
  revalidatePath('/catalog/[slug]', 'page');
  revalidatePath('/admin');
}

export async function uploadCatalogPhotoAction(form: FormData): Promise<ActionResult<{ photo: string }>> {
  return actionResult(async () => ({ photo: await storeCatalogPhoto(form.get('photo')) }));
}

export async function saveCatalogAction(data: CatalogData, slug?: string): Promise<ActionResult<{ slug: string; live: boolean }>> {
  return actionResult(async () => {
    const saved = await saveCatalog(data, slug);
    revalidateCatalogs();
    return saved;
  });
}

export async function decideCatalogAction(slug: string, approve: boolean): Promise<ActionResult> {
  return actionResult(async () => {
    await decideCatalog(slug, approve);
    revalidateCatalogs();
    return null;
  });
}

export async function removeCatalogAction(slug: string): Promise<ActionResult> {
  return actionResult(async () => {
    await removeCatalog(slug);
    revalidateCatalogs();
    return null;
  });
}

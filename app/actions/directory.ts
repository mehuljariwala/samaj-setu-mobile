'use server';

import { revalidatePath } from 'next/cache';

import { AppError, actionResult, type ActionResult } from '@/lib/data/errors';
import { addDirectoryEntry, removeDirectoryEntry } from '@/lib/data/directory';
import { isDirectoryCategory } from '@/lib/samaj-directory';

/**
 * Adding to and removing from the samaj directory on home. Only home shows
 * it, so only home is revalidated (a layout-wide revalidate would also throw
 * away every cached photo link; see the free-plan notes).
 */

export async function addDirectoryEntryAction(input: {
  category: string;
  name: string;
  role: string;
}): Promise<ActionResult<{ id: string }>> {
  return actionResult(async () => {
    if (!isDirectoryCategory(input.category)) throw new AppError('invalid', 'category', ['category']);
    const name = input.name.trim();
    const role = input.role.trim();
    if (name.length < 2 || name.length > 80) throw new AppError('invalid', 'name', ['name']);
    if (role.length < 2 || role.length > 120) throw new AppError('invalid', 'role', ['role']);
    const id = await addDirectoryEntry(input.category, name, role);
    revalidatePath('/home');
    return { id };
  });
}

export async function removeDirectoryEntryAction(id: string): Promise<ActionResult> {
  return actionResult(async () => {
    await removeDirectoryEntry(id);
    revalidatePath('/home');
    return null;
  });
}

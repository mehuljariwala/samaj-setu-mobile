'use server';

import { revalidatePath } from 'next/cache';

import { AppError, actionResult, type ActionResult } from '@/lib/data/errors';
import {
  addDirectoryEntry, approveDirectoryEntry, listDirectory, removeDirectoryEntry, type DirectoryEntry,
} from '@/lib/data/directory';
import { isValidLocalPhone, normalizeLocalPhone } from '@/lib/phone';
import { isDirectoryCategory } from '@/lib/samaj-directory';

/**
 * The samaj directory, on the opening screen and on home. These work signed
 * out: anyone may read it and suggest a name (the database holds a suggestion
 * back until an admin approves it). Only the pages that show the counts are
 * revalidated: a layout-wide revalidate would also throw away every cached
 * photo link (see the free-plan notes).
 */

function revalidateDirectory() {
  revalidatePath('/');
  revalidatePath('/home');
  revalidatePath('/admin');
  revalidatePath('/admin/directory');
}

export async function listDirectoryAction(category: string): Promise<ActionResult<DirectoryEntry[]>> {
  return actionResult(async () => {
    if (!isDirectoryCategory(category)) throw new AppError('invalid', 'category', ['category']);
    return listDirectory(category);
  });
}

export async function addDirectoryEntryAction(input: {
  category: string;
  name: string;
  role: string;
  phone: string;
  address: string;
  /** A field people never see; a bot that fills every field fills it. */
  website?: string;
}): Promise<ActionResult<{ live: boolean }>> {
  return actionResult(async () => {
    if (input.website) return { live: false };
    if (!isDirectoryCategory(input.category)) throw new AppError('invalid', 'category', ['category']);
    const name = input.name.trim();
    const role = input.role.trim();
    const address = input.address.trim();
    if (name.length < 2 || name.length > 80) throw new AppError('invalid', 'name', ['name']);
    if (role.length < 2 || role.length > 120) throw new AppError('invalid', 'role', ['role']);
    if (!isValidLocalPhone(input.phone)) throw new AppError('invalid', 'phone', ['phone']);
    if (address.length === 1 || address.length > 200) throw new AppError('invalid', 'address', ['address']);
    const live = await addDirectoryEntry(input.category, { name, role, phone: normalizeLocalPhone(input.phone), address });
    if (live) revalidateDirectory();
    else revalidatePath('/admin');
    return { live };
  });
}

export async function approveDirectoryEntryAction(id: string): Promise<ActionResult> {
  return actionResult(async () => {
    await approveDirectoryEntry(id);
    revalidateDirectory();
    return null;
  });
}

export async function removeDirectoryEntryAction(id: string): Promise<ActionResult> {
  return actionResult(async () => {
    await removeDirectoryEntry(id);
    revalidateDirectory();
    return null;
  });
}

import 'server-only';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isDirectoryCategory, type DirectoryCategoryId, type DirectoryCounts } from '@/lib/samaj-directory';
import { unwrap } from './errors';

/**
 * The samaj directory. The RPCs decide who may read, add, approve and remove
 * (20261103000100, 20261206000200); this layer only shapes the rows. Reading
 * works signed out: the opening screen shows it to everyone.
 */

export type DirectoryEntry = {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  address: string | null;
  removable: boolean;
};

export type WaitingDirectoryEntry = Omit<DirectoryEntry, 'removable'> & {
  category: DirectoryCategoryId;
  fromFamily: boolean;
  createdAt: string;
};

/** How many approved people each group has; the lists are read when a group is opened. */
export async function directoryCounts(): Promise<DirectoryCounts> {
  const supabase = await createSupabaseServerClient();
  const rows = unwrap(await supabase.rpc('samaj_directory_counts'));
  return Object.fromEntries(
    rows.flatMap((row) => (isDirectoryCategory(row.category) ? [[row.category, row.people ?? 0]] : [])),
  );
}

export async function listDirectory(category: DirectoryCategoryId): Promise<DirectoryEntry[]> {
  const supabase = await createSupabaseServerClient();
  const rows = unwrap(await supabase.rpc('samaj_directory', { p_category: category }));
  return rows.flatMap((row) =>
    row.id && row.name && row.role
      ? [{ id: row.id, name: row.name, role: row.role, phone: row.phone, address: row.address, removable: !!row.removable }]
      : [],
  );
}

/** True when it shows at once (an admin added it), false when it waits for an admin. */
export async function addDirectoryEntry(
  category: DirectoryCategoryId,
  entry: { name: string; role: string; phone: string; address: string },
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  return unwrap(
    await supabase.rpc('add_samaj_directory_entry', {
      p_category: category, p_name: entry.name, p_role: entry.role, p_phone: entry.phone, p_address: entry.address,
    }),
  );
}

export async function listWaitingDirectory(): Promise<WaitingDirectoryEntry[]> {
  const supabase = await createSupabaseServerClient();
  const rows = unwrap(await supabase.rpc('admin_samaj_directory_waiting'));
  return rows.flatMap((row) =>
    row.id && row.name && row.role && row.created_at && isDirectoryCategory(row.category)
      ? [{
          id: row.id, category: row.category, name: row.name, role: row.role,
          phone: row.phone, address: row.address, fromFamily: !!row.from_family, createdAt: row.created_at,
        }]
      : [],
  );
}

export async function approveDirectoryEntry(id: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('admin_approve_samaj_directory_entry', { p_id: id }));
}

export async function removeDirectoryEntry(id: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('remove_samaj_directory_entry', { p_id: id }));
}

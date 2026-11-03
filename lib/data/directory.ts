import 'server-only';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isDirectoryCategory, type DirectoryCategoryId } from '@/lib/samaj-directory';
import { unwrap } from './errors';

/**
 * The samaj directory on home. The RPCs decide who may read, add and remove
 * (20261103000100); this layer only shapes the rows.
 */

export type DirectoryEntry = {
  id: string;
  category: DirectoryCategoryId;
  name: string;
  role: string;
  mine: boolean;
  removable: boolean;
};

export async function listDirectory(): Promise<DirectoryEntry[]> {
  const supabase = await createSupabaseServerClient();
  const rows = unwrap(await supabase.rpc('samaj_directory'));
  return rows.flatMap((row) =>
    row.id && row.name && row.role && isDirectoryCategory(row.category)
      ? [{
          id: row.id,
          category: row.category,
          name: row.name,
          role: row.role,
          mine: !!row.mine,
          removable: !!row.removable,
        }]
      : [],
  );
}

export async function addDirectoryEntry(category: DirectoryCategoryId, name: string, role: string): Promise<string> {
  const supabase = await createSupabaseServerClient();
  return unwrap(
    await supabase.rpc('add_samaj_directory_entry', { p_category: category, p_name: name, p_role: role }),
  );
}

export async function removeDirectoryEntry(id: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  unwrap(await supabase.rpc('remove_samaj_directory_entry', { p_id: id }));
}

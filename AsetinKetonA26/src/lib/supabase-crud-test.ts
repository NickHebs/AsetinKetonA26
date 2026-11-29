import { getSupabaseClient } from '@/lib/supabase';

const table = 'supabase_connection_tests';

export type SupabaseTestRecord = {
  id: string;
  message: string;
  created_at: string;
  updated_at: string;
};

export async function checkSupabaseConnection() {
  const { data, error } = await getSupabaseClient()
    .from(table)
    .select('id')
    .limit(1);

  if (error) {
    throw error;
  }

  return {
    connected: true,
    visibleTestRecords: data.length,
  };
}

export async function createSupabaseTestRecord(): Promise<SupabaseTestRecord> {
  const { data, error } = await getSupabaseClient()
    .from(table)
    .insert({
      message: 'Enregistrement de test Supabase',
    })
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error('Supabase n’a pas retourne la ligne creee.');
  }

  return data;
}

export async function readSupabaseTestRecord(
  id: string
): Promise<SupabaseTestRecord> {
  const { data, error } = await getSupabaseClient()
    .from(table)
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error('La ligne de test est introuvable.');
  }

  return data;
}

export async function updateSupabaseTestRecord(
  id: string
): Promise<SupabaseTestRecord> {
  const { data, error } = await getSupabaseClient()
    .from(table)
    .update({ message: 'Enregistrement Supabase modifie' })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error('La ligne de test est introuvable.');
  }

  return data;
}

export async function deleteSupabaseTestRecord(
  id: string
): Promise<{ id: string }> {
  const { data, error } = await getSupabaseClient()
    .from(table)
    .delete()
    .eq('id', id)
    .select('id')
    .single();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error('La ligne de test est introuvable.');
  }

  return data;
}

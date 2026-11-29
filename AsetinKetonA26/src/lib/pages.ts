import { getSupabaseClient } from '@/lib/supabase';

export type FollowablePage = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  avatar_url: string | null;
};

export const PAGE_CATEGORY_LABELS: Record<string, string> = {
  association: 'Association',
  cafeteria: 'Cafétéria',
  lieu: 'Lieu',
  activite: 'Activité',
  service: 'Service',
  autre: 'Autre',
};

function sanitizeSearchQuery(query: string): string {
  return query
    .trim()
    .replace(/[%,()\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Recherche publique d'une page par nom ou slug. */
export async function searchFollowablePages(query: string): Promise<FollowablePage[]> {
  const cleaned = sanitizeSearchQuery(query);

  if (cleaned.length < 2) {
    return [];
  }

  const { data, error } = await getSupabaseClient()
    .from('organizations')
    .select('id, name, slug, description, category, avatar_url')
    .or(`name.ilike.%${cleaned}%,slug.ilike.%${cleaned}%`)
    .order('name', { ascending: true })
    .limit(8);

  if (error) {
    throw error;
  }

  return (data ?? []) as FollowablePage[];
}

/** Pages déjà suivies par l'utilisateur connecté. */
export async function getFollowedPageIds(): Promise<string[]> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!authData.user) {
    return [];
  }

  const { data, error } = await supabase
    .from('follows')
    .select('organization_id')
    .eq('user_id', authData.user.id);

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => row.organization_id as string);
}

/** Abonne ou désabonne l'utilisateur connecté d'une page (RLS côté serveur). */
export async function setPageFollow(organizationId: string, follow: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!authData.user) {
    throw new Error('Connecte-toi pour t’abonner à une page.');
  }

  if (follow) {
    const { error } = await supabase.from('follows').upsert(
      {
        user_id: authData.user.id,
        organization_id: organizationId,
      },
      { onConflict: 'user_id,organization_id' }
    );

    if (error) {
      throw error;
    }
    return;
  }

  const { error } = await supabase
    .from('follows')
    .delete()
    .eq('user_id', authData.user.id)
    .eq('organization_id', organizationId);

  if (error) {
    throw error;
  }
}

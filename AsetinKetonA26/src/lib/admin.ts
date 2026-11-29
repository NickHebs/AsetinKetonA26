import { getSupabaseClient } from '@/lib/supabase';

export const ORGANIZATION_CATEGORIES = [
  'association',
  'cafeteria',
  'lieu',
  'activite',
  'service',
  'autre',
] as const;

export type OrganizationCategory = (typeof ORGANIZATION_CATEGORIES)[number];

export type AdminOrganization = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: OrganizationCategory;
  is_verified: boolean;
};

export type AdminProfile = {
  id: string;
  display_name: string;
  idul: string | null;
  avatar_url: string | null;
  program: string | null;
};

export type OrganizationMember = {
  user_id: string;
  role: 'owner' | 'editor';
  display_name: string;
  idul: string | null;
};

/** Le bouton d'administration n'apparaît que si le profil dit `is_admin = true`. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    return false;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (error) {
    return false;
  }

  return Boolean(data?.is_admin);
}

function sanitizeSearchQuery(query: string): string {
  return query
    .trim()
    .replace(/[%,()\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function listOrganizations(): Promise<AdminOrganization[]> {
  const { data, error } = await getSupabaseClient()
    .from('organizations')
    .select('id, name, slug, description, category, is_verified')
    .order('name', { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []) as AdminOrganization[];
}

/** Recherche une page par nom ou slug. */
export async function searchOrganizations(query: string): Promise<AdminOrganization[]> {
  const cleaned = sanitizeSearchQuery(query);

  if (cleaned.length < 2) {
    return [];
  }

  const { data, error } = await getSupabaseClient()
    .from('organizations')
    .select('id, name, slug, description, category, is_verified')
    .or(`name.ilike.%${cleaned}%,slug.ilike.%${cleaned}%`)
    .limit(8);

  if (error) {
    throw error;
  }

  return (data ?? []) as AdminOrganization[];
}

/** Recherche une personne par nom affiché ou IDUL (les courriels ne sont pas dans `profiles`). */
export async function searchProfiles(
  query: string,
  excludeUserIds: string[] = []
): Promise<AdminProfile[]> {
  const cleaned = sanitizeSearchQuery(query);

  if (cleaned.length < 2) {
    return [];
  }

  const excludedIds = excludeUserIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const builder = getSupabaseClient()
    .from('profiles')
    .select('id, display_name, idul, avatar_url, program')
    .or(`display_name.ilike.%${cleaned}%,idul.ilike.%${cleaned}%`);

  if (excludedIds.length > 0) {
    builder.not('id', 'in', `(${excludedIds.join(',')})`);
  }

  const { data, error } = await builder.limit(8);

  if (error) {
    throw error;
  }

  return (data ?? []) as AdminProfile[];
}

export async function createOrganization(input: {
  name: string;
  slug: string;
  description: string | null;
  category: OrganizationCategory;
  isVerified: boolean;
}): Promise<AdminOrganization> {
  const slug = input.slug.trim().toLowerCase();

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('Le slug doit être en minuscules, sans accent, avec des tirets entre les mots.');
  }

  const { data, error } = await getSupabaseClient()
    .from('organizations')
    .insert({
      name: input.name.trim(),
      slug,
      description: input.description?.trim() || null,
      category: input.category,
      is_verified: input.isVerified,
    })
    .select('id, name, slug, description, category, is_verified')
    .single();

  if (error) {
    throw error;
  }

  return data as AdminOrganization;
}

/** Ajoute ou met à jour le rôle d'un membre. La RLS refuse si l'appelant n'est pas admin. */
export async function addOrganizationMember(input: {
  organizationId: string;
  userId: string;
  role: 'owner' | 'editor';
}): Promise<void> {
  const { error } = await getSupabaseClient().from('organization_members').upsert(
    {
      organization_id: input.organizationId,
      user_id: input.userId,
      role: input.role,
    },
    { onConflict: 'organization_id,user_id' }
  );

  if (error) {
    throw error;
  }
}

export async function listOrganizationMembers(
  organizationId: string
): Promise<OrganizationMember[]> {
  const supabase = getSupabaseClient();
  const { data: memberships, error: membershipsError } = await supabase
    .from('organization_members')
    .select('user_id, role')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: true });

  if (membershipsError) {
    throw membershipsError;
  }

  if (!memberships?.length) {
    return [];
  }

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, display_name, idul')
    .in(
      'id',
      memberships.map((membership) => membership.user_id)
    );

  if (profilesError) {
    throw profilesError;
  }

  const profilesById = new Map(
    (profiles ?? []).map((profile) => [
      profile.id as string,
      profile as { display_name: string; idul: string | null },
    ])
  );

  return memberships.map((membership) => {
    const profile = profilesById.get(membership.user_id);
    return {
      user_id: membership.user_id,
      role: membership.role === 'owner' ? 'owner' : 'editor',
      display_name: profile?.display_name || profile?.idul || 'Personne',
      idul: profile?.idul ?? null,
    };
  });
}

export async function removeOrganizationMember(
  organizationId: string,
  userId: string
): Promise<void> {
  const { error } = await getSupabaseClient()
    .from('organization_members')
    .delete()
    .eq('organization_id', organizationId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

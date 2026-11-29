import { getSupabaseClient } from '@/lib/supabase';

export type ProfileOrganization = {
  id: string;
  name: string;
  slug: string;
  avatar_url: string | null;
  category: string | null;
};

export type CurrentUserProfile = {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  idul: string | null;
  program: string | null;
  isAdmin: boolean;
  createdAt: string;
  managedOrganizations: ProfileOrganization[];
  followedOrganizations: ProfileOrganization[];
};

type ProfileRow = {
  display_name: string | null;
  avatar_url: string | null;
  idul: string | null;
  program: string | null;
  is_admin: boolean | null;
  created_at: string | null;
};

type OrganizationRow = {
  id: string;
  name: string;
  slug: string;
  avatar_url: string | null;
  category: string | null;
};

type JoinedOrganizationRow = { organizations: OrganizationRow | null };

function normalizeOrganizations(rows: JoinedOrganizationRow[]): ProfileOrganization[] {
  return rows
    .map((row) => row.organizations)
    .filter((organization): organization is OrganizationRow => Boolean(organization))
    .map((organization) => ({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      avatar_url: organization.avatar_url,
      category: organization.category,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** Profil complet de l'utilisateur connecté, avec ses pages et ses abonnements. */
export async function getCurrentUserProfile(): Promise<CurrentUserProfile | null> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }

  const user = authData.user;

  if (!user) {
    return null;
  }

  const [profileResult, membershipsResult, followsResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('display_name, avatar_url, idul, program, is_admin, created_at')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('organization_members')
      .select('organizations (id, name, slug, avatar_url, category)')
      .eq('user_id', user.id),
    supabase
      .from('follows')
      .select('organizations (id, name, slug, avatar_url, category)')
      .eq('user_id', user.id),
  ]);

  if (profileResult.error) {
    throw profileResult.error;
  }

  if (membershipsResult.error) {
    throw membershipsResult.error;
  }

  if (followsResult.error) {
    throw followsResult.error;
  }

  const profile = profileResult.data as ProfileRow | null;
  const metadata = (user.user_metadata ?? {}) as {
    display_name?: string;
    avatar_url?: string;
    idul?: string;
    program?: string;
  };

  return {
    id: user.id,
    email: user.email ?? null,
    displayName:
      profile?.display_name?.trim() ||
      metadata.display_name?.trim() ||
      user.email?.split('@')[0] ||
      'Personne',
    avatarUrl: profile?.avatar_url || metadata.avatar_url || null,
    idul: profile?.idul || metadata.idul || null,
    program: profile?.program || metadata.program || null,
    isAdmin: Boolean(profile?.is_admin),
    createdAt: profile?.created_at || user.created_at,
    managedOrganizations: normalizeOrganizations(
      (membershipsResult.data ?? []) as unknown as JoinedOrganizationRow[]
    ),
    followedOrganizations: normalizeOrganizations(
      (followsResult.data ?? []) as unknown as JoinedOrganizationRow[]
    ),
  };
}

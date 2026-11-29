import { listOrganizations } from '@/lib/admin';
import { getManagedOrganizations } from '@/lib/posts';
import { getSupabaseClient } from '@/lib/supabase';

export type CalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  coverUrl: string | null;
  organization: {
    id: string;
    name: string;
    avatar_url: string | null;
  } | null;
  location: {
    id: string;
    name: string;
    building: string | null;
  } | null;
};

type EventRow = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  cover_url: string | null;
  organizations: { id: string; name: string; avatar_url: string | null } | null;
  locations: { id: string; name: string; building: string | null } | null;
};

const EVENT_FIELDS =
  'id, title, description, starts_at, ends_at, cover_url, organizations (id, name, avatar_url), locations (id, name, building)';

function toCalendarEvent(event: EventRow): CalendarEvent {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    coverUrl: event.cover_url,
    organization: event.organizations,
    location: event.locations,
  };
}

/** Prochains événements des pages suivies par l'utilisateur connecté. */
export async function getUpcomingEvents(): Promise<CalendarEvent[]> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }

  const user = authData.user;

  if (!user) {
    return [];
  }

  const { data: follows, error: followsError } = await supabase
    .from('follows')
    .select('organization_id')
    .eq('user_id', user.id);

  if (followsError) {
    throw followsError;
  }

  const organizationIds = (follows ?? []).map((follow) => follow.organization_id as string);

  if (organizationIds.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from('events')
    .select(EVENT_FIELDS)
    .in('organization_id', organizationIds)
    .gte('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true })
    .limit(50);

  if (error) {
    throw error;
  }

  return ((data ?? []) as unknown as EventRow[]).map(toCalendarEvent);
}

export type CalendarRange = {
  from: string;
  to: string;
};

export type CalendarOrganization = {
  id: string;
  name: string;
  avatar_url: string | null;
};

export type CalendarAccess = {
  isAdmin: boolean;
  organizationIds: string[];
  isUnrestricted: boolean;
  managedOrganizations: CalendarOrganization[];
};

type ProfileRoleRow = {
  role?: string | null;
  organization_id?: string | null;
  is_admin?: boolean | null;
};

async function readProfileRole(userId: string) {
  const supabase = getSupabaseClient();
  const byRole = await supabase
    .from('profiles')
    .select('role, organization_id')
    .eq('id', userId)
    .maybeSingle();
  const legacy = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', userId)
    .maybeSingle();

  const row = (byRole.data ?? null) as ProfileRoleRow | null;
  const legacyRow = (legacy.data ?? null) as ProfileRoleRow | null;

  return {
    role: row?.role ?? null,
    organizationId: row?.organization_id ?? null,
    isAdmin: row?.role === 'admin' || Boolean(legacyRow?.is_admin),
  };
}

/** Abonnements + pages gérées, sans doublon, et organisations où l'on peut créer un event. */
export async function getCalendarAccess(): Promise<CalendarAccess> {
  const supabase = getSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      isAdmin: false,
      organizationIds: [],
      isUnrestricted: false,
      managedOrganizations: [],
    };
  }

  const profile = await readProfileRole(user.id);
  const { data: follows } = await supabase
    .from('follows')
    .select('organization_id')
    .eq('user_id', user.id);

  let managedOrganizations: CalendarOrganization[] = [];

  if (profile.isAdmin) {
    try {
      const organizations = await listOrganizations();
      managedOrganizations = organizations.map((organization) => ({
        id: organization.id,
        name: organization.name,
        avatar_url: null,
      }));
    } catch {
      managedOrganizations = [];
    }
  } else {
    try {
      const memberships = await getManagedOrganizations();
      managedOrganizations = memberships.map((organization) => ({
        id: organization.id,
        name: organization.name,
        avatar_url: organization.avatar_url,
      }));
    } catch {
      managedOrganizations = [];
    }

    if (
      (profile.role === 'page_manager' || profile.role === 'admin') &&
      profile.organizationId &&
      !managedOrganizations.some((organization) => organization.id === profile.organizationId)
    ) {
      const { data: organization } = await supabase
        .from('organizations')
        .select('id, name, avatar_url')
        .eq('id', profile.organizationId)
        .maybeSingle();

      if (organization) {
        managedOrganizations.push({
          id: organization.id,
          name: organization.name,
          avatar_url: organization.avatar_url ?? null,
        });
      }
    }
  }

  managedOrganizations.sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  const organizationIds = Array.from(
    new Set([
      ...(follows ?? []).map((follow) => follow.organization_id as string),
      ...managedOrganizations.map((organization) => organization.id),
    ])
  );

  return {
    isAdmin: profile.isAdmin,
    organizationIds,
    isUnrestricted: profile.isAdmin,
    managedOrganizations,
  };
}

/** Événements des pages suivies ou gérées, sur une plage de dates navigable. */
export async function getCalendarEvents({ from, to }: CalendarRange): Promise<CalendarEvent[]> {
  const access = await getCalendarAccess();

  if (!access.isUnrestricted && access.organizationIds.length === 0) {
    return [];
  }

  const supabase = getSupabaseClient();
  const lookupFrom = new Date(new Date(from).getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  let query = supabase
    .from('events')
    .select(EVENT_FIELDS)
    .gte('starts_at', lookupFrom)
    .lt('starts_at', to)
    .order('starts_at', { ascending: true })
    .limit(300);

  if (!access.isUnrestricted) {
    query = query.in('organization_id', access.organizationIds);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  const fromMs = new Date(from).getTime();
  const toMs = new Date(to).getTime();

  return ((data ?? []) as unknown as EventRow[])
    .filter((event) => {
      const start = new Date(event.starts_at).getTime();
      const end = event.ends_at
        ? new Date(event.ends_at).getTime()
        : start + 60 * 60 * 1000;
      return end >= fromMs && start < toMs;
    })
    .map(toCalendarEvent);
}

export type CreateCalendarEventInput = {
  organizationId: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  locationId: string | null;
  coverUrl: string | null;
};

export async function createCalendarEvent(input: CreateCalendarEventInput): Promise<void> {
  const { error } = await getSupabaseClient().from('events').insert({
    organization_id: input.organizationId,
    title: input.title.trim(),
    description: input.description?.trim() || null,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    location_id: input.locationId,
    cover_url: input.coverUrl,
  });

  if (error) {
    throw error;
  }
}

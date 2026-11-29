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
    .select(
      'id, title, description, starts_at, ends_at, cover_url, organizations (id, name, avatar_url), locations (id, name, building)'
    )
    .in('organization_id', organizationIds)
    .gte('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true })
    .limit(50);

  if (error) {
    throw error;
  }

  return ((data ?? []) as unknown as EventRow[]).map((event) => ({
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    coverUrl: event.cover_url,
    organization: event.organizations,
    location: event.locations,
  }));
}

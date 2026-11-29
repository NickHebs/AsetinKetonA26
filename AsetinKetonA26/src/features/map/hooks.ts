import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getSupabaseClient } from '@/lib/supabase';

import {
  type Location,
  type LocationEvent,
  type LocationFormValues,
  type Profile,
  type ProfileRole,
} from './types';

async function fetchProfile(): Promise<Profile> {
  const supabase = getSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { id: '', role: null, organization_id: null };
  }

  const byRole = await supabase
    .from('profiles')
    .select('id, role, organization_id')
    .eq('id', user.id)
    .maybeSingle();

  if (!byRole.error && byRole.data) {
    const row = byRole.data as {
      id: string;
      role: ProfileRole | null;
      organization_id: string | null;
    };
    return {
      id: row.id,
      role: row.role,
      organization_id: row.organization_id ?? null,
    };
  }

  const legacy = await supabase
    .from('profiles')
    .select('id, is_admin')
    .eq('id', user.id)
    .maybeSingle();

  if (legacy.error || !legacy.data) {
    throw legacy.error ?? new Error('Profil introuvable.');
  }

  const row = legacy.data as { id: string; is_admin: boolean | null };
  return {
    id: row.id,
    role: row.is_admin ? 'admin' : 'user',
    organization_id: null,
  };
}

async function fetchLocations(): Promise<Location[]> {
  const supabase = getSupabaseClient();
  const base =
    'id, organization_id, name, description, category, latitude, longitude, building, opening_hours, image_url, is_active, created_at';

  const primary = await supabase
    .from('locations')
    .select(`${base}, organizations(name, logo_url)`)
    .eq('is_active', true)
    .order('name', { ascending: true });

  const result = primary.error
    ? await supabase
        .from('locations')
        .select(`${base}, organizations(name)`)
        .eq('is_active', true)
        .order('name', { ascending: true })
    : primary;

  if (result.error) throw result.error;
  return (result.data ?? []) as unknown as Location[];
}

async function fetchLocationEvents(locationId: string): Promise<LocationEvent[]> {
  const supabase = getSupabaseClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('events')
    .select('id, title, description, starts_at, ends_at')
    .eq('location_id', locationId)
    .or(`ends_at.gte.${now},and(ends_at.is.null,starts_at.gte.${now})`)
    .order('starts_at', { ascending: true })
    .limit(10);

  if (error) throw error;
  return (data ?? []) as unknown as LocationEvent[];
}

export type CreateLocationInput = LocationFormValues & {
  organizationId: string | null;
  isEvent: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
};

export type UpdateLocationInput = LocationFormValues & {
  id: string;
};

async function insertLocation(input: CreateLocationInput): Promise<void> {
  const supabase = getSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Vous devez être connecté pour ajouter un lieu.');
  }

  const { data: location, error } = await supabase
    .from('locations')
    .insert({
      organization_id: input.organizationId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude,
      building: input.building?.trim() || null,
      image_url: input.imageUrl,
      opening_hours: input.openingHours,
      is_active: true,
    })
    .select('id')
    .single();

  if (error) throw error;

  if (!input.isEvent) return;

  if (!input.organizationId || !input.startsAt) {
    await supabase.from('locations').delete().eq('id', location.id);
    throw new Error(
      !input.organizationId
        ? "Un événement doit être rattaché à une organisation."
        : 'La date de début est requise.'
    );
  }

  const { error: eventError } = await supabase.from('events').insert({
    organization_id: input.organizationId,
    location_id: location.id,
    title: input.name.trim(),
    description: input.description?.trim() || null,
    starts_at: input.startsAt.toISOString(),
    ends_at: input.endsAt?.toISOString() ?? null,
  });

  if (eventError) {
    await supabase.from('locations').delete().eq('id', location.id);
    throw eventError;
  }
}

async function updateLocation(input: UpdateLocationInput): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('locations')
    .update({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude,
      building: input.building?.trim() || null,
      image_url: input.imageUrl,
      opening_hours: input.openingHours,
    })
    .eq('id', input.id);

  if (error) throw error;
}

async function deleteLocation(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('locations').delete().eq('id', id);

  if (error) throw error;
}

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: fetchProfile,
    staleTime: 5 * 60_000,
  });
}

export function useLocations() {
  return useQuery({
    queryKey: ['locations'],
    queryFn: fetchLocations,
  });
}

export function useLocationEvents(locationId: string | null) {
  return useQuery({
    queryKey: ['location-events', locationId],
    queryFn: () => fetchLocationEvents(locationId as string),
    enabled: locationId !== null,
  });
}

export function useCreateLocation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: insertLocation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['locations'] });
      void queryClient.invalidateQueries({ queryKey: ['location-events'] });
    },
  });
}

export function useUpdateLocation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateLocation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['locations'] });
      void queryClient.invalidateQueries({ queryKey: ['location-events'] });
    },
  });
}

export function useDeleteLocation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteLocation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['locations'] });
      void queryClient.invalidateQueries({ queryKey: ['location-events'] });
    },
  });
}

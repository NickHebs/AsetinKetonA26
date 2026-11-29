import { File as ExpoFile } from 'expo-file-system';

import type { LocationCategory } from '@/features/map/types';
import { getSupabaseClient } from '@/lib/supabase';

export type ManagedOrganization = {
  id: string;
  name: string;
  avatar_url: string | null;
  role: 'owner' | 'editor';
};

export type PostImageInput = {
  uri: string;
  width: number;
  height: number;
  mimeType?: string | null;
  fileName?: string | null;
  /** Fourni par expo-image-picker sur le web seulement. */
  file?: Blob | null;
};

export type EventLocation = {
  id: string;
  name: string;
  building: string | null;
};

export type NewEventInput = {
  startsAt: Date;
  endsAt: Date | null;
  title: string;
  description: string | null;
};

export type NewPostLocationInput = {
  name: string;
  description: string | null;
  building: string | null;
  category: LocationCategory;
  latitude: number;
  longitude: number;
};

export type NewPostInput = {
  organizationId: string;
  title: string;
  body: string | null;
  images: PostImageInput[];
  /** Lieu existant sélectionné, ou null si aucun lieu / si un nouveau lieu est créé. */
  locationId: string | null;
  /** Nouveau lieu à ajouter à la carte, relié au post. */
  newLocation: NewPostLocationInput | null;
  /** Présent seulement lorsque l'utilisateur veut aussi créer un événement futur. */
  event?: NewEventInput | null;
};

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '');
  }
  return '';
}

function isMissingPostLocationColumnError(error: unknown): boolean {
  const message = getErrorMessage(error);
  return message.includes('posts.location_id') || message.includes('localtion_id');
}

/** Lieux actifs proposés lors de la création d'un événement. */
export async function getEventLocations(): Promise<EventLocation[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('locations')
    .select('id, name, building')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []) as EventLocation[];
}

/** Organisations où l'utilisateur connecté peut publier (RLS côté serveur). */
export async function getManagedOrganizations(): Promise<ManagedOrganization[]> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    return [];
  }

  const { data: memberships, error: membershipsError } = await supabase
    .from('organization_members')
    .select('organization_id, role')
    .eq('user_id', authData.user.id);

  if (membershipsError) {
    throw membershipsError;
  }

  if (!memberships?.length) {
    return [];
  }

  const { data: organizations, error: organizationsError } = await supabase
    .from('organizations')
    .select('id, name, avatar_url')
    .in(
      'id',
      memberships.map((membership) => membership.organization_id)
    );

  if (organizationsError) {
    throw organizationsError;
  }

  const roles = new Map(memberships.map((membership) => [membership.organization_id, membership.role]));

  return (organizations ?? []).map((organization) => ({
    id: organization.id,
    name: organization.name,
    avatar_url: organization.avatar_url,
    role: roles.get(organization.id) === 'owner' ? 'owner' : 'editor',
  }));
}

function getExtension(image: PostImageInput): string {
  const raw = image.fileName?.split('.').pop()?.toLowerCase();
  return raw && /^[a-z0-9]{1,5}$/.test(raw) ? raw : 'jpg';
}

async function uploadImage(
  userId: string,
  image: PostImageInput,
  index: number
): Promise<{ path: string; url: string }> {
  const supabase = getSupabaseClient();
  const extension = getExtension(image);
  const path = `${userId}/${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const contentType = image.mimeType || 'image/jpeg';

  // Sur mobile, `File` sait lire l'URI locale et est envoyé en binaire par expo/fetch.
  // Sur le web, expo-image-picker fournit déjà un vrai Blob/File.
  const body = image.file ?? (new ExpoFile(image.uri) as unknown as Blob);

  const { error } = await supabase.storage.from('media').upload(path, body, {
    contentType,
    upsert: false,
  });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from('media').getPublicUrl(path);
  return { path, url: data.publicUrl };
}

async function insertPostLocation(
  organizationId: string,
  location: NewPostLocationInput
): Promise<string> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('locations')
    .insert({
      organization_id: organizationId,
      name: location.name.trim(),
      description: location.description?.trim() || null,
      building: location.building?.trim() || null,
      category: location.category,
      latitude: location.latitude,
      longitude: location.longitude,
      is_active: true,
    })
    .select('id')
    .single();

  if (error) {
    throw error;
  }

  return data.id;
}

/**
 * Crée un post + ses médias, et optionnellement un lieu et un événement futur.
 * La RLS refuse l'insertion si l'utilisateur n'est pas membre de l'organisation.
 */
export async function createPost(input: NewPostInput): Promise<string> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error('Connecte-toi pour publier une annonce.');
  }

  if (input.event && input.event.startsAt.getTime() <= Date.now()) {
    throw new Error('La date de l’événement doit être dans le futur.');
  }

  if (
    input.event?.endsAt &&
    input.event.endsAt.getTime() <= input.event.startsAt.getTime()
  ) {
    throw new Error('La date de fin doit être après la date de début.');
  }

  if (input.newLocation) {
    const { name, latitude, longitude } = input.newLocation;

    if (!name.trim()) {
      throw new Error('Le nom du lieu est requis.');
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new Error('La latitude doit être comprise entre -90 et 90.');
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new Error('La longitude doit être comprise entre -180 et 180.');
    }
  }

  const uploadedPaths: string[] = [];
  let createdEventId: string | null = null;
  let createdPostId: string | null = null;
  let createdLocationId: string | null = null;
  let locationId = input.locationId;

  try {
    const uploadedImages: { url: string; width: number | null; height: number | null }[] = [];

    for (const [index, image] of input.images.entries()) {
      const uploaded = await uploadImage(authData.user.id, image, index);
      uploadedPaths.push(uploaded.path);
      uploadedImages.push({
        url: uploaded.url,
        width: image.width || null,
        height: image.height || null,
      });
    }

    if (input.newLocation) {
      locationId = await insertPostLocation(input.organizationId, input.newLocation);
      createdLocationId = locationId;
    }

    if (input.event) {
      const { data: event, error: eventError } = await supabase
        .from('events')
        .insert({
          organization_id: input.organizationId,
          location_id: locationId,
          title: input.event.title.trim() || input.title.trim(),
          description: input.event.description?.trim() || null,
          starts_at: input.event.startsAt.toISOString(),
          ends_at: input.event.endsAt?.toISOString() ?? null,
          cover_url: uploadedImages[0]?.url ?? null,
        })
        .select('id')
        .single();

      if (eventError) {
        throw eventError;
      }

      createdEventId = event.id;
    }

    const postPayload = {
      organization_id: input.organizationId,
      author_id: authData.user.id,
      title: input.title.trim(),
      body: input.body?.trim() || null,
      ...(locationId ? { location_id: locationId } : {}),
    };

    const { data: post, error: postError } = await supabase
      .from('posts')
      .insert(postPayload)
      .select('id')
      .single();

    if (postError) {
      if (isMissingPostLocationColumnError(postError)) {
        throw new Error(
          'La migration des lieux de publication n’est pas appliquée dans Supabase. Exécute supabase/migrations/20261129130000_post_locations.sql, puis réessaie.'
        );
      }
      throw postError;
    }

    createdPostId = post.id;

    if (uploadedImages.length > 0) {
      const { error: mediaError } = await supabase.from('post_media').insert(
        uploadedImages.map((image, index) => ({
          post_id: post.id,
          url: image.url,
          position: index,
          width: image.width,
          height: image.height,
        }))
      );

      if (mediaError) {
        throw mediaError;
      }
    }

    return post.id;
  } catch (error) {
    // Évite de laisser un lieu, un événement, un post ou des images orphelins.
    try {
      if (createdPostId) {
        await supabase.from('posts').delete().eq('id', createdPostId);
      }
      if (createdEventId) {
        await supabase.from('events').delete().eq('id', createdEventId);
      }
      if (createdLocationId) {
        await supabase.from('locations').delete().eq('id', createdLocationId);
      }
      if (uploadedPaths.length > 0) {
        await supabase.storage.from('media').remove(uploadedPaths);
      }
    } catch {
      // On conserve l'erreur d'origine, plus utile pour l'utilisateur.
    }
    throw error;
  }
}

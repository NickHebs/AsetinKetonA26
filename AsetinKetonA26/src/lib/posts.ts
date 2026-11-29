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

export type NewPostInput = {
  organizationId: string;
  title: string;
  body: string | null;
  images: PostImageInput[];
};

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

  let body: Blob | FormData;

  if (image.file) {
    // Sur le web, expo-image-picker fournit un vrai File.
    body = image.file;
  } else {
    // Sur mobile, FormData avec { uri } est lu par le fetch de React Native.
    const formData = new FormData();
    formData.append('file', {
      uri: image.uri,
      name: `post-${index}.${extension}`,
      type: contentType,
    } as unknown as Blob);
    body = formData;
  }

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

/**
 * Crée un post + ses médias. La RLS refuse l'insertion si l'utilisateur
 * n'est pas membre de l'organisation (ou si author_id n'est pas auth.uid()).
 */
export async function createPost(input: NewPostInput): Promise<string> {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error('Connecte-toi pour publier une annonce.');
  }

  const uploadedPaths: string[] = [];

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

    const { data: post, error: postError } = await supabase
      .from('posts')
      .insert({
        organization_id: input.organizationId,
        author_id: authData.user.id,
        title: input.title.trim(),
        body: input.body?.trim() || null,
      })
      .select('id')
      .single();

    if (postError) {
      throw postError;
    }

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
    // Évite de laisser des images orphelines si l'insertion du post échoue.
    if (uploadedPaths.length > 0) {
      await supabase.storage.from('media').remove(uploadedPaths);
    }
    throw error;
  }
}

import { getSupabaseClient } from '@/lib/supabase';

export type FeedMediaItem = {
  url: string;
  width: number | null;
  height: number | null;
};

export type FeedPost = {
  id: string;
  organization_id: string;
  org_name: string;
  org_avatar_url: string | null;
  title: string;
  body: string | null;
  like_count: number;
  comment_count: number;
  created_at: string;
  liked_by_me: boolean;
  media: FeedMediaItem[];
};

export type FeedComment = {
  id: string;
  post_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  author_name: string;
  author_avatar_url: string | null;
};

type RawPost = Omit<FeedPost, 'media'> & { media: unknown };

type RawComment = {
  id: string;
  post_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  author?:
    | { display_name?: string | null; avatar_url?: string | null; idul?: string | null }
    | null
    | {
        display_name?: string | null;
        avatar_url?: string | null;
        idul?: string | null;
      }[];
};

function normalizeMedia(value: unknown): FeedMediaItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item): FeedMediaItem[] => {
    if (!item || typeof item !== 'object' || typeof (item as { url?: unknown }).url !== 'string') {
      return [];
    }

    const media = item as { url: string; width?: unknown; height?: unknown };
    return [
      {
        url: media.url,
        width: typeof media.width === 'number' ? media.width : null,
        height: typeof media.height === 'number' ? media.height : null,
      },
    ];
  });
}

function normalizePost(row: RawPost): FeedPost {
  return {
    ...row,
    like_count: Number(row.like_count) || 0,
    comment_count: Number(row.comment_count) || 0,
    liked_by_me: Boolean(row.liked_by_me),
    media: normalizeMedia(row.media),
  };
}

function normalizeComment(row: RawComment): FeedComment {
  const author = Array.isArray(row.author) ? row.author[0] : row.author;

  return {
    id: row.id,
    post_id: row.post_id,
    user_id: row.user_id,
    parent_id: row.parent_id,
    body: row.body,
    created_at: row.created_at,
    author_name: author?.display_name || author?.idul || 'Étudiant',
    author_avatar_url: author?.avatar_url ?? null,
  };
}

/** Retourne une page du feed personnalisé (posts des pages suivies). */
export async function getFeedPage(limit: number, before?: string): Promise<FeedPost[]> {
  const args = before ? { p_limit: limit, p_before: before } : { p_limit: limit };
  const { data, error } = await getSupabaseClient().rpc('get_feed', args);

  if (error) {
    throw error;
  }

  return ((data ?? []) as RawPost[]).map(normalizePost);
}

/** Vrai seulement si la session Supabase est valide côté serveur. */
export async function hasActiveSession(): Promise<boolean> {
  const { data, error } = await getSupabaseClient().auth.getUser();
  return !error && Boolean(data.user);
}

/** Ajoute ou retire le like de l'utilisateur connecté. Les compteurs sont gérés par trigger. */
export async function setPostLike(postId: string, liked: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = liked
    ? await supabase.from('post_likes').insert({ post_id: postId })
    : await supabase.from('post_likes').delete().eq('post_id', postId);

  if (error) {
    throw error;
  }
}

/** Commentaires d'un post, avec le nom du profil de l'auteur. */
export async function getComments(postId: string): Promise<FeedComment[]> {
  const { data, error } = await getSupabaseClient()
    .from('comments')
    .select(
      'id, post_id, user_id, parent_id, body, created_at, author:profiles!comments_user_id_fkey(display_name, avatar_url, idul)'
    )
    .eq('post_id', postId)
    .order('created_at', { ascending: true });

  if (error) {
    throw error;
  }

  return ((data ?? []) as RawComment[]).map(normalizeComment);
}

/** Publie un commentaire (user_id par défaut = auth.uid() via RLS). */
export async function addComment(postId: string, body: string): Promise<FeedComment> {
  const { data, error } = await getSupabaseClient()
    .from('comments')
    .insert({ post_id: postId, body: body.trim() })
    .select(
      'id, post_id, user_id, parent_id, body, created_at, author:profiles!comments_user_id_fkey(display_name, avatar_url, idul)'
    )
    .single();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error('Supabase n’a pas retourné le commentaire créé.');
  }

  return normalizeComment(data as RawComment);
}

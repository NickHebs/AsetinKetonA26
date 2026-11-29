import { useCallback, useEffect, useRef, useState } from 'react';

import { getFeedPage, hasActiveSession, setPostLike, type FeedPost } from '@/lib/feed';
import { formatErrorMessage } from '@/lib/format';
import { getSupabaseClient } from '@/lib/supabase';

const PAGE_SIZE = 10;

type FetchMode = 'initial' | 'refresh' | 'more';

export function useFeed() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cursorRef = useRef<string | undefined>(undefined);
  const requestIdRef = useRef(0);
  const pendingLikeIdsRef = useRef<Set<string>>(new Set());

  const fetchPage = useCallback(async (mode: FetchMode) => {
    const requestId = ++requestIdRef.current;

    if (mode === 'initial') {
      setIsLoading(true);
    } else if (mode === 'refresh') {
      setIsRefreshing(true);
    } else {
      setIsLoadingMore(true);
    }

    try {
      const authenticated = await hasActiveSession();
      if (requestId !== requestIdRef.current) {
        return;
      }

      setIsAuthenticated(authenticated);
      setError(null);

      if (!authenticated) {
        setPosts([]);
        cursorRef.current = undefined;
        setHasMore(false);
        return;
      }

      const page = await getFeedPage(PAGE_SIZE, mode === 'more' ? cursorRef.current : undefined);
      if (requestId !== requestIdRef.current) {
        return;
      }

      setPosts((current) => {
        if (mode === 'more') {
          const existingIds = new Set(current.map((post) => post.id));
          return [...current, ...page.filter((post) => !existingIds.has(post.id))];
        }
        return page;
      });

      if (page.length > 0) {
        cursorRef.current = page[page.length - 1].created_at;
      }
      setHasMore(page.length === PAGE_SIZE);
    } catch (fetchError) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setError(formatErrorMessage(fetchError));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (!cancelled) {
        return fetchPage('initial');
      }
      return undefined;
    });

    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  // Connexion/déconnexion depuis le header : le feed suit la session sans action supplémentaire.
  useEffect(() => {
    const {
      data: { subscription },
    } = getSupabaseClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        void fetchPage('refresh');
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchPage]);

  const refresh = useCallback(() => fetchPage('refresh'), [fetchPage]);

  const loadMore = useCallback(() => {
    if (hasMore && !isLoadingMore && isAuthenticated) {
      return fetchPage('more');
    }
    return Promise.resolve();
  }, [fetchPage, hasMore, isLoadingMore, isAuthenticated]);

  const toggleLike = useCallback(async (post: FeedPost) => {
    if (pendingLikeIdsRef.current.has(post.id)) {
      return;
    }

    const nextLiked = !post.liked_by_me;
    pendingLikeIdsRef.current.add(post.id);

    setPosts((current) =>
      current.map((item) =>
        item.id === post.id
          ? {
              ...item,
              liked_by_me: nextLiked,
              like_count: Math.max(item.like_count + (nextLiked ? 1 : -1), 0),
            }
          : item
      )
    );

    try {
      await setPostLike(post.id, nextLiked);
    } catch (likeError) {
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                liked_by_me: post.liked_by_me,
                like_count: post.like_count,
              }
            : item
        )
      );
      setError(formatErrorMessage(likeError));
    } finally {
      pendingLikeIdsRef.current.delete(post.id);
    }
  }, []);

  const registerComment = useCallback((postId: string) => {
    setPosts((current) =>
      current.map((post) =>
        post.id === postId ? { ...post, comment_count: post.comment_count + 1 } : post
      )
    );
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    posts,
    isAuthenticated,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    error,
    refresh,
    loadMore,
    toggleLike,
    registerComment,
    clearError,
  };
}

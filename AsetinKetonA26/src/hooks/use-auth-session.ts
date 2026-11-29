import { useEffect, useState } from 'react';

import { getSupabaseClient } from '@/lib/supabase';

/** État de connexion partagé, synchronisé avec les changements de session Supabase. */
export function useAuthSession() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    void getSupabaseClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!cancelled) {
          setIsAuthenticated(Boolean(data.user));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAuthenticated(false);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    const {
      data: { subscription },
    } = getSupabaseClient().auth.onAuthStateChange((event, session) => {
      if (cancelled) {
        return;
      }

      // `getUser()` couvre déjà INITIAL_SESSION ; TOKEN_REFRESHED ne change pas l'état.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setIsAuthenticated(Boolean(session?.user));
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return { isAuthenticated, isLoading };
}

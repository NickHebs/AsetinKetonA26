import { useEffect, useState } from 'react';

import { isCurrentUserAdmin } from '@/lib/admin';
import { getSupabaseClient } from '@/lib/supabase';

/** Suit le rôle admin du profil connecté, y compris après une connexion/déconnexion. */
export function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const admin = await isCurrentUserAdmin();
        if (!cancelled) {
          setIsAdmin(admin);
        }
      } catch {
        if (!cancelled) {
          setIsAdmin(false);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    const {
      data: { subscription },
    } = getSupabaseClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        void load();
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return { isAdmin, isLoading };
}

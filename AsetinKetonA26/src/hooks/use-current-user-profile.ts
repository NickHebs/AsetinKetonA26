import { useCallback, useEffect, useState } from 'react';

import { formatErrorMessage } from '@/lib/format';
import { getCurrentUserProfile, type CurrentUserProfile } from '@/lib/profile';

/** Charge le profil connecté ; `enabled` suit l'état de session global. */
export function useCurrentUserProfile(enabled: boolean) {
  const [profile, setProfile] = useState<CurrentUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => {
    setReloadToken((current) => current + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(async () => {
      if (!enabled) {
        if (!cancelled) {
          setProfile(null);
          setError(null);
          setIsLoading(false);
        }
        return;
      }

      if (cancelled) {
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const currentProfile = await getCurrentUserProfile();
        if (!cancelled) {
          setProfile(currentProfile);
        }
      } catch (loadError) {
        if (!cancelled) {
          setProfile(null);
          setError(formatErrorMessage(loadError));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, reloadToken]);

  return { profile, isLoading, error, reload };
}

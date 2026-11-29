import { useEffect, useState } from 'react';

import { getManagedOrganizations, type ManagedOrganization } from '@/lib/posts';

/** Liste des pages où l'utilisateur peut publier. Vide pour un étudiant simple. */
export function useManagedOrganizations(enabled: boolean) {
  const [organizations, setOrganizations] = useState<ManagedOrganization[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(async () => {
      if (!enabled) {
        if (!cancelled) {
          setOrganizations([]);
          setIsLoading(false);
        }
        return;
      }

      try {
        const rows = await getManagedOrganizations();
        if (!cancelled) {
          setOrganizations(rows);
        }
      } catch {
        if (!cancelled) {
          setOrganizations([]);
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
  }, [enabled]);

  return { organizations, isLoading };
}

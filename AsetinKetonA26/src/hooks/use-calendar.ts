import { useCallback, useEffect, useState } from 'react';

import { getUpcomingEvents, type CalendarEvent } from '@/lib/calendar';
import { formatErrorMessage } from '@/lib/format';

/** Charge les événements à venir ; `enabled` suit l'état de session global. */
export function useCalendar(enabled: boolean) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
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
          setEvents([]);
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
        const upcoming = await getUpcomingEvents();
        if (!cancelled) {
          setEvents(upcoming);
        }
      } catch (loadError) {
        if (!cancelled) {
          setEvents([]);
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

  return { events, isLoading, error, reload };
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createCalendarEvent,
  getCalendarAccess,
  getCalendarEvents,
  type CalendarRange,
} from '@/lib/calendar';

export function useCalendarAccess(enabled: boolean) {
  return useQuery({
    queryKey: ['calendar-access'],
    queryFn: getCalendarAccess,
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useCalendarEvents(range: CalendarRange, enabled: boolean) {
  return useQuery({
    queryKey: ['calendar-events', range.from, range.to],
    queryFn: () => getCalendarEvents(range),
    enabled,
    staleTime: 60_000,
  });
}

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createCalendarEvent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      void queryClient.invalidateQueries({ queryKey: ['location-events'] });
    },
  });
}

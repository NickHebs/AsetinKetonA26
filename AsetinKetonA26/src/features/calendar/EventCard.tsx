import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/lib/calendar';

import { formatMonthBadge, formatTimeRange } from './date-utils';

export type EventCardProps = {
  event: CalendarEvent;
};

export default function EventCard({ event }: EventCardProps) {
  const theme = useTheme();
  const startDate = new Date(event.startsAt);

  return (
    <ThemedView type="backgroundElement" style={styles.eventCard}>
      <View style={[styles.dateBadge, { borderColor: theme.backgroundSelected }]}>
        <ThemedText type="smallBold" style={styles.badgeDay}>
          {Number.isNaN(startDate.getTime()) ? '?' : startDate.getDate()}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.badgeMonth}>
          {formatMonthBadge(event.startsAt)}
        </ThemedText>
      </View>

      <View style={styles.eventBody}>
        <ThemedText type="smallBold">{event.title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatTimeRange(event.startsAt, event.endsAt)}
        </ThemedText>

        {event.organization ? (
          <View style={styles.metaRow}>
            <FeedAvatar
              uri={event.organization.avatar_url}
              name={event.organization.name}
              size={20}
              textType="small"
            />
            <ThemedText type="small" themeColor="textSecondary">
              {event.organization.name}
            </ThemedText>
          </View>
        ) : null}

        {event.location ? (
          <View style={styles.metaRow}>
            <SymbolView
              name={{ ios: 'mappin.circle', android: 'location_on', web: 'location_on' }}
              tintColor={theme.textSecondary}
              size={16}
            />
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {event.location.name}
              {event.location.building ? ` · ${event.location.building}` : ''}
            </ThemedText>
          </View>
        ) : null}

        {event.description ? (
          <ThemedText
            type="small"
            themeColor="textSecondary"
            numberOfLines={2}
            style={styles.description}>
            {event.description}
          </ThemedText>
        ) : null}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  eventCard: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.three,
    marginBottom: Spacing.two,
  },
  dateBadge: {
    width: 48,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badgeDay: {
    fontSize: 20,
    lineHeight: 24,
  },
  badgeMonth: {
    fontSize: 11,
    lineHeight: 14,
  },
  eventBody: {
    flex: 1,
    gap: Spacing.half,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  description: {
    marginTop: Spacing.half,
  },
});

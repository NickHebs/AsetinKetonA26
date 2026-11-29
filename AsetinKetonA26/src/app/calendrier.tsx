import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  View,
  type SectionListData,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthModal } from '@/components/auth/auth-modal';
import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuthSession } from '@/hooks/use-auth-session';
import { useCalendar } from '@/hooks/use-calendar';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/lib/calendar';

function dateKey(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDayLabel(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  return capitalize(
    date.toLocaleDateString('fr-CA', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
  );
}

function formatMonthBadge(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date
    .toLocaleDateString('fr-CA', { month: 'short' })
    .replace('.', '')
    .toUpperCase();
}

function formatTime(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' });
}

function formatTimeRange(start: string, end: string | null): string {
  const startTime = formatTime(start);

  if (!end) {
    return startTime;
  }

  const endTime = formatTime(end);

  return dateKey(start) === dateKey(end) ? `${startTime} – ${endTime}` : `${startTime} → ${endTime}`;
}

function EventCard({ event }: { event: CalendarEvent }) {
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

export default function CalendrierScreen() {
  const theme = useTheme();
  const { isAuthenticated, isLoading: isCheckingSession } = useAuthSession();
  const { events, isLoading, error, reload } = useCalendar(isAuthenticated);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);

  const handleAuthSuccess = useCallback(() => {
    reload();
  }, [reload]);

  const sections = useMemo(() => {
    const grouped = new Map<string, CalendarEvent[]>();

    for (const event of events) {
      const key = dateKey(event.startsAt);
      const group = grouped.get(key) ?? [];
      group.push(event);
      grouped.set(key, group);
    }

    return Array.from(grouped.values()).map((data) => ({
      title: formatDayLabel(data[0].startsAt),
      data,
    }));
  }, [events]);

  const renderItem = useCallback(({ item }: { item: CalendarEvent }) => <EventCard event={item} />, []);

  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<CalendarEvent> }) => (
      <View style={styles.sectionHeader}>
        <ThemedText type="smallBold">{section.title}</ThemedText>
      </View>
    ),
    []
  );

  const listHeader = useCallback(
    () => (
      <View style={styles.intro}>
        <ThemedText type="small" themeColor="textSecondary">
          Les prochains événements des pages que tu suis.
        </ThemedText>
      </View>
    ),
    []
  );

  if (isCheckingSession || isLoading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator />
        </View>
      </ThemedView>
    );
  }

  if (!isAuthenticated) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.centered}>
            <ThemedText type="smallBold">Connexion requise</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
              Connecte-toi pour voir les événements de tes pages.
            </ThemedText>
            <Pressable
              onPress={() => setIsAuthModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir la connexion"
              style={({ pressed }) => [
                styles.signInButton,
                { backgroundColor: theme.text },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.background }}>
                Se connecter / S’inscrire
              </ThemedText>
            </Pressable>
          </View>
        </SafeAreaView>

        <AuthModal
          key={isAuthModalVisible ? 'auth-open' : 'auth-closed'}
          visible={isAuthModalVisible}
          onClose={() => setIsAuthModalVisible(false)}
          onSuccess={handleAuthSuccess}
        />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {error ? (
          <View style={styles.errorBanner}>
            <ThemedText type="small" style={styles.errorText}>
              {error}
            </ThemedText>
            <Pressable
              onPress={reload}
              accessibilityRole="button"
              accessibilityLabel="Réessayer"
              hitSlop={Spacing.two}>
              <SymbolView
                name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                tintColor={theme.text}
                size={18}
              />
            </Pressable>
          </View>
        ) : null}

        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ThemedText type="smallBold">Aucun événement à venir</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                Les événements des pages que tu suis apparaîtront ici.
              </ThemedText>
            </View>
          }
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={reload} />}
          stickySectionHeadersEnabled
          showsVerticalScrollIndicator={false}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    flexGrow: 1,
  },
  intro: {
    paddingVertical: Spacing.two,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  hint: {
    textAlign: 'center',
    maxWidth: 320,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    backgroundColor: 'rgba(230, 57, 70, 0.12)',
  },
  errorText: {
    flex: 1,
    color: '#E63946',
  },
  signInButton: {
    minHeight: 44,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.one,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.five,
  },
  sectionHeader: {
    paddingVertical: Spacing.two,
    backgroundColor: 'transparent',
  },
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
  pressed: {
    opacity: 0.7,
  },
});

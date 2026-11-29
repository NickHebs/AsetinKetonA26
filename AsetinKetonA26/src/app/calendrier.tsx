import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  View,
  type SectionListData,
} from 'react-native';
import {
  CalendarProvider,
  LocaleConfig,
  Timeline,
  WeekCalendar,
  type CalendarProps,
  type TimelineEventProps,
} from 'react-native-calendars';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthModal } from '@/components/auth/auth-modal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import EventCard from '@/features/calendar/EventCard';
import EventFormModal from '@/features/calendar/EventFormModal';
import {
  addDays,
  eachDayKey,
  formatDayLabel,
  fromDateKey,
  startOfWeek,
  toDateKey,
  toLocalDateTime,
} from '@/features/calendar/date-utils';
import { useCalendarAccess, useCalendarEvents } from '@/features/calendar/hooks';
import { useAuthSession } from '@/hooks/use-auth-session';
import { useTheme } from '@/hooks/use-theme';
import { formatErrorMessage } from '@/lib/format';
import type { CalendarEvent, CalendarRange } from '@/lib/calendar';

LocaleConfig.locales.fr = {
  monthNames: [
    'Janvier',
    'Février',
    'Mars',
    'Avril',
    'Mai',
    'Juin',
    'Juillet',
    'Août',
    'Septembre',
    'Octobre',
    'Novembre',
    'Décembre',
  ],
  monthNamesShort: [
    'Janv.',
    'Févr.',
    'Mars',
    'Avr.',
    'Mai',
    'Juin',
    'Juil.',
    'Août',
    'Sept.',
    'Oct.',
    'Nov.',
    'Déc.',
  ],
  dayNames: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
  dayNamesShort: ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'],
  today: "Aujourd'hui",
};
LocaleConfig.defaultLocale = 'fr';

type ViewMode = 'jour' | 'semaine';

type MarkValue = {
  marked?: boolean;
  dotColor?: string;
  selected?: boolean;
  selectedColor?: string;
};

export default function CalendrierScreen() {
  const theme = useTheme();
  const { isAuthenticated, isLoading: isCheckingSession } = useAuthSession();
  const accessQuery = useCalendarAccess(isAuthenticated);

  const [mode, setMode] = useState<ViewMode>('jour');
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [formSession, setFormSession] = useState(0);

  const range = useMemo<CalendarRange>(() => {
    const selected = fromDateKey(selectedDate);
    const start =
      mode === 'jour'
        ? new Date(selected.getFullYear(), selected.getMonth(), selected.getDate())
        : startOfWeek(selected);
    const end = addDays(start, mode === 'jour' ? 1 : 7);
    return { from: start.toISOString(), to: end.toISOString() };
  }, [mode, selectedDate]);

  const eventsQuery = useCalendarEvents(range, isAuthenticated);
  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);
  const canAddEvent = (accessQuery.data?.managedOrganizations.length ?? 0) > 0;

  const shiftDate = (direction: number) => {
    const step = mode === 'jour' ? 1 : 7;
    setSelectedDate(toDateKey(addDays(fromDateKey(selectedDate), direction * step)));
  };

  const timelineEvents = useMemo<TimelineEventProps[]>(
    () =>
      events
        .filter((event) => toDateKey(new Date(event.startsAt)) === selectedDate)
        .map((event) => {
          const start = new Date(event.startsAt);
          const end = event.endsAt
            ? new Date(event.endsAt)
            : new Date(start.getTime() + 60 * 60 * 1000);
          return {
            id: event.id,
            title: event.title,
            start: toLocalDateTime(start),
            end: toLocalDateTime(end),
            color: '#1D4ED8',
          };
        }),
    [events, selectedDate]
  );

  const markedDates = useMemo(() => {
    const marks: Record<string, MarkValue> = {};

    for (const event of events) {
      const startKey = toDateKey(new Date(event.startsAt));
      const endKey = event.endsAt ? toDateKey(new Date(event.endsAt)) : startKey;

      for (const key of eachDayKey(startKey, endKey)) {
        marks[key] = { ...marks[key], marked: true, dotColor: '#1D4ED8' };
      }
    }

    marks[selectedDate] = { ...marks[selectedDate], selected: true, selectedColor: '#1D4ED8' };
    return marks as CalendarProps['markedDates'];
  }, [events, selectedDate]);

  const sections = useMemo(() => {
    const days =
      mode === 'jour'
        ? [selectedDate]
        : Array.from({ length: 7 }, (_, index) =>
            toDateKey(addDays(startOfWeek(fromDateKey(selectedDate)), index))
          );
    const grouped = new Map<string, CalendarEvent[]>(
      days.map((day) => [day, [] as CalendarEvent[]])
    );

    for (const event of events) {
      const key = toDateKey(new Date(event.startsAt));
      grouped.get(key)?.push(event);
    }

    return days
      .map((day) => ({ title: formatDayLabel(day), data: grouped.get(day) ?? [] }))
      .filter((section) => section.data.length > 0);
  }, [events, mode, selectedDate]);

  const calendarTheme = useMemo(
    () => ({
      calendarBackground: theme.background,
      textSectionTitleColor: theme.textSecondary,
      selectedDayBackgroundColor: '#1D4ED8',
      selectedDayTextColor: '#FFFFFF',
      todayTextColor: '#1D4ED8',
      dayTextColor: theme.text,
      textDisabledColor: theme.textSecondary,
      dotColor: '#1D4ED8',
      arrowColor: theme.text,
      monthTextColor: theme.text,
    }),
    [theme]
  );

  const renderItem = useCallback(
    ({ item }: { item: CalendarEvent }) => <EventCard event={item} />,
    []
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<CalendarEvent> }) => (
      <View style={styles.sectionHeader}>
        <ThemedText type="smallBold">{section.title}</ThemedText>
      </View>
    ),
    []
  );

  const openForm = () => {
    setFormSession((value) => value + 1);
    setIsFormVisible(true);
  };

  const handleCreated = async () => {
    await eventsQuery.refetch();
  };

  const refetchEvents = eventsQuery.refetch;
  const handleAuthSuccess = useCallback(() => {
    void refetchEvents();
  }, [refetchEvents]);

  if (isCheckingSession || eventsQuery.isPending) {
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
              Connecte-toi pour voir les événements de tes pages et de tes organisations.
            </ThemedText>
            <Pressable
              onPress={() => setIsAuthModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir la connexion"
              style={({ pressed }) => [styles.signInButton, pressed && styles.pressed]}>
              <ThemedText type="smallBold">Se connecter / S’inscrire</ThemedText>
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
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        <View style={styles.controls}>
          <View style={styles.modeSwitch}>
            {(['jour', 'semaine'] as const).map((item) => (
              <Pressable
                key={item}
                onPress={() => setMode(item)}
                accessibilityRole="button"
                accessibilityLabel={`Vue ${item}`}
                style={[
                  styles.modeButton,
                  mode === item && { backgroundColor: theme.backgroundSelected },
                ]}>
                <ThemedText type="small" themeColor={mode === item ? 'text' : 'textSecondary'}>
                  {item === 'jour' ? 'Jour' : 'Semaine'}
                </ThemedText>
              </Pressable>
            ))}
          </View>

          <View style={styles.dateNav}>
            <Pressable
              onPress={() => shiftDate(-1)}
              accessibilityRole="button"
              accessibilityLabel="Période précédente"
              hitSlop={Spacing.two}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
                tintColor={theme.text}
                size={20}
              />
            </Pressable>
            <Pressable
              onPress={() => setSelectedDate(toDateKey(new Date()))}
              accessibilityRole="button"
              accessibilityLabel="Aller à aujourd’hui">
              <ThemedText type="smallBold">
                {mode === 'jour'
                  ? formatDayLabel(selectedDate)
                  : `Semaine du ${formatDayLabel(toDateKey(startOfWeek(fromDateKey(selectedDate))))}`}
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => shiftDate(1)}
              accessibilityRole="button"
              accessibilityLabel="Période suivante"
              hitSlop={Spacing.two}>
              <SymbolView
                name={{ ios: 'chevron.right', android: 'arrow_forward', web: 'arrow_forward' }}
                tintColor={theme.text}
                size={20}
              />
            </Pressable>
          </View>

          {canAddEvent ? (
            <Pressable
              onPress={openForm}
              accessibilityRole="button"
              accessibilityLabel="Ajouter un événement"
              style={({ pressed }) => [
                styles.addButton,
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                tintColor={theme.text}
                size={18}
              />
              <ThemedText type="small">Ajouter événement</ThemedText>
            </Pressable>
          ) : null}
        </View>

        {eventsQuery.isError ? (
          <View style={styles.errorBanner}>
            <ThemedText type="small" style={styles.errorText}>
              {formatErrorMessage(eventsQuery.error)}
            </ThemedText>
            <Pressable
              onPress={() => void eventsQuery.refetch()}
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

        {mode === 'jour' ? (
          <ThemedView type="backgroundElement" style={styles.timeline}>
            <Timeline
              date={selectedDate}
              events={timelineEvents}
              start={7}
              end={22}
              format24h
              showNowIndicator
              scrollToFirst
              theme={calendarTheme}
              onEventPress={(event) => Alert.alert(event.title)}
            />
          </ThemedView>
        ) : (
          <CalendarProvider
            date={selectedDate}
            onDateChanged={(date) => setSelectedDate(date)}
            theme={calendarTheme}>
            <WeekCalendar
              current={selectedDate}
              firstDay={1}
              hideExtraDays
              markedDates={markedDates}
              theme={calendarTheme}
              onDayPress={(day) => setSelectedDate(day.dateString)}
            />
          </CalendarProvider>
        )}

        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          ListHeaderComponent={
            <View style={styles.intro}>
              <ThemedText type="small" themeColor="textSecondary">
                Événements de tes pages et de tes organisations.
              </ThemedText>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <ThemedText type="smallBold">Aucun événement sur cette période</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                Abonne-toi à des pages pour voir leurs événements ici.
              </ThemedText>
            </View>
          }
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={eventsQuery.isFetching}
              onRefresh={() => void eventsQuery.refetch()}
            />
          }
          stickySectionHeadersEnabled
          showsVerticalScrollIndicator={false}
        />
      </SafeAreaView>

      <EventFormModal
        visible={isFormVisible}
        session={formSession}
        initialDate={selectedDate}
        organizations={accessQuery.data?.managedOrganizations ?? []}
        onClose={() => setIsFormVisible(false)}
        onCreated={handleCreated}
      />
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
  controls: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  modeSwitch: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderRadius: Spacing.two,
    backgroundColor: '#00000010',
    padding: Spacing.half,
  },
  modeButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
  },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#B0B4BA',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  timeline: {
    height: 320,
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
    borderRadius: Spacing.three,
    overflow: 'hidden',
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
  },
  pressed: {
    opacity: 0.7,
  },
});

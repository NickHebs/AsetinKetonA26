import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { CalendarEvent } from '@/lib/calendar';

import { addDays, fromDateKey, startOfWeek, toDateKey } from './date-utils';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

type WeekDayStripProps = {
  selectedDate: string;
  events: CalendarEvent[];
  onSelectDate: (date: string) => void;
};

export default function WeekDayStrip({
  selectedDate,
  events,
  onSelectDate,
}: WeekDayStripProps) {
  const eventDates = useMemo(
    () => new Set(events.map((event) => toDateKey(new Date(event.startsAt)))),
    [events]
  );

  const days = useMemo(() => {
    const monday = startOfWeek(fromDateKey(selectedDate));
    const todayKey = toDateKey(new Date());

    return WEEKDAYS.map((label, index) => {
      const date = addDays(monday, index);
      const key = toDateKey(date);
      return {
        key,
        label,
        day: date.getDate(),
        isSelected: key === selectedDate,
        isToday: key === todayKey,
        hasEvent: eventDates.has(key),
      };
    });
  }, [selectedDate, eventDates]);

  return (
    <View style={styles.row}>
      {days.map((day) => (
        <Pressable
          key={day.key}
          onPress={() => onSelectDate(day.key)}
          accessibilityRole="button"
          accessibilityLabel={`${day.label} ${day.day}`}
          accessibilityState={{ selected: day.isSelected }}
          style={({ pressed }) => [
            styles.day,
            day.isSelected && { backgroundColor: '#1D4ED8' },
            !day.isSelected && day.isToday && { borderColor: '#1D4ED8' },
            pressed && styles.pressed,
          ]}>
          <ThemedText
            type="small"
            themeColor={day.isSelected ? 'background' : 'textSecondary'}
            style={styles.label}>
            {day.label}
          </ThemedText>
          <ThemedText
            type="smallBold"
            themeColor={day.isSelected ? 'background' : 'text'}
            style={styles.number}>
            {day.day}
          </ThemedText>
          <View
            style={[
              styles.dot,
              { backgroundColor: day.hasEvent ? '#1D4ED8' : 'transparent' },
              day.isSelected && day.hasEvent && { backgroundColor: '#FFFFFF' },
            ]}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.half,
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
  },
  day: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: Spacing.half,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  label: {
    fontSize: 11,
  },
  number: {
    fontSize: 14,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  pressed: {
    opacity: 0.7,
  },
});

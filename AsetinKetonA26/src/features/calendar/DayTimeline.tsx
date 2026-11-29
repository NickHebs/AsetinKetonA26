import { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/lib/calendar';

import { formatTimeRange, toDateKey } from './date-utils';

const HOUR_HEIGHT = 64;
const LABEL_WIDTH = 56;
const MIN_EVENT_HEIGHT = 28;
const OVERLAP_OFFSET = 8;

type DayTimelineProps = {
  date: string;
  events: CalendarEvent[];
  startHour?: number;
  endHour?: number;
  onEventPress?: (event: CalendarEvent) => void;
};

type PackedEvent = {
  event: CalendarEvent;
  startMs: number;
  endMs: number;
  column: number;
  columnCount: number;
};

function minutesSinceStart(date: Date, startHour: number): number {
  return (date.getHours() - startHour) * 60 + date.getMinutes();
}

export default function DayTimeline({
  date,
  events,
  startHour = 7,
  endHour = 22,
  onEventPress,
}: DayTimelineProps) {
  const theme = useTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour + 1 }, (_, index) => startHour + index),
    [startHour, endHour]
  );

  const packedEvents = useMemo<PackedEvent[]>(() => {
    const dayEvents = events
      .filter((event) => toDateKey(new Date(event.startsAt)) === date)
      .sort(
        (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
      );

    const columnEnds: number[] = [];
    const packed = dayEvents.map((event) => {
      const startMs = new Date(event.startsAt).getTime();
      const endMs = event.endsAt
        ? new Date(event.endsAt).getTime()
        : startMs + 60 * 60 * 1000;

      let column = columnEnds.findIndex((end) => end <= startMs);
      if (column === -1) {
        column = columnEnds.length;
        columnEnds.push(endMs);
      } else {
        columnEnds[column] = endMs;
      }

      return { event, startMs, endMs, column };
    });

    const columnCount = Math.max(columnEnds.length, 1);
    return packed.map((item) => ({ ...item, columnCount }));
  }, [events, date]);

  useEffect(() => {
    if (packedEvents.length === 0) {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }

    const firstStartMs = Math.min(...packedEvents.map((item) => item.startMs));
    const firstMinutes = (new Date(firstStartMs).getHours() - startHour) * 60 +
      new Date(firstStartMs).getMinutes();
    const y = Math.max(0, (firstMinutes / 60) * HOUR_HEIGHT - HOUR_HEIGHT / 2);
    scrollRef.current?.scrollTo({ y, animated: false });
  }, [packedEvents, startHour]);

  const now = new Date();
  const nowMinutes = minutesSinceStart(now, startHour);
  const showNow =
    toDateKey(now) === date && nowMinutes >= 0 && nowMinutes <= (endHour - startHour) * 60;

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      directionalLockEnabled
      nestedScrollEnabled
      bounces={false}>
      <View style={styles.rows}>
        {hours.map((hour) => (
          <View key={hour} style={[styles.hourRow, { height: HOUR_HEIGHT }]}>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.hourLabel}>
              {`${String(hour).padStart(2, '0')}:00`}
            </ThemedText>
            <View style={[styles.line, { backgroundColor: theme.backgroundSelected }]} />
            <View style={[styles.halfLine, { backgroundColor: theme.backgroundSelected }]} />
          </View>
        ))}

        {packedEvents.map(({ event, startMs, endMs, column, columnCount }) => {
          const top = (minutesSinceStart(new Date(startMs), startHour) / 60) * HOUR_HEIGHT;
          const durationMinutes = Math.max((endMs - startMs) / 60000, 30);
          const height = Math.max((durationMinutes / 60) * HOUR_HEIGHT, MIN_EVENT_HEIGHT);

          return (
            <Pressable
              key={event.id}
              onPress={() => onEventPress?.(event)}
              accessibilityRole="button"
              accessibilityLabel={`${event.title}, ${formatTimeRange(event.startsAt, event.endsAt)}`}
              style={({ pressed }) => [
                styles.event,
                {
                  top,
                  left: LABEL_WIDTH + Spacing.one + column * OVERLAP_OFFSET,
                  right: Spacing.two + (columnCount - column - 1) * OVERLAP_OFFSET,
                  height,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}>
              <ThemedText type="smallBold" style={styles.eventTitle} numberOfLines={1}>
                {event.title}
              </ThemedText>
              <ThemedText type="small" style={styles.eventTime} numberOfLines={1}>
                {formatTimeRange(event.startsAt, event.endsAt)}
              </ThemedText>
            </Pressable>
          );
        })}

        {showNow ? (
          <View
            pointerEvents="none"
            style={[
              styles.nowLine,
              { top: (nowMinutes / 60) * HOUR_HEIGHT, backgroundColor: '#E63946' },
            ]}>
            <View style={[styles.nowDot, { backgroundColor: '#E63946' }]} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    paddingTop: 10,
    paddingBottom: Spacing.three,
  },
  rows: {
    width: '100%',
  },
  hourRow: {
    position: 'relative',
    width: '100%',
  },
  hourLabel: {
    position: 'absolute',
    top: -9,
    left: 0,
    width: LABEL_WIDTH,
    fontSize: 11,
    textAlign: 'right',
  },
  line: {
    position: 'absolute',
    top: 0,
    left: LABEL_WIDTH,
    right: Spacing.two,
    height: StyleSheet.hairlineWidth,
  },
  halfLine: {
    position: 'absolute',
    top: HOUR_HEIGHT / 2,
    left: LABEL_WIDTH,
    right: Spacing.two,
    height: StyleSheet.hairlineWidth,
    opacity: 0.45,
  },
  event: {
    position: 'absolute',
    zIndex: 2,
    justifyContent: 'center',
    gap: 2,
    borderRadius: Spacing.two,
    backgroundColor: '#1D4ED8',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  eventTitle: {
    color: '#FFFFFF',
  },
  eventTime: {
    color: '#FFFFFF',
    opacity: 0.9,
  },
  nowLine: {
    position: 'absolute',
    zIndex: 3,
    left: LABEL_WIDTH,
    right: Spacing.two,
    height: 1,
  },
  nowDot: {
    position: 'absolute',
    top: -3,
    left: -3,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});

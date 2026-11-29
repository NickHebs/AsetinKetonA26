import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useLocationEvents } from './hooks';
import { asCategory, CATEGORY_COLORS, CATEGORY_LABELS, type Location } from './types';

export type LocationSheetProps = {
  location: Location;
  onClose: () => void;
};

const DAYS = [
  { key: 'lun', label: 'Lundi' },
  { key: 'mar', label: 'Mardi' },
  { key: 'mer', label: 'Mercredi' },
  { key: 'jeu', label: 'Jeudi' },
  { key: 'ven', label: 'Vendredi' },
  { key: 'sam', label: 'Samedi' },
  { key: 'dim', label: 'Dimanche' },
];

const MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()} · ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatHours(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') return 'Fermé';
  return value.trim().toLowerCase() === 'closed' ? 'Fermé' : value;
}

export default function LocationSheet({ location, onClose }: LocationSheetProps) {
  const theme = useTheme();
  const { data: events = [] } = useLocationEvents(location.id);
  const category = asCategory(location.category);
  const hours = location.opening_hours ?? {};
  const hasHours = Object.keys(hours).length > 0;
  const organization = location.organizations;

  return (
    <ThemedView
      type="background"
      style={[styles.sheet, { borderTopColor: theme.backgroundSelected }]}>
      <View style={styles.handle} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <ThemedText type="smallBold">{location.name}</ThemedText>
            <View style={[styles.chip, { backgroundColor: CATEGORY_COLORS[category] }]}>
              <Text style={styles.chipText}>{CATEGORY_LABELS[category]}</Text>
            </View>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fermer la fiche"
            hitSlop={8}
            style={styles.close}>
            <ThemedText type="small">✕</ThemedText>
          </Pressable>
        </View>

        {location.image_url ? (
          <Image
            source={{ uri: location.image_url }}
            style={styles.image}
            contentFit="cover"
            accessibilityLabel={`Photo de ${location.name}`}
          />
        ) : null}

        {organization?.name ? (
          <View style={styles.row}>
            {organization.logo_url ? (
              <Image
                source={{ uri: organization.logo_url }}
                style={styles.logo}
                contentFit="contain"
              />
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              {organization.name}
            </ThemedText>
          </View>
        ) : null}

        {location.building ? (
          <ThemedText type="small" themeColor="textSecondary">
            {location.building}
          </ThemedText>
        ) : null}

        {location.description ? (
          <ThemedText type="small">{location.description}</ThemedText>
        ) : null}

        {hasHours ? (
          <View style={styles.section}>
            <ThemedText type="smallBold">Heures d’ouverture</ThemedText>
            {DAYS.map((day) => (
              <View key={day.key} style={styles.hoursRow}>
                <ThemedText type="small">{day.label}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatHours(hours[day.key])}
                </ThemedText>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText type="smallBold">Événements à venir</ThemedText>
          {events.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Aucun événement à venir.
            </ThemedText>
          ) : (
            events.map((event) => (
              <View key={event.id} style={styles.event}>
                <ThemedText type="smallBold">{event.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatEventDate(event.starts_at)}
                </ThemedText>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '60%',
    borderTopWidth: 1,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#B0B4BA',
    marginTop: Spacing.two,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  headerText: {
    flex: 1,
    gap: Spacing.one,
  },
  chip: {
    alignSelf: 'flex-start',
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  close: {
    padding: Spacing.one,
  },
  image: {
    width: '100%',
    height: 140,
    borderRadius: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  logo: {
    width: 24,
    height: 24,
  },
  section: {
    gap: Spacing.one,
    marginTop: Spacing.one,
  },
  hoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  event: {
    gap: 2,
    paddingVertical: Spacing.one,
  },
});

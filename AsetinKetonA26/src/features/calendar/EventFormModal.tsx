import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useMemo, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useLocations } from '@/features/map/hooks';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarOrganization } from '@/lib/calendar';
import {
  formatDateTime,
  parseDateTimeInput,
  toDateTimeInput,
} from '@/lib/datetime';
import { keyboardDismissProps } from '@/lib/keyboard';

import { fromDateKey, toLocalDateTime } from './date-utils';
import { useCreateCalendarEvent } from './hooks';

type DateKind = 'start' | 'end';

export type EventFormModalProps = {
  visible: boolean;
  session: number;
  initialDate: string;
  organizations: CalendarOrganization[];
  onClose: () => void;
  onCreated: () => void | Promise<void>;
};

export default function EventFormModal({
  visible,
  session,
  initialDate,
  organizations,
  onClose,
  onCreated,
}: EventFormModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <EventForm
          key={session}
          initialDate={initialDate}
          organizations={organizations}
          onClose={onClose}
          onCreated={onCreated}
        />
      </SafeAreaProvider>
    </Modal>
  );
}

type FormProps = {
  initialDate: string;
  organizations: CalendarOrganization[];
  onClose: () => void;
  onCreated: () => void | Promise<void>;
};

function EventForm({ initialDate, organizations, onClose, onCreated }: FormProps) {
  const theme = useTheme();
  const mutation = useCreateCalendarEvent();
  const { data: locations = [] } = useLocations();

  const [organizationId, setOrganizationId] = useState(() => organizations[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [startsAt, setStartsAt] = useState(() => {
    const date = fromDateKey(initialDate);
    date.setHours(9, 0, 0, 0);
    return date;
  });
  const [endsAt, setEndsAt] = useState(() => {
    const date = fromDateKey(initialDate);
    date.setHours(10, 0, 0, 0);
    return date;
  });
  const [startsAtText, setStartsAtText] = useState(() => toDateTimeInput(startsAt));
  const [endsAtText, setEndsAtText] = useState(() => toDateTimeInput(endsAt));
  const [activePicker, setActivePicker] = useState<DateKind | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [hasLocation, setHasLocation] = useState(false);

  const translateY = useState(() => new Animated.Value(0))[0];
  const panHandlers = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_event, gesture) => {
          translateY.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy > 100 || gesture.vy > 0.5) {
            Animated.timing(translateY, {
              toValue: Dimensions.get('window').height,
              duration: 180,
              useNativeDriver: true,
            }).start(onClose);
            return;
          }
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
        },
      }).panHandlers,
    [translateY, onClose]
  );

  const applyDate = (kind: DateKind, date: Date | null | undefined) => {
    if (!date || Number.isNaN(date.getTime())) {
      return;
    }

    const text = toDateTimeInput(date);
    if (kind === 'start') {
      setStartsAt(date);
      setStartsAtText(text);
    } else {
      setEndsAt(date);
      setEndsAtText(text);
    }
  };

  const handleInputDateChange = (kind: DateKind, value: string) => {
    if (kind === 'start') {
      setStartsAtText(value);
    } else {
      setEndsAtText(value);
    }

    const parsed = parseDateTimeInput(value);
    if (parsed) {
      applyDate(kind, parsed);
    }
  };

  const availableLocations = locations.filter(
    (location) => location.organization_id === organizationId
  );

  const submit = async () => {
    const trimmedTitle = title.trim();
    if (!organizationId) {
      Alert.alert('Champs invalides', "Sélectionne l'organisation de l'événement.");
      return;
    }
    if (!trimmedTitle) {
      Alert.alert('Champs invalides', 'Le titre de l’événement est requis.');
      return;
    }
    if (endsAt.getTime() <= startsAt.getTime()) {
      Alert.alert('Champs invalides', 'La date de fin doit être après la date de début.');
      return;
    }
    if (coverUrl.trim() !== '' && !/^https?:\/\//i.test(coverUrl.trim())) {
      Alert.alert('Champs invalides', 'L’URL de l’image doit commencer par http:// ou https://.');
      return;
    }

    try {
      await mutation.mutateAsync({
        organizationId,
        title: trimmedTitle,
        description: description.trim() || null,
        startsAt: toLocalDateTime(startsAt),
        endsAt: toLocalDateTime(endsAt),
        locationId: hasLocation ? locationId : null,
        coverUrl: coverUrl.trim() || null,
      });
      Alert.alert('Événement ajouté', 'Il apparaît maintenant dans le calendrier.');
      await onCreated();
      onClose();
    } catch (error) {
      Alert.alert(
        'Impossible d’ajouter l’événement',
        error instanceof Error ? error.message : 'Erreur inconnue.'
      );
    }
  };

  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.backgroundSelected }];

  return (
    <Animated.View style={[styles.animated, { transform: [{ translateY }] }]}>
      <ThemedView type="background" style={styles.container}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <View style={styles.dragZone} {...panHandlers}>
            <View style={styles.dragHandle} />
            <View style={styles.header}>
              <ThemedText type="smallBold">Ajouter un événement</ThemedText>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fermer le formulaire"
                hitSlop={8}
                style={styles.close}>
                <ThemedText type="small">✕</ThemedText>
              </Pressable>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}>
            {organizations.length > 1 ? (
              <>
                <ThemedText type="small">Organisation *</ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
                  {organizations.map((organization) => {
                    const selected = organization.id === organizationId;
                    return (
                      <Pressable
                        key={organization.id}
                        onPress={() => {
                          setOrganizationId(organization.id);
                          setLocationId(null);
                          setHasLocation(false);
                        }}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: selected
                              ? '#1D4ED8'
                              : theme.backgroundSelected,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            !selected && { color: theme.text },
                          ]}>
                          {organization.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}

            <ThemedText type="small">Titre *</ThemedText>
            <TextInput
              {...keyboardDismissProps}
              style={inputStyle}
              value={title}
              onChangeText={setTitle}
              placeholder="Ex. Café-rencontre de la rentrée"
              placeholderTextColor={theme.textSecondary}
            />

            <ThemedText type="small">Description</ThemedText>
            <TextInput
              {...keyboardDismissProps}
              style={[...inputStyle, styles.multiline]}
              value={description}
              onChangeText={setDescription}
              multiline
              placeholder="Détails de l'événement"
              placeholderTextColor={theme.textSecondary}
            />

            <ThemedText type="small">Début</ThemedText>
            {Platform.OS === 'web' ? (
              <TextInput
                {...keyboardDismissProps}
                style={inputStyle}
                value={startsAtText}
                onChangeText={(value) => handleInputDateChange('start', value)}
                placeholder="2026-11-29T09:00"
                placeholderTextColor={theme.textSecondary}
                autoCorrect={false}
              />
            ) : Platform.OS === 'android' ? (
              <>
                <Pressable
                  onPress={() => setActivePicker('start')}
                  style={[styles.dateButton, { borderColor: theme.backgroundSelected }]}>
                  <ThemedText type="small">Début : {formatDateTime(startsAt)}</ThemedText>
                </Pressable>
                {activePicker === 'start' ? (
                  <DateTimePicker
                    value={startsAt}
                    mode="datetime"
                    is24Hour
                    presentation="dialog"
                    positiveButton={{ label: 'Confirmer' }}
                    negativeButton={{ label: 'Annuler' }}
                    onValueChange={(_event, date) => {
                      applyDate('start', date);
                      setActivePicker(null);
                    }}
                    onDismiss={() => setActivePicker(null)}
                  />
                ) : null}
              </>
            ) : (
              <DateTimePicker
                value={startsAt}
                mode="datetime"
                display="inline"
                locale="fr_CA"
                onValueChange={(_event, date) => applyDate('start', date)}
              />
            )}

            <ThemedText type="small">Fin</ThemedText>
            {Platform.OS === 'web' ? (
              <TextInput
                {...keyboardDismissProps}
                style={inputStyle}
                value={endsAtText}
                onChangeText={(value) => handleInputDateChange('end', value)}
                placeholder="2026-11-29T10:00"
                placeholderTextColor={theme.textSecondary}
                autoCorrect={false}
              />
            ) : Platform.OS === 'android' ? (
              <>
                <Pressable
                  onPress={() => setActivePicker('end')}
                  style={[styles.dateButton, { borderColor: theme.backgroundSelected }]}>
                  <ThemedText type="small">Fin : {formatDateTime(endsAt)}</ThemedText>
                </Pressable>
                {activePicker === 'end' ? (
                  <DateTimePicker
                    value={endsAt}
                    mode="datetime"
                    is24Hour
                    presentation="dialog"
                    minimumDate={startsAt}
                    positiveButton={{ label: 'Confirmer' }}
                    negativeButton={{ label: 'Annuler' }}
                    onValueChange={(_event, date) => {
                      applyDate('end', date);
                      setActivePicker(null);
                    }}
                    onDismiss={() => setActivePicker(null)}
                  />
                ) : null}
              </>
            ) : (
              <DateTimePicker
                value={endsAt}
                mode="datetime"
                display="inline"
                locale="fr_CA"
                minimumDate={startsAt}
                onValueChange={(_event, date) => applyDate('end', date)}
              />
            )}

            <View style={styles.switchRow}>
              <ThemedText type="small">Associer un lieu</ThemedText>
              <Switch value={hasLocation} onValueChange={setHasLocation} />
            </View>

            {hasLocation ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
                {availableLocations.length === 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    Aucun lieu pour cette organisation.
                  </ThemedText>
                ) : (
                  availableLocations.map((location) => {
                    const selected = location.id === locationId;
                    return (
                      <Pressable
                        key={location.id}
                        onPress={() => setLocationId(location.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: selected
                              ? '#1D4ED8'
                              : theme.backgroundSelected,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            !selected && { color: theme.text },
                          ]}>
                          {location.name}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            ) : null}

            <ThemedText type="small">URL de l’image</ThemedText>
            <TextInput
              {...keyboardDismissProps}
              style={inputStyle}
              value={coverUrl}
              onChangeText={setCoverUrl}
              keyboardType="url"
              autoCapitalize="none"
              placeholder="https://exemple.fr/image.jpg"
              placeholderTextColor={theme.textSecondary}
            />

            <View style={styles.actions}>
              <Pressable onPress={onClose} style={styles.cancelButton}>
                <Text style={[styles.cancelText, { color: theme.text }]}>Annuler</Text>
              </Pressable>
              <Pressable
                disabled={mutation.isPending}
                onPress={() => void submit()}
                style={[styles.submit, mutation.isPending && styles.submitDisabled]}>
                <Text style={styles.submitText}>
                  {mutation.isPending ? 'Enregistrement…' : 'Ajouter l’événement'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  animated: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  dragZone: {
    paddingTop: Spacing.two,
  },
  dragHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#B0B4BA',
    marginBottom: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#00000020',
  },
  close: {
    padding: Spacing.one,
  },
  form: {
    padding: Spacing.three,
    gap: Spacing.one,
    paddingBottom: Spacing.six,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 16,
    marginBottom: Spacing.one,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  chips: {
    marginBottom: Spacing.two,
  },
  chip: {
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    marginRight: Spacing.one,
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  dateButton: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    marginBottom: Spacing.one,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#B0B4BA',
    paddingVertical: Spacing.three,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
  },
  submit: {
    flex: 2,
    alignItems: 'center',
    borderRadius: Spacing.two,
    backgroundColor: '#1D4ED8',
    paddingVertical: Spacing.three,
  },
  submitDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});

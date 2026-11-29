import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useMemo, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  initialWindowMetrics,
  SafeAreaProvider
} from 'react-native-safe-area-context';


import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, parseDateTimeInput, toDateTimeInput } from '@/lib/datetime';
import { keyboardDismissProps } from '@/lib/keyboard';

import { useCreateLocation, useUpdateLocation } from './hooks';
import {
  asCategory,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  LOCATION_CATEGORIES,
  OPENING_DAYS,
  type Coordinate,
  type Location,
  type LocationCategory,
  type OpeningHours,
} from './types';

export type LocationFormModalProps = {
  visible: boolean;
  session: number;
  coordinate: Coordinate;
  organizationId: string | null;
  onClose: () => void;
};

type FormProps = {
  coordinate: Coordinate;
  organizationId: string | null;
  onClose: () => void;
};

type FormProps = {
  coordinate: Coordinate;
  organizationId: string | null;
  location: Location | null;
  onClose: () => void;
};

function LocationForm({ coordinate, organizationId, location, onClose }: FormProps) {
  const theme = useTheme();
  const createMutation = useCreateLocation();
  const updateMutation = useUpdateLocation();
  const isEdit = location !== null;
  const mutation = isEdit ? updateMutation : createMutation;

  const [name, setName] = useState(() => location?.name ?? '');
  const [description, setDescription] = useState(() => location?.description ?? '');
  const [building, setBuilding] = useState(() => location?.building ?? '');
  const [category, setCategory] = useState<LocationCategory>(() =>
    asCategory(location?.category)
  );
  const [latitude, setLatitude] = useState(() =>
    String(location?.latitude ?? coordinate.latitude)
  );
  const [longitude, setLongitude] = useState(() =>
    String(location?.longitude ?? coordinate.longitude)
  );
  const [imageUrl, setImageUrl] = useState(() => location?.image_url ?? '');
  const [hours, setHours] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      OPENING_DAYS.map((day) => [
        day.key,
        location?.opening_hours?.[day.key] ?? 'closed',
      ])
    )
  );
  const [isEvent, setIsEvent] = useState(false);
  const [startsAt, setStartsAt] = useState(() => new Date());
  const [endsAt, setEndsAt] = useState(() => new Date(Date.now() + 60 * 60 * 1000));

  const [translateY] = useState(() => new Animated.Value(0));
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
  const [startsAtInput, setStartsAtInput] = useState(() => toDateTimeInput(startsAt));
  const [endsAtInput, setEndsAtInput] = useState(() => toDateTimeInput(endsAt));
  const [activePicker, setActivePicker] = useState<'start' | 'end' | null>(null);

  const applyDate = (kind: 'start' | 'end', date: Date) => {
    if (kind === 'start') {
      setStartsAt(date);
      setStartsAtInput(toDateTimeInput(date));
    } else {
      setEndsAt(date);
      setEndsAtInput(toDateTimeInput(date));
    }
  };

  const handleInputDateChange = (kind: 'start' | 'end', value: string) => {
    if (kind === 'start') setStartsAtInput(value);
    else setEndsAtInput(value);

    const parsed = parseDateTimeInput(value);
    if (parsed) {
      applyDate(kind, parsed);
    }
  };

  const buildOpeningHours = (): OpeningHours | null => {
    const entries = OPENING_DAYS.map(
      (day) => [day.key, (hours[day.key] ?? '').trim() || 'closed'] as const
    );
    const allClosed = entries.every(
      ([, value]) => value.toLowerCase() === 'closed'
    );
    if (allClosed) return null;
    return Object.fromEntries(entries) as OpeningHours;
  };

  const validate = (): string | null => {
    if (name.trim() === '') return 'Le nom du lieu est requis.';
    if (latitude.trim() === '' || longitude.trim() === '') {
      return 'Les coordonnées sont requises.';
    }
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return 'La latitude doit être comprise entre -90 et 90.';
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return 'La longitude doit être comprise entre -180 et 180.';
    }
    if (imageUrl.trim() !== '' && !/^https?:\/\//i.test(imageUrl.trim())) {
      return "L'URL de l'image doit commencer par http:// ou https://.";
    }
    if (!isEdit && isEvent && endsAt.getTime() <= startsAt.getTime()) {
      return 'La date de fin doit être après la date de début.';
    }
    if (!isEdit && isEvent && !organizationId) {
      return "Un événement doit être rattaché à une organisation.";
    }
    return null;
  };

  const submit = async () => {
    const message = validate();
    if (message) {
      Alert.alert('Champs invalides', message);
      return;
    }

    const values = {
      name,
      description: description.trim() || null,
      building: building.trim() || null,
      category,
      latitude: Number(latitude),
      longitude: Number(longitude),
      imageUrl: imageUrl.trim() || null,
      openingHours: buildOpeningHours(),
    };

    try {
      if (isEdit && location) {
        await updateMutation.mutateAsync({ id: location.id, ...values });
      } else {
        await createMutation.mutateAsync({
          ...values,
          organizationId,
          isEvent,
          startsAt: isEvent ? startsAt : null,
          endsAt: isEvent ? endsAt : null,
        });
      }
      Alert.alert(
        isEdit ? 'Lieu mis à jour' : 'Lieu ajouté',
        isEdit
          ? 'Les modifications sont enregistrées.'
          : 'Le lieu est maintenant visible sur la carte.'
      );
      onClose();
    } catch (error) {
      Alert.alert(
        isEdit ? "Impossible de modifier le lieu" : "Impossible d'ajouter le lieu",
        error instanceof Error ? error.message : 'Erreur inconnue.'
      );
    }
  };

  return (
    <Animated.View style={[styles.animatedContainer, { transform: [{ translateY }] }]}>
      <KeyboardAvoidingView
      style={styles.keyboardView}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ThemedView type="background" style={styles.modal}>
        <View style={styles.dragZone} {...panHandlers}>
          <View style={styles.dragHandle} />
              <View style={styles.header}>
                <ThemedText type="smallBold">
              {isEdit ? 'Modifier le lieu' : 'Ajouter un lieu'}
            </ThemedText>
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
            keyboardDismissMode="on-drag">
            <ThemedText type="small">Nom *</ThemedText>
            <TextInput
              {...keyboardDismissProps}
              style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
              value={name}
              onChangeText={setName}
              placeholder="Ex. Cafétéria du pavillon Louis-Jacques-Casault"
              placeholderTextColor={theme.textSecondary}
            />

            <ThemedText type="small">Description</ThemedText>
            <TextInput
              {...keyboardDismissProps}
              style={[
                styles.input,
                styles.multiline,
                { color: theme.text, borderColor: theme.backgroundSelected },
              ]}
              value={description}
              onChangeText={setDescription}
              multiline
              placeholder="Informations utiles pour les étudiants"
              placeholderTextColor={theme.textSecondary}
            />

            <ThemedText type="small">Pavillon / local</ThemedText>
            <TextInput
              {...keyboardDismissProps}
              style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
              value={building}
              onChangeText={setBuilding}
              placeholder="Ex. Pavillon LJC, local 1240"
              placeholderTextColor={theme.textSecondary}
            />

            <ThemedText type="small">Catégorie</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
              {LOCATION_CATEGORIES.map((item) => {
                const selected = category === item;
                const disabled = !isEdit && isEvent && item !== 'evenement';
                return (
                  <Pressable
                    key={item}
                    disabled={disabled}
                    onPress={() => setCategory(item)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? CATEGORY_COLORS[item]
                          : theme.backgroundSelected,
                      },
                      disabled && styles.chipDisabled,
                    ]}>
                    <Text style={[styles.chipText, !selected && { color: theme.text }]}>
                      {CATEGORY_LABELS[item]}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.row}>
              <View style={styles.field}>
                <ThemedText type="small">Latitude</ThemedText>
                <TextInput
                  {...keyboardDismissProps}
                  style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
                  value={latitude}
                  onChangeText={setLatitude}
                  keyboardType="decimal-pad"
                  placeholder="-90 à 90"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View style={styles.field}>
                <ThemedText type="small">Longitude</ThemedText>
                <TextInput
                  {...keyboardDismissProps}
                  style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
                  value={longitude}
                  onChangeText={setLongitude}
                  keyboardType="decimal-pad"
                  placeholder="-180 à 180"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
            </View>

            <ThemedText type="small">URL de l’image</ThemedText>
        <TextInput
          style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
          value={imageUrl}
          onChangeText={setImageUrl}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="https://exemple.fr/image.jpg"
          placeholderTextColor={theme.textSecondary}
        />

        <ThemedText type="small">Heures d’ouverture</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Utilisez « closed » pour un jour fermé.
        </ThemedText>
        {OPENING_DAYS.map((day) => (
          <View key={day.key} style={styles.hoursRow}>
            <ThemedText type="small">{day.label}</ThemedText>
            <TextInput
              style={[
                styles.hoursInput,
                { color: theme.text, borderColor: theme.backgroundSelected },
              ]}
              value={hours[day.key] ?? ''}
              onChangeText={(value) =>
                setHours((current) => ({ ...current, [day.key]: value }))
              }
              placeholder="07:00-18:00"
              placeholderTextColor={theme.textSecondary}
            />
          </View>
        ))}

        {!isEdit && organizationId !== null ? (
              <View style={styles.switchRow}>
                <ThemedText type="small">Événement ponctuel</ThemedText>
                <Switch
                  value={isEvent}
                  onValueChange={(value) => {
                    setIsEvent(value);
                    setCategory(value ? 'evenement' : 'autre');
                  }}
                />
              </View>
            ) : null}

            {!isEdit && isEvent ? (
              <View style={styles.eventFields}>
                {Platform.OS === 'web' ? (
                  <>
                    <ThemedText type="small">Début (AAAA-MM-JJTHH:mm)</ThemedText>
                    <TextInput
                      {...keyboardDismissProps}
                      style={[
                        styles.input,
                        { color: theme.text, borderColor: theme.backgroundSelected },
                      ]}
                      value={startsAtInput}
                      onChangeText={(value) => handleInputDateChange('start', value)}
                      placeholder="2026-11-29T14:30"
                      placeholderTextColor={theme.textSecondary}
                    />
                    <ThemedText type="small">Fin (AAAA-MM-JJTHH:mm)</ThemedText>
                    <TextInput
                      {...keyboardDismissProps}
                      style={[
                        styles.input,
                        { color: theme.text, borderColor: theme.backgroundSelected },
                      ]}
                      value={endsAtInput}
                      onChangeText={(value) => handleInputDateChange('end', value)}
                      placeholder="2026-11-29T15:30"
                      placeholderTextColor={theme.textSecondary}
                    />
                  </>
                ) : Platform.OS === 'android' ? (
                  <>
                    <Pressable
                      onPress={() => setActivePicker('start')}
                      style={[styles.dateButton, { borderColor: theme.backgroundSelected }]}>
                      <ThemedText type="small">Début : {formatDateTime(startsAt)}</ThemedText>
                    </Pressable>
                    <Pressable
                      onPress={() => setActivePicker('end')}
                      style={[styles.dateButton, { borderColor: theme.backgroundSelected }]}>
                      <ThemedText type="small">Fin : {formatDateTime(endsAt)}</ThemedText>
                    </Pressable>
                    {activePicker ? (
                      <DateTimePicker
                        value={activePicker === 'start' ? startsAt : endsAt}
                        mode="datetime"
                        is24Hour
                        presentation="dialog"
                        positiveButton={{ label: 'Confirmer' }}
                        negativeButton={{ label: 'Annuler' }}
                        onValueChange={(_event, date) => {
                          applyDate(activePicker, date);
                          setActivePicker(null);
                        }}
                        onDismiss={() => setActivePicker(null)}
                      />
                    ) : null}
                  </>
                ) : (
                  <>
                    <ThemedText type="small">Début</ThemedText>
                    <DateTimePicker
                      value={startsAt}
                      mode="datetime"
                      display="inline"
                      locale="fr_CA"
                      onValueChange={(_event, date) => applyDate('start', date)}
                    />
                    <ThemedText type="small">Fin</ThemedText>
                    <DateTimePicker
                      value={endsAt}
                      mode="datetime"
                      display="inline"
                      locale="fr_CA"
                      minimumDate={startsAt}
                      onValueChange={(_event, date) => applyDate('end', date)}
                    />
                  </>
                )}
              </View>
            ) : null}

        <View style={styles.actions}>
          <Pressable onPress={onClose} style={styles.cancelButton}>
            <Text style={[styles.cancelButtonText, { color: theme.text }]}>Annuler</Text>
          </Pressable>
              <Pressable
                disabled={mutation.isPending}
                onPress={() => void submit()}
                style={[styles.submit, mutation.isPending && styles.submitDisabled]}>
                <Text style={styles.submitText}>
                  {mutation.isPending
                ? 'Enregistrement…'
                : isEdit
                  ? 'Enregistrer les modifications'
                  : 'Ajouter le lieu'}
                </Text>
              </Pressable>
        </View>
          </ScrollView>
          </ThemedView>
    </Animated.View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export default function LocationFormModal({
  visible,
  session,
  coordinate,
  organizationId,
  location,
  onClose,
}: LocationFormModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}>
      {visible ? (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <LocationForm
            key={session}
            coordinate={coordinate}
            organizationId={organizationId}
          location={location}
            onClose={onClose}
          />
        </SafeAreaProvider>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  animatedContainer: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  modal: {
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
  chipDisabled: {
    opacity: 0.35,
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  field: {
    flex: 1,
  },
  hoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  hoursInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    marginBottom: Spacing.one,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: Spacing.two,
  },
  eventFields: {
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
  dateButton: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.two,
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
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  submit: {
    flex: 2,
    backgroundColor: '#1D4ED8',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  submitDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
});

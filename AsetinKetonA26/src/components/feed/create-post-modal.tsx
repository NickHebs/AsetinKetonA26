import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import CampusMap from '@/features/map/CampusMap';
import {
  CAMPUS_CENTER,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  LOCATION_CATEGORIES,
  type Coordinate,
  type LocationCategory,
} from '@/features/map/types';
import { useTheme } from '@/hooks/use-theme';
import {
  formatDateTime,
  isFutureDate,
  parseDateTimeInput,
  toDateTimeInput,
} from '@/lib/datetime';
import { formatErrorMessage } from '@/lib/format';
import { keyboardDismissProps } from '@/lib/keyboard';
import {
  createPost,
  getEventLocations,
  type EventLocation,
  type ManagedOrganization,
  type NewEventInput,
  type NewPostLocationInput,
  type PostImageInput,
} from '@/lib/posts';

type CreatePostModalProps = {
  visible: boolean;
  organizations: ManagedOrganization[];
  onClose: () => void;
  onCreated: () => void | Promise<void>;
};

const MAX_IMAGES = 4;

type EventDateFieldProps = {
  label: string;
  valueText: string;
  onTextChange: (value: string) => void;
  minimumDate?: Date;
};

function EventDateField({
  label,
  valueText,
  onTextChange,
  minimumDate,
}: EventDateFieldProps) {
  const theme = useTheme();
  const [isPicking, setIsPicking] = useState(false);
  const value = parseDateTimeInput(valueText);

  const applyDate = (date: Date) => {
    onTextChange(toDateTimeInput(date));
    if (Platform.OS === 'android') {
      setIsPicking(false);
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={styles.field}>
        <ThemedText type="smallBold">{label}</ThemedText>
        <TextInput
          {...keyboardDismissProps}
          value={valueText}
          onChangeText={onTextChange}
          placeholder="AAAA-MM-JJ HH:mm"
          placeholderTextColor={theme.textSecondary}
          style={[
            styles.input,
            { backgroundColor: theme.backgroundElement, color: theme.text },
          ]}
        />
      </View>
    );
  }

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Pressable
        onPress={() => setIsPicking(true)}
        accessibilityRole="button"
        accessibilityLabel={`Choisir ${label.toLowerCase()}`}
        style={({ pressed }) => [
          styles.dateButton,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
          pressed && styles.pressed,
        ]}>
        <ThemedText type="small" themeColor={value ? undefined : 'textSecondary'}>
          {value ? formatDateTime(value) : 'Choisir une date'}
        </ThemedText>
      </Pressable>

      {valueText ? (
        <Pressable
          onPress={() => {
            onTextChange('');
            setIsPicking(false);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Effacer ${label.toLowerCase()}`}
          style={styles.clearButton}>
          <ThemedText type="small" themeColor="textSecondary">
            Effacer
          </ThemedText>
        </Pressable>
      ) : null}

      {isPicking ? (
        Platform.OS === 'android' ? (
          <DateTimePicker
            value={value ?? minimumDate ?? new Date()}
            mode="datetime"
            is24Hour
            presentation="dialog"
            minimumDate={minimumDate}
            positiveButton={{ label: 'Confirmer' }}
            negativeButton={{ label: 'Annuler' }}
            onValueChange={(_event, date) => applyDate(date)}
            onDismiss={() => setIsPicking(false)}
          />
        ) : (
          <View style={styles.inlinePicker}>
            <DateTimePicker
              value={value ?? minimumDate ?? new Date()}
              mode="datetime"
              display="inline"
              locale="fr_CA"
              minimumDate={minimumDate}
              onValueChange={(_event, date) => applyDate(date)}
            />
            <Pressable
              onPress={() => setIsPicking(false)}
              accessibilityRole="button"
              accessibilityLabel="Terminer la sélection de date"
              style={styles.doneButton}>
              <ThemedText type="smallBold">Terminé</ThemedText>
            </Pressable>
          </View>
        )
      ) : null}
    </View>
  );
}

export function CreatePostModal({
  visible,
  organizations,
  onClose,
  onCreated,
}: CreatePostModalProps) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [images, setImages] = useState<PostImageInput[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [startDateText, setStartDateText] = useState('');
  const [endDateText, setEndDateText] = useState('');
  const [wantsEvent, setWantsEvent] = useState(false);
  const [locations, setLocations] = useState<EventLocation[]>([]);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [isAddingLocation, setIsAddingLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationBuilding, setNewLocationBuilding] = useState('');
  const [newLocationCategory, setNewLocationCategory] = useState<LocationCategory>('autre');
  const [latitudeText, setLatitudeText] = useState(() => String(CAMPUS_CENTER.latitude));
  const [longitudeText, setLongitudeText] = useState(() => String(CAMPUS_CENTER.longitude));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startDate = parseDateTimeInput(startDateText);
  const endDate = parseDateTimeInput(endDateText);
  const canCreateEvent = isFutureDate(startDate);

  const organizationId =
    selectedOrgId && organizations.some((org) => org.id === selectedOrgId)
      ? selectedOrgId
      : (organizations[0]?.id ?? '');

  const parsedLatitude = Number(latitudeText);
  const parsedLongitude = Number(longitudeText);
  const draftCoordinate: Coordinate = {
    latitude: Number.isFinite(parsedLatitude) ? parsedLatitude : CAMPUS_CENTER.latitude,
    longitude: Number.isFinite(parsedLongitude) ? parsedLongitude : CAMPUS_CENTER.longitude,
  };

  const toggleNewLocation = () => {
    const next = !isAddingLocation;
    setIsAddingLocation(next);

    if (next) {
      if (!newLocationName.trim()) {
        setNewLocationName(title.trim());
      }
      setLatitudeText(String(CAMPUS_CENTER.latitude));
      setLongitudeText(String(CAMPUS_CENTER.longitude));
      setNewLocationCategory('autre');
    }
  };

  const handleMapLongPress = (coordinate: Coordinate) => {
    setLatitudeText(coordinate.latitude.toFixed(6));
    setLongitudeText(coordinate.longitude.toFixed(6));
  };

  useEffect(() => {
    if (!visible) {
      return;
    }

    let cancelled = false;

    void getEventLocations()
      .then((rows) => {
        if (!cancelled) {
          setLocations(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLocations([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible]);

  const handleStartDateChange = (value: string) => {
    setStartDateText(value);

    const parsed = parseDateTimeInput(value);
    if (!parsed || parsed.getTime() <= Date.now()) {
      setWantsEvent(false);
      setEndDateText('');
      return;
    }

    if (endDate && endDate.getTime() <= parsed.getTime()) {
      setEndDateText('');
    }
  };

  const pickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
      });

      if (result.canceled) {
        return;
      }

      const picked: PostImageInput[] = result.assets.map((asset) => ({
        uri: asset.uri,
        width: asset.width ?? 0,
        height: asset.height ?? 0,
        mimeType: asset.mimeType ?? null,
        fileName: asset.fileName ?? null,
        file: asset.file ?? null,
      }));

      setImages((current) => [...current, ...picked].slice(0, MAX_IMAGES));
      setError(null);
    } catch (pickError) {
      setError(formatErrorMessage(pickError));
    }
  };

  const submit = async () => {
    if (!organizationId || !title.trim() || isSubmitting) {
      return;
    }

    let newLocation: NewPostLocationInput | null = null;

    if (isAddingLocation) {
      const latitude = Number(latitudeText);
      const longitude = Number(longitudeText);

      if (!newLocationName.trim()) {
        setError('Le nom du lieu est requis.');
        return;
      }
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        setError('La latitude doit être comprise entre -90 et 90.');
        return;
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        setError('La longitude doit être comprise entre -180 et 180.');
        return;
      }

      newLocation = {
        name: newLocationName.trim(),
        description: body.trim() || null,
        building: newLocationBuilding.trim() || null,
        category: newLocationCategory,
        latitude,
        longitude,
      };
    }

    let event: NewEventInput | null = null;

    if (canCreateEvent && wantsEvent && startDate) {
      if (endDate && endDate.getTime() <= startDate.getTime()) {
        setError('La date de fin doit être après la date de début.');
        return;
      }

      event = {
        startsAt: startDate,
        endsAt: endDate,
        title: title.trim(),
        description: body.trim() || null,
      };
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await createPost({
        organizationId,
        title,
        body: body.trim() || null,
        images,
        locationId: isAddingLocation ? null : locationId,
        newLocation,
        event,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['locations'] }),
        queryClient.invalidateQueries({ queryKey: ['location-events'] }),
      ]);
      await onCreated();
      onClose();
    } catch (submitError) {
      setError(formatErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'overFullScreen'}
      onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ThemedView style={styles.container}>
            <View style={styles.header}>
              <ThemedText type="smallBold">Nouvelle publication</ThemedText>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fermer le formulaire"
                hitSlop={Spacing.two}
                style={styles.closeButton}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  tintColor={theme.textSecondary}
                  size={20}
                />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}>
              <ThemedText type="small" themeColor="textSecondary">
                {organizations.length > 0
                  ? 'Sélectionne la page, puis rédige ton annonce.'
                  : 'Aucune page ne t’a donné les droits de publication.'}
              </ThemedText>

              {organizations.length > 0 ? (
                <View style={styles.field}>
                  <ThemedText type="smallBold">Page</ThemedText>
                  {organizations.length > 1 ? (
                    <View style={styles.orgList}>
                      {organizations.map((organization) => {
                        const selected = organization.id === organizationId;
                        return (
                          <Pressable
                            key={organization.id}
                            onPress={() => setSelectedOrgId(organization.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Publier pour ${organization.name}`}
                            style={({ pressed }) => pressed && styles.pressed}>
                            <ThemedView
                              type={selected ? 'backgroundSelected' : 'backgroundElement'}
                              style={[styles.orgChip, selected && { borderColor: theme.text }]}>
                              <FeedAvatar
                                uri={organization.avatar_url}
                                name={organization.name}
                                size={26}
                                textType="small"
                              />
                              <ThemedText type="small" themeColor={selected ? undefined : 'textSecondary'}>
                                {organization.name}
                              </ThemedText>
                            </ThemedView>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <ThemedView type="backgroundElement" style={styles.singleOrg}>
                      <FeedAvatar
                        uri={organizations[0].avatar_url}
                        name={organizations[0].name}
                        size={26}
                        textType="small"
                      />
                      <ThemedText type="smallBold">{organizations[0].name}</ThemedText>
                    </ThemedView>
                  )}
                </View>
              ) : null}

              <View style={styles.field}>
                <ThemedText type="smallBold">Titre</ThemedText>
                <TextInput
                  {...keyboardDismissProps}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Ex : Réunion de l'AELIES demain"
                  placeholderTextColor={theme.textSecondary}
                  maxLength={120}
                  style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="smallBold">Texte (optionnel)</ThemedText>
                <TextInput
                  {...keyboardDismissProps}
                  value={body}
                  onChangeText={setBody}
                  placeholder="Ajoute des détails pour la communauté..."
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  maxLength={2000}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    styles.textArea,
                    { backgroundColor: theme.backgroundElement, color: theme.text },
                  ]}
                />
              </View>

              <View style={styles.locationSection}>
                <ThemedText type="smallBold">Lieu (optionnel)</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Choisis un lieu existant ou ajoute un nouvel endroit : il sera visible sur la
                  carte.
                </ThemedText>

                {locations.length > 0 && !isAddingLocation ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.locationRow}>
                    <Pressable
                      onPress={() => setLocationId(null)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: locationId === null }}
                      accessibilityLabel="Aucun lieu pour cette publication"
                      style={({ pressed }) => pressed && styles.pressed}>
                      <ThemedView
                        type={locationId === null ? 'backgroundSelected' : 'backgroundElement'}
                        style={[
                          styles.locationChip,
                          locationId === null && { borderColor: theme.text },
                        ]}>
                        <ThemedText
                          type="small"
                          themeColor={locationId === null ? undefined : 'textSecondary'}>
                          Aucun lieu
                        </ThemedText>
                      </ThemedView>
                    </Pressable>

                    {locations.map((location) => {
                      const selected = location.id === locationId;
                      return (
                        <Pressable
                          key={location.id}
                          onPress={() => setLocationId(location.id)}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Lieu : ${location.name}`}
                          style={({ pressed }) => pressed && styles.pressed}>
                          <ThemedView
                            type={selected ? 'backgroundSelected' : 'backgroundElement'}
                            style={[
                              styles.locationChip,
                              selected && { borderColor: theme.text },
                            ]}>
                            <ThemedText
                              type="small"
                              themeColor={selected ? undefined : 'textSecondary'}>
                              {location.building
                                ? `${location.name} · ${location.building}`
                                : location.name}
                            </ThemedText>
                          </ThemedView>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}

                <Pressable
                  onPress={toggleNewLocation}
                  accessibilityRole="button"
                  accessibilityState={{ checked: isAddingLocation }}
                  accessibilityLabel="Ajouter un nouveau lieu sur la carte"
                  style={({ pressed }) => [
                    styles.eventToggle,
                    { borderColor: theme.backgroundSelected },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type="smallBold">
                    {isAddingLocation ? 'Annuler le nouveau lieu' : 'Ajouter un nouveau lieu'}
                  </ThemedText>
                  {isAddingLocation ? (
                    <SymbolView
                      name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                      tintColor={theme.text}
                      size={22}
                    />
                  ) : null}
                </Pressable>

                {isAddingLocation ? (
                  <View style={styles.newLocationFields}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {Platform.OS === 'web'
                        ? 'Saisis les coordonnées du lieu.'
                        : 'Appuie longuement sur la carte pour placer le lieu, puis ajuste les coordonnées au besoin.'}
                    </ThemedText>

                    {Platform.OS !== 'web' ? (
                      <View style={styles.miniMap}>
                        <CampusMap
                          locations={[]}
                          selectedId={null}
                          draftCoordinate={draftCoordinate}
                          onSelect={() => {}}
                          onDeselect={() => {}}
                          onLongPress={handleMapLongPress}
                          onRegionChangeComplete={() => {}}
                          scrollEnabled={false}
                        />
                      </View>
                    ) : null}

                    <View style={styles.field}>
                      <ThemedText type="smallBold">Nom du lieu</ThemedText>
                      <TextInput
                        {...keyboardDismissProps}
                        value={newLocationName}
                        onChangeText={setNewLocationName}
                        placeholder="Ex : Cafétéria du pavillon LJC"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          { backgroundColor: theme.backgroundElement, color: theme.text },
                        ]}
                      />
                    </View>

                    <View style={styles.field}>
                      <ThemedText type="smallBold">Bâtiment / local (optionnel)</ThemedText>
                      <TextInput
                        {...keyboardDismissProps}
                        value={newLocationBuilding}
                        onChangeText={setNewLocationBuilding}
                        placeholder="Ex : Pavillon LJC, local 1240"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          { backgroundColor: theme.backgroundElement, color: theme.text },
                        ]}
                      />
                    </View>

                    <View style={styles.field}>
                      <ThemedText type="smallBold">Catégorie</ThemedText>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.categoryRow}>
                        {LOCATION_CATEGORIES.map((item) => {
                          const selected = newLocationCategory === item;
                          return (
                            <Pressable
                              key={item}
                              onPress={() => setNewLocationCategory(item)}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              style={({ pressed }) => pressed && styles.pressed}>
                              <ThemedView
                                style={[
                                  styles.categoryChip,
                                  {
                                    backgroundColor: selected
                                      ? CATEGORY_COLORS[item]
                                      : theme.backgroundSelected,
                                  },
                                ]}>
                                <ThemedText
                                  type="small"
                                  style={selected ? styles.categoryChipText : undefined}>
                                  {CATEGORY_LABELS[item]}
                                </ThemedText>
                              </ThemedView>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>

                    <View style={styles.coordinateRow}>
                      <View style={styles.coordinateField}>
                        <ThemedText type="smallBold">Latitude</ThemedText>
                        <TextInput
                          {...keyboardDismissProps}
                          value={latitudeText}
                          onChangeText={setLatitudeText}
                          keyboardType="decimal-pad"
                          placeholder="-90 à 90"
                          placeholderTextColor={theme.textSecondary}
                          style={[
                            styles.input,
                            { backgroundColor: theme.backgroundElement, color: theme.text },
                          ]}
                        />
                      </View>
                      <View style={styles.coordinateField}>
                        <ThemedText type="smallBold">Longitude</ThemedText>
                        <TextInput
                          {...keyboardDismissProps}
                          value={longitudeText}
                          onChangeText={setLongitudeText}
                          keyboardType="decimal-pad"
                          placeholder="-180 à 180"
                          placeholderTextColor={theme.textSecondary}
                          style={[
                            styles.input,
                            { backgroundColor: theme.backgroundElement, color: theme.text },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>

              <View style={styles.eventSection}>
                <ThemedText type="smallBold">Date de l’événement (optionnelle)</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Laisse vide pour une simple publication. Une date future permet aussi d’ajouter
                  l’annonce à l’agenda.
                </ThemedText>

                <EventDateField
                  label="Début"
                  valueText={startDateText}
                  onTextChange={handleStartDateChange}
                />

                {startDateText ? (
                  <EventDateField
                    label="Fin (optionnelle)"
                    valueText={endDateText}
                    onTextChange={setEndDateText}
                    minimumDate={startDate ?? undefined}
                  />
                ) : null}

                {startDateText && !canCreateEvent ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    Cette date est passée : seule la publication sera créée.
                  </ThemedText>
                ) : null}

                {canCreateEvent ? (
                  <>
                    <Pressable
                      onPress={() => setWantsEvent((current) => !current)}
                      accessibilityRole="button"
                      accessibilityState={{ checked: wantsEvent }}
                      accessibilityLabel="Créer aussi un événement"
                      style={({ pressed }) => [
                        styles.eventToggle,
                        { borderColor: theme.backgroundSelected },
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText type="smallBold">Créer aussi un événement</ThemedText>
                      {wantsEvent ? (
                        <SymbolView
                          name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                          tintColor={theme.text}
                          size={22}
                        />
                      ) : null}
                    </Pressable>
                    {wantsEvent ? (
                      <ThemedText type="small" themeColor="textSecondary">
                        L’événement reprendra le titre, la description, la première image et le lieu
                        de la publication.
                      </ThemedText>
                    ) : null}
                  </>
                ) : null}
              </View>

              <View style={styles.field}>
                <ThemedText type="smallBold">Images ({images.length}/{MAX_IMAGES})</ThemedText>
                <View style={styles.imageRow}>
                  {images.map((image, index) => (
                    <View key={`${image.uri}-${index}`} style={styles.imagePreview}>
                      <Image source={image.uri} style={styles.image} contentFit="cover" />
                      <Pressable
                        onPress={() =>
                          setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))
                        }
                        accessibilityRole="button"
                        accessibilityLabel="Retirer cette image"
                        style={styles.removeButton}>
                        <SymbolView
                          name={{ ios: 'xmark', android: 'close', web: 'close' }}
                          tintColor="#FFFFFF"
                          size={14}
                        />
                      </Pressable>
                    </View>
                  ))}

                  {images.length < MAX_IMAGES ? (
                    <Pressable
                      onPress={() => void pickImages()}
                      accessibilityRole="button"
                      accessibilityLabel="Ajouter des images"
                      style={({ pressed }) => [
                        styles.addButton,
                        { borderColor: theme.textSecondary },
                        pressed && styles.pressed,
                      ]}>
                      <SymbolView
                        name={{ ios: 'photo', android: 'image', web: 'image' }}
                        tintColor={theme.textSecondary}
                        size={24}
                      />
                      <ThemedText type="small" themeColor="textSecondary">
                        Ajouter
                      </ThemedText>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {error ? (
                <ThemedText type="small" style={styles.error}>
                  {error}
                </ThemedText>
              ) : null}

              <Pressable
                onPress={() => void submit()}
                disabled={!organizationId || !title.trim() || isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Publier l'annonce"
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: theme.text },
                  pressed && styles.pressed,
                  (!organizationId || !title.trim() || isSubmitting) && styles.disabled,
                ]}>
                {isSubmitting ? (
                  <ActivityIndicator color={theme.background} size="small" />
                ) : (
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    {canCreateEvent && wantsEvent
                      ? 'Publier + événement'
                      : isAddingLocation
                        ? 'Publier + lieu'
                        : 'Publier'}
                  </ThemedText>
                )}
              </Pressable>
            </ScrollView>
          </ThemedView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  closeButton: {
    padding: Spacing.one,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  field: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  orgList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  orgChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  singleOrg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
  },
  input: {
    minHeight: 46,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 15,
  },
  textArea: {
    minHeight: 96,
  },
  locationSection: {
    gap: Spacing.one,
    marginTop: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128, 128, 128, 0.35)',
  },
  newLocationFields: {
    gap: Spacing.one,
  },
  miniMap: {
    height: 180,
    borderRadius: Spacing.two,
    overflow: 'hidden',
    marginTop: Spacing.one,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.half,
  },
  categoryChip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: 16,
  },
  categoryChipText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  coordinateRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  coordinateField: {
    flex: 1,
    gap: Spacing.one,
  },
  eventSection: {
    gap: Spacing.one,
    marginTop: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128, 128, 128, 0.35)',
  },
  dateButton: {
    minHeight: 44,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.two,
    justifyContent: 'center',
  },
  clearButton: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.half,
  },
  inlinePicker: {
    gap: Spacing.one,
  },
  doneButton: {
    alignSelf: 'flex-end',
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
  },
  eventToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.half,
  },
  locationChip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  imageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  imagePreview: {
    width: 76,
    height: 76,
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  removeButton: {
    position: 'absolute',
    top: Spacing.half,
    right: Spacing.half,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  addButton: {
    width: 76,
    height: 76,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  error: {
    color: '#E63946',
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.4,
  },
});

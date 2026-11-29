import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

import CampusMap from '@/features/map/CampusMap';
import LocationFormModal from '@/features/map/LocationFormModal';
import LocationSheet from '@/features/map/LocationSheet';
import { useLocations, useProfile } from '@/features/map/hooks';
import { useDeviceLocation } from '@/features/map/useDeviceLocation';
import {
  CAMPUS_CENTER,
  canAddLocations,
  type Coordinate,
  type Location,
} from '@/features/map/types';

export default function MapScreen() {
  const { data: profile } = useProfile();
  const { data: locations = [], isPending, isError } = useLocations();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [center, setCenter] = useState<Coordinate>(CAMPUS_CENTER);
  const [draftCoordinate, setDraftCoordinate] = useState<Coordinate | null>(null);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [formSession, setFormSession] = useState(0);
  const [recenterToken, setRecenterToken] = useState(0);

  const deviceLocation = useDeviceLocation(true);
  const canAdd = canAddLocations(profile);
  const selected = locations.find((location) => location.id === selectedId) ?? null;

  const openForm = (coordinate: Coordinate = center, location: Location | null = null) => {
    if (!canAdd) return;
    setDraftCoordinate(coordinate);
    setEditingLocation(location);
    setFormSession((value) => value + 1);
    setModalVisible(true);
  };

  const closeForm = () => {
    setModalVisible(false);
    setDraftCoordinate(null);
    setEditingLocation(null);
  };

  const handleLongPress = (coordinate: Coordinate) => {
    if (!canAdd) return;
    openForm(coordinate);
  };

  const handleLocate = () => {
    if (deviceLocation.status === 'denied') {
      Alert.alert(
        'Localisation refusée',
        'Autorise la localisation pour afficher ta position sur la carte.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Réessayer', onPress: () => void deviceLocation.refresh() },
          { text: 'Réglages', onPress: () => void Linking.openSettings() },
        ]
      );
      return;
    }

    if (deviceLocation.status === 'unavailable') {
      Alert.alert(
        'Localisation indisponible',
        'Active les services de localisation du téléphone, puis réessaie.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Réessayer', onPress: () => void deviceLocation.refresh() },
        ]
      );
      return;
    }

    setRecenterToken((value) => value + 1);
  };

  const handleEdit = (location: Location) => {
    openForm(
      { latitude: location.latitude, longitude: location.longitude },
      location
    );
  };

  return (
    <View style={styles.container}>
      <CampusMap
        locations={locations}
        selectedId={selectedId}
        draftCoordinate={draftCoordinate}
        onSelect={setSelectedId}
        onDeselect={() => setSelectedId(null)}
        onLongPress={handleLongPress}
        onRegionChangeComplete={setCenter}
        deviceLocation={deviceLocation.coordinate}
        recenterToken={recenterToken}
        onDeviceLocationPress={handleLocate}
      />

      {isPending ? (
        <ThemedView type="backgroundElement" style={styles.status} pointerEvents="none">
          <ThemedText type="small">Chargement des lieux…</ThemedText>
        </ThemedView>
      ) : null}

      {isError ? (
        <ThemedView type="backgroundElement" style={styles.status}>
          <ThemedText type="small">Impossible de charger les lieux.</ThemedText>
        </ThemedView>
      ) : null}

      {selected ? (
        <LocationSheet
          location={selected}
          profile={profile ?? null}
          onEdit={() => handleEdit(selected)}
          onClose={() => setSelectedId(null)}
        />
      ) : null}

      {canAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajouter un lieu"
          onPress={() => openForm()}
          style={styles.fab}>
          <Text style={styles.fabText}>+</Text>
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ma position"
        onPress={handleLocate}
        style={[styles.locateFab, !canAdd && styles.locateFabAlone]}>
        <Text style={styles.fabText}>⌖</Text>
      </Pressable>

      <LocationFormModal
        visible={modalVisible}
        session={formSession}
        coordinate={draftCoordinate ?? center}
        organizationId={profile?.organization_id ?? null}
        location={editingLocation}
        onClose={closeForm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  status: {
    position: 'absolute',
    top: Spacing.two,
    left: Spacing.two,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  fab: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 30,
  },
  locateFab: {
    position: 'absolute',
    top: Spacing.two + 56,
    right: Spacing.two,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  locateFabAlone: {
    top: Spacing.two,
  },
});

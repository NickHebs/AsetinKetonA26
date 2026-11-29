import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

import AddLocationModal from '@/features/map/AddLocationModal';
import CampusMap from '@/features/map/CampusMap';
import LocationSheet from '@/features/map/LocationSheet';
import { useLocations, useProfile } from '@/features/map/hooks';
import {
  CAMPUS_CENTER,
  canAddLocations,
  type Coordinate,
} from '@/features/map/types';

export default function MapScreen() {
  const { data: profile } = useProfile();
  const { data: locations = [], isPending, isError } = useLocations();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [center, setCenter] = useState<Coordinate>(CAMPUS_CENTER);
  const [draftCoordinate, setDraftCoordinate] = useState<Coordinate | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [formSession, setFormSession] = useState(0);

  const canAdd = canAddLocations(profile);
  const selected = locations.find((location) => location.id === selectedId) ?? null;

  const openAdd = (coordinate: Coordinate = center) => {
    if (!canAdd) return;
    setDraftCoordinate(coordinate);
    setFormSession((value) => value + 1);
    setModalVisible(true);
  };

  const closeAdd = () => {
    setModalVisible(false);
    setDraftCoordinate(null);
  };

  const handleLongPress = (coordinate: Coordinate) => {
    if (!canAdd) return;
    openAdd(coordinate);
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
        <LocationSheet location={selected} onClose={() => setSelectedId(null)} />
      ) : null}

      {canAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajouter un lieu"
          onPress={() => openAdd()}
          style={styles.fab}>
          <Text style={styles.fabText}>+</Text>
        </Pressable>
      ) : null}

      <AddLocationModal
        visible={modalVisible}
        session={formSession}
        coordinate={draftCoordinate ?? center}
        organizationId={profile?.organization_id ?? null}
        onClose={closeAdd}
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
    right: Spacing.two,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  fab: {
    position: 'absolute',
    top: Spacing.two,
    left: Spacing.two,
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
});

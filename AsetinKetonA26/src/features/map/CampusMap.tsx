import { useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, {
  Marker,
  UrlTile,
  type LatLng,
  type LongPressEvent,
  type MapPressEvent,
  type Region,
} from 'react-native-maps';

import {
  asCategory,
  CAMPUS_CENTER,
  CAMPUS_DELTA,
  CATEGORY_COLORS,
  type Coordinate,
  type Location,
} from './types';

export type CampusMapProps = {
  locations: Location[];
  selectedId: string | null;
  draftCoordinate: Coordinate | null;
  onSelect: (id: string) => void;
  onDeselect: () => void;
  onLongPress: (coordinate: Coordinate) => void;
  onRegionChangeComplete: (center: Coordinate) => void;
  scrollEnabled?: boolean;
};

export default function CampusMap({
  locations,
  selectedId,
  draftCoordinate,
  onSelect,
  onDeselect,
  onLongPress,
  onRegionChangeComplete,
  scrollEnabled = true,
}: CampusMapProps) {
  const mapRef = useRef<MapView | null>(null);

  const handleMarkerPress = async (location: Location) => {
    const camera = await mapRef.current?.getCamera();
    if (camera) {
      mapRef.current?.animateCamera(
        {
          ...camera,
          center: {
            latitude: location.latitude,
            longitude: location.longitude,
          },
        },
        { duration: 300 }
      );
    }
    onSelect(location.id);
  };

  const handlePress = (event: MapPressEvent) => {
    if (event.nativeEvent.action === 'marker-press') return;
    onDeselect();
  };

  const handleLongPress = (event: LongPressEvent) => {
    const coordinate: LatLng = event.nativeEvent.coordinate;
    onLongPress({ latitude: coordinate.latitude, longitude: coordinate.longitude });
  };

  const handleRegionChangeComplete = (region: Region) => {
    onRegionChangeComplete({
      latitude: region.latitude,
      longitude: region.longitude,
    });
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          ...CAMPUS_CENTER,
          latitudeDelta: CAMPUS_DELTA,
          longitudeDelta: CAMPUS_DELTA,
        }}
        mapType={Platform.OS === 'android' ? 'none' : 'standard'}
        onPress={handlePress}
        onLongPress={handleLongPress}
        onRegionChangeComplete={handleRegionChangeComplete}
        scrollEnabled={scrollEnabled}>
        <UrlTile
          urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maximumZ={19}
          tileSize={256}
          zIndex={-1}
          shouldReplaceMapContent={Platform.OS === 'ios'}
        />
        {locations.map((location) => (
          <Marker
            key={location.id}
            coordinate={{
              latitude: location.latitude,
              longitude: location.longitude,
            }}
            pinColor={CATEGORY_COLORS[asCategory(location.category)]}
            title={location.name}
            onPress={() => void handleMarkerPress(location)}
          />
        ))}
        {draftCoordinate && (
          <Marker
            coordinate={draftCoordinate}
            pinColor="#2563EB"
            title="Nouveau lieu"
          />
        )}
      </MapView>
      <View style={styles.attribution} pointerEvents="none">
        <Text style={styles.attributionText}>© OpenStreetMap contributors</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  attribution: {
    position: 'absolute',
    bottom: 4,
    left: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  attributionText: {
    color: '#333333',
    fontSize: 10,
  },
});

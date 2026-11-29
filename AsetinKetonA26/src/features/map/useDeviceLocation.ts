import { useEffect, useSyncExternalStore } from 'react';
import * as Location from 'expo-location';

import type { Coordinate } from './types';

export type DeviceLocationStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

export type DeviceLocationState = {
  coordinate: Coordinate | null;
  accuracy: number | null;
  status: DeviceLocationStatus;
};

function toCoordinate(position: Location.LocationObject): Coordinate {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  };
}

const listeners = new Set<() => void>();
let snapshot: DeviceLocationState = { coordinate: null, accuracy: null, status: 'idle' };
let subscription: Location.LocationSubscription | null = null;
let generation = 0;

function emit(next: DeviceLocationState) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return snapshot;
}

function stopTracking() {
  generation += 1;
  subscription?.remove();
  subscription = null;
}

async function refresh() {
  stopTracking();
  const token = generation;
  emit({ coordinate: null, accuracy: null, status: 'requesting' });

  try {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (token !== generation) return;

    if (!servicesEnabled) {
      emit({ coordinate: null, accuracy: null, status: 'unavailable' });
      return;
    }

    const permission = await Location.requestForegroundPermissionsAsync();
    if (token !== generation) return;

    if (permission.status !== 'granted') {
      emit({ coordinate: null, accuracy: null, status: 'denied' });
      return;
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      mayShowUserSettingsDialog: false,
    });
    if (token !== generation) return;

    emit({
      coordinate: toCoordinate(position),
      accuracy: position.coords.accuracy,
      status: 'granted',
    });

    const nextSubscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 10,
        timeInterval: 5000,
        mayShowUserSettingsDialog: false,
      },
      (next) => {
        if (token !== generation) return;
        emit({
          coordinate: toCoordinate(next),
          accuracy: next.coords.accuracy,
          status: 'granted',
        });
      },
      () => {
        if (token === generation) {
          emit({ ...snapshot, status: 'unavailable' });
        }
      }
    );

    if (token !== generation) {
      nextSubscription.remove();
      return;
    }

    subscription = nextSubscription;
  } catch {
    if (token === generation) {
      emit(
        snapshot.status === 'granted'
          ? snapshot
          : { coordinate: null, accuracy: null, status: 'unavailable' }
      );
    }
  }
}

/** Position de l'appareil pendant que l'écran est ouvert (foreground uniquement). */
export function useDeviceLocation(enabled: boolean) {
  const state = useSyncExternalStore(subscribe, getSnapshot);

  useEffect(() => {
    if (!enabled) return;

    void refresh();
    return () => {
      stopTracking();
    };
  }, [enabled]);

  return { ...state, refresh };
}

import { Slot, usePathname } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppFooter } from '@/components/app-footer';
import { AppHeader } from '@/components/app-header';
import { ThemedView } from '@/components/themed-view';
import { getMenuItemByPath, MAIN_MENU_ITEMS } from '@/constants/main-menu';
import React from 'react';

export default function MainLayout() {
  const pathname = usePathname();
  const title = getMenuItemByPath(pathname)?.label ?? MAIN_MENU_ITEMS[0].label;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <AppHeader title={title} />
      </SafeAreaView>
      <ThemedView style={styles.content}>
        <Slot />
      </ThemedView>
      <AppFooter />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flexShrink: 0,
  },
  content: {
    flex: 1,
  },
});

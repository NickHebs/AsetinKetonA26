import { SymbolView } from 'expo-symbols';
import { usePathname } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getMenuItemByPath, MAIN_MENU_ITEMS } from '@/constants/main-menu';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import React from 'react';

/** Shared content for the five main-menu views. */
export function MenuScreen() {
  const pathname = usePathname();
  const item = getMenuItemByPath(pathname) ?? MAIN_MENU_ITEMS[0];
  const theme = useTheme();

  return (
    <ThemedView style={styles.container}>
      <ThemedView type="backgroundElement" style={styles.iconContainer}>
        <SymbolView name={item.icon} size={40} tintColor={theme.tint} />
      </ThemedView>
      <ThemedText type="subtitle">{item.label}</ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.description}>
        {item.description}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  iconContainer: {
    width: 88,
    height: 88,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    textAlign: 'center',
    maxWidth: 320,
  },
});

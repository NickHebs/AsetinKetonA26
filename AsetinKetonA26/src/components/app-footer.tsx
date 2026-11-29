import { Link, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MAIN_MENU_ITEMS } from '@/constants/main-menu';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import React from 'react';

export function AppFooter() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <ThemedView
      style={[
        styles.footer,
        {
          borderTopColor: theme.backgroundElement,
          paddingBottom: Math.max(insets.bottom, Spacing.two),
        },
      ]}>
      {MAIN_MENU_ITEMS.map((item) => {
        const isActive = item.href === pathname;

        return (
          <Link key={item.href} href={item.href} asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isActive }}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
              <SymbolView
                name={item.icon}
                size={22}
                tintColor={isActive ? theme.tint : theme.textSecondary}
              />
              <ThemedText
                type="small"
                themeColor={isActive ? 'tint' : 'textSecondary'}
                numberOfLines={1}
                style={[styles.label, isActive && styles.activeLabel]}>
                {item.label}
              </ThemedText>
            </Pressable>
          </Link>
        );
      })}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.one,
    minHeight: 52,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: 11,
    textAlign: 'center',
  },
  activeLabel: {
    fontWeight: '700',
  },
});

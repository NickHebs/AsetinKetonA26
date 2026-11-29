import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

<<<<<<< Updated upstream
export type MenuKey = 'carte' | 'fil' | 'calendrier' | 'notes' | 'profil';
=======
export type MenuKey = 'carte' | 'feed' | 'calendrier' | 'profil';
>>>>>>> Stashed changes

export type AppFooterProps = {
  /** Entrée actuellement sélectionnée. */
  active?: MenuKey;
  /** Appelé avec l'entrée choisie ; la navigation reste à la page qui utilise le menu. */
  onSelect: (key: MenuKey) => void;
};

const MENU_ITEMS = [
  { key: 'carte', label: 'Carte', icon: { ios: 'map', android: 'map', web: 'map' } },
  {
    key: 'fil',
    label: 'Fil',
    icon: { ios: 'list.bullet', android: 'dynamic_feed', web: 'dynamic_feed' },
  },
  {
    key: 'calendrier',
    label: 'Calendrier',
    icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  },
  {
    key: 'profil',
    label: 'Profil',
    icon: { ios: 'person.fill', android: 'person', web: 'person' },
  },
] as const;

export function AppFooter({ active, onSelect }: AppFooterProps) {
  const theme = useTheme();

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.container, { borderTopColor: theme.backgroundSelected }]}>
      {MENU_ITEMS.map((item) => {
        const isActive = item.key === active;

        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelect(item.key)}
            style={({ pressed }) => [
              styles.button,
              isActive && { backgroundColor: theme.backgroundSelected },
              pressed && styles.pressed,
            ]}>
            <SymbolView
              name={item.icon}
              size={22}
              tintColor={isActive ? theme.text : theme.textSecondary}
            />
            <ThemedText
              type="small"
              themeColor={isActive ? 'text' : 'textSecondary'}
              style={[styles.label, isActive && styles.labelActive]}>
              {item.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  button: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.one,
  },
  label: {
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'center',
  },
  labelActive: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
});

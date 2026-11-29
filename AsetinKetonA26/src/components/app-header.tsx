import { Image, type ImageProps } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type AppHeaderProps = {
  /** Titre affiché selon la page courante. */
  title: string;
  /** Logo personnalisé. Par défaut, l'icône de l'application. */
  logoSource?: ImageProps['source'];
  /** Action facultative à droite (ex : administration). */
  rightAction?: ReactNode;
};

export function AppHeader({
  title,
  logoSource = require('@/assets/expo.icon/Assets/pin_UL(1).svg'),
  rightAction,
}: AppHeaderProps) {
  const theme = useTheme();

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.container, { borderBottomColor: theme.backgroundSelected }]}>
      <Image
        source={logoSource}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="Logo Asetin Keton"
      />
      <ThemedText type="smallBold" style={styles.title}>
        {title}
      </ThemedText>
      {rightAction ? <View style={styles.action}>{rightAction}</View> : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logo: {
    width: 28,
    height: 28,
    borderRadius: Spacing.one,
  },
  title: {
    flexShrink: 1,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
  },
  action: {
    marginLeft: 'auto',
  },
});

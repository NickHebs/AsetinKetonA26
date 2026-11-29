import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

type FeedAvatarProps = {
  uri?: string | null;
  name: string;
  size?: number;
  textType?: ThemedTextProps['type'];
};

function getInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

export function FeedAvatar({ uri, name, size = 40, textType = 'smallBold' }: FeedAvatarProps) {
  const style = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return (
      <Image
        source={uri}
        style={[style, styles.image]}
        contentFit="cover"
        accessibilityLabel={`Avatar de ${name}`}
      />
    );
  }

  return (
    <ThemedView type="backgroundSelected" style={[style, styles.fallback]}>
      <ThemedText type={textType}>{getInitial(name)}</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: '#E6F4FE',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128, 128, 128, 0.25)',
    padding: Spacing.half,
  },
});

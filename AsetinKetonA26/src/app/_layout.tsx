import {
  DarkTheme,
  DefaultTheme,
  Slot,
  ThemeProvider,
  usePathname,
  useRouter,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AppFooter, type MenuKey } from '@/components/app-footer';
import { AppHeader } from '@/components/app-header';

SplashScreen.preventAutoHideAsync();

const MENU_TITLES: Record<MenuKey, string> = {
  carte: 'Carte',
  fil: 'Fil',
  calendrier: 'Calendrier',
  notes: 'Notes',
  profil: 'Profil',
};

const MENU_KEYS = Object.keys(MENU_TITLES) as MenuKey[];

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const pathname: string = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const active = MENU_KEYS.find((key) => pathname === `/${key}`);
  const title = active ? MENU_TITLES[active] : 'Asetin Keton';

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <View
        style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <AppHeader title={title} />
        <View style={styles.content}>
          <Slot />
        </View>
        <AppFooter active={active} onSelect={(key) => router.navigate(`/${key}`)} />
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});

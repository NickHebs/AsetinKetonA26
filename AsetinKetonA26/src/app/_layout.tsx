import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  DarkTheme,
  DefaultTheme,
  Slot,
  ThemeProvider,
  usePathname,
  useRouter,
  type Href,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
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

const MENU_ROUTES: Record<MenuKey, Href> = {
  carte: '/map',
  fil: '/fil',
  calendrier: '/calendrier',
  notes: '/notes',
  profil: '/profil',
};

const ROUTE_TO_MENU: Record<string, MenuKey> = {
  '/map': 'carte',
  '/fil': 'fil',
  '/calendrier': 'calendrier',
  '/notes': 'notes',
  '/profil': 'profil',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const pathname: string = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [queryClient] = useState(() => new QueryClient());

  const active = ROUTE_TO_MENU[pathname];
  const title = active ? MENU_TITLES[active] : 'Asetin Keton';

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay />
        <View
          style={[
            styles.container,
            { paddingTop: insets.top, paddingBottom: insets.bottom },
          ]}>
          <AppHeader title={title} />
          <View style={styles.content}>
            <Slot />
          </View>
          <AppFooter active={active} onSelect={(key) => router.navigate(MENU_ROUTES[key])} />
        </View>
      </ThemeProvider>
    </QueryClientProvider>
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

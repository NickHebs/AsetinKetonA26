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
import { SymbolView } from 'expo-symbols';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdminPanelModal } from '@/components/admin/admin-panel-modal';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AppFooter, type MenuKey } from '@/components/app-footer';
import { AppHeader } from '@/components/app-header';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAuthSession } from '@/hooks/use-auth-session';
import { useIsAdmin } from '@/hooks/use-is-admin';
import { useTheme } from '@/hooks/use-theme';
import { signOut } from '@/lib/auth';
import { formatErrorMessage } from '@/lib/format';

SplashScreen.preventAutoHideAsync();

const MENU_TITLES: Record<MenuKey, string> = {
  carte: 'Carte',
  feed: 'Feed',
  calendrier: 'Calendrier',
  notes: 'Notes',
  profil: 'Profil',
};

const MENU_ROUTES: Record<MenuKey, Href> = {
  carte: '/map',
  feed: '/feed',
  calendrier: '/calendrier',
  notes: '/notes',
  profil: '/profil',
};

const ROUTE_TO_MENU: Record<string, MenuKey> = {
  '/map': 'carte',
  '/feed': 'feed',
  '/calendrier': 'calendrier',
  '/notes': 'notes',
  '/profil': 'profil',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const pathname: string = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();  const [queryClient] = useState(() => new QueryClient());

  const { isAdmin } = useIsAdmin();
  const { isAuthenticated } = useAuthSession();
  const [isAdminPanelVisible, setIsAdminPanelVisible] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleSignOut = useCallback(async () => {
    setIsSigningOut(true);
    setSignOutError(null);

    try {
      const result = await signOut();
      if (result.error) {
        setSignOutError(result.error);
      }
    } catch (error) {
      setSignOutError(formatErrorMessage(error));
    } finally {
      setIsSigningOut(false);
    }
  }, []);

  // `/fil` reste valide pour les anciens liens, mais le menu utilise `/feed`.
  const active =
    pathname === '/fil'
      ? 'feed'
      : ROUTE_TO_MENU[pathname];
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
          <AppHeader
          title={title}
          rightAction={
            isAuthenticated ? (
              <View style={styles.headerActions}>
                {isAdmin ? (
                  <Pressable
                    onPress={() => setIsAdminPanelVisible(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Administration"
                    hitSlop={Spacing.two}
                    style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                    <SymbolView
                      name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
                      tintColor={theme.text}
                      size={22}
                    />
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => void handleSignOut()}
                  disabled={isSigningOut}
                  accessibilityRole="button"
                  accessibilityLabel="Se déconnecter"
                  hitSlop={Spacing.two}
                  style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                  {isSigningOut ? (
                    <ActivityIndicator color={theme.textSecondary} size="small" />
                  ) : (
                    <SymbolView
                      name={{
                        ios: 'rectangle.portrait.and.arrow.right',
                        android: 'logout',
                        web: 'logout',
                      }}
                      tintColor={theme.text}
                      size={22}
                    />
                  )}
                </Pressable>
              </View>
            ) : undefined
          }
        />
        {signOutError ? (
          <View style={styles.signOutError}>
            <ThemedText type="small" style={styles.errorText}>
              {signOutError}
            </ThemedText>
            <Pressable
              onPress={() => setSignOutError(null)}
              accessibilityRole="button"
              accessibilityLabel="Masquer l’erreur de déconnexion"
              hitSlop={Spacing.two}>
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                tintColor={theme.textSecondary}
                size={16}
              />
            </Pressable>
          </View>
        ) : null}
          <View style={styles.content}>
            <Slot />
          </View>
          <AppFooter active={active} onSelect={(key) => router.navigate(MENU_ROUTES[key])} />
        </View>
  
      <AdminPanelModal
        key={isAdminPanelVisible ? 'admin-open' : 'admin-closed'}
        visible={isAdminPanelVisible}
        onClose={() => setIsAdminPanelVisible(false)}
      />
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  headerButton: {
    padding: Spacing.one,
  },
  signOutError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    backgroundColor: 'rgba(230, 57, 70, 0.12)',
  },
  errorText: {
    flex: 1,
    color: '#E63946',
  },
  pressed: {
    opacity: 0.7,
  },
});

import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthModal } from '@/components/auth/auth-modal';
import { CreatePostModal } from '@/components/feed/create-post-modal';
import { FeedCommentsModal } from '@/components/feed/feed-comments-modal';
import { FeedPostCard } from '@/components/feed/feed-post-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useFeed } from '@/hooks/use-feed';
import { useManagedOrganizations } from '@/hooks/use-managed-organizations';
import { useTheme } from '@/hooks/use-theme';
import { signOut } from '@/lib/auth';
import type { FeedPost } from '@/lib/feed';
import { formatErrorMessage } from '@/lib/format';

export default function FeedScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    posts,
    isAuthenticated,
    isLoading,
    isRefreshing,
    isLoadingMore,
    error,
    refresh,
    loadMore,
    toggleLike,
    registerComment,
    clearError,
  } = useFeed();
  const { organizations: managedOrganizations } = useManagedOrganizations(isAuthenticated === true);
  const [activePost, setActivePost] = useState<FeedPost | null>(null);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const bannerError = error ?? localError;

  const handleAuthSuccess = useCallback(async () => {
    setLocalError(null);
    await refresh();
  }, [refresh]);

  const handleSignOut = useCallback(async () => {
    setIsSigningOut(true);
    setLocalError(null);

    try {
      const result = await signOut();
      if (result.error) {
        setLocalError(result.error);
        return;
      }
      await refresh();
    } catch (signOutError) {
      setLocalError(formatErrorMessage(signOutError));
    } finally {
      setIsSigningOut(false);
    }
  }, [refresh]);

  const dismissError = useCallback(() => {
    clearError();
    setLocalError(null);
  }, [clearError]);

  const renderItem = useCallback(
    ({ item }: { item: FeedPost }) => (
      <FeedPostCard
        post={item}
        onToggleLike={(post) => void toggleLike(post)}
        onOpenComments={setActivePost}
      />
    ),
    [toggleLike]
  );

  const listHeader = useCallback(
    () => (
      <View style={styles.listHeader}>
        <ThemedText type="subtitle">Feed</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Les actualités des pages que tu suis.
        </ThemedText>
      </View>
    ),
    []
  );

  const listEmpty = useCallback(
    () => (
      <View style={styles.emptyState}>
        <ThemedText type="smallBold">Aucune publication</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.emptyHint}>
          {managedOrganizations.length > 0
            ? 'Abonne-toi à une organisation ou utilise le + pour publier ta première annonce.'
            : 'Abonne-toi à une organisation pour voir ses annonces ici.'}
        </ThemedText>
      </View>
    ),
    [managedOrganizations.length]
  );

  const listFooter = useCallback(
    () =>
      isLoadingMore ? (
        <View style={styles.footer}>
          <ActivityIndicator />
        </View>
      ) : null,
    [isLoadingMore]
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Revenir en arrière"
            hitSlop={Spacing.two}
            style={styles.backButton}>
            <SymbolView
              name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
              tintColor={theme.text}
              size={24}
            />
          </Pressable>
          <ThemedText type="smallBold">Mon feed</ThemedText>
          <View style={styles.headerActions}>
            {managedOrganizations.length > 0 ? (
              <Pressable
                onPress={() => setIsCreateModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Créer une publication"
                hitSlop={Spacing.two}
                style={({ pressed }) => [styles.createButton, pressed && styles.pressed]}>
                <SymbolView
                  name={{ ios: 'plus', android: 'add', web: 'add' }}
                  tintColor={theme.text}
                  size={22}
                />
              </Pressable>
            ) : null}
            {isAuthenticated ? (
              <Pressable
                onPress={() => void handleSignOut()}
                disabled={isSigningOut}
                accessibilityRole="button"
                accessibilityLabel="Se déconnecter"
                hitSlop={Spacing.two}>
                <ThemedText type="small" themeColor="textSecondary">
                  Déconnexion
                </ThemedText>
              </Pressable>
            ) : (
              <View style={styles.headerSpacer} />
            )}
          </View>
        </View>

        {bannerError ? (
          <View style={styles.errorBanner}>
            <ThemedText type="small" style={styles.errorText}>
              {bannerError}
            </ThemedText>
            <Pressable
              onPress={dismissError}
              accessibilityRole="button"
              accessibilityLabel="Masquer l’erreur"
              hitSlop={Spacing.two}>
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                tintColor={theme.text}
                size={16}
              />
            </Pressable>
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator />
          </View>
        ) : isAuthenticated === false ? (
          <View style={styles.centered}>
            <ThemedText type="smallBold">Connexion requise</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.emptyHint}>
              Connecte-toi ou crée un compte pour voir le feed de tes abonnements.
            </ThemedText>
            <Pressable
              onPress={() => setIsAuthModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir la connexion"
              style={({ pressed }) => [
                styles.signInButton,
                { backgroundColor: theme.text },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.background }}>
                Se connecter / S’inscrire
              </ThemedText>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={posts}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={listEmpty}
            ListFooterComponent={listFooter}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: insets.bottom + BottomTabInset + Spacing.three },
            ]}
            refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
            onEndReached={() => void loadMore()}
            onEndReachedThreshold={0.5}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>

      <FeedCommentsModal
        key={activePost?.id ?? 'closed'}
        post={activePost}
        onClose={() => setActivePost(null)}
        onCommentAdded={registerComment}
      />

      <AuthModal
        key={isAuthModalVisible ? 'auth-open' : 'auth-closed'}
        visible={isAuthModalVisible}
        onClose={() => setIsAuthModalVisible(false)}
        onSuccess={handleAuthSuccess}
      />

      <CreatePostModal
        key={isCreateModalVisible ? 'create-open' : 'create-closed'}
        visible={isCreateModalVisible}
        organizations={managedOrganizations}
        onClose={() => setIsCreateModalVisible(false)}
        onCreated={refresh}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  backButton: {
    padding: Spacing.one,
  },
  headerSpacer: {
    width: 32,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minWidth: 32,
    justifyContent: 'flex-end',
  },
  createButton: {
    padding: Spacing.half,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    backgroundColor: 'rgba(230, 57, 70, 0.12)',
  },
  errorText: {
    flex: 1,
    color: '#E63946',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  listContent: {
    paddingHorizontal: Spacing.three,
    flexGrow: 1,
  },
  listHeader: {
    gap: Spacing.half,
    paddingVertical: Spacing.two,
  },
  emptyState: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.five,
  },
  emptyHint: {
    textAlign: 'center',
    maxWidth: 320,
  },
  signInButton: {
    minHeight: 44,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
  footer: {
    paddingVertical: Spacing.three,
  },
});

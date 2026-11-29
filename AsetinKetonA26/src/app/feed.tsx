import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthModal } from '@/components/auth/auth-modal';
import { CreatePostModal } from '@/components/feed/create-post-modal';
import { FeedCommentsModal } from '@/components/feed/feed-comments-modal';
import { FeedPostCard } from '@/components/feed/feed-post-card';
import { PageSearch } from '@/components/feed/page-search';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFeed } from '@/hooks/use-feed';
import { useManagedOrganizations } from '@/hooks/use-managed-organizations';
import { useTheme } from '@/hooks/use-theme';
import type { FeedPost } from '@/lib/feed';

export default function FeedScreen() {
  const theme = useTheme();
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

  const handleAuthSuccess = useCallback(async () => {
    await refresh();
  }, [refresh]);

  const dismissError = useCallback(() => {
    clearError();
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
        {managedOrganizations.length > 0 ? (
          <Pressable
            onPress={() => setIsCreateModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Créer un post"
            style={({ pressed }) => [styles.composerCard, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'plus.circle.fill', android: 'add_circle', web: 'add_circle' }}
              tintColor={theme.text}
              size={30}
            />
            <View style={styles.composerText}>
              <ThemedText type="smallBold">Créer un post</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {managedOrganizations.length === 1
                  ? `Publier pour ${managedOrganizations[0].name}`
                  : `Publier pour l’une de tes ${managedOrganizations.length} pages`}
              </ThemedText>
            </View>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'arrow_forward', web: 'arrow_forward' }}
              tintColor={theme.textSecondary}
              size={18}
            />
          </Pressable>
        ) : null}
        <ThemedText type="small" themeColor="textSecondary">
          Les actualités des pages que tu suis.
        </ThemedText>
      </View>
    ),
    [managedOrganizations, theme.text, theme.textSecondary]
  );

  const listEmpty = useCallback(
    () => (
      <View style={styles.emptyState}>
        <ThemedText type="smallBold">Aucune publication</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.emptyHint}>
          {managedOrganizations.length > 0
            ? 'Abonne-toi à une organisation ou utilise « Créer un post » pour publier ta première annonce.'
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
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        {error ? (
          <View style={styles.errorBanner}>
            <ThemedText type="small" style={styles.errorText}>
              {error}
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

        <PageSearch
          isAuthenticated={isAuthenticated === true}
          onAuthRequired={() => setIsAuthModalVisible(true)}
          onFollowChanged={refresh}
        />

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
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            onEndReached={() => void loadMore()}
            onEndReachedThreshold={0.5}
            showsVerticalScrollIndicator={false}
          />
        )}
        </SafeAreaView>
      </KeyboardAvoidingView>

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
  keyboardView: {
    flex: 1,
    width: '100%',
    alignSelf: 'stretch',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  composerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128, 128, 128, 0.35)',
  },
  composerText: {
    flex: 1,
    gap: Spacing.half,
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

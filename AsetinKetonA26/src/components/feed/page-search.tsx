import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatErrorMessage } from '@/lib/format';
import { keyboardDismissProps } from '@/lib/keyboard';
import {
  getFollowedPageIds,
  PAGE_CATEGORY_LABELS,
  searchFollowablePages,
  setPageFollow,
  type FollowablePage,
} from '@/lib/pages';

type PageSearchProps = {
  isAuthenticated: boolean;
  onAuthRequired: () => void;
  onFollowChanged: () => void | Promise<void>;
};

export function PageSearch({
  isAuthenticated,
  onAuthRequired,
  onFollowChanged,
}: PageSearchProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FollowablePage[]>([]);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [followedIds, setFollowedIds] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveFollowedIds = useMemo(
    () => (isAuthenticated ? followedIds : []),
    [followedIds, isAuthenticated]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let cancelled = false;

    void getFollowedPageIds()
      .then((ids) => {
        if (!cancelled) {
          setFollowedIds(ids);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFollowedIds([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const cleaned = query.trim();

    if (cleaned.length < 2) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(() => {
      setError(null);
      setIsSearching(true);

      void searchFollowablePages(cleaned)
        .then((rows) => {
          if (!cancelled) {
            setSearchedQuery(cleaned);
            setResults(rows);
          }
        })
        .catch((searchError) => {
          if (!cancelled) {
            setSearchedQuery(cleaned);
            setResults([]);
            setError(formatErrorMessage(searchError));
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsSearching(false);
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const clearSearch = useCallback(() => {
    setQuery('');
    setResults([]);
    setSearchedQuery('');
    setError(null);
  }, []);

  const handleQueryChange = useCallback(
    (value: string) => {
      setQuery(value);
      setResults([]);
      setSearchedQuery('');
      setError(null);
    },
    []
  );

  const handleToggle = useCallback(
    async (page: FollowablePage) => {
      if (!isAuthenticated) {
        onAuthRequired();
        return;
      }

      const shouldFollow = !effectiveFollowedIds.includes(page.id);
      setBusyId(page.id);
      setError(null);

      try {
        await setPageFollow(page.id, shouldFollow);
        setFollowedIds((current) =>
          shouldFollow
            ? [...new Set([...current, page.id])]
            : current.filter((id) => id !== page.id)
        );

        clearSearch();
        Keyboard.dismiss();

        await onFollowChanged();
      } catch (toggleError) {
        setError(formatErrorMessage(toggleError));
      } finally {
        setBusyId(null);
      }
    },
    [clearSearch, effectiveFollowedIds, isAuthenticated, onAuthRequired, onFollowChanged]
  );

  const cleaned = query.trim();
  const isPending = cleaned.length >= 2 && cleaned !== searchedQuery;
  const showSpinner = isSearching || isPending;
  const visibleResults = cleaned.length >= 2 && !showSpinner ? results : [];
  const visibleError = cleaned.length >= 2 && !showSpinner ? error : null;
  const showNoResults =
    cleaned.length >= 2 && !showSpinner && !visibleError && visibleResults.length === 0;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.searchBox,
          { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
        ]}>
        <SymbolView
          name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
          tintColor={theme.textSecondary}
          size={18}
        />
        <TextInput
          {...keyboardDismissProps}
          value={query}
          onChangeText={handleQueryChange}
          placeholder="Rechercher une page..."
          placeholderTextColor={theme.textSecondary}
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => Keyboard.dismiss()}
          style={[styles.input, { color: theme.text }]}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => {
              clearSearch();
              Keyboard.dismiss();
            }}
            accessibilityRole="button"
            accessibilityLabel="Effacer la recherche"
            hitSlop={Spacing.one}
            style={styles.clearButton}>
            <SymbolView
              name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
              tintColor={theme.textSecondary}
              size={18}
            />
          </Pressable>
        ) : null}
      </View>

      {!isAuthenticated ? (
        <Pressable
          onPress={onAuthRequired}
          accessibilityRole="button"
          accessibilityLabel="Se connecter pour s'abonner à une page"
          style={({ pressed }) => [styles.authHint, pressed && styles.pressed]}>
          <ThemedText type="small" themeColor="textSecondary">
            Tu peux chercher une page. Connecte-toi pour t’y abonner.
          </ThemedText>
          <ThemedText type="smallBold">Se connecter</ThemedText>
        </Pressable>
      ) : null}

      {cleaned.length > 0 && cleaned.length < 2 ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.message}>
          Écris au moins 2 caractères.
        </ThemedText>
      ) : null}

      {showSpinner ? (
        <View style={styles.status}>
          <ActivityIndicator size="small" />
        </View>
      ) : null}

      {visibleError ? (
        <ThemedText type="small" style={styles.error}>
          {visibleError}
        </ThemedText>
      ) : null}

      {showNoResults ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.message}>
          Aucune page trouvée.
        </ThemedText>
      ) : null}

      {visibleResults.length > 0 && !showSpinner ? (
        <ThemedView type="backgroundElement" style={styles.results}>
          {visibleResults.map((page, index) => {
            const isFollowing = effectiveFollowedIds.includes(page.id);
            const isBusy = busyId === page.id;

            return (
              <Pressable
                key={page.id}
                onPress={() => void handleToggle(page)}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel={
                  isFollowing
                    ? `Se désabonner de ${page.name}`
                    : `S’abonner à ${page.name}`
                }
                style={({ pressed }) => [
                  styles.resultRow,
                  index > 0 && styles.rowDivider,
                  pressed && styles.pressed,
                  isBusy && styles.disabled,
                ]}>
                <FeedAvatar
                  uri={page.avatar_url}
                  name={page.name}
                  size={34}
                  textType="small"
                />
                <View style={styles.resultText}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {page.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {PAGE_CATEGORY_LABELS[page.category] ?? 'Page'} · /{page.slug}
                  </ThemedText>
                </View>
                {isBusy ? (
                  <ActivityIndicator size="small" />
                ) : (
                  <View
                    style={[
                      styles.followPill,
                      isFollowing && { backgroundColor: theme.text },
                    ]}>
                    <ThemedText
                      type="small"
                      style={isFollowing ? { color: theme.background } : undefined}>
                      {isFollowing ? 'Abonné' : 'S’abonner'}
                    </ThemedText>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ThemedView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: Spacing.one,
  },
  clearButton: {
    padding: Spacing.half,
  },
  authHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.half,
  },
  message: {
    paddingVertical: Spacing.half,
  },
  status: {
    paddingVertical: Spacing.one,
  },
  error: {
    color: '#E63946',
    paddingVertical: Spacing.half,
  },
  results: {
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(128, 128, 128, 0.25)',
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  followPill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 14,
    backgroundColor: 'rgba(128, 128, 128, 0.18)',
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.6,
  },
});

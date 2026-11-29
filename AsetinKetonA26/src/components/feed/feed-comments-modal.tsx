import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
<<<<<<< Updated upstream
  KeyboardAvoidingView,
=======
  Keyboard,
>>>>>>> Stashed changes
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addComment, getComments, type FeedComment, type FeedPost } from '@/lib/feed';
import { formatErrorMessage, formatRelativeTime } from '@/lib/format';
import { keyboardDismissProps } from '@/lib/keyboard';

type FeedCommentsModalProps = {
  post: FeedPost | null;
  onClose: () => void;
  onCommentAdded: (postId: string) => void;
};

export function FeedCommentsModal({ post, onClose, onCommentAdded }: FeedCommentsModalProps) {
  const theme = useTheme();
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const postId = post?.id ?? null;

  useEffect(() => {
    const show = (event: { endCoordinates: { height: number } }) => {
      setKeyboardHeight(event.endCoordinates.height);
    };
    const hide = () => setKeyboardHeight(0);

    const subscriptions = [
      Keyboard.addListener('keyboardWillShow', show),
      Keyboard.addListener('keyboardDidShow', show),
      Keyboard.addListener('keyboardWillHide', hide),
      Keyboard.addListener('keyboardDidHide', hide),
    ];

    return () => {
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, []);

  const keyboardInset = keyboardHeight > 0 ? keyboardHeight + Spacing.two : 0;

  useEffect(() => {
    if (!postId) {
      return;
    }

    let cancelled = false;

    getComments(postId)
      .then((rows) => {
        if (!cancelled) {
          setComments(rows);
        }
      })
      .catch((fetchError: unknown) => {
        if (!cancelled) {
          setError(formatErrorMessage(fetchError));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [postId]);

  const send = useCallback(async () => {
    const body = draft.trim();

    if (!postId || !body || isSending) {
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      const created = await addComment(postId, body);
      setComments((current) => [...current, created]);
      setDraft('');
      onCommentAdded(postId);
    } catch (sendError) {
      setError(formatErrorMessage(sendError));
    } finally {
      setIsSending(false);
    }
  }, [draft, isSending, onCommentAdded, postId]);

  const renderComment = useCallback(
    ({ item }: { item: FeedComment }) => (
      <View style={[styles.comment, item.parent_id && styles.reply]}>
        <FeedAvatar uri={item.author_avatar_url} name={item.author_name} size={34} />
        <View style={styles.commentBody}>
          <View style={styles.commentMeta}>
            <ThemedText type="smallBold">{item.author_name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatRelativeTime(item.created_at)}
            </ThemedText>
          </View>
          <ThemedText style={styles.commentText}>{item.body}</ThemedText>
        </View>
      </View>
    ),
    []
  );

  return (
    <Modal
      visible={Boolean(post)}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'overFullScreen'}
      onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
<<<<<<< Updated upstream
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ThemedView style={styles.container}>
=======
        <View style={styles.keyboardView}>
          <ThemedView style={[styles.container, { paddingBottom: keyboardInset }]}>
>>>>>>> Stashed changes
            <View style={styles.header}>
              <View style={styles.headerText}>
                <ThemedText type="smallBold">Commentaires</ThemedText>
                {post ? (
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {post.title}
                  </ThemedText>
                ) : null}
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fermer les commentaires"
                hitSlop={Spacing.two}
                style={styles.closeButton}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  tintColor={theme.textSecondary}
                  size={20}
                />
              </Pressable>
            </View>

            {isLoading ? (
              <View style={styles.centered}>
                <ActivityIndicator />
              </View>
            ) : (
              <FlatList
                data={comments}
                keyExtractor={(item) => item.id}
                renderItem={renderComment}
                style={styles.list}
                contentContainerStyle={styles.listContent}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                    Aucun commentaire pour le moment. Lance la discussion !
                  </ThemedText>
                }
              />
            )}

            {error ? (
              <ThemedText type="small" style={styles.error}>
                {error}
              </ThemedText>
            ) : null}

            <View style={styles.composer}>
              <TextInput
                {...keyboardDismissProps}
                value={draft}
                onChangeText={setDraft}
                placeholder="Écrire un commentaire..."
                placeholderTextColor={theme.textSecondary}
                maxLength={2000}
                returnKeyType="send"
                onSubmitEditing={() => {
                  Keyboard.dismiss();
                  void send();
                }}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.backgroundElement,
                    color: theme.text,
                  },
                ]}
              />
              <Pressable
                onPress={() => void send()}
                disabled={!draft.trim() || isSending}
                accessibilityRole="button"
                accessibilityLabel="Publier le commentaire"
                style={({ pressed }) => [
                  styles.sendButton,
                  { backgroundColor: theme.text },
                  pressed && styles.pressed,
                  (!draft.trim() || isSending) && styles.disabled,
                ]}>
                {isSending ? (
                  <ActivityIndicator color={theme.background} size="small" />
                ) : (
                  <SymbolView
                    name={{ ios: 'arrow.up', android: 'send', web: 'send' }}
                    tintColor={theme.background}
                    size={18}
                  />
                )}
              </Pressable>
            </View>
          </ThemedView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  headerText: {
    flex: 1,
    gap: Spacing.half,
  },
  closeButton: {
    padding: Spacing.one,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  comment: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  reply: {
    paddingLeft: Spacing.four,
  },
  commentBody: {
    flex: 1,
    gap: Spacing.half,
  },
  commentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  commentText: {
    lineHeight: 21,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
  error: {
    color: '#E63946',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 15,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.4,
  },
});

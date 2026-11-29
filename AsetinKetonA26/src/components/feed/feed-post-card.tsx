import { SymbolView } from 'expo-symbols';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { formatRelativeTime } from '@/lib/format';
import type { FeedPost } from '@/lib/feed';
import { useTheme } from '@/hooks/use-theme';

type FeedPostCardProps = {
  post: FeedPost;
  onToggleLike: (post: FeedPost) => void;
  onOpenComments: (post: FeedPost) => void;
};

const LIKE_COLOR = '#E63946';

export function FeedPostCard({ post, onToggleLike, onOpenComments }: FeedPostCardProps) {
  const theme = useTheme();

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.header}>
        <FeedAvatar uri={post.org_avatar_url} name={post.org_name} />
        <View style={styles.headerText}>
          <ThemedText type="smallBold">{post.org_name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {formatRelativeTime(post.created_at)}
          </ThemedText>
        </View>
      </View>

      <ThemedText type="smallBold" style={styles.title}>
        {post.title}
      </ThemedText>

      {post.body ? (
        <ThemedText style={styles.body}>{post.body}</ThemedText>
      ) : null}

      {post.media.map((media, index) => {
        const ratio =
          media.width && media.height
            ? Math.min(Math.max(media.width / media.height, 0.8), 1.6)
            : 4 / 3;

        return (
          <Image
            key={`${post.id}-media-${index}`}
            source={media.url}
            contentFit="cover"
            recyclingKey={`${post.id}-${index}`}
            accessibilityLabel={`Image du post : ${post.title}`}
            style={[styles.media, { aspectRatio: ratio }]}
          />
        );
      })}

      <View style={styles.actions}>
        <Pressable
          onPress={() => onToggleLike(post)}
          accessibilityRole="button"
          accessibilityLabel={post.liked_by_me ? 'Retirer le like' : 'Aimer la publication'}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <SymbolView
            name={{
              ios: post.liked_by_me ? 'heart.fill' : 'heart',
              android: post.liked_by_me ? 'favorite' : 'favorite_border',
              web: post.liked_by_me ? 'favorite' : 'favorite_border',
            }}
            tintColor={post.liked_by_me ? LIKE_COLOR : theme.textSecondary}
            size={22}
          />
          <ThemedText
            type="small"
            themeColor={post.liked_by_me ? undefined : 'textSecondary'}
            style={post.liked_by_me ? styles.likedCount : undefined}>
            {post.like_count}
          </ThemedText>
        </Pressable>

        <Pressable
          onPress={() => onOpenComments(post)}
          accessibilityRole="button"
          accessibilityLabel="Ouvrir les commentaires"
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <SymbolView
            name={{
              ios: 'bubble.right',
              android: 'chat_bubble',
              web: 'chat_bubble',
            }}
            tintColor={theme.textSecondary}
            size={22}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {post.comment_count}
          </ThemedText>
        </Pressable>
      </View>

      <Pressable
        onPress={() => onOpenComments(post)}
        accessibilityRole="button"
        accessibilityLabel="Voir les commentaires"
        hitSlop={Spacing.two}>
        <ThemedText type="small" themeColor="textSecondary">
          {post.comment_count > 0
            ? `Voir les ${post.comment_count} commentaire${post.comment_count > 1 ? 's' : ''}`
            : 'Soyez le premier à commenter'}
        </ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  headerText: {
    gap: Spacing.half,
  },
  title: {
    marginTop: Spacing.one,
  },
  body: {
    lineHeight: 22,
  },
  media: {
    width: '100%',
    borderRadius: Spacing.three,
    overflow: 'hidden',
    backgroundColor: '#E6F4FE',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
    marginTop: Spacing.one,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.half,
  },
  pressed: {
    opacity: 0.6,
  },
  likedCount: {
    color: LIKE_COLOR,
  },
});

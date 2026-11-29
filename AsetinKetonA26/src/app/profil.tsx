import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthModal } from '@/components/auth/auth-modal';
import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuthSession } from '@/hooks/use-auth-session';
import { useCurrentUserProfile } from '@/hooks/use-current-user-profile';
import { useTheme } from '@/hooks/use-theme';
import type { ProfileOrganization } from '@/lib/profile';

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString('fr-CA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.infoValue}>
        {value}
      </ThemedText>
    </View>
  );
}

function OrganizationRow({
  organization,
  isManager = false,
}: {
  organization: ProfileOrganization;
  isManager?: boolean;
}) {
  return (
    <ThemedView type="backgroundElement" style={styles.orgRow}>
      <FeedAvatar
        uri={organization.avatar_url}
        name={organization.name}
        size={40}
        textType="small"
      />
      <View style={styles.orgInfo}>
        <ThemedText type="smallBold">{organization.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          /{organization.slug}
        </ThemedText>
      </View>
      {isManager ? (
        <ThemedText type="small" themeColor="textSecondary">
          Gestionnaire
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

export default function ProfilScreen() {
  const theme = useTheme();
  const { isAuthenticated, isLoading: isCheckingSession } = useAuthSession();
  const { profile, isLoading, error, reload } = useCurrentUserProfile(isAuthenticated);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);

  const handleAuthSuccess = useCallback(() => {
    reload();
  }, [reload]);

  if (isCheckingSession || isLoading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator />
        </View>
      </ThemedView>
    );
  }

  if (!isAuthenticated) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
          <View style={styles.centered}>
            <ThemedText type="smallBold">Connexion requise</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
              Connecte-toi ou crée un compte pour voir ton profil et tes pages.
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
        </SafeAreaView>

        <AuthModal
          key={isAuthModalVisible ? 'auth-open' : 'auth-closed'}
          visible={isAuthModalVisible}
          onClose={() => setIsAuthModalVisible(false)}
          onSuccess={handleAuthSuccess}
        />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        {error ? (
          <View style={styles.errorBanner}>
            <ThemedText type="small" style={styles.errorText}>
              {error}
            </ThemedText>
            <Pressable
              onPress={reload}
              accessibilityRole="button"
              accessibilityLabel="Réessayer"
              hitSlop={Spacing.two}>
              <SymbolView
                name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                tintColor={theme.text}
                size={18}
              />
            </Pressable>
          </View>
        ) : null}

        {profile ? (
          <ScrollView
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={isLoading} onRefresh={reload} />}
            showsVerticalScrollIndicator={false}>
            <ThemedView type="backgroundElement" style={styles.identityCard}>
              <FeedAvatar
                uri={profile.avatarUrl}
                name={profile.displayName}
                size={72}
                textType="subtitle"
              />
              <View style={styles.identityText}>
                <ThemedText type="smallBold" style={styles.name}>
                  {profile.displayName}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {profile.email ?? 'Courriel non disponible'}
                </ThemedText>
                {profile.isAdmin ? (
                  <View style={styles.adminBadge}>
                    <SymbolView
                      name={{ ios: 'shield.fill', android: 'shield', web: 'shield' }}
                      tintColor={theme.text}
                      size={14}
                    />
                    <ThemedText type="smallBold">Administrateur</ThemedText>
                  </View>
                ) : null}
              </View>
            </ThemedView>

            <View style={styles.section}>
              <ThemedText type="smallBold">Informations</ThemedText>
              <ThemedView type="backgroundElement" style={styles.infoCard}>
                <InfoRow label="IDUL" value={profile.idul || 'Non renseigné'} />
                <InfoRow label="Programme" value={profile.program || 'Non renseigné'} />
                <InfoRow label="Membre depuis" value={formatDate(profile.createdAt)} />
                <InfoRow
                  label="Type de compte"
                  value={profile.isAdmin ? 'Administrateur' : 'Membre'}
                />
              </ThemedView>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Pages gérées</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {countLabel(profile.managedOrganizations.length, 'page', 'pages')}
                </ThemedText>
              </View>
              {profile.managedOrganizations.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Tu ne gères aucune page pour le moment.
                </ThemedText>
              ) : (
                <View style={styles.orgList}>
                  {profile.managedOrganizations.map((organization) => (
                    <OrganizationRow key={organization.id} organization={organization} isManager />
                  ))}
                </View>
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Pages suivies</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {countLabel(profile.followedOrganizations.length, 'page', 'pages')}
                </ThemedText>
              </View>
              {profile.followedOrganizations.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Tu ne suis aucune page. Les annonces apparaîtront dans le feed quand tu en
                  suivras une.
                </ThemedText>
              ) : (
                <View style={styles.orgList}>
                  {profile.followedOrganizations.map((organization) => (
                    <OrganizationRow key={organization.id} organization={organization} />
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        ) : (
          <View style={styles.centered}>
            <ThemedText type="smallBold">Profil introuvable</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
              Ton compte n’a pas encore de profil public. Réessaie dans quelques instants.
            </ThemedText>
            <Pressable
              onPress={reload}
              accessibilityRole="button"
              accessibilityLabel="Réessayer"
              style={({ pressed }) => [
                styles.signInButton,
                { backgroundColor: theme.text },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.background }}>
                Réessayer
              </ThemedText>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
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
  content: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.four,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  hint: {
    textAlign: 'center',
    maxWidth: 320,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  signInButton: {
    minHeight: 44,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.one,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  identityText: {
    flex: 1,
    gap: Spacing.half,
  },
  name: {
    fontSize: 22,
    lineHeight: 28,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.half,
    marginTop: Spacing.half,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128, 128, 128, 0.4)',
  },
  section: {
    gap: Spacing.two,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  infoCard: {
    padding: Spacing.two,
    borderRadius: Spacing.three,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
  },
  orgList: {
    gap: Spacing.two,
  },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.three,
  },
  orgInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

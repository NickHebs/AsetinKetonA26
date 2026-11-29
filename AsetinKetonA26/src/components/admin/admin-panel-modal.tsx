import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  addOrganizationMember,
  createOrganization,
  listOrganizationMembers,
  listOrganizations,
  ORGANIZATION_CATEGORIES,
  removeOrganizationMember,
  searchOrganizations,
  searchProfiles,
  type AdminOrganization,
  type AdminProfile,
  type OrganizationCategory,
  type OrganizationMember,
} from '@/lib/admin';
import { formatErrorMessage } from '@/lib/format';
import { keyboardDismissProps } from '@/lib/keyboard';

type AdminPanelModalProps = {
  visible: boolean;
  onClose: () => void;
};

type Tab = 'organizations' | 'members';

const TABS: { key: Tab; label: string }[] = [
  { key: 'organizations', label: 'Organisations' },
  { key: 'members', label: 'Membres' },
];

const CATEGORY_LABELS: Record<OrganizationCategory, string> = {
  association: 'Association',
  cafeteria: 'Cafétéria',
  lieu: 'Lieu',
  activite: 'Activité',
  service: 'Service',
  autre: 'Autre',
};

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminPanelModal({ visible, onClose }: AdminPanelModalProps) {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('organizations');
  const [organizations, setOrganizations] = useState<AdminOrganization[]>([]);
  const [isLoadingOrgs, setIsLoadingOrgs] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<OrganizationCategory>('association');
  const [isVerified, setIsVerified] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [orgQuery, setOrgQuery] = useState('');
  const [orgSearchResults, setOrgSearchResults] = useState<AdminOrganization[]>([]);
  const [isSearchingOrgs, setIsSearchingOrgs] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<AdminProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedOrg = organizations.find((org) => org.id === selectedOrgId) ?? null;
  const visibleOrgResults = orgQuery.trim().length >= 2 ? orgSearchResults : [];
  const visibleSearchResults = query.trim().length >= 2 ? searchResults : [];
  const memberIds = useMemo(() => members.map((member) => member.user_id), [members]);

  useEffect(() => {
    let cancelled = false;

    if (visible) {
      void Promise.resolve().then(async () => {
        if (cancelled) {
          return;
        }

        setIsLoadingOrgs(true);

        try {
          const rows = await listOrganizations();
          if (!cancelled) {
            setOrganizations(rows);
            setSelectedOrgId((current) =>
              current && rows.some((row) => row.id === current) ? current : null
            );
          }
        } catch (loadError) {
          if (!cancelled) {
            setError(formatErrorMessage(loadError));
          }
        } finally {
          if (!cancelled) {
            setIsLoadingOrgs(false);
          }
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [visible]);

  useEffect(() => {
    let cancelled = false;

    if (visible && orgQuery.trim().length >= 2) {
      const timer = setTimeout(() => {
        void Promise.resolve().then(async () => {
          if (cancelled) {
            return;
          }

          setIsSearchingOrgs(true);

          try {
            const rows = await searchOrganizations(orgQuery);
            if (!cancelled) {
              setOrgSearchResults(rows);
            }
          } catch (searchError) {
            if (!cancelled) {
              setError(formatErrorMessage(searchError));
            }
          } finally {
            if (!cancelled) {
              setIsSearchingOrgs(false);
            }
          }
        });
      }, 300);

      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [visible, orgQuery]);

  const loadMembers = useCallback(async (organizationId: string) => {
    setIsLoadingMembers(true);
    setError(null);

    try {
      setMembers(await listOrganizationMembers(organizationId));
    } catch (loadError) {
      setError(formatErrorMessage(loadError));
    } finally {
      setIsLoadingMembers(false);
    }
  }, []);

  const selectOrganization = (organization: AdminOrganization, goToMembers: boolean) => {
    setSelectedOrgId(organization.id);
    setMembers([]);
    setOrgQuery('');
    setOrgSearchResults([]);
    if (goToMembers) {
      setTab('members');
    }
  };

  const renderOrganizationSearch = (goToMembers: boolean) => (
    <View style={styles.field}>
      <ThemedText type="small" themeColor="textSecondary">
        Rechercher une organisation par nom ou slug
      </ThemedText>
      <TextInput
        {...keyboardDismissProps}
        value={orgQuery}
        onChangeText={setOrgQuery}
        placeholder="Ex : AELIES"
        placeholderTextColor={theme.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
      />

      {isLoadingOrgs || isSearchingOrgs ? <ActivityIndicator color={theme.textSecondary} /> : null}

      {visibleOrgResults.map((organization) => (
        <ThemedView
          key={organization.id}
          type="backgroundElement"
          style={styles.resultRow}>
          <View style={styles.resultInfo}>
            <ThemedText type="smallBold">{organization.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {CATEGORY_LABELS[organization.category]} · /{organization.slug}
            </ThemedText>
          </View>
          <Pressable
            onPress={() => selectOrganization(organization, goToMembers)}
            accessibilityRole="button"
            accessibilityLabel={`Choisir ${organization.name}`}
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
            <ThemedText type="smallBold" style={{ color: theme.text }}>
              {goToMembers ? 'Gérer' : 'Choisir'}
            </ThemedText>
          </Pressable>
        </ThemedView>
      ))}

      {orgQuery.trim().length >= 2 && !isLoadingOrgs && !isSearchingOrgs && visibleOrgResults.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Aucune organisation trouvée.
        </ThemedText>
      ) : null}
    </View>
  );

  useEffect(() => {
    let cancelled = false;

    if (visible && tab === 'members' && selectedOrgId) {
      void Promise.resolve().then(async () => {
        if (!cancelled) {
          await loadMembers(selectedOrgId);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [visible, tab, selectedOrgId, loadMembers]);

  useEffect(() => {
    let cancelled = false;

    if (visible && tab === 'members' && query.trim().length >= 2) {
      const timer = setTimeout(() => {
        void Promise.resolve().then(async () => {
          if (cancelled) {
            return;
          }

          setIsSearching(true);

          try {
            const rows = await searchProfiles(query, memberIds);
            if (!cancelled) {
              setSearchResults(rows);
            }
          } catch (searchError) {
            if (!cancelled) {
              setError(formatErrorMessage(searchError));
            }
          } finally {
            if (!cancelled) {
              setIsSearching(false);
            }
          }
        });
      }, 300);

      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [visible, tab, query, memberIds]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugEdited) {
      setSlug(slugify(value));
    }
  };

  const submitOrganization = async () => {
    if (!name.trim() || !slug.trim() || isBusy) {
      return;
    }

    setIsBusy(true);
    setError(null);
    setNotice(null);

    try {
      const created = await createOrganization({
        name,
        slug,
        description,
        category,
        isVerified,
      });

      setOrganizations((current) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      );
      setSelectedOrgId(created.id);
      setMembers([]);
      setOrgQuery('');
      setOrgSearchResults([]);
      setName('');
      setSlug('');
      setSlugEdited(false);
      setDescription('');
      setIsVerified(false);
      setNotice(`Organisation « ${created.name} » créée.`);
    } catch (submitError) {
      setError(formatErrorMessage(submitError));
    } finally {
      setIsBusy(false);
    }
  };

  const submitMember = async (profile: AdminProfile) => {
    if (!selectedOrg || isBusy) {
      return;
    }

    setIsBusy(true);
    setError(null);
    setNotice(null);

    try {
      await addOrganizationMember({
        organizationId: selectedOrg.id,
        userId: profile.id,
        role: 'editor',
      });
      setNotice(
        `${profile.display_name || profile.idul || 'Personne'} est maintenant membre de « ${selectedOrg.name} ».`,
      );
      setQuery('');
      setSearchResults([]);
      await loadMembers(selectedOrg.id);
    } catch (submitError) {
      setError(formatErrorMessage(submitError));
    } finally {
      setIsBusy(false);
    }
  };

  const deleteMember = async (member: OrganizationMember) => {
    if (!selectedOrg || isBusy) {
      return;
    }

    setIsBusy(true);
    setError(null);
    setNotice(null);

    try {
      await removeOrganizationMember(selectedOrg.id, member.user_id);
      setNotice(`${member.display_name} a été retiré de « ${selectedOrg.name} ».`);
      await loadMembers(selectedOrg.id);
    } catch (deleteError) {
      setError(formatErrorMessage(deleteError));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'overFullScreen'}
      onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ThemedView style={styles.container}>
            <View style={styles.header}>
              <ThemedText type="smallBold">Administration</ThemedText>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fermer l'administration"
                hitSlop={Spacing.two}
                style={styles.closeButton}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  tintColor={theme.textSecondary}
                  size={20}
                />
              </Pressable>
            </View>

            <View style={styles.segmented}>
              {TABS.map((item) => (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  style={({ pressed }) => [styles.segment, pressed && styles.pressed]}>
                  <ThemedView
                    type={tab === item.key ? 'backgroundSelected' : 'backgroundElement'}
                    style={styles.segmentInner}>
                    <ThemedText
                      type="smallBold"
                      themeColor={tab === item.key ? undefined : 'textSecondary'}>
                      {item.label}
                    </ThemedText>
                  </ThemedView>
                </Pressable>
              ))}
            </View>

            {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}
            {notice ? <ThemedText style={styles.notice}>{notice}</ThemedText> : null}

            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}>
              {tab === 'organizations' ? (
                <View style={styles.section}>
                  <ThemedText type="smallBold">Créer une organisation</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Les pages créées ici sont visibles par toutes les personnes connectées.
                  </ThemedText>

                  <View style={styles.field}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Nom
                    </ThemedText>
                    <TextInput
                      {...keyboardDismissProps}
                      value={name}
                      onChangeText={handleNameChange}
                      placeholder="Ex : Club de robotics"
                      placeholderTextColor={theme.textSecondary}
                      style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                    />
                  </View>

                  <View style={styles.field}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Slug (identifiant unique)
                    </ThemedText>
                    <TextInput
                      {...keyboardDismissProps}
                      value={slug}
                      onChangeText={(value) => {
                        setSlugEdited(true);
                        setSlug(value.toLowerCase());
                      }}
                      placeholder="club-de-robotics"
                      placeholderTextColor={theme.textSecondary}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                    />
                  </View>

                  <View style={styles.field}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Description
                    </ThemedText>
                    <TextInput
                      {...keyboardDismissProps}
                      value={description}
                      onChangeText={setDescription}
                      placeholder="Quelques mots sur la page..."
                      placeholderTextColor={theme.textSecondary}
                      multiline
                      style={[
                        styles.input,
                        styles.textArea,
                        { backgroundColor: theme.backgroundElement, color: theme.text },
                      ]}
                    />
                  </View>

                  <View style={styles.field}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Catégorie
                    </ThemedText>
                    <View style={styles.chipRow}>
                      {ORGANIZATION_CATEGORIES.map((item) => (
                        <Pressable
                          key={item}
                          onPress={() => setCategory(item)}
                          accessibilityRole="button"
                          accessibilityLabel={CATEGORY_LABELS[item]}
                          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
                          <ThemedView
                            type={category === item ? 'backgroundSelected' : 'backgroundElement'}
                            style={styles.chipInner}>
                            <ThemedText
                              type="small"
                              themeColor={category === item ? undefined : 'textSecondary'}>
                              {CATEGORY_LABELS[item]}
                            </ThemedText>
                          </ThemedView>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <Pressable
                    onPress={() => setIsVerified((current) => !current)}
                    accessibilityRole="button"
                    accessibilityLabel="Marquer comme vérifiée"
                    style={styles.checkRow}>
                    <SymbolView
                      name={{
                        ios: isVerified ? 'checkmark.circle.fill' : 'circle',
                        android: isVerified ? 'check_circle' : 'radio_button_unchecked',
                        web: isVerified ? 'check_circle' : 'radio_button_unchecked',
                      }}
                      tintColor={isVerified ? theme.text : theme.textSecondary}
                      size={20}
                    />
                    <ThemedText type="small">Page vérifiée</ThemedText>
                  </Pressable>

                  <Pressable
                    onPress={() => void submitOrganization()}
                    disabled={!name.trim() || !slug.trim() || isBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Créer l'organisation"
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: theme.text },
                      pressed && styles.pressed,
                      (!name.trim() || !slug.trim() || isBusy) && styles.disabled,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color={theme.background} size="small" />
                    ) : (
                      <ThemedText type="smallBold" style={{ color: theme.background }}>
                        Créer l’organisation
                      </ThemedText>
                    )}
                  </Pressable>

                  <View style={styles.divider} />

                  <ThemedText type="smallBold">Organisations existantes</ThemedText>
                  {renderOrganizationSearch(true)}
                </View>
              ) : (
                <View style={styles.section}>
                  <ThemedText type="smallBold">Ajouter un membre</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Recherche par nom affiché ou IDUL. Les membres déjà ajoutés sont exclus.
                  </ThemedText>

                  {renderOrganizationSearch(false)}

                  {selectedOrg ? (
                    <>
                      <ThemedView type="backgroundElement" style={styles.resultRow}>
                        <View style={styles.resultInfo}>
                          <ThemedText type="smallBold">{selectedOrg.name}</ThemedText>
                          <ThemedText type="small" themeColor="textSecondary">
                            Organisation sélectionnée
                          </ThemedText>
                        </View>
                      </ThemedView>

                      <View style={styles.field}>
                        <ThemedText type="small" themeColor="textSecondary">
                          Personne
                        </ThemedText>
                        <TextInput
                          {...keyboardDismissProps}
                          value={query}
                          onChangeText={setQuery}
                          placeholder="Nom ou IDUL (2 caractères min.)"
                          placeholderTextColor={theme.textSecondary}
                          autoCapitalize="none"
                          autoCorrect={false}
                          style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                        />
                      </View>

                      {isSearching ? <ActivityIndicator color={theme.textSecondary} /> : null}

                      {visibleSearchResults.map((profile) => (
                        <ThemedView
                          key={profile.id}
                          type="backgroundElement"
                          style={styles.resultRow}>
                          <View style={styles.resultInfo}>
                            <ThemedText type="smallBold">
                              {profile.display_name || profile.idul || 'Personne'}
                            </ThemedText>
                            {profile.idul ? (
                              <ThemedText type="small" themeColor="textSecondary">
                                {profile.idul}
                              </ThemedText>
                            ) : null}
                          </View>
                          <Pressable
                            onPress={() => void submitMember(profile)}
                            disabled={isBusy || !selectedOrg}
                            accessibilityRole="button"
                            accessibilityLabel={`Ajouter ${profile.display_name || profile.idul}`}
                            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
                            <ThemedText type="smallBold" style={{ color: theme.text }}>
                              Ajouter
                            </ThemedText>
                          </Pressable>
                        </ThemedView>
                      ))}

                      {query.trim().length >= 2 && !isSearching && visibleSearchResults.length === 0 ? (
                        <ThemedText type="small" themeColor="textSecondary">
                          Aucune personne trouvée.
                        </ThemedText>
                      ) : null}

                      <View style={styles.divider} />

                      <View style={styles.membersHeader}>
                        <ThemedText type="smallBold">Membres de {selectedOrg?.name ?? ''}</ThemedText>
                        {isLoadingMembers ? <ActivityIndicator color={theme.textSecondary} size="small" /> : null}
                      </View>

                      {members.length === 0 ? (
                        <ThemedText type="small" themeColor="textSecondary">
                          Aucun membre pour cette page.
                        </ThemedText>
                      ) : (
                        members.map((member) => (
                          <ThemedView key={member.user_id} type="backgroundElement" style={styles.resultRow}>
                            <View style={styles.resultInfo}>
                              <ThemedText type="smallBold">{member.display_name}</ThemedText>
                              <ThemedText type="small" themeColor="textSecondary">
                                {member.idul ?? 'Membre'}
                              </ThemedText>
                            </View>
                            <Pressable
                              onPress={() => void deleteMember(member)}
                              disabled={isBusy}
                              accessibilityRole="button"
                              accessibilityLabel={`Retirer ${member.display_name}`}
                              hitSlop={Spacing.one}
                              style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                              <SymbolView
                                name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                                tintColor={theme.textSecondary}
                                size={18}
                              />
                            </Pressable>
                          </ThemedView>
                        ))
                      )}
                    </>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      Sélectionne une organisation pour gérer ses membres.
                    </ThemedText>
                  )}
                </View>
              )}
            </ScrollView>
          </ThemedView>
        </KeyboardAvoidingView>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  closeButton: {
    padding: Spacing.one,
  },
  segmented: {
    flexDirection: 'row',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  segment: {
    flex: 1,
  },
  segmentInner: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  field: {
    gap: Spacing.one,
  },
  input: {
    minHeight: 46,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 15,
  },
  textArea: {
    minHeight: 72,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  chip: {
    borderRadius: Spacing.two,
  },
  chipInner: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.one,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(128, 128, 128, 0.3)',
    marginVertical: Spacing.two,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
  },
  resultInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  addButton: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128, 128, 128, 0.5)',
  },
  removeButton: {
    padding: Spacing.one,
  },
  membersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  error: {
    color: '#E63946',
    paddingHorizontal: Spacing.three,
  },
  notice: {
    color: '#2E7D32',
    paddingHorizontal: Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.4,
  },
});

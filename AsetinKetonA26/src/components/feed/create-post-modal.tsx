import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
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

import { FeedAvatar } from '@/components/feed/feed-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatErrorMessage } from '@/lib/format';
import { createPost, type ManagedOrganization, type PostImageInput } from '@/lib/posts';

type CreatePostModalProps = {
  visible: boolean;
  organizations: ManagedOrganization[];
  onClose: () => void;
  onCreated: () => void | Promise<void>;
};

const MAX_IMAGES = 4;

export function CreatePostModal({
  visible,
  organizations,
  onClose,
  onCreated,
}: CreatePostModalProps) {
  const theme = useTheme();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [images, setImages] = useState<PostImageInput[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const organizationId =
    selectedOrgId && organizations.some((org) => org.id === selectedOrgId)
      ? selectedOrgId
      : (organizations[0]?.id ?? '');

  const pickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
      });

      if (result.canceled) {
        return;
      }

      const picked: PostImageInput[] = result.assets.map((asset) => ({
        uri: asset.uri,
        width: asset.width ?? 0,
        height: asset.height ?? 0,
        mimeType: asset.mimeType ?? null,
        fileName: asset.fileName ?? null,
        file: asset.file ?? null,
      }));

      setImages((current) => [...current, ...picked].slice(0, MAX_IMAGES));
      setError(null);
    } catch (pickError) {
      setError(formatErrorMessage(pickError));
    }
  };

  const submit = async () => {
    if (!organizationId || !title.trim() || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await createPost({
        organizationId,
        title,
        body: body.trim() || null,
        images,
      });
      await onCreated();
      onClose();
    } catch (submitError) {
      setError(formatErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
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
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ThemedView style={styles.container}>
            <View style={styles.header}>
              <ThemedText type="smallBold">Nouvelle publication</ThemedText>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fermer le formulaire"
                hitSlop={Spacing.two}
                style={styles.closeButton}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  tintColor={theme.textSecondary}
                  size={20}
                />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <ThemedText type="small" themeColor="textSecondary">
                {organizations.length > 0
                  ? 'Sélectionne la page, puis rédige ton annonce.'
                  : 'Aucune page ne t’a donné les droits de publication.'}
              </ThemedText>

              {organizations.length > 0 ? (
                <View style={styles.field}>
                  <ThemedText type="smallBold">Page</ThemedText>
                  {organizations.length > 1 ? (
                    <View style={styles.orgList}>
                      {organizations.map((organization) => {
                        const selected = organization.id === organizationId;
                        return (
                          <Pressable
                            key={organization.id}
                            onPress={() => setSelectedOrgId(organization.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Publier pour ${organization.name}`}
                            style={({ pressed }) => pressed && styles.pressed}>
                            <ThemedView
                              type={selected ? 'backgroundSelected' : 'backgroundElement'}
                              style={[styles.orgChip, selected && { borderColor: theme.text }]}>
                              <FeedAvatar
                                uri={organization.avatar_url}
                                name={organization.name}
                                size={26}
                                textType="small"
                              />
                              <ThemedText type="small" themeColor={selected ? undefined : 'textSecondary'}>
                                {organization.name}
                              </ThemedText>
                            </ThemedView>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <ThemedView type="backgroundElement" style={styles.singleOrg}>
                      <FeedAvatar
                        uri={organizations[0].avatar_url}
                        name={organizations[0].name}
                        size={26}
                        textType="small"
                      />
                      <ThemedText type="smallBold">{organizations[0].name}</ThemedText>
                    </ThemedView>
                  )}
                </View>
              ) : null}

              <View style={styles.field}>
                <ThemedText type="smallBold">Titre</ThemedText>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Ex : Réunion de l'AELIES demain"
                  placeholderTextColor={theme.textSecondary}
                  maxLength={120}
                  style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="smallBold">Texte (optionnel)</ThemedText>
                <TextInput
                  value={body}
                  onChangeText={setBody}
                  placeholder="Ajoute des détails pour les étudiants..."
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  maxLength={2000}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    styles.textArea,
                    { backgroundColor: theme.backgroundElement, color: theme.text },
                  ]}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="smallBold">Images ({images.length}/{MAX_IMAGES})</ThemedText>
                <View style={styles.imageRow}>
                  {images.map((image, index) => (
                    <View key={`${image.uri}-${index}`} style={styles.imagePreview}>
                      <Image source={image.uri} style={styles.image} contentFit="cover" />
                      <Pressable
                        onPress={() =>
                          setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))
                        }
                        accessibilityRole="button"
                        accessibilityLabel="Retirer cette image"
                        style={styles.removeButton}>
                        <SymbolView
                          name={{ ios: 'xmark', android: 'close', web: 'close' }}
                          tintColor="#FFFFFF"
                          size={14}
                        />
                      </Pressable>
                    </View>
                  ))}

                  {images.length < MAX_IMAGES ? (
                    <Pressable
                      onPress={() => void pickImages()}
                      accessibilityRole="button"
                      accessibilityLabel="Ajouter des images"
                      style={({ pressed }) => [
                        styles.addButton,
                        { borderColor: theme.textSecondary },
                        pressed && styles.pressed,
                      ]}>
                      <SymbolView
                        name={{ ios: 'photo', android: 'image', web: 'image' }}
                        tintColor={theme.textSecondary}
                        size={24}
                      />
                      <ThemedText type="small" themeColor="textSecondary">
                        Ajouter
                      </ThemedText>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {error ? (
                <ThemedText type="small" style={styles.error}>
                  {error}
                </ThemedText>
              ) : null}

              <Pressable
                onPress={() => void submit()}
                disabled={!organizationId || !title.trim() || isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Publier l'annonce"
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: theme.text },
                  pressed && styles.pressed,
                  (!organizationId || !title.trim() || isSubmitting) && styles.disabled,
                ]}>
                {isSubmitting ? (
                  <ActivityIndicator color={theme.background} size="small" />
                ) : (
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    Publier
                  </ThemedText>
                )}
              </Pressable>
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
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  field: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  orgList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  orgChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  singleOrg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
  },
  input: {
    minHeight: 46,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 15,
  },
  textArea: {
    minHeight: 96,
  },
  imageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  imagePreview: {
    width: 76,
    height: 76,
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  removeButton: {
    position: 'absolute',
    top: Spacing.half,
    right: Spacing.half,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  addButton: {
    width: 76,
    height: 76,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  error: {
    color: '#E63946',
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.4,
  },
});

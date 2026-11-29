import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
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
import { signInWithEmail, signUpWithEmail } from '@/lib/auth';
import { formatErrorMessage } from '@/lib/format';
import { keyboardDismissProps } from '@/lib/keyboard';

type AuthModalProps = {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
};

type Mode = 'signIn' | 'signUp';

export function AuthModal({ visible, onClose, onSuccess }: AuthModalProps) {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isSignUp = mode === 'signUp';

  const submit = async () => {
    if (isBusy || !email.trim() || !password) {
      return;
    }

    setIsBusy(true);
    setError(null);
    setNotice(null);

    try {
      const result = isSignUp
        ? await signUpWithEmail(email, password, displayName)
        : await signInWithEmail(email, password);

      if (result.error) {
        setError(result.error);
        return;
      }

      if (result.needsConfirmation) {
        setNotice(
          'Compte créé ! Confirme ton adresse courriel (ou désactive « Confirm email » dans Supabase pour tester), puis connecte-toi.'
        );
        setMode('signIn');
        return;
      }

      await onSuccess();
      onClose();
    } catch (submitError) {
      setError(formatErrorMessage(submitError));
    } finally {
      setIsBusy(false);
    }
  };

  const switchMode = () => {
    setMode(isSignUp ? 'signIn' : 'signUp');
    setError(null);
    setNotice(null);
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
              <ThemedText type="smallBold">
                {isSignUp ? 'Créer un compte' : 'Connexion'}
              </ThemedText>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fermer la connexion"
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
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}>
              <ThemedText type="subtitle">Mon feed ULaval</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {isSignUp
                  ? 'Ton profil est créé automatiquement. Suis des pages pour voir leurs annonces.'
                  : 'Connecte-toi pour voir les publications des pages que tu suis.'}
              </ThemedText>

              {isSignUp ? (
                <View style={styles.field}>
                  <ThemedText type="smallBold">Nom affiché</ThemedText>
                  <TextInput
                    {...keyboardDismissProps}
                    value={displayName}
                    onChangeText={setDisplayName}
                    placeholder="Alex Tremblay"
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize="words"
                    autoCorrect={false}
                    style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                  />
                </View>
              ) : null}

              <View style={styles.field}>
                <ThemedText type="smallBold">Courriel</ThemedText>
                <TextInput
                  {...keyboardDismissProps}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="prenom.nom@ulaval.ca"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="smallBold">Mot de passe</ThemedText>
                <TextInput
                  {...keyboardDismissProps}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Au moins 6 caractères"
                  placeholderTextColor={theme.textSecondary}
                  secureTextEntry
                  autoCapitalize="none"
                  onSubmitEditing={() => {
                    Keyboard.dismiss();
                    void submit();
                  }}
                  style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                />
              </View>

              {error ? (
                <ThemedText type="small" style={styles.error}>
                  {error}
                </ThemedText>
              ) : null}

              {notice ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.notice}>
                  {notice}
                </ThemedText>
              ) : null}

              <Pressable
                onPress={() => void submit()}
                disabled={isBusy || !email.trim() || !password}
                accessibilityRole="button"
                accessibilityLabel={isSignUp ? 'Créer le compte' : 'Se connecter'}
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: theme.text },
                  pressed && styles.pressed,
                  (isBusy || !email.trim() || !password) && styles.disabled,
                ]}>
                {isBusy ? (
                  <ActivityIndicator color={theme.background} size="small" />
                ) : (
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    {isSignUp ? 'Créer mon compte' : 'Se connecter'}
                  </ThemedText>
                )}
              </Pressable>

              <Pressable onPress={switchMode} accessibilityRole="button" hitSlop={Spacing.two}>
                <ThemedText type="linkPrimary">
                  {isSignUp
                    ? 'Déjà un compte ? Se connecter'
                    : 'Pas encore de compte ? S’inscrire'}
                </ThemedText>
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
  input: {
    minHeight: 46,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  error: {
    color: '#E63946',
  },
  notice: {
    lineHeight: 20,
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

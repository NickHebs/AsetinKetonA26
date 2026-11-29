import * as Device from 'expo-device';
import { Link } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Button,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedIcon } from '@/components/animated-icon';
import { HintRow } from '@/components/hint-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebBadge } from '@/components/web-badge';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import {
  checkSupabaseConnection,
  createSupabaseTestRecord,
  deleteSupabaseTestRecord,
  readSupabaseTestRecord,
  updateSupabaseTestRecord,
} from '@/lib/supabase-crud-test';

function getDevMenuHint() {
  if (Platform.OS === 'web') {
    return <ThemedText type="small">use browser devtools</ThemedText>;
  }
  if (Device.isDevice) {
    return (
      <ThemedText type="small">
        shake device or press <ThemedText type="code">m</ThemedText> in terminal
      </ThemedText>
    );
  }
  const shortcut = Platform.OS === 'android' ? 'cmd+m (or ctrl+m)' : 'cmd+d';
  return (
    <ThemedText type="small">
      press <ThemedText type="code">{shortcut}</ThemedText>
    </ThemedText>
  );
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    const fields = [
      'message' in error && typeof error.message === 'string'
        ? error.message
        : undefined,
      'code' in error && typeof error.code === 'string'
        ? `Code: ${error.code}`
        : undefined,
      'details' in error && typeof error.details === 'string'
        ? `Details: ${error.details}`
        : undefined,
      'hint' in error && typeof error.hint === 'string'
        ? `Hint: ${error.hint}`
        : undefined,
    ].filter((field): field is string => Boolean(field));

    return fields.length > 0
      ? fields.join('\n')
      : 'Supabase returned an error object without message details.';
  }

  return String(error);
}

export default function HomeScreen() {
  const [testRecordId, setTestRecordId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState('Aucun test lance.');

  async function runAction<T>(
    action: () => Promise<T>,
    onSuccess?: (value: T) => void
  ) {
    setIsRunning(true);
    setResult('Test en cours...');

    try {
      const value = await action();
      onSuccess?.(value);
      setResult(JSON.stringify(value, null, 2));
    } catch (error) {
      setResult(`Erreur:\n${formatError(error)}`);
    } finally {
      setIsRunning(false);
    }
  }

  function runRecordAction(
    action: (id: string) => Promise<unknown>,
    onSuccess?: (value: unknown) => void
  ) {
    if (!testRecordId) {
      setResult('Cree d’abord un enregistrement de test.');
      return;
    }

    return runAction(() => action(testRecordId), onSuccess);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedView style={styles.heroSection}>
            <AnimatedIcon />
            <ThemedText type="title" style={styles.title}>
              Welcome to&nbsp;Expo
            </ThemedText>
          </ThemedView>

          <ThemedText type="code" style={styles.code}>
            get started
          </ThemedText>

          <Link href="/feed" asChild>
            <Pressable style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundElement" style={styles.feedButton}>
                <ThemedText type="linkPrimary">Ouvrir le feed</ThemedText>
              </ThemedView>
            </Pressable>
          </Link>

          <ThemedView type="backgroundElement" style={styles.stepContainer}>
            <HintRow
              title="Try editing"
              hint={<ThemedText type="code">src/app/index.tsx</ThemedText>}
            />
            <HintRow title="Dev tools" hint={getDevMenuHint()} />
            <HintRow
              title="Fresh start"
              hint={<ThemedText type="code">npm run reset-project</ThemedText>}
            />
          </ThemedView>

          <ThemedView type="backgroundElement" style={styles.supabaseSection}>
            <ThemedText type="subtitle">Test Supabase</ThemedText>
            <ThemedText type="small">
              Table publique temporaire: n’y mets aucune donnee reelle.
            </ThemedText>
            <ThemedText type="small">
              ID de test: {testRecordId ?? 'aucun'}
            </ThemedText>
            <Button
              title="Verifier la connexion"
              disabled={isRunning}
              onPress={() => runAction(checkSupabaseConnection)}
            />
            <Button
              title="Creer (INSERT)"
              disabled={isRunning || Boolean(testRecordId)}
              onPress={() =>
                runAction(createSupabaseTestRecord, (value) => {
                  setTestRecordId(value.id);
                })
              }
            />
            <Button
              title="Lire (SELECT)"
              disabled={isRunning || !testRecordId}
              onPress={() => runRecordAction(readSupabaseTestRecord)}
            />
            <Button
              title="Modifier (UPDATE)"
              disabled={isRunning || !testRecordId}
              onPress={() => runRecordAction(updateSupabaseTestRecord)}
            />
            <Button
              title="Supprimer (DELETE)"
              disabled={isRunning || !testRecordId}
              onPress={() =>
                runRecordAction(deleteSupabaseTestRecord, () =>
                  setTestRecordId(null)
                )
              }
            />
            {isRunning && <ActivityIndicator />}
            <ThemedText type="code" selectable>
              {result}
            </ThemedText>
          </ThemedView>

          {Platform.OS === 'web' && <WebBadge />}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    flexDirection: 'row',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
  },
  heroSection: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  title: {
    textAlign: 'center',
  },
  code: {
    textTransform: 'uppercase',
  },
  feedButton: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.five,
  },
  pressed: {
    opacity: 0.7,
  },
  stepContainer: {
    gap: Spacing.three,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    borderRadius: Spacing.four,
  },
  supabaseSection: {
    gap: Spacing.three,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    borderRadius: Spacing.four,
  },
});

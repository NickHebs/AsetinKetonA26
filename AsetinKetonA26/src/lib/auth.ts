import { getSupabaseClient } from '@/lib/supabase';

export type AuthResult = {
  error: string | null;
  needsConfirmation?: boolean;
};

/** Connecte un compte Supabase existant (email + mot de passe). */
export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const { error } = await getSupabaseClient().auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  return { error: error?.message ?? null };
}

/**
 * Crée un compte. Le profil public est généré automatiquement par le trigger
 * `on_auth_user_created` du schéma.
 */
export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<AuthResult> {
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { display_name: displayName.trim() || email.split('@')[0] },
    },
  });

  if (error) {
    return { error: error.message };
  }

  // Confirmation d'email activée : pas encore de session utilisable.
  if (!data.session) {
    return { error: null, needsConfirmation: true };
  }

  return { error: null };
}

export async function signOut(): Promise<AuthResult> {
  const { error } = await getSupabaseClient().auth.signOut();
  return { error: error?.message ?? null };
}

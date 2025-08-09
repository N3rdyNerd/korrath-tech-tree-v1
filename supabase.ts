import { createClient } from '@supabase/supabase-js';

// Initialize the Supabase client using environment variables.
export const sb = createClient(
  import.meta.env.VITE_SUPABASE_URL as string,
  import.meta.env.VITE_SUPABASE_ANON_KEY as string
);

/**
 * If the current URL contains a magic link hash (access_token and refresh_token),
 * this function extracts those tokens and sets the session on the Supabase client.
 * It also cleans up the URL by removing the hash.
 */
export async function ensureMagicLinkRedirect(): Promise<void> {
  const hash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const p = new URLSearchParams(hash);
  const access_token = p.get('access_token');
  const refresh_token = p.get('refresh_token');
  if (access_token && refresh_token) {
    await sb.auth.setSession({ access_token, refresh_token });
    history.replaceState(null, document.title, window.location.href.split('#')[0]);
  }
}

/**
 * Send a magic link to the given email address. This will prompt the user to
 * click a link in their email to complete the login process.
 */
export async function sendMagicLink(email: string) {
  return sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.href.split('#')[0] }
  });
}

/**
 * Sign in as a GM using an email and password. The GM account should already
 * exist in Supabase authentication. If the email is not confirmed, Supabase
 * will throw an error.
 */
export async function signInGM(email: string, password: string) {
  const { data, error } = await sb.auth.signInWithPassword({
    email,
    password
  });
  if (error) throw error;
  return data;
}

/**
 * Sign out the current user.
 */
export async function signOut() {
  await sb.auth.signOut();
}
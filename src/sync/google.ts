import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { DRIVE_SCOPE, GOOGLE_WEB_CLIENT_ID } from '@/config';
import type { TokenProvider } from './drive';

export const isGoogleConfigured = () => GOOGLE_WEB_CLIENT_ID.length > 0;

let configured = false;
function ensureConfigured() {
  if (!isGoogleConfigured()) throw new Error('Google backup is not configured yet.');
  if (!configured) {
    GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, scopes: [DRIVE_SCOPE] });
    configured = true;
  }
}

export type GoogleAccount = { email: string };

/** Interactive sign-in. Returns null if the user cancelled. */
export async function signInToGoogle(): Promise<GoogleAccount | null> {
  ensureConfigured();
  await GoogleSignin.hasPlayServices();
  const res = await GoogleSignin.signIn();
  if (res.type !== 'success') return null;
  return { email: res.data.user.email };
}

/** Restores a previous session without UI. */
export async function restoreGoogleSession(): Promise<GoogleAccount | null> {
  if (!isGoogleConfigured()) return null;
  try {
    ensureConfigured();
    const res = await GoogleSignin.signInSilently();
    return res.type === 'success' ? { email: res.data.user.email } : null;
  } catch {
    return null;
  }
}

export async function signOutOfGoogle(): Promise<void> {
  if (!isGoogleConfigured()) return;
  ensureConfigured();
  await GoogleSignin.signOut();
}

export const googleTokens: TokenProvider = {
  async getAccessToken() {
    ensureConfigured();
    const { accessToken } = await GoogleSignin.getTokens();
    return accessToken;
  },
  async invalidate(token) {
    await GoogleSignin.clearCachedAccessToken(token);
  },
};

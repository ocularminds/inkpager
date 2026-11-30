import type { FirebaseApp } from 'firebase/app';
import { CustomProvider, initializeAppCheck } from 'firebase/app-check';
import type { Auth } from 'firebase/auth';

/**
 * App Check for the extension (no platform attestation in Chrome extensions): a custom provider backed by the
 * `mintAppCheckToken` callable, which is exempt from enforcement and gated on sign-in (ADR 0007).
 * Uses plain fetch, not the Functions SDK: the SDK would request an App Check token to call the minter (deadlock).
 * Enabled when the extension's Firebase app id is set at build time (INKPAGER_EXT_APP_ID).
 */
export function initExtensionAppCheck(app: FirebaseApp, auth: Auth, appId: string, projectId: string): void {
  if (!appId) return;
  const url = `https://us-central1-${projectId}.cloudfunctions.net/mintAppCheckToken`;
  initializeAppCheck(app, {
    isTokenAutoRefreshEnabled: true,
    provider: new CustomProvider({
      getToken: async () => {
        await auth.authStateReady();
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) throw new Error('sign in to obtain an App Check token');
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ data: { appId } }),
        });
        const body = (await res.json()) as { result?: { token: string; expireTimeMillis: number }; error?: { message: string } };
        if (!res.ok || !body.result) throw new Error(body.error?.message ?? `mintAppCheckToken ${res.status}`);
        return body.result;
      },
    }),
  });
}

import { getAppCheck } from 'firebase-admin/app-check';
import { HttpsError } from 'firebase-functions/v2/https';

/**
 * App Check custom provider for clients without platform attestation (Chrome extension, ADR 0005):
 * signed-in users get a short-lived App Check token for an allow-listed Firebase app id.
 */
export async function mintAppCheckToken(uid: string | undefined, appId: unknown, allowed: string[]) {
  if (!uid) throw new HttpsError('unauthenticated', 'sign in first');
  if (typeof appId !== 'string' || !allowed.includes(appId)) throw new HttpsError('permission-denied', 'app id not allowed');
  const t = await getAppCheck().createToken(appId, { ttlMillis: 30 * 60_000 });
  return { token: t.token, expireTimeMillis: Date.now() + t.ttlMillis };
}

import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth/web-extension';
import { collection, connectFirestoreEmulator, getDocs, initializeFirestore, memoryLocalCache, query, where } from 'firebase/firestore';
import { Page, urgentCount, visiblePages } from '@inkpager/core';
import { badgeColor, badgeText } from './badge';

/**
 * Service-worker Firebase: the web-extension auth build (no window) and an in-memory Firestore cache. It shares the
 * signed-in user with the side panel (same extension origin, IndexedDB persistence).
 */
const app = initializeApp(__USE_EMULATORS__ ? { apiKey: 'demo-key', projectId: 'demo-inkpager', appId: '1:0:web:0' } : __FIREBASE_CONFIG__);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: memoryLocalCache() });
if (__USE_EMULATORS__) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export async function refreshBadge(): Promise<void> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) { await chrome.action.setBadgeText({ text: '' }); return; }
  const snap = await getDocs(query(collection(db, `users/${user.uid}/pages`), where('state', 'in', ['new', 'delivered', 'snoozed'])));
  const pages = snap.docs.map((d) => Page.safeParse({ ...d.data(), id: d.id })).filter((r) => r.success).map((r) => r.data!);
  const now = Date.now();
  await chrome.action.setBadgeText({ text: badgeText(urgentCount(pages, now)) });
  await chrome.action.setBadgeBackgroundColor({ color: badgeColor(visiblePages(pages, now).some((p) => p.priority === 5)) });
}

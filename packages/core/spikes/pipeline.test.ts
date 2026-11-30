/**
 * Production smoke: real Auth + Firestore rules/indexes + deployed Functions (prefilter → sweep fallback → page).
 * No AI worker runs, so the deterministic fallback must page after the 60 s timeout. Cleans up its user.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { doc, getDocFromServer, terminate } from 'firebase/firestore';
import { defaultSettings } from '../src/index.js';
import { initInkPager, createSignal, saveSettings, paths } from '../src/firebase/index.js';

const env = Object.fromEntries(readFileSync(new URL('../../../apps/pager/.env.local', import.meta.url), 'utf8').trim().split('\n').map((l) => l.split('=') as [string, string]));
const fb = initInkPager({ apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY, projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID, appId: env.EXPO_PUBLIC_FIREBASE_APP_ID, authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN }, { cache: 'memory' });

it('production: signal → Functions prefilter → sweep fallback → page', async () => {
  const cred = await createUserWithEmailAndPassword(fb.auth, `smoke${Date.now()}@inkpager.test`, `pw-${Math.random()}`);
  const uid = cred.user.uid;
  try {
    const settings = { ...defaultSettings('UTC'), quietHours: { enabled: false, start: '22:00', end: '07:00' } };
    await saveSettings(fb.db, uid, settings);
    const s = createSignal(fb.db, uid, { source: 'capture', title: 'URGENT: smoke test outage', text: 'production pipeline check', threadKey: 'smoke' });
    const t0 = Date.now();
    const log = (m: string) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${m}`);
    log(`signal ${s.id} written`);
    let page: Record<string, any> | undefined;
    for (let i = 0; i < 17 && !page; i++) {
      await new Promise((r) => setTimeout(r, 10_000));
      const sig = await getDocFromServer(doc(fb.firestore, paths.coll(uid, 'signals'), s.id));
      log(`signal on server: ${sig.exists()} prefilter=${JSON.stringify(sig.get('prefilter'))} ai=${sig.get('ai.state')}`);
      const snap = await getDocFromServer(doc(fb.firestore, paths.coll(uid, 'pages'), `sig_${s.id}`));
      if (snap.exists()) page = snap.data();
    }
    if (!page) throw new Error('no page within 170 s');
    console.log(`page after ${Math.round((Date.now() - t0) / 1000)} s:`, JSON.stringify({ headline: page.headline, priority: page.priority, state: page.state, triage: page.triage, reason: page.reason }));
    expect(page).toMatchObject({ priority: 4, state: 'delivered', triage: { by: 'fallback' } });
  } finally {
    await deleteUser(cred.user);
    await terminate(fb.firestore);
  }
}, 200_000);

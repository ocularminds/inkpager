import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-inkpager',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const alice = () => env.authenticatedContext('alice').firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const pending = { state: 'pending', task: 'triageSignal', attempts: 0 };

async function seed(path: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), path), data); });
}

describe('ownership', () => {
  it('owner reads/writes entries; others and anon cannot', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/entries/e1'), { title: 'x' }));
    await assertFails(getDoc(doc(bob(), 'users/alice/entries/e1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice/entries/e1')));
  });
});

describe('signals', () => {
  it('client may create pending signals but not set prefilter/result', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/signals/s1'), { title: 't', ai: pending }));
    await assertFails(setDoc(doc(alice(), 'users/alice/signals/s2'), { title: 't', ai: pending, prefilter: { verdict: 'pass' } }));
    await assertFails(setDoc(doc(alice(), 'users/alice/signals/s3'), { title: 't', ai: { ...pending, state: 'done' } }));
  });
  it('AI worker may update ai/result only', async () => {
    await seed('users/alice/signals/s1', { title: 't', ai: pending, prefilter: { verdict: 'pass' } });
    await assertSucceeds(updateDoc(doc(alice(), 'users/alice/signals/s1'), { ai: { ...pending, state: 'leased' }, updatedAt: 1 }));
    await assertFails(updateDoc(doc(alice(), 'users/alice/signals/s1'), { 'prefilter.verdict': 'muted' }));
  });
});

describe('pages', () => {
  it('client creates only deterministic reminder pages', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/pages/rem_e1_123'), { triage: { by: 'schedule' }, state: 'delivered' }));
    await assertFails(setDoc(doc(alice(), 'users/alice/pages/sig_s1'), { triage: { by: 'ai' }, state: 'delivered' }));
    await assertFails(setDoc(doc(alice(), 'users/alice/pages/rem_x'), { triage: { by: 'ai' }, state: 'delivered' }));
  });
  it('client may ack/snooze/feedback but not rewrite priority', async () => {
    await seed('users/alice/pages/p1', { priority: 3, state: 'delivered', triage: { by: 'ai' } });
    await assertSucceeds(updateDoc(doc(alice(), 'users/alice/pages/p1'), { state: 'acked', ackedBy: 'd', ackedAt: 1, updatedAt: 1 }));
    await assertFails(updateDoc(doc(alice(), 'users/alice/pages/p1'), { priority: 5 }));
    await assertFails(updateDoc(doc(alice(), 'users/alice/pages/p1'), { state: 'new' }));
  });
});

describe('feeds', () => {
  it('owner reads feed registry but cannot write it; poll index closed', async () => {
    await seed('users/alice/feeds/f1', { kind: 'gmail_script', status: 'active' });
    await assertSucceeds(getDoc(doc(alice(), 'users/alice/feeds/f1')));
    await assertFails(setDoc(doc(alice(), 'users/alice/feeds/f2'), { kind: 'gmail_script' }));
    await assertFails(getDoc(doc(bob(), 'users/alice/feeds/f1')));
    await assertFails(getDoc(doc(alice(), 'calendarFeeds/alice')));
  });
});

describe('secrets', () => {
  it('private docs are write-only; feedTokens closed', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/private/feeds'), { icalUrls: ['https://x'] }));
    await assertFails(getDoc(doc(alice(), 'users/alice/private/feeds')));
    await assertFails(getDoc(doc(alice(), 'feedTokens/abc')));
  });
});

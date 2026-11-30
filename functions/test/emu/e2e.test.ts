/**
 * End-to-end on the Emulator Suite: client SDK + real lease worker + deployed-style Functions
 * triggers. Only the model call is faked (Firebase AI Logic has no emulator).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { defaultSettings, type AiEngine, type AiOutcome, type AiSpec } from '@inkpager/core';
import {
  initInkPager, startAiWorker, createSignal, captureEntry, ackPage, saveSettings, paths,
} from '@inkpager/core/firebase';

class FakeEngine implements AiEngine {
  readonly name = 'fake';
  calls = 0;
  constructor(private readonly mode: 'ok' | 'fail', private readonly source: 'cloud' | 'on_device' = 'cloud') {}
  async run<T>(spec: AiSpec<T>): Promise<AiOutcome<T>> {
    this.calls++;
    if (this.mode === 'fail') return { ok: false, error: 'model unavailable', retryable: true, specVersion: spec.version };
    const raw = spec.task === 'triageSignal'
      ? { headline: 'Dana: prod down, join call', priority: 5, category: 'alert', reason: 'Outage you own', actionable: true }
      : { kind: 'reminder', title: 'Call Alex about the invoice', headline: 'Call Alex re invoice', priority: 4, start: '2026-12-01T14:00:00Z', contactNames: ['Alex'] };
    return { ok: true, value: spec.parse(raw), source: this.source, model: this.source === 'on_device' ? 'fake-nano' : 'fake-gemini', specVersion: spec.version, latencyMs: 1 };
  }
}

const fb = initInkPager({ apiKey: 'demo', projectId: 'demo-inkpager', appId: '1:0:web:0' }, {
  emulators: { host: '127.0.0.1', firestorePort: 8080, authPort: 9099 }, cache: 'memory',
});
let uid = '';
const settings = defaultSettings('UTC');
settings.quietHours.enabled = false;

function waitFor<T>(path: string, pred: (d: Record<string, any>) => T | undefined, ms = 25_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { un(); reject(new Error(`timeout waiting for ${path}`)); }, ms);
    const un = onSnapshot(doc(fb.firestore, path), (s) => {
      const v = s.exists() ? pred(s.data()) : undefined;
      if (v !== undefined) { clearTimeout(t); un(); resolve(v); }
    });
  });
}

beforeAll(async () => {
  uid = (await signInAnonymously(fb.auth)).user.uid;
  await saveSettings(fb.db, uid, settings);
});

describe('walking skeleton', () => {
  it('signal → prefilter (Function) → AI lease worker → page (Function) → ack', async () => {
    const engine = new FakeEngine('ok', 'on_device');
    const stop = startAiWorker({ db: fb.db, uid, deviceId: 'dev-ok', engine, onDevice: true, context: () => ({ settings, contacts: [], rules: [], agenda: [], feedback: [] }) });
    const s = createSignal(fb.db, uid, { source: 'mirror', app: 'Slack', sender: 'Dana', title: 'Dana', text: 'prod is down', threadKey: 'slack:dana' });
    const page = await waitFor(`${paths.coll(uid, 'pages')}/sig_${s.id}`, (d) => d);
    stop();
    expect(page).toMatchObject({ priority: 5, state: 'delivered', headline: 'Dana: prod down, join call', triage: { by: 'ai', mode: 'on_device', model: 'fake-nano' } });
    expect(engine.calls).toBe(1); // lease ⇒ exactly one inference
    const sig = (await getDoc(doc(fb.firestore, paths.coll(uid, 'signals'), s.id))).data()!;
    expect(sig.prefilter).toMatchObject({ verdict: 'pass', pageId: `sig_${s.id}` });
    await ackPage(fb.db, uid, `sig_${s.id}`, 'dev-ok');
    expect((await getDoc(doc(fb.firestore, paths.coll(uid, 'pages'), `sig_${s.id}`))).get('state')).toBe('acked');
  });

  it('capture → deterministic entry instantly → AI enrichment respects the lease', async () => {
    const engine = new FakeEngine('ok');
    const events: unknown[] = [];
    const stop = startAiWorker({ db: fb.db, uid, deviceId: 'dev-cap', engine, context: () => ({ settings, contacts: [], rules: [], agenda: [], feedback: [] }), onEvent: (e) => events.push(e) });
    try {
    const e = captureEntry(fb.db, uid, { text: 'remind me to call alex tue 2pm re invoice', deviceId: 'dev-cap', settings, contacts: [], now: Date.parse('2026-11-30T10:00:00Z') });
    expect(e.kind).toBe('reminder');
    expect(e.ai.state).toBe('pending');
    const done = await waitFor(`${paths.coll(uid, 'entries')}/${e.id}`, (d) => (d.ai.state === 'done' ? d : undefined)).catch(async (err) => {
      console.log('EVENTS', JSON.stringify(events), 'DOC', JSON.stringify((await getDoc(doc(fb.firestore, paths.coll(uid, 'entries'), e.id))).data()));
      throw err;
    });
    expect(done).toMatchObject({ title: 'Call Alex about the invoice', headline: 'Call Alex re invoice', ai: { mode: 'cloud', specVersion: 'parseCapture.v2' } });
    expect(done.remindAt).toEqual([Date.parse('2026-12-01T14:00:00Z')]);
    } finally { stop(); }
  });

  it('AI keeps failing → Function applies deterministic fallback → page still created', async () => {
    const engine = new FakeEngine('fail');
    const stop = startAiWorker({ db: fb.db, uid, deviceId: 'dev-bad', engine, context: () => ({ settings, contacts: [], rules: [], agenda: [], feedback: [] }) });
    const s = createSignal(fb.db, uid, { source: 'capture', sender: 'me', title: 'URGENT: billing outage', text: 'payments failing', threadKey: 'cap:1' });
    // worker backs off 10s, 20s between attempts; 3 attempts → failed → fallback
    const page = await waitFor(`${paths.coll(uid, 'pages')}/sig_${s.id}`, (d) => d, 60_000);
    stop();
    expect(page).toMatchObject({ triage: { by: 'fallback' }, priority: 4 });
    expect(engine.calls).toBe(3);
  }, 70_000);

  it('fleet on-device first: cloud-only worker defers, on-device worker triages', async () => {
    const ctx = () => ({ settings, contacts: [], rules: [], agenda: [], feedback: [] });
    const cloud = new FakeEngine('ok', 'cloud');
    const nano = new FakeEngine('ok', 'on_device');
    // Cloud-only worker starts first and knows an on-device peer is active.
    const stopCloud = startAiWorker({ db: fb.db, uid, deviceId: 'dev-cloud', engine: cloud, context: ctx, onDevice: false, fleetOnDevice: () => true, graceMs: 30_000 });
    const s = createSignal(fb.db, uid, { source: 'mirror', app: 'Signal', sender: 'Sam', title: 'Sam', text: 'running late', threadKey: 'sig:sam' });
    await new Promise((r) => setTimeout(r, 3_000)); // cloud worker sees it but must not claim within grace
    const stopNano = startAiWorker({ db: fb.db, uid, deviceId: 'dev-nano', engine: nano, context: ctx, onDevice: true });
    try {
      const page = await waitFor(`${paths.coll(uid, 'pages')}/sig_${s.id}`, (d) => d);
      expect(page.triage).toMatchObject({ by: 'ai', mode: 'on_device', model: 'fake-nano' });
      expect(cloud.calls).toBe(0);
      expect(nano.calls).toBe(1);
    } finally { stopCloud(); stopNano(); }
  });

  it('cloud-only worker claims after the grace window when no on-device worker answers', async () => {
    const cloud = new FakeEngine('ok', 'cloud');
    const stop = startAiWorker({ db: fb.db, uid, deviceId: 'dev-cloud2', engine: cloud, context: () => ({ settings, contacts: [], rules: [], agenda: [], feedback: [] }), onDevice: false, fleetOnDevice: () => true, graceMs: 4_000 });
    try {
      const s = createSignal(fb.db, uid, { source: 'capture', sender: 'me', title: 'standup moved', text: 'standup moved to 10:30', threadKey: 'cap:lee' });
      const page = await waitFor(`${paths.coll(uid, 'pages')}/sig_${s.id}`, (d) => d, 30_000);
      expect(page.triage.mode).toBe('cloud');
      expect(Date.now() - s.createdAt).toBeGreaterThanOrEqual(4_000);
    } finally { stop(); }
  });

  it('privacy: a cloud-only worker never triages email or mirrored messages', async () => {
    const cloud = new FakeEngine('ok', 'cloud');
    const stop = startAiWorker({ db: fb.db, uid, deviceId: 'dev-cloud3', engine: cloud, context: () => ({ settings, contacts: [], rules: [], agenda: [], feedback: [] }), onDevice: false, fleetOnDevice: () => false });
    try {
      const s = createSignal(fb.db, uid, { source: 'email', sender: 'bank@example.com', title: 'Statement', text: 'Your statement is ready', threadKey: 'mail:bank' });
      await waitFor(`${paths.coll(uid, 'signals')}/${s.id}`, (d) => d.prefilter);
      await new Promise((r) => setTimeout(r, 5_000));
      const doc_ = (await getDoc(doc(fb.firestore, paths.coll(uid, 'signals'), s.id))).data()!;
      expect(cloud.calls).toBe(0);
      expect(doc_.ai.state).toBe('pending'); // left for an on-device worker or the server's deterministic fallback
    } finally { stop(); }
  });

  it('duplicate in thread is dropped before AI', async () => {
    const a = createSignal(fb.db, uid, { source: 'mirror', app: 'WhatsApp', sender: 'Mum', title: 'Mum', text: 'call me', threadKey: 'wa:mum' });
    await waitFor(`${paths.coll(uid, 'signals')}/${a.id}`, (d) => d.prefilter);
    const b = createSignal(fb.db, uid, { source: 'mirror', app: 'WhatsApp', sender: 'Mum', title: 'Mum', text: 'Call me', threadKey: 'wa:mum' });
    const v = await waitFor(`${paths.coll(uid, 'signals')}/${b.id}`, (d) => d.prefilter && d);
    expect(v.prefilter.verdict).toBe('duplicate');
    expect(v.ai.state).toBe('skipped');
  });
});

afterAll(() => {});
void getAuth; void connectAuthEmulator; void initializeApp;

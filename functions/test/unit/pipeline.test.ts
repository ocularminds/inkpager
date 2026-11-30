import { beforeEach, describe, expect, it } from 'vitest';
import {
  defaultSettings, pendingAi, type Contact, type Device, type Page, type Rule, type Settings, type Signal, type TriageResult,
} from '@inkpager/core';
import { digestPage, handlePageWrite, handleSignal, nextStep, type Store } from '../../src/pipeline.js';

const NOW = Date.parse('2026-11-30T10:00:00Z');

class MemStore implements Store {
  settingsV: Settings = defaultSettings('UTC');
  rulesV: Rule[] = [];
  contactsV: Contact[] = [];
  devicesV: Device[] = [];
  signals = new Map<string, Signal>();
  pages = new Map<string, Page>();
  pushes: Array<{ to: string[]; data: Record<string, string> }> = [];
  async settings() { return this.settingsV; }
  async rules() { return this.rulesV; }
  async contacts() { return this.contactsV; }
  async devices() { return this.devicesV; }
  async recentSignals(_u: string, threadKey: string, since: number) {
    return [...this.signals.values()].filter((s) => s.threadKey === threadKey && s.receivedAt >= since).map((s) => ({
      id: s.id, threadKey: s.threadKey, text: s.text, receivedAt: s.receivedAt, pageId: s.prefilter?.pageId,
      pageState: s.prefilter?.pageId ? this.pages.get(s.prefilter.pageId)?.state : undefined,
    }));
  }
  async recentBuzzes(_u: string, since: number) { return [...this.pages.values()].filter((p) => p.createdAt >= since && p.priority >= 4).length; }
  async updateSignal(_u: string, id: string, fields: Record<string, unknown>) {
    const s = structuredClone(this.signals.get(id)!) as any;
    for (const [k, v] of Object.entries(fields)) {
      const path = k.split('.'); let o = s;
      while (path.length > 1) { const p = path.shift()!; o[p] ??= {}; o = o[p]; }
      o[path[0]!] = v;
    }
    this.signals.set(id, s);
  }
  async applyFallbackIfPending(_u: string, id: string, build: (s: Signal) => TriageResult, now: number) {
    const s = this.signals.get(id)!;
    if (s.ai.state === 'done') return false;
    this.signals.set(id, { ...s, result: build(s), ai: { ...s.ai, state: 'done', mode: 'deterministic', doneAt: now } });
    return true;
  }
  async createPageIfAbsent(_u: string, p: Page) { if (this.pages.has(p.id)) return false; this.pages.set(p.id, p); return true; }
  async bumpPage(_u: string, id: string) { const p = this.pages.get(id)!; this.pages.set(id, { ...p, count: p.count + 1 }); }
  async push(_u: string, d: Device[], data: Record<string, string>) { this.pushes.push({ to: d.map((x) => x.id), data }); }

  /** Drive the trigger loop until it settles, like Firestore re-triggering on each write. */
  async run(id: string, now = NOW) {
    for (let i = 0; i < 6; i++) {
      const step = await handleSignal(this, 'u', this.signals.get(id)!, now);
      if (step.kind === 'none') return step;
    }
    throw new Error('did not settle');
  }
}

let n = 0;
const sig = (over: Partial<Signal> = {}): Signal => ({
  id: `s${++n}`, createdAt: NOW, updatedAt: NOW, rev: 0, source: 'mirror', app: 'Slack', sender: 'Dana',
  threadKey: 'slack:dana', title: 'Dana', text: 'prod is down, call me', receivedAt: NOW, ai: pendingAi('triageSignal'), ...over,
});
const dev = (id: string, buzzAt: Device['buzzAt'], aiWorker = false, onDeviceAi = false): Device => ({
  id, createdAt: 0, updatedAt: 0, rev: 0, label: id, roles: ['pocket'], platform: 'android', fcmToken: `tok-${id}`,
  aiWorker, capabilities: { onDeviceAi, eink: !onDeviceAi, background: true }, buzzAt, lastSeen: NOW,
});
const aiDone = (s: Signal, result: TriageResult): Signal => ({ ...s, result, ai: { ...s.ai, state: 'done', mode: 'cloud', model: 'gemini', specVersion: 'triageSignal.v2' } });
const result = (priority: TriageResult['priority']): TriageResult => ({ headline: 'Dana: prod down', priority, category: 'work', reason: 'Outage', actionable: true });

let st: MemStore;
beforeEach(() => { st = new MemStore(); st.devicesV = [dev('palma', 4, true), dev('laptop', 5)]; });

describe('signal pipeline', () => {
  it('nextStep is a pure state machine', () => {
    expect(nextStep(sig())).toEqual({ kind: 'prefilter' });
    expect(nextStep(sig({ prefilter: { verdict: 'muted' } })).kind).toBe('none');
    expect(nextStep({ ...sig({ prefilter: { verdict: 'pass' } }), ai: { ...pendingAi('triageSignal'), state: 'failed' } }).kind).toBe('fallback');
  });

  it('prefilter pass wakes AI workers, then AI result becomes a page', async () => {
    const s = sig({ source: 'capture' }); st.signals.set(s.id, s);
    expect((await st.run(s.id)).kind).toBe('none'); // waiting for AI
    expect(st.signals.get(s.id)!.prefilter?.verdict).toBe('pass');
    expect(st.pushes).toEqual([{ to: ['palma'], data: { type: 'work', coll: 'signals', id: s.id } }]);
    st.signals.set(s.id, aiDone(st.signals.get(s.id)!, result(5)));
    await st.run(s.id);
    const page = st.pages.get(`sig_${s.id}`)!;
    expect(page).toMatchObject({ priority: 5, state: 'delivered', triage: { by: 'ai', mode: 'cloud' } });
    expect(st.signals.get(s.id)!.prefilter?.pageId).toBe(page.id);
  });

  it('wakes on-device-capable workers first (fleet on-device first)', async () => {
    st.devicesV = [dev('palma', 4, true), dev('pixel', null, true, true)];
    const s = sig(); st.signals.set(s.id, s);
    await st.run(s.id);
    expect(st.pushes).toEqual([{ to: ['pixel'], data: { type: 'work', coll: 'signals', id: s.id } }]);
  });

  it('private sources never wake cloud-only workers', async () => {
    st.devicesV = [dev('palma', 4, true), dev('laptop', 5, true)];
    const s = sig({ source: 'email', threadKey: 'mail:x' }); st.signals.set(s.id, s);
    await st.run(s.id);
    expect(st.pushes).toEqual([]);
    const c = sig({ source: 'capture', threadKey: 'cap:x' }); st.signals.set(c.id, c);
    await st.run(c.id);
    expect(st.pushes[0]!.to).toEqual(['palma', 'laptop']);
  });

  it('AI failure falls back deterministically', async () => {
    const s = sig({ prefilter: { verdict: 'pass' }, ai: { ...pendingAi('triageSignal'), state: 'failed' } });
    st.signals.set(s.id, s);
    await st.run(s.id);
    const page = st.pages.get(`sig_${s.id}`)!;
    expect(page.triage.by).toBe('fallback');
    expect(page.priority).toBe(4); // "down" is an urgent keyword
  });

  it('second message in thread collapses into the open page', async () => {
    const a = sig(); st.signals.set(a.id, a);
    await st.run(a.id);
    st.signals.set(a.id, aiDone(st.signals.get(a.id)!, result(4)));
    await st.run(a.id);
    const b = sig({ text: 'hello??', receivedAt: NOW + 60_000 }); st.signals.set(b.id, b);
    await st.run(b.id, NOW + 60_000);
    expect(st.signals.get(b.id)!.prefilter?.verdict).toBe('collapsed');
    expect(st.signals.get(b.id)!.ai.state).toBe('skipped');
    expect(st.pages.get(`sig_${a.id}`)!.count).toBe(2);
  });

  it('muted signals never reach AI or pages', async () => {
    st.settingsV = { ...st.settingsV, mirrorAllowlist: ['WhatsApp'] };
    const s = sig(); st.signals.set(s.id, s);
    await st.run(s.id);
    expect(st.signals.get(s.id)!.ai.state).toBe('skipped');
    expect(st.pushes).toHaveLength(0);
  });

  it('P1 decision creates no page', async () => {
    const s = aiDone(sig({ prefilter: { verdict: 'pass' } }), result(1)); st.signals.set(s.id, s);
    expect((await st.run(s.id)).kind).toBe('none');
    expect(st.pages.size).toBe(0);
  });
});

describe('page fan-out', () => {
  const page = (over: Partial<Page> = {}): Page => ({
    id: 'p', createdAt: NOW, updatedAt: NOW, rev: 0, headline: 'h', priority: 4, reason: 'r', sourceRef: { coll: 'signals', id: 's' },
    idempotencyKey: 'p', state: 'delivered', deliverAt: NOW, count: 1, adjustments: [], triage: { by: 'ai' }, ...over,
  });
  it('buzzes only devices at/above threshold, quiet-syncs others', async () => {
    expect(await handlePageWrite(st, 'u', null, page(), NOW)).toBe('page:1/2');
    expect(st.pushes.map((p) => [p.to, p.data.buzz])).toEqual([[['palma'], '1'], [['laptop'], '0']]);
  });
  it('ack fans out cancel to every device', async () => {
    await handlePageWrite(st, 'u', page(), page({ state: 'acked' }), NOW);
    expect(st.pushes[0]).toMatchObject({ to: ['palma', 'laptop'], data: { type: 'ack', pageId: 'p' } });
  });
  it('future pages and locally scheduled reminders do not push on create', async () => {
    expect(await handlePageWrite(st, 'u', null, page({ state: 'new', deliverAt: NOW + 1000 }), NOW)).toBe('noop');
    expect(await handlePageWrite(st, 'u', null, page({ triage: { by: 'schedule' } }), NOW)).toBe('local-schedule');
  });
  it('digest groups P2 pages', () => {
    const d = digestPage('u', [page({ priority: 2, headline: 'Newsletter' }), page({ priority: 2 }), page({ priority: 3 })], NOW)!;
    expect(d).toMatchObject({ priority: 3, count: 2 });
    expect(d.headline.startsWith('DIGEST: 2 msgs')).toBe(true);
  });
});

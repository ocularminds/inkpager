import { describe, expect, it } from 'vitest';
import { decide, fallbackTriage, prefilter, shouldBuzz, applyRules } from '../src/index.js';
import { NOW, at, rule, settings } from './fixtures.js';

const subj = { source: 'mirror' as const, app: 'Slack', sender: 'Dana', title: 'hi', text: 'hello' };
const cand = (priority: 1 | 2 | 3 | 4 | 5) => ({ priority, headline: 'Dana: hello', reason: 'r' });

describe('applyRules', () => {
  it('mute short-circuits', () => {
    const r = applyRules(5, [rule({ match: { app: 'slack' }, action: 'mute' }), rule({ match: { app: 'Slack' }, action: 'set', priority: 5 })], subj);
    expect(r).toMatchObject({ priority: 1, muted: true });
  });
  it('min/max/set in order', () => {
    const rules = [
      rule({ match: { sender: 'dan' }, action: 'min', priority: 4, order: 1 }),
      rule({ match: { keyword: 'HELLO' }, action: 'max', priority: 3, order: 2 }),
    ];
    expect(applyRules(2, rules, subj).priority).toBe(3);
  });
  it('empty match never fires; disabled ignored', () => {
    expect(applyRules(2, [rule({ match: {}, action: 'set', priority: 5 })], subj).priority).toBe(2);
    expect(applyRules(2, [rule({ match: { app: 'Slack' }, action: 'set', priority: 5, enabled: false })], subj).priority).toBe(2);
  });
});

describe('decide', () => {
  const base = { subject: subj, rules: [], settings: settings(), now: NOW, recentBuzzes: 0 };
  it('passes P4 during the day', () => expect(decide({ ...base, candidate: cand(4) })).toMatchObject({ priority: 4, page: true, deliverAt: NOW }));
  it('quiet hours: P4→3, P5 passes', () => {
    const night = at('2026-11-30T23:00:00+01:00');
    expect(decide({ ...base, now: night, candidate: cand(4) }).priority).toBe(3);
    expect(decide({ ...base, now: night, candidate: cand(5) }).priority).toBe(5);
  });
  it('cooldown downgrades P4', () => {
    const d = decide({ ...base, recentBuzzes: 4, candidate: cand(4) });
    expect(d.priority).toBe(3);
    expect(d.adjustments.join()).toContain('cooldown');
  });
  it('P2 goes to next digest', () => expect(decide({ ...base, candidate: cand(2) }).deliverAt).toBe(at('2026-11-30T17:30:00+01:00')));
  it('P1 does not page', () => expect(decide({ ...base, candidate: cand(1) }).page).toBe(false));
  it('VIP raises to 4', () => expect(decide({ ...base, subject: { ...subj, vip: true }, candidate: cand(2) }).priority).toBe(4));
});

describe('prefilter', () => {
  const ctx = { rules: [], settings: settings(), recent: [] };
  const sig = { source: 'mirror' as const, app: 'WhatsApp', title: 'Dana', text: 'you there?', threadKey: 'wa:dana', receivedAt: NOW };
  it('allowlist', () => {
    expect(prefilter(sig, { ...ctx, settings: settings({ mirrorAllowlist: ['Slack'] }) }).verdict).toBe('muted');
    expect(prefilter(sig, { ...ctx, settings: settings({ mirrorAllowlist: ['whatsapp'] }) }).verdict).toBe('pass');
  });
  it('duplicate within window', () => {
    const recent = [{ id: 'a', threadKey: 'wa:dana', text: 'You there? ', receivedAt: NOW - 60_000 }];
    expect(prefilter(sig, { ...ctx, recent }).verdict).toBe('duplicate');
    expect(prefilter(sig, { ...ctx, recent: [{ ...recent[0]!, receivedAt: NOW - 11 * 60_000 }] }).verdict).toBe('pass');
  });
  it('collapses into an open page', () => {
    const recent = [{ id: 'a', threadKey: 'wa:dana', text: 'hi', receivedAt: NOW - 60_000, pageId: 'p1', pageState: 'delivered' as const }];
    expect(prefilter(sig, { ...ctx, recent })).toMatchObject({ verdict: 'collapsed', pageId: 'p1' });
  });
  it('mute rule', () => {
    expect(prefilter(sig, { ...ctx, rules: [rule({ match: { app: 'WhatsApp' }, action: 'mute' })] }).verdict).toBe('muted');
  });
});

describe('fallbackTriage', () => {
  it('uses source default, keywords and VIP', () => {
    const s = settings();
    expect(fallbackTriage({ source: 'email', title: 'Newsletter', text: 'weekly' }, { settings: s }).priority).toBe(2);
    expect(fallbackTriage({ source: 'email', title: 'Site is DOWN', text: '' }, { settings: s }).priority).toBe(4);
    const v = fallbackTriage({ source: 'mirror', app: 'Signal', sender: 'Mum', title: 'hi', text: 'call me' }, { settings: s, vip: true });
    expect(v.priority).toBe(4);
    expect(v.headline).toBe('Mum: hi');
  });
});

it('shouldBuzz', () => {
  expect(shouldBuzz({ buzzAt: 4 }, 4)).toBe(true);
  expect(shouldBuzz({ buzzAt: 5 }, 4)).toBe(false);
  expect(shouldBuzz({ buzzAt: null }, 5)).toBe(false);
});

import { describe, expect, it } from 'vitest';
import {
  canClaim, claim, complete, fail, holdsLease, pendingAi, parseCaptureSpec, triageSignalSpec,
  parseJsonLoose, renderTemplate, mergeCaptureAi, mayClaim, fleetHasOnDevice, cloudAllowed, groundingVars, localIso, type Entry,
} from '../src/index.js';
import { NOW, at, settings } from './fixtures.js';

describe('lease', () => {
  it('claim → complete', () => {
    const a = pendingAi('triageSignal');
    expect(canClaim(a, NOW)).toBe(true);
    const l = claim(a, 'dev1', NOW);
    expect(canClaim(l, NOW + 1000)).toBe(false);
    expect(canClaim(l, NOW + 30_000)).toBe(true); // expired
    expect(holdsLease(l, 'dev1', NOW + 1)).toBe(true);
    expect(holdsLease(l, 'dev2', NOW + 1)).toBe(false);
    const d = complete(l, { now: NOW, source: 'cloud', model: 'm', specVersion: 'v1' });
    expect(d).toMatchObject({ state: 'done', attempts: 1, leaseOwner: null });
    expect(() => claim(d, 'dev1', NOW)).toThrow();
  });
  it('fails after max attempts', () => {
    let a = pendingAi('parseCapture');
    for (let i = 0; i < 3; i++) a = fail(claim(a, 'd', NOW), 'boom');
    expect(a.state).toBe('failed');
  });
});

describe('specs', () => {
  it('renders templates, missing vars become (none)', () => {
    expect(renderTemplate('A {{x}} B {{y}} {{z}}', { x: 'hi', y: { a: 1 } })).toBe('A hi B {"a":1} (none)');
  });
  it('loose json strips fences', () => expect(parseJsonLoose('```json\n{"a":1}\n```')).toEqual({ a: 1 }));
  it('triage parse normalises', () => {
    const r = triageSignalSpec.parse({
      headline: 'Dana says the production database cluster is completely down', priority: 9,
      category: 'weird', reason: 'x', actionable: true,
    });
    expect(r.priority).toBe(5);
    expect(r.category).toBe('other');
    expect(Array.from(r.headline).length).toBeLessThanOrEqual(40);
  });
  it('capture parse converts ISO with offsets', () => {
    const r = parseCaptureSpec.parse({
      kind: 'reminder', title: 'Call Alex about the invoice', headline: 'Call Alex re invoice', priority: 4,
      start: '2026-12-01T14:00:00+01:00', contactNames: ['Alex'],
    });
    expect(r.start).toBe(at('2026-12-01T14:00:00+01:00'));
  });
  it('capture parse rejects garbage dates', () => {
    expect(() => parseCaptureSpec.parse({ kind: 'task', title: 't', headline: 'h', priority: 3, due: 'someday', contactNames: [] })).toThrow();
  });
  it('schemas declare a 40-char headline', () => {
    for (const s of [parseCaptureSpec, triageSignalSpec]) {
      expect((s.responseSchema as any).properties.headline.maxLength).toBe(40);
    }
  });
});

describe('mergeCaptureAi', () => {
  const entry: Entry = {
    id: 'e', createdAt: NOW, updatedAt: NOW, rev: 0, kind: 'task', title: 'call alex tue', raw: 'remind me to call alex tue',
    tz: 'Europe/Prague', remindAt: [], status: 'open', contactIds: [], contactNames: [], source: { kind: 'capture' },
    userEdited: ['title'], headline: 'call alex tue', priority: 3, ai: pendingAi('parseCapture'),
  };
  it('respects userEdited and computes reminders', () => {
    const patch = mergeCaptureAi(entry, {
      kind: 'reminder', title: 'Call Alex', headline: 'Call Alex', priority: 4, start: at('2026-12-01T14:00:00+01:00'),
      end: undefined, due: undefined, contactNames: ['Alex'],
    }, settings(), NOW);
    expect(patch.title).toBeUndefined();
    expect(patch.kind).toBe('reminder');
    expect(patch.remindAt).toEqual([at('2026-12-01T14:00:00+01:00')]);
  });
  it('never touches read-only (calendar) entries', () => {
    expect(mergeCaptureAi({ ...entry, source: { kind: 'gcal', readOnly: true } }, {
      kind: 'note', title: 'x', headline: 'x', priority: 1, contactNames: [], start: undefined, end: undefined, due: undefined,
    }, settings(), NOW)).toEqual({});
  });
});

describe('fleet on-device first', () => {
  const ai = pendingAi('triageSignal');
  const base = { now: NOW, createdAt: NOW - 1_000, fleetOnDevice: true };
  it('on-device workers claim immediately', () => expect(mayClaim(ai, { ...base, workerOnDevice: true })).toBe(true));
  it('cloud-only workers wait the grace window when the fleet has on-device', () => {
    expect(mayClaim(ai, { ...base, workerOnDevice: false })).toBe(false);
    expect(mayClaim(ai, { ...base, workerOnDevice: false, now: NOW + 14_000 })).toBe(true);
  });
  it('cloud-only workers claim at once when no on-device worker exists', () =>
    expect(mayClaim(ai, { ...base, workerOnDevice: false, fleetOnDevice: false })).toBe(true));
  it('never claims done items', () =>
    expect(mayClaim({ ...ai, state: 'done' }, { ...base, workerOnDevice: true })).toBe(false));
  it('fleet detection needs an active, AI-enabled, on-device device', () => {
    const d = (over: object) => ({ id: 'x', aiWorker: true, lastSeen: NOW, capabilities: { onDeviceAi: true }, ...over });
    expect(fleetHasOnDevice([d({})], NOW)).toBe(true);
    expect(fleetHasOnDevice([d({ lastSeen: NOW - 11 * 60_000 })], NOW)).toBe(false);
    expect(fleetHasOnDevice([d({ aiWorker: false })], NOW)).toBe(false);
    expect(fleetHasOnDevice([d({ capabilities: { onDeviceAi: false } })], NOW)).toBe(false);
  });
});

describe('privacy: cloud fallback only for own captures', () => {
  const ai = pendingAi('triageSignal');
  it('policy', () => {
    expect(cloudAllowed('entries', undefined)).toBe(true);
    expect(cloudAllowed('signals', 'capture')).toBe(true);
    expect(cloudAllowed('signals', 'email')).toBe(false);
    expect(cloudAllowed('signals', 'mirror')).toBe(false);
  });
  it('cloud-only workers never claim private content, even after the grace window', () => {
    const c = { now: NOW + 3_600_000, createdAt: NOW, workerOnDevice: false, fleetOnDevice: false, cloudAllowed: false };
    expect(mayClaim(ai, c)).toBe(false);
    expect(mayClaim(ai, { ...c, workerOnDevice: true })).toBe(true);
  });
});

describe('date grounding', () => {
  it('lists the next 14 local days with weekdays', () => {
    const g = groundingVars(at('2026-11-30T10:00:00+01:00'), 'Europe/Prague');
    expect(g.today).toBe('Mon 2026-11-30');
    const lines = g.calendar!.split('\n');
    expect(lines).toHaveLength(14);
    expect(lines[1]).toBe('Tue 2026-12-01 (tomorrow)');
    expect(lines[4]).toBe('Fri 2026-12-04');
  });
});

it('localIso renders local wall time with offset (DST-aware)', () => {
  expect(localIso(at('2026-11-30T10:00:00+01:00'), 'Europe/Prague')).toBe('2026-11-30T10:00:00+01:00');
  expect(localIso(at('2026-07-01T09:05:00+02:00'), 'Europe/Prague')).toBe('2026-07-01T09:05:00+02:00');
  expect(localIso(at('2026-11-30T10:00:00-05:00'), 'America/New_York')).toBe('2026-11-30T10:00:00-05:00');
});

/** Runs the shared cross-language vectors in contracts/vectors (the Dart domain package runs the same files). */
import { describe, expect, it } from 'vitest';
import headline from '../../../contracts/vectors/headline.json' with { type: 'json' };
import capture from '../../../contracts/vectors/capture.json' with { type: 'json' };
import policy from '../../../contracts/vectors/policy.json' with { type: 'json' };
import {
  clampPriority, decide, defaultSettings, fallbackTriage, parseCapture, prefilter, toHeadline,
  type Priority, type Rule, type SignalSource,
} from '../src/index.js';

const ms = (iso: string) => Date.parse(iso);
const rules = (rs: any[] = []): Rule[] => rs.map((r, i) => ({ id: `r${i}`, createdAt: i, updatedAt: i, rev: 0, label: `r${i}`, enabled: true, order: i, ...r }));

describe('vectors: headline', () => {
  it.each(headline.headline)('$in', (c) => expect(toHeadline(c.in)).toBe(c.out));
  it.each(headline.clamp)('clamp $in', (c) => expect(clampPriority(c.in)).toBe(c.out));
});

describe('vectors: capture', () => {
  const settings = defaultSettings(capture.context.tz);
  it.each(capture.cases)('$text', (c: any) => {
    const d = parseCapture(c.text, { now: ms(capture.context.now), settings, contacts: c.contacts ?? [] });
    for (const [k, v] of Object.entries(c.expect)) {
      const actual = (d as any)[k];
      if (['start', 'end', 'due'].includes(k)) expect(actual, k).toBe(ms(v as string));
      else if (k === 'remindAt') expect(actual, k).toEqual((v as string[]).map(ms));
      else expect(actual, k).toEqual(v);
    }
  });
});

describe('vectors: policy', () => {
  const tz = policy.context.tz;
  it.each(policy.decide)('decide: $name', (c: any) => {
    const d = decide({
      candidate: { priority: c.candidate as Priority, headline: 'h', reason: 'r' },
      subject: { ...(policy.subject as any), vip: c.vip }, rules: rules(c.rules), settings: defaultSettings(tz),
      now: ms(c.now ?? policy.context.now), recentBuzzes: c.recentBuzzes ?? 0,
    });
    for (const [k, v] of Object.entries(c.expect)) expect((d as any)[k], k).toEqual(k === 'deliverAt' ? ms(v as string) : v);
  });
  it.each(policy.fallback)('fallback $signal.title', (c: any) => {
    const r = fallbackTriage({ ...c.signal, source: c.signal.source as SignalSource }, { settings: defaultSettings(tz), vip: c.vip });
    for (const [k, v] of Object.entries(c.expect)) expect((r as any)[k], k).toEqual(v);
  });
  it.each(policy.prefilter)('prefilter: $name', (c: any) => {
    const now = ms(policy.context.now);
    const settings = { ...defaultSettings(tz), mirrorAllowlist: c.allowlist ?? [] };
    const recent = (c.recent ?? []).map((r: any) => ({ ...r, receivedAt: now - r.ago }));
    const res = prefilter({ ...(policy.prefilterSignal as any), receivedAt: now }, { rules: [], settings, recent });
    expect(res.verdict).toBe(c.expect);
  });
});

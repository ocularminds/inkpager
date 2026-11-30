import { describe, expect, it } from 'vitest';
import { TransportEngine, isRateLimit, release, claim, pendingAi, triageSignalSpec, type AiTransport, type GenerateRequest } from '../src/index.js';

class Fake implements AiTransport {
  readonly name = 'fake';
  requests: GenerateRequest[] = [];
  constructor(private readonly replies: Array<string | Error>, private readonly source: 'on_device' | 'cloud' = 'on_device') {}
  async onDeviceAvailable() { return this.source === 'on_device'; }
  async generate(req: GenerateRequest) {
    this.requests.push(req);
    const r = this.replies.shift() ?? new Error('no more replies');
    if (r instanceof Error) throw r;
    return { text: r, source: this.source, model: this.source === 'on_device' ? 'gemini-nano' : req.model };
  }
}

const good = JSON.stringify({ headline: 'Dana: prod down', priority: 5, category: 'alert', reason: 'Outage', actionable: true });
const pick = () => ({ model: 'gemini-3.6-flash', mode: 'prefer_on_device' as const });

describe('TransportEngine', () => {
  it('renders the shared spec and reports on-device source', async () => {
    const t = new Fake([good]);
    const out = await new TransportEngine(t, pick).run(triageSignalSpec, { title: 'Prod down', text: 'call me' });
    expect(out).toMatchObject({ ok: true, source: 'on_device', model: 'gemini-nano', value: { priority: 5 } });
    expect(t.requests[0]).toMatchObject({ mode: 'prefer_on_device', model: 'gemini-3.6-flash' });
    expect(t.requests[0]!.prompt).toContain('TITLE: Prod down');
    expect(t.requests[0]!.schema).toBe(triageSignalSpec.responseSchema);
  });
  it('retries once on malformed output', async () => {
    const t = new Fake(['not json', '```json\n' + good + '\n```']);
    const out = await new TransportEngine(t, pick).run(triageSignalSpec, {});
    expect(out.ok).toBe(true);
    expect(t.requests).toHaveLength(2);
  });
  it('does not retry transport errors (lease protocol handles them)', async () => {
    const t = new Fake([new Error('quota'), good]);
    const out = await new TransportEngine(t, pick).run(triageSignalSpec, {});
    expect(out).toMatchObject({ ok: false, error: 'quota' });
    expect(t.requests).toHaveLength(1);
  });
});

describe('free-tier rate limits', () => {
  it('flags 429 / quota errors', async () => {
    const t = new Fake([new Error('[429 Too Many Requests] You exceeded your current quota')]);
    const out = await new TransportEngine(t, pick).run(triageSignalSpec, {});
    expect(out).toMatchObject({ ok: false, rateLimited: true });
    expect(isRateLimit('RESOURCE_EXHAUSTED')).toBe(true);
    expect(isRateLimit('model overloaded 503')).toBe(false);
  });
  it('release returns the item without consuming an attempt', () => {
    const l = claim(pendingAi('triageSignal'), 'd', 1000);
    expect(release(l)).toMatchObject({ state: 'pending', attempts: 0, leaseOwner: null });
  });
});

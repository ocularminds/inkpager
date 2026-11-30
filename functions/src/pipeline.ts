import {
  cloudAllowed, decide, fallbackTriage, onDeviceWorkers, prefilter, shouldBuzz, toHeadline,
  type Contact, type Device, type Page, type RecentSignal, type Rule, type Settings, type Signal, type TriageResult,
} from '@inkpager/core';

export const AI_TIMEOUT_MS = 60_000;
export const PAGE_TTL_MS = 30 * 24 * 3600_000;

/** Persistence + push, abstracted so the pipeline is unit-testable without emulators. */
export interface Store {
  settings(uid: string): Promise<Settings>;
  rules(uid: string): Promise<Rule[]>;
  contacts(uid: string): Promise<Contact[]>;
  devices(uid: string): Promise<Device[]>;
  recentSignals(uid: string, threadKey: string, since: number): Promise<RecentSignal[]>;
  recentBuzzes(uid: string, since: number): Promise<number>;
  updateSignal(uid: string, id: string, fields: Record<string, unknown>): Promise<void>;
  /** Apply fallback triage only if the signal is still not done (transactional). */
  applyFallbackIfPending(uid: string, id: string, build: (s: Signal) => TriageResult, now: number): Promise<boolean>;
  createPageIfAbsent(uid: string, page: Page): Promise<boolean>;
  bumpPage(uid: string, pageId: string, now: number): Promise<void>;
  push(uid: string, devices: Device[], data: Record<string, string>): Promise<void>;
}

export type Step =
  | { kind: 'prefilter' }
  | { kind: 'fallback' }
  | { kind: 'page' }
  | { kind: 'none'; why: string };

/** Pure: what should happen next for this signal? Each step's write re-triggers the function. */
export function nextStep(s: Signal): Step {
  if (!s.prefilter) return { kind: 'prefilter' };
  if (s.prefilter.verdict !== 'pass') return { kind: 'none', why: `prefilter ${s.prefilter.verdict}` };
  if (s.prefilter.pageId) return { kind: 'none', why: 'page exists' };
  if (s.ai.state === 'failed') return { kind: 'fallback' };
  if (s.ai.state === 'done' && s.result) return { kind: 'page' };
  return { kind: 'none', why: `waiting for ai (${s.ai.state})` };
}

export function isVipSender(sender: string | undefined, contacts: Contact[]): boolean {
  const s = (sender ?? '').toLowerCase();
  if (!s) return false;
  return contacts.some((c) => c.vip && [c.name, ...c.aliases, ...c.handles.email, ...c.handles.phone].some((h) => h && s.includes(h.toLowerCase())));
}

export async function handleSignal(store: Store, uid: string, s: Signal, now: number): Promise<Step> {
  const step = nextStep(s);
  switch (step.kind) {
    case 'prefilter': {
      const [settings, rules, contacts] = await Promise.all([store.settings(uid), store.rules(uid), store.contacts(uid)]);
      const recent = s.threadKey ? (await store.recentSignals(uid, s.threadKey, s.receivedAt - 10 * 60_000)).filter((r) => r.id !== s.id) : [];
      const r = prefilter(s, { rules, settings, recent, vip: isVipSender(s.sender, contacts) });
      const fields: Record<string, unknown> = { prefilter: { verdict: r.verdict, ...(r.ruleId ? { ruleId: r.ruleId } : {}), ...(r.pageId && r.verdict === 'collapsed' ? { pageId: r.pageId } : {}) } };
      if (r.verdict !== 'pass' && (s.ai.state === 'pending' || s.ai.state === 'leased')) fields['ai.state'] = 'skipped';
      await store.updateSignal(uid, s.id, fields);
      if (r.verdict === 'collapsed' && r.pageId) await store.bumpPage(uid, r.pageId, now);
      if (r.verdict === 'pass' && s.ai.state === 'pending') {
        // Wake background AI workers via FCM, on-device-capable ones first (ADR 0003). Cloud-only
        // workers are only woken when no on-device worker is active; foreground cloud workers still
        // pick the item up after the grace window.
        const all = (await store.devices(uid)).filter((d) => d.aiWorker && d.fcmToken);
        const onDevice = onDeviceWorkers(all, now);
        // Private sources (email, mirror, calendar) never go to cloud-only workers (ADR 0005).
        const targets = onDevice.length || !cloudAllowed('signals', s.source) ? onDevice : all;
        if (targets.length) await store.push(uid, targets, { type: 'work', coll: 'signals', id: s.id });
      }
      return step;
    }
    case 'fallback': {
      const [settings, contacts] = await Promise.all([store.settings(uid), store.contacts(uid)]);
      await store.applyFallbackIfPending(uid, s.id, (cur) => fallbackTriage(cur, { settings, vip: isVipSender(cur.sender, contacts) }), now);
      return step;
    }
    case 'page': {
      const [settings, rules, contacts] = await Promise.all([store.settings(uid), store.rules(uid), store.contacts(uid)]);
      const vip = isVipSender(s.sender, contacts);
      const recentBuzzes = await store.recentBuzzes(uid, now - 3600_000);
      const result = s.result!;
      const d = decide({
        candidate: { priority: result.priority, headline: result.headline, reason: result.reason },
        subject: { source: s.source, app: s.app, sender: s.sender, title: s.title, text: s.text, vip },
        rules, settings, now, recentBuzzes,
      });
      const pageId = `sig_${s.id}`;
      if (!d.page) {
        await store.updateSignal(uid, s.id, { 'prefilter.pageId': 'none' });
        return { kind: 'none', why: 'decision: no page' };
      }
      const byFallback = s.ai.mode === 'deterministic';
      const page: Page = {
        id: pageId, createdAt: now, updatedAt: now, rev: 0,
        headline: toHeadline(d.headline), priority: d.priority, reason: d.reason,
        sourceRef: { coll: 'signals', id: s.id }, idempotencyKey: pageId,
        state: d.deliverAt <= now ? 'delivered' : 'new', deliverAt: d.deliverAt, count: 1, adjustments: d.adjustments,
        triage: { by: byFallback ? 'fallback' : 'ai', model: s.ai.model ?? null, mode: s.ai.mode ?? null, specVersion: s.ai.specVersion ?? null },
        feedback: null,
      };
      await store.createPageIfAbsent(uid, page);
      await store.updateSignal(uid, s.id, { 'prefilter.pageId': pageId });
      return step;
    }
    case 'none':
      return step;
  }
}

/** Page state transitions → FCM. Each device decides nothing; the server tells it whether to buzz. */
export async function handlePageWrite(store: Store, uid: string, before: Page | null, after: Page | null, now: number): Promise<string> {
  if (!after) return 'deleted';
  const becameDelivered = after.state === 'delivered' && before?.state !== 'delivered' && after.deliverAt <= now;
  const cleared = (after.state === 'acked' || after.state === 'snoozed' || after.state === 'expired') && before?.state !== after.state;
  if (!becameDelivered && !cleared) return 'noop';
  const devices = (await store.devices(uid)).filter((d) => d.fcmToken);
  if (!devices.length) return 'no-devices';
  if (cleared) {
    await store.push(uid, devices, { type: 'ack', pageId: after.id });
    return 'ack';
  }
  if (after.triage.by === 'schedule' && !before) return 'local-schedule'; // devices fired it themselves
  const buzz = devices.filter((d) => shouldBuzz(d, after.priority));
  const quiet = devices.filter((d) => !shouldBuzz(d, after.priority));
  const data = { type: 'page', pageId: after.id, headline: after.headline, priority: String(after.priority) };
  if (buzz.length) await store.push(uid, buzz, { ...data, buzz: '1' });
  if (quiet.length) await store.push(uid, quiet, { ...data, buzz: '0' });
  return `page:${buzz.length}/${devices.length}`;
}

/** Group due P2 pages into one digest page per delivery batch. */
export function digestPage(uid: string, due: Page[], now: number): Page | null {
  const p2 = due.filter((p) => p.priority === 2);
  if (!p2.length) return null;
  const slot = Math.floor(now / 60_000) * 60_000;
  return {
    id: `digest_${slot}`, createdAt: now, updatedAt: now, rev: 0,
    headline: toHeadline(`DIGEST: ${p2.length} msg${p2.length > 1 ? 's' : ''} — ${p2[0]!.headline}`),
    priority: 3, reason: `${p2.length} low-priority item(s) held for the digest`,
    sourceRef: { coll: 'signals', id: p2[0]!.sourceRef.id }, idempotencyKey: `digest_${uid}_${slot}`,
    state: 'delivered', deliverAt: now, count: p2.length, adjustments: [], triage: { by: 'rule' }, feedback: null,
  };
}

import type { AiEngine } from '../ai/engine.js';
import { claim, complete, fail, holdsLease, mayClaim, release, ONDEVICE_GRACE_MS } from '../ai/lease.js';
import { captureVars, mergeCaptureAi, triageVars } from '../ai/apply.js';
import { parseCaptureSpec, triageSignalSpec } from '../ai/spec.js';
import { cloudAllowed } from '../ai/privacy.js';
import { AiState } from '../model/ai.js';
import type { Entry } from '../model/entry.js';
import type { Rule } from '../model/rule.js';
import type { Settings } from '../model/settings.js';
import type { Signal } from '../model/signal.js';
import type { Contact } from '../model/contact.js';
import type { Db, DocSnap, Unsubscribe } from './kit.js';
import { getOne, paths, queries } from './repos.js';

export interface WorkerContext {
  settings: Settings;
  contacts: Contact[];
  rules: Rule[];
  agenda: Entry[];
  feedback: string[];
}

export interface WorkerOptions {
  db: Db;
  uid: string;
  deviceId: string;
  engine: AiEngine;
  context: () => WorkerContext;
  isOnline?: () => boolean;
  /** This worker runs inference on-device (Gemini Nano / Foundation Models). */
  onDevice?: boolean;
  /** Whether an on-device-capable worker is active elsewhere in the fleet (cloud-only workers defer to it). */
  fleetOnDevice?: () => boolean;
  /** Grace window before a cloud-only worker may claim (Remote Config ai_ondevice_grace_ms). */
  graceMs?: number;
  /** Signal sources allowed to use the cloud fallback (default: own captures only). */
  cloudSources?: readonly string[];
  onEvent?: (e: { kind: 'claimed' | 'done' | 'failed' | 'skipped'; coll: string; id: string; detail?: string }) => void;
}

type Coll = 'entries' | 'signals';

/**
 * Foreground AI worker: watches pending items, claims them with a Firestore transaction lease,
 * runs Firebase AI Logic, writes results. Transactions need the server, so offline devices
 * never claim work — pending items simply wait.
 */
export function startAiWorker(o: WorkerOptions): () => void {
  const queue = new Set<string>(); // "coll/id"
  const known = new Map<string, DocSnap>();
  const retryAfter = new Map<string, number>(); // local backoff after failures
  const failures = new Map<string, number>();
  let pausedUntil = 0; // whole-worker pause after a cloud rate limit (free tier)
  const RATE_LIMIT_PAUSE_MS = 60_000;
  let running = false;
  let stopped = false;
  const g = globalThis as unknown as { navigator?: { onLine?: boolean }; addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void };
  const online = o.isOnline ?? (() => g.navigator?.onLine !== false);
  const graceMs = o.graceMs ?? ONDEVICE_GRACE_MS;
  const claimCtx = (c: Coll, snap: { get(f: string): unknown }) => ({
    now: Date.now(), createdAt: Number(snap.get('createdAt') ?? 0), workerOnDevice: o.onDevice ?? false,
    fleetOnDevice: o.fleetOnDevice?.() ?? false, graceMs,
    cloudAllowed: cloudAllowed(c, snap.get('source') as string | undefined, o.cloudSources),
  });

  const enqueueReady = () => {
    const now = Date.now();
    for (const [key, snap] of known) {
      const ai = AiState.safeParse(snap.get('ai'));
      if ((retryAfter.get(key) ?? 0) > now) continue;
      const c = key.split('/')[0] as Coll;
      if (ai.success && mayClaim(ai.data, { ...claimCtx(c, snap), now }) && !snap.metadata.hasPendingWrites) queue.add(key);
    }
    void pump();
  };

  const subs: Unsubscribe[] = (['entries', 'signals'] as Coll[]).map((c) =>
    o.db.kit.watchQuery(
      o.db.kit.query(o.db.fs, paths.coll(o.uid, c), ...queries.pendingAi(o.db)),
      (snap) => {
        for (const ch of snap.docChanges({ includeMetadataChanges: true })) {
          const key = `${c}/${ch.doc.id}`;
          if (ch.type === 'removed') { known.delete(key); queue.delete(key); } else known.set(key, ch.doc);
        }
        enqueueReady();
      },
      (err) => console.warn('[inkpager] worker listener', c, err),
    ),
  );
  // Expired leases don't produce snapshot events; sweep periodically.
  // Also re-checks items deferred by the on-device grace window.
  const sweep = setInterval(enqueueReady, Math.max(1_000, Math.min(15_000, Math.floor(graceMs / 3))));
  const onOnline = () => enqueueReady();
  g.addEventListener?.('online', onOnline);

  async function pump() {
    if (running || stopped) return;
    running = true;
    try {
      while (queue.size && !stopped && online() && Date.now() >= pausedUntil) {
        const key = queue.values().next().value as string;
        queue.delete(key);
        const [c, id] = key.split('/') as [Coll, string];
        const ok = await processOne(c, id).catch((e) => { o.onEvent?.({ kind: 'failed', coll: c, id, detail: String(e) }); return false; });
        if (ok) { retryAfter.delete(key); failures.delete(key); }
        else {
          const n = (failures.get(key) ?? 0) + 1;
          failures.set(key, n);
          retryAfter.set(key, Date.now() + Math.min(5 * 60_000, 5_000 * 2 ** n));
        }
      }
    } finally {
      running = false;
    }
  }

  /** Returns true when the item needs no further local attention. */
  async function processOne(c: Coll, id: string): Promise<boolean> {
    const ref = o.db.kit.doc(o.db.fs, paths.doc(o.uid, c, id));
    const claimed = await o.db.kit.runTransaction(o.db.fs, async (tx) => {
      const s = await tx.get(ref);
      const ai = AiState.safeParse(s.get('ai'));
      if (!s.exists() || !ai.success || !mayClaim(ai.data, claimCtx(c, s))) return null;
      const next = claim(ai.data, o.deviceId, Date.now());
      tx.update(ref, { ai: next });
      return next;
    });
    if (!claimed) { o.onEvent?.({ kind: 'skipped', coll: c, id }); return true; }
    o.onEvent?.({ kind: 'claimed', coll: c, id });

    const ctx = o.context();
    let fields: Record<string, unknown> = {};
    let ai: AiState;
    if (c === 'entries') {
      const entry = await getOne(o.db, o.uid, 'entries', id);
      if (!entry) return true;
      const out = await o.engine.run(parseCaptureSpec, captureVars(entry, {
        now: Date.now(), settings: ctx.settings, contacts: ctx.contacts,
      }));
      if (out.ok) {
        fields = mergeCaptureAi(entry, out.value, ctx.settings, Date.now());
        ai = complete(claimed, { now: Date.now(), source: out.source, model: out.model, specVersion: out.specVersion });
      } else ai = out.rateLimited ? release(claimed) : fail(claimed, out.error);
      if (!out.ok && out.rateLimited) pausedUntil = Date.now() + RATE_LIMIT_PAUSE_MS;
    } else {
      const signal = await getOne(o.db, o.uid, 'signals', id);
      if (!signal) return true;
      const vip = isVip(signal, ctx.contacts);
      // Private sources never leave the device: force on-device-only inference (privacy.ts).
      const privateSource = !cloudAllowed('signals', signal.source, o.cloudSources);
      const out = await o.engine.run(triageSignalSpec, triageVars(signal, {
        now: Date.now(), settings: ctx.settings, vip, agenda: ctx.agenda, rules: ctx.rules, feedback: ctx.feedback,
      }), privateSource ? 'only_on_device' : undefined);
      if (out.ok) {
        fields = { result: out.value };
        ai = complete(claimed, { now: Date.now(), source: out.source, model: out.model, specVersion: out.specVersion });
      } else ai = out.rateLimited ? release(claimed) : fail(claimed, out.error);
      if (!out.ok && out.rateLimited) pausedUntil = Date.now() + RATE_LIMIT_PAUSE_MS;
    }

    // Commit only if we still hold the lease (another worker may have taken over after expiry).
    const committed = await o.db.kit.runTransaction(o.db.fs, async (tx) => {
      const s = await tx.get(ref);
      const cur = AiState.safeParse(s.get('ai'));
      if (!cur.success || !holdsLease(cur.data, o.deviceId, Date.now())) return false;
      tx.update(ref, { ...fields, ai, updatedAt: Date.now() });
      return true;
    });
    const done = ai.state === 'done' && committed;
    o.onEvent?.({ kind: done ? 'done' : 'failed', coll: c, id, detail: ai.error ?? (committed ? undefined : 'lease lost') });
    return done || ai.state === 'failed';
  }

  return () => {
    stopped = true;
    subs.forEach((u) => u());
    clearInterval(sweep);
    g.removeEventListener?.('online', onOnline);
  };
}

export function isVip(signal: Pick<Signal, 'sender'>, contacts: Contact[]): boolean {
  const s = (signal.sender ?? '').toLowerCase();
  if (!s) return false;
  return contacts.some((c) => c.vip && [c.name, ...c.aliases, ...c.handles.email, ...c.handles.phone]
    .some((h) => h && s.includes(h.toLowerCase())));
}


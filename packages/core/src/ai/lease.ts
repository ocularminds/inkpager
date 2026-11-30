import type { AiSource, AiState, AiTask } from '../model/ai.js';

export const LEASE_MS = 30_000;
export const MAX_ATTEMPTS = 3;

export function pendingAi(task: AiTask): AiState {
  return { state: 'pending', task, attempts: 0, leaseOwner: null, leaseUntil: null };
}

export function canClaim(ai: AiState, now: number): boolean {
  if (ai.state === 'pending') return true;
  if (ai.state === 'leased') return (ai.leaseUntil ?? 0) <= now;
  return false;
}

export function claim(ai: AiState, deviceId: string, now: number, ttl = LEASE_MS): AiState {
  if (!canClaim(ai, now)) throw new Error(`cannot claim ai in state ${ai.state}`);
  return { ...ai, state: 'leased', leaseOwner: deviceId, leaseUntil: now + ttl };
}

export function holdsLease(ai: AiState, deviceId: string, now: number): boolean {
  return ai.state === 'leased' && ai.leaseOwner === deviceId && (ai.leaseUntil ?? 0) > now;
}

export function complete(
  ai: AiState,
  meta: { now: number; source: AiSource; model?: string | null; specVersion: string },
): AiState {
  return {
    ...ai, state: 'done', leaseOwner: null, leaseUntil: null,
    attempts: ai.attempts + 1, doneAt: meta.now, mode: meta.source, model: meta.model ?? null,
    specVersion: meta.specVersion, error: null,
  };
}

/** Give the item back without consuming an attempt (e.g. cloud rate limit): another worker may take it. */
export function release(ai: AiState): AiState {
  return { ...ai, state: 'pending', leaseOwner: null, leaseUntil: null };
}

/** Record a failed attempt; back to pending until MAX_ATTEMPTS, then failed. */
export function fail(ai: AiState, error: string, maxAttempts = MAX_ATTEMPTS): AiState {
  const attempts = ai.attempts + 1;
  return {
    ...ai, attempts, leaseOwner: null, leaseUntil: null, error: error.slice(0, 300),
    state: attempts >= maxAttempts ? 'failed' : 'pending',
  };
}

// ---------------------------------------------------------------------------
// Fleet on-device first (ADR 0003): on-device-capable workers claim at once;
// cloud-only workers wait a grace window when an on-device worker is active.
// ---------------------------------------------------------------------------

export const ONDEVICE_GRACE_MS = 15_000;
export const FLEET_RECENT_MS = 10 * 60_000;

export interface ClaimContext {
  now: number;
  /** createdAt of the entry/signal being claimed. */
  createdAt: number;
  /** Can this worker run inference on-device? */
  workerOnDevice: boolean;
  /** Is any on-device-capable AI worker active in the user's fleet? */
  fleetOnDevice: boolean;
  graceMs?: number;
  /** May this item use the cloud fallback? (privacy policy, ai/privacy.ts) Default true. */
  cloudAllowed?: boolean;
}

export function mayClaim(ai: AiState, c: ClaimContext): boolean {
  if (!canClaim(ai, c.now)) return false;
  if (c.cloudAllowed === false && !c.workerOnDevice) return false; // private: on-device workers only
  if (c.workerOnDevice || !c.fleetOnDevice) return true;
  return c.now >= c.createdAt + (c.graceMs ?? ONDEVICE_GRACE_MS);
}

/** When may a cloud-only worker claim this item? (for scheduling re-checks) */
export function cloudClaimAt(createdAt: number, graceMs = ONDEVICE_GRACE_MS): number {
  return createdAt + graceMs;
}

export interface FleetDevice { id: string; aiWorker: boolean; lastSeen: number; capabilities: { onDeviceAi: boolean } }

export function onDeviceWorkers<T extends FleetDevice>(devices: T[], now: number, recentMs = FLEET_RECENT_MS): T[] {
  return devices.filter((d) => d.aiWorker && d.capabilities.onDeviceAi && now - d.lastSeen <= recentMs);
}

export function fleetHasOnDevice(devices: FleetDevice[], now: number, recentMs = FLEET_RECENT_MS): boolean {
  return onDeviceWorkers(devices, now, recentMs).length > 0;
}

import type { SignalSource } from '../model/signal.js';

/**
 * Which content may use the cloud fallback (owner decision, ADR 0005): only the user's own captures.
 * Email, mirrored messages and calendar changes are triaged on-device (on any device in the fleet) or by
 * the deterministic fallback — never sent to the free-tier cloud model.
 */
export const DEFAULT_CLOUD_SOURCES: readonly SignalSource[] = ['capture', 'test'];

export function cloudAllowed(coll: 'entries' | 'signals', source: string | undefined, cloudSources: readonly string[] = DEFAULT_CLOUD_SOURCES): boolean {
  if (coll === 'entries') return true; // entries are the user's own captures
  return source !== undefined && cloudSources.includes(source);
}

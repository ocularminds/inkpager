import type { Rule } from '../model/rule.js';
import type { Settings } from '../model/settings.js';
import type { PrefilterVerdict, Signal } from '../model/signal.js';
import type { PageState } from '../model/page.js';
import { ruleMatches, sortRules } from './rules.js';

export const DEDUPE_WINDOW_MS = 10 * 60_000;

export interface RecentSignal {
  id: string;
  threadKey?: string;
  text: string;
  receivedAt: number;
  pageId?: string;
  pageState?: PageState;
}

export interface PrefilterResult { verdict: PrefilterVerdict; ruleId?: string; pageId?: string; note: string }

type SignalLike = Pick<Signal, 'source' | 'app' | 'sender' | 'title' | 'text' | 'threadKey' | 'receivedAt'>;

/** Cheap, deterministic gate that runs before any AI spend. */
export function prefilter(
  signal: SignalLike,
  ctx: { rules: Rule[]; settings: Settings; recent: RecentSignal[]; vip?: boolean },
): PrefilterResult {
  const { settings } = ctx;
  if (signal.source === 'mirror' && settings.mirrorAllowlist.length > 0) {
    const app = (signal.app ?? '').toLowerCase();
    if (!settings.mirrorAllowlist.some((a) => a.toLowerCase() === app)) {
      return { verdict: 'muted', note: `app ${signal.app ?? '?'} not in mirror allowlist` };
    }
  }
  for (const r of sortRules(ctx.rules)) {
    if (r.action === 'mute' && ruleMatches(r, { ...signal, vip: ctx.vip })) {
      return { verdict: 'muted', ruleId: r.id, note: `muted by rule "${r.label}"` };
    }
  }
  if (signal.threadKey) {
    const windowStart = signal.receivedAt - DEDUPE_WINDOW_MS;
    const sameThread = ctx.recent
      .filter((r) => r.threadKey === signal.threadKey && r.receivedAt >= windowStart && r.receivedAt <= signal.receivedAt)
      .sort((a, b) => b.receivedAt - a.receivedAt);
    const norm = (s: string) => s.trim().toLowerCase();
    if (sameThread.some((r) => norm(r.text) === norm(signal.text))) {
      return { verdict: 'duplicate', note: 'same text in thread within 10 min' };
    }
    const open = sameThread.find((r) => r.pageId && (r.pageState === 'new' || r.pageState === 'delivered'));
    if (open) return { verdict: 'collapsed', pageId: open.pageId, note: 'collapsed into open page for thread' };
  }
  return { verdict: 'pass', note: 'pass' };
}

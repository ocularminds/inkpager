import type { Priority } from '../model/common.js';
import type { Rule } from '../model/rule.js';
import type { Settings } from '../model/settings.js';
import type { Signal, TriageResult } from '../model/signal.js';
import type { Device } from '../model/device.js';
import { toHeadline } from '../text/headline.js';
import { inLocalWindow, nextOfLocalTimes } from '../time/zoned.js';
import { applyRules, type RuleSubject } from './rules.js';

export interface DecideInput {
  candidate: { priority: Priority; headline: string; reason: string };
  subject: RuleSubject;
  rules: Rule[];
  settings: Settings;
  now: number;
  /** Number of pages that buzzed (P4+) in the last hour. */
  recentBuzzes: number;
}

export interface Decision {
  priority: Priority;
  headline: string;
  reason: string;
  deliverAt: number;
  /** false → logged only (P1) or muted; no page doc needed for delivery. */
  page: boolean;
  adjustments: string[];
}

/**
 * The single deterministic authority on final priority and delivery time.
 * Runs in Cloud Functions; also used client-side for rule previews.
 */
export function decide(input: DecideInput): Decision {
  const { settings, now } = input;
  const adjustments: string[] = [];
  const ruled = applyRules(input.candidate.priority, input.rules, input.subject);
  adjustments.push(...ruled.applied);
  let p = ruled.priority;

  if (input.subject.vip && p < 4 && !ruled.muted) {
    p = 4;
    adjustments.push('vip:min4');
  }
  if (p === 4 && settings.quietHours.enabled && inLocalWindow(now, settings.tz, settings.quietHours.start, settings.quietHours.end)) {
    p = 3;
    adjustments.push('quiet-hours:4→3');
  }
  if (p === 4 && input.recentBuzzes >= settings.maxBuzzPerHour) {
    p = 3;
    adjustments.push(`cooldown:${input.recentBuzzes}/h:4→3`);
  }

  let deliverAt = now;
  if (p === 2) {
    const next = nextOfLocalTimes(now, settings.tz, settings.digestTimes);
    if (next) { deliverAt = next; adjustments.push('digest'); }
  }

  return {
    priority: p,
    headline: toHeadline(input.candidate.headline),
    reason: input.candidate.reason,
    deliverAt,
    page: !ruled.muted && p >= 2,
    adjustments,
  };
}

/** Heuristic triage used when no AI worker answered in time, or AI failed. */
export function fallbackTriage(
  signal: Pick<Signal, 'source' | 'app' | 'sender' | 'title' | 'text'>,
  ctx: { settings: Settings; vip?: boolean },
): TriageResult {
  const { settings } = ctx;
  let priority: Priority = settings.defaults.source[signal.source];
  const reasons: string[] = [`default for ${signal.source}`];
  const hay = `${signal.title} ${signal.text}`.toLowerCase();
  const kw = settings.urgentKeywords.find((k) => new RegExp(`\\b${k.toLowerCase()}\\b`).test(hay));
  if (kw && priority < 4) { priority = 4; reasons.push(`keyword "${kw}"`); }
  if (ctx.vip && priority < 4) { priority = 4; reasons.push('VIP sender'); }
  const who = signal.sender ?? signal.app;
  const base = who && !signal.title.toLowerCase().includes(who.toLowerCase()) ? `${who}: ${signal.title}` : signal.title;
  return {
    headline: toHeadline(base || signal.text),
    priority,
    category: signal.source === 'gcal_change' ? 'work' : 'other',
    reason: `Fallback: ${reasons.join(', ')}`,
    actionable: priority >= 4,
    collapseKey: null,
  };
}

/** Should this device buzz/notify for a page of this priority? */
export function shouldBuzz(device: Pick<Device, 'buzzAt'>, priority: Priority): boolean {
  return device.buzzAt !== null && priority >= device.buzzAt;
}

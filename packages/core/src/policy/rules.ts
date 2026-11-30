import type { Priority } from '../model/common.js';
import type { Rule } from '../model/rule.js';
import type { SignalSource } from '../model/signal.js';

export interface RuleSubject {
  source: SignalSource;
  app?: string;
  sender?: string;
  title?: string;
  text?: string;
  vip?: boolean;
}

const norm = (s?: string) => (s ?? '').toLowerCase().trim();

export function ruleMatches(rule: Rule, s: RuleSubject): boolean {
  if (!rule.enabled) return false;
  const m = rule.match;
  if (m.source && m.source !== s.source) return false;
  if (m.app && norm(m.app) !== norm(s.app)) return false;
  if (m.sender && !norm(s.sender).includes(norm(m.sender))) return false;
  if (m.keyword && !`${norm(s.title)} ${norm(s.text)}`.includes(norm(m.keyword))) return false;
  if (m.vip !== undefined && Boolean(s.vip) !== m.vip) return false;
  // A rule with an empty match never fires (guards against accidental catch-alls).
  return Object.values(m).some((v) => v !== undefined && v !== '');
}

export function sortRules(rules: Rule[]): Rule[] {
  return [...rules].filter((r) => !r.deletedAt).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export interface RuleOutcome { priority: Priority; muted: boolean; applied: string[] }

/** Apply ordered rules to a candidate priority. `mute` short-circuits. */
export function applyRules(priority: Priority, rules: Rule[], s: RuleSubject): RuleOutcome {
  let p = priority;
  const applied: string[] = [];
  for (const r of sortRules(rules)) {
    if (!ruleMatches(r, s)) continue;
    switch (r.action) {
      case 'mute':
        return { priority: 1, muted: true, applied: [...applied, `rule:${r.label}:mute`] };
      case 'set':
        if (r.priority) p = r.priority;
        break;
      case 'min':
        if (r.priority && p < r.priority) p = r.priority;
        break;
      case 'max':
        if (r.priority && p > r.priority) p = r.priority;
        break;
    }
    applied.push(`rule:${r.label}:${r.action}${r.priority ?? ''}`);
  }
  return { priority: p, muted: false, applied };
}

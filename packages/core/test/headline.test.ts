import { describe, expect, it } from 'vitest';
import { clampPriority, toHeadline } from '../src/index.js';

describe('toHeadline', () => {
  it('keeps short text', () => expect(toHeadline('  Call   Alex ')).toBe('Call Alex'));
  it('never exceeds 40 code points and cuts on word boundary', () => {
    const h = toHeadline('Production database is down and Dana needs you on the incident bridge right now');
    expect(Array.from(h).length).toBeLessThanOrEqual(40);
    expect(h.endsWith('…')).toBe(true);
    expect(h).toBe('Production database is down and Dana…');
  });
  it('hard-cuts a single long token', () => {
    const h = toHeadline('x'.repeat(100));
    expect(Array.from(h)).toHaveLength(40);
  });
  it('counts emoji as one char', () => expect(Array.from(toHeadline('🔥'.repeat(45))).length).toBe(40));
  it('never empty', () => expect(toHeadline('   ')).toBe('(no text)'));
});

describe('clampPriority', () => {
  it.each([[0, 1], [7, 5], [3.6, 4], ['2', 2], ['x', 3], [null, 3]])('%s → %s', (i, o) => {
    expect(clampPriority(i)).toBe(o);
  });
});

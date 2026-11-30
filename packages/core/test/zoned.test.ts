import { describe, expect, it } from 'vitest';
import { inLocalWindow, nextLocalTime, tzOffsetMinutes, zonedToUtc, formatHHMM } from '../src/index.js';
import { TZ, at } from './fixtures.js';

describe('zoned time', () => {
  it('offset winter/summer', () => {
    expect(tzOffsetMinutes(at('2026-01-15T12:00:00Z'), TZ)).toBe(60);
    expect(tzOffsetMinutes(at('2026-07-15T12:00:00Z'), TZ)).toBe(120);
  });
  it('wall time → utc across DST', () => {
    expect(zonedToUtc(2026, 3, 29, 12, 0, TZ)).toBe(at('2026-03-29T12:00:00+02:00'));
    expect(zonedToUtc(2026, 3, 28, 12, 0, TZ)).toBe(at('2026-03-28T12:00:00+01:00'));
  });
  it('quiet window wrapping midnight', () => {
    expect(inLocalWindow(at('2026-11-30T23:30:00+01:00'), TZ, '22:00', '07:00')).toBe(true);
    expect(inLocalWindow(at('2026-11-30T06:59:00+01:00'), TZ, '22:00', '07:00')).toBe(true);
    expect(inLocalWindow(at('2026-11-30T07:00:00+01:00'), TZ, '22:00', '07:00')).toBe(false);
    expect(inLocalWindow(at('2026-11-30T13:00:00+01:00'), TZ, '12:00', '14:00')).toBe(true);
  });
  it('next local time', () => {
    expect(nextLocalTime(at('2026-11-30T10:00:00+01:00'), TZ, '17:30')).toBe(at('2026-11-30T17:30:00+01:00'));
    expect(nextLocalTime(at('2026-11-30T18:00:00+01:00'), TZ, '08:00')).toBe(at('2026-12-01T08:00:00+01:00'));
  });
  it('formats', () => expect(formatHHMM(at('2026-11-30T09:05:00+01:00'), TZ)).toBe('09:05'));
});

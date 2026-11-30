import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diffCalendar } from '../../src/calendar/diff.js';
import { expandIcs } from '../../src/calendar/expand.js';

const ics = readFileSync(new URL('./fixtures/calendar.ics', import.meta.url), 'utf8');
const at = (iso: string) => Date.parse(iso);
const TZ = 'Europe/Prague';
const NOW = at('2026-11-30T09:00:00+01:00');

describe('expandIcs', () => {
  const occ = expandIcs(ics, { from: NOW, to: NOW + 7 * 86_400_000, tz: TZ });
  it('expands recurrence with EXDATE and an overridden instance', () => {
    const standups = occ.filter((o) => o.uid === 'standup@test');
    expect(standups.map((o) => new Date(o.start).toISOString())).toEqual([
      '2026-11-30T09:00:00.000Z', // 10:00 Prague
      '2026-12-01T10:00:00.000Z', // moved to 11:00 by RECURRENCE-ID
      '2026-12-03T09:00:00.000Z', // 12-02 excluded by EXDATE
      '2026-12-04T09:00:00.000Z',
    ]);
    expect(standups[1]!.title).toBe('Standup (late)');
    expect(new Set(standups.map((o) => o.key)).size).toBe(4);
  });
  it('all-day events start at local midnight; cancelled events are dropped', () => {
    const offsite = occ.find((o) => o.uid === 'offsite@test')!;
    expect(offsite).toMatchObject({ allDay: true, start: at('2026-12-03T00:00:00+01:00'), end: at('2026-12-04T00:00:00+01:00') });
    expect(occ.find((o) => o.uid === 'cancelled@test')).toBeUndefined();
  });
  it('respects the window', () => {
    const narrow = expandIcs(ics, { from: NOW, to: at('2026-12-01T00:00:00+01:00'), tz: TZ });
    expect(narrow.map((o) => o.title)).toEqual(['Standup']);
  });
});

describe('diffCalendar', () => {
  const occ = expandIcs(ics, { from: NOW, to: NOW + 7 * 86_400_000, tz: TZ });
  const known = occ.map((o) => ({ key: o.key, title: o.title, start: o.start, end: o.end }));
  it('no changes → nothing', () => expect(diffCalendar(known, occ, NOW, TZ)).toEqual([]));
  it('moved within 24 h, added, cancelled', () => {
    const dana = occ.find((o) => o.uid === 'dana@test')!;
    const standup = occ.find((o) => o.title === 'Standup')!;
    const current = occ
      .filter((o) => o !== standup)
      .map((o) => (o === dana ? { ...o, start: at('2026-11-30T16:00:00+01:00') } : o))
      .concat({ key: 'new@test|x', uid: 'new@test', title: 'Incident review', start: at('2026-11-30T13:00:00+01:00'), end: at('2026-11-30T13:30:00+01:00'), allDay: false });
    const changes = diffCalendar(known, current, NOW, TZ);
    expect(changes.map((c) => [c.kind, c.title])).toEqual([
      ['cancelled', 'Cancelled: Standup 10:00'],
      ['added', 'New: Incident review 13:00'],
      ['moved', 'Moved: 1:1 Dana → 16:00'],
    ]);
  });
  it('regression: moving a one-off event in the feed is a move, not cancel + add', () => {
    const moved = ics.replace('DTSTART:20261201T143000Z', 'DTSTART:20261130T150000Z').replace('DTEND:20261201T150000Z', 'DTEND:20261130T153000Z');
    const next = expandIcs(moved, { from: NOW, to: NOW + 7 * 86_400_000, tz: TZ });
    expect(diffCalendar(known, next, NOW, TZ).map((c) => c.title)).toEqual(['Moved: 1:1 Dana → 16:00']);
  });

  it('changes beyond 24 h are ignored', () => {
    const offsite = occ.find((o) => o.uid === 'offsite@test')!;
    expect(diffCalendar(known, occ.filter((o) => o !== offsite), NOW, TZ)).toEqual([]);
  });
});

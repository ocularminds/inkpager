import { describe, expect, it } from 'vitest';
import { parseCapture } from '../src/index.js';
import { NOW, TZ, at, settings } from './fixtures.js';

const p = (t: string, contacts = [] as { id: string; name: string }[]) => parseCapture(t, { now: NOW, settings: settings(), contacts });

describe('parseCapture (deterministic)', () => {
  it('reminder with weekday + time', () => {
    const d = p('Remind me to call Alex Tuesday at 2pm about the invoice');
    expect(d.kind).toBe('reminder');
    expect(d.title).toBe('Call Alex about the invoice');
    expect(d.start).toBe(at('2026-12-01T14:00:00+01:00'));
    expect(d.remindAt).toEqual([d.start]);
    expect(d.priority).toBe(4);
    expect(d.headline.length).toBeLessThanOrEqual(40);
  });
  it('timed text without prefix becomes an event with default duration + lead reminder', () => {
    const d = p('Dentist next Friday 10am');
    expect(d.kind).toBe('event');
    expect(d.title).toBe('Dentist');
    expect(d.start).toBe(at('2026-12-11T10:00:00+01:00'));
    expect(d.end! - d.start!).toBe(30 * 60000);
    expect(d.remindAt).toEqual([d.start! - 10 * 60000]);
  });
  it('date-only reminder pins to default reminder time', () => {
    const d = p('remind me to renew passport tomorrow');
    expect(d.kind).toBe('reminder');
    expect(d.start).toBe(at('2026-12-01T09:00:00+01:00'));
  });
  it('todo with date-only due', () => {
    const d = p('todo: send Q4 deck to Priya by Friday');
    expect(d.kind).toBe('task');
    expect(d.title).toBe('Send Q4 deck to Priya');
    expect(d.due).toBe(at('2026-12-04T00:00:00+01:00'));
    expect(d.allDay).toBe(true);
  });
  it('undated text is a task; reminder without date is low confidence', () => {
    expect(p('buy milk').kind).toBe('task');
    expect(p('remind me to stretch').confidence).toBe('low');
  });
  it('priority token and mentions', () => {
    const d = p('call @Dana about outage !p5');
    expect(d.priority).toBe(5);
    expect(d.title).toBe('Call Dana about outage');
    expect(d.contactNames).toContain('Dana');
  });
  it('known contacts are linked', () => {
    const d = p('lunch with Priya tomorrow 12:30', [{ id: 'c1', name: 'Priya' }]);
    expect(d.contactIds).toEqual(['c1']);
    expect(d.start).toBe(at('2026-12-01T12:30:00+01:00'));
  });
  it('urgent wording bumps to 4', () => expect(p('urgent: call bank').priority).toBe(4));
  it('note prefix', () => expect(p('note: wifi password is on the fridge').kind).toBe('note'));
});

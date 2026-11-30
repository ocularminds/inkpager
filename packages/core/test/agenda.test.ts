import { expect, it } from 'vitest';
import { agendaBetween, openTasks, pendingAi, type Entry } from '../src/index.js';

const e = (o: Partial<Entry>): Entry => ({
  id: Math.random().toString(36), createdAt: 0, updatedAt: 0, rev: 0, kind: 'event', title: 't', tz: 'UTC', remindAt: [],
  status: 'open', contactIds: [], contactNames: [], source: { kind: 'capture' }, userEdited: [], headline: 'h', priority: 3,
  ai: pendingAi('parseCapture'), ...o,
});

it('agenda: overlapping, timed, open, sorted', () => {
  const list = [e({ headline: 'b', start: 50 }), e({ headline: 'a', start: 10, end: 20 }), e({ headline: 'early', start: 0, end: 5 }),
    e({ headline: 'done', start: 30, status: 'done' }), e({ kind: 'task', headline: 'task', start: 40 })];
  expect(agendaBetween(list, 10, 100).map((x) => x.headline)).toEqual(['a', 'b']);
});

it('tasks: dated first then priority', () => {
  const list = [e({ kind: 'task', headline: 'undated-hi', priority: 5 }), e({ kind: 'task', headline: 'later', due: 20 }),
    e({ kind: 'task', headline: 'soon', due: 10 }), e({ kind: 'task', headline: 'undated-lo', priority: 2 })];
  expect(openTasks(list).map((x) => x.headline)).toEqual(['soon', 'later', 'undated-hi', 'undated-lo']);
});

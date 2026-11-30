/** Feeds on the Emulator Suite: token → HTTPS ingest → email signal; calendar poll (stubbed fetcher) → entries + change signals. */
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { defaultSettings } from '@inkpager/core';
import { createFeedToken, revokeFeed, setCalendarFeeds } from '../../src/feeds/tokens.js';
import { pollUserCalendars } from '../../src/calendar/poll.js';

const app = initializeApp({ projectId: 'demo-inkpager' }, 'feeds-test');
const db = getFirestore(app);
afterAll(() => deleteApp(app));
const ingestUrl = 'http://127.0.0.1:5001/demo-inkpager/us-central1/ingest';

describe('Gmail ingest', () => {
  it('token → POST → email signal; wrong/revoked token rejected', async () => {
    const uid = `u${Date.now()}`;
    const { feedId, token } = await createFeedToken(db, uid, 'gmail_script', 'Work Gmail');
    expect((await db.doc(`users/${uid}/feeds/${feedId}`).get()).get('tokenHash')).toMatch(/^[0-9a-f]{64}$/);
    const post = (t: string, body: unknown) => fetch(ingestUrl, { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const ok = await post(token, { items: [{ from: 'Dana <dana@example.com>', subject: 'Prod is down', snippet: 'join the call', threadId: 't1' }] });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ created: 1 });
    const sigs = await db.collection(`users/${uid}/signals`).get();
    expect(sigs.docs[0]!.data()).toMatchObject({ source: 'email', sender: 'Dana <dana@example.com>', title: 'Prod is down', threadKey: 'mail:t1' });
    expect((await post('nope', { items: [] })).status).toBe(401);
    expect((await post(token, { items: 'x' })).status).toBe(400);
    await revokeFeed(db, uid, feedId);
    expect((await post(token, { items: [] })).status).toBe(401);
  });
});

describe('calendar poll', () => {
  const ics = readFileSync(new URL('../unit/fixtures/calendar.ics', import.meta.url), 'utf8');
  const settings = defaultSettings('Europe/Prague');
  const NOW = Date.parse('2026-11-30T09:00:00+01:00');

  it('rejects non-https URLs', async () => {
    await expect(setCalendarFeeds(db, 'x', ['http://example.com/a.ics'])).rejects.toThrow();
    await expect(setCalendarFeeds(db, 'x', ['https://127.0.0.1/a.ics'])).rejects.toThrow();
  });

  it('first run writes entries quietly; later changes in 24 h become gcal_change signals', async () => {
    const uid = `c${Date.now()}`;
    await setCalendarFeeds(db, uid, ['https://calendar.example.com/private/basic.ics']);
    const first = await pollUserCalendars(db, uid, settings, NOW, async () => ics);
    expect(first).toMatchObject({ firstRun: true, signals: 0, occurrences: 6 });
    const entries = await db.collection(`users/${uid}/entries`).get();
    expect(entries.size).toBe(6);
    expect(entries.docs[0]!.data()).toMatchObject({ kind: 'event', source: { kind: 'gcal', readOnly: true }, ai: { state: 'skipped' } });

    const moved = ics.replace('DTSTART:20261201T143000Z', 'DTSTART:20261130T150000Z').replace('DTEND:20261201T150000Z', 'DTEND:20261130T153000Z');
    const second = await pollUserCalendars(db, uid, settings, NOW, async () => moved);
    expect(second).toMatchObject({ firstRun: false, signals: 1, written: 1 });
    const sigs = await db.collection(`users/${uid}/signals`).get();
    expect(sigs.docs[0]!.data()).toMatchObject({ source: 'gcal_change', title: 'Moved: 1:1 Dana → 16:00' });

    const outage = await pollUserCalendars(db, uid, settings, NOW, async () => { throw new Error('503'); });
    expect(outage.cancelled).toBe(0); // a fetch outage never cancels the calendar
  });
});

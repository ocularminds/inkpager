/** Privacy + abuse limits on the Emulator Suite: export excludes secrets, delete removes everything, ingest is capped. */
import { afterAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { deleteUserData, exportUserData } from '../../src/account/data.js';
import { createFeedToken, setCalendarFeeds } from '../../src/feeds/tokens.js';
import { INGEST_LIMIT_PER_HOUR } from '../../src/feeds/ingest.js';

const app = initializeApp({ projectId: 'demo-inkpager' }, 'account-test');
const db = getFirestore(app);
const auth = getAuth(app);
afterAll(() => deleteApp(app));

describe('account data', () => {
  it('export contains user data but never private secrets; delete removes data, tokens, index and auth user', async () => {
    const user = await auth.createUser({ email: `a${Date.now()}@example.com`, password: 'secret123' });
    const uid = user.uid;
    await db.doc(`users/${uid}/entries/e1`).set({ title: 'Dentist', createdAt: 1 });
    await setCalendarFeeds(db, uid, ['https://calendar.example.com/private/basic.ics']);
    const { feedId } = await createFeedToken(db, uid, 'gmail_script', 'Gmail');

    const data = await exportUserData(db, uid);
    expect(data.entries).toMatchObject({ e1: { title: 'Dentist' } });
    expect(Object.keys(data.feeds!)).toEqual(expect.arrayContaining([feedId, 'gcal']));
    expect(data.private).toBeUndefined();
    expect(JSON.stringify(data)).not.toContain('calendar.example.com');

    await deleteUserData(db, uid, { auth });
    expect((await db.collection(`users/${uid}/entries`).get()).empty).toBe(true);
    expect((await db.doc(`users/${uid}/private/feeds`).get()).exists).toBe(false);
    expect((await db.collection('feedTokens').where('uid', '==', uid).get()).empty).toBe(true);
    expect((await db.doc(`calendarFeeds/${uid}`).get()).exists).toBe(false);
    await expect(auth.getUser(uid)).rejects.toMatchObject({ code: 'auth/user-not-found' });
    await deleteUserData(db, uid, { auth }); // idempotent
  });
});

describe('ingest rate limit', () => {
  it(`returns 429 beyond ${INGEST_LIMIT_PER_HOUR} items/hour per feed`, async () => {
    const uid = `r${Date.now()}`;
    const { token } = await createFeedToken(db, uid, 'gmail_script', 'Gmail');
    const items = Array.from({ length: 25 }, (_, i) => ({ from: 'x@example.com', subject: `s${i}`, snippet: '', threadId: `t${i}` }));
    const post = () => fetch('http://127.0.0.1:5001/demo-inkpager/us-central1/ingest', {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ items }),
    });
    const codes: number[] = [];
    for (let i = 0; i < Math.ceil(INGEST_LIMIT_PER_HOUR / 25) + 1; i++) codes.push((await post()).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(Math.floor(INGEST_LIMIT_PER_HOUR / 25));
    expect(codes.at(-1)).toBe(429);
  }, 60_000);
});

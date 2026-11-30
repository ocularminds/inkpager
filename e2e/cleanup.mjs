// Deletes the throwaway production e2e account and its Firestore data (users/{uid}).
// Uses the Firebase CLI login (admin on the project). Run: node e2e/cleanup.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const project = 'decionis-inkpager';
const marker = join(process.env.INKPAGER_E2E_OUT ?? 'e2e/out', 'prod-account.txt');
if (!existsSync(marker)) process.exit(0);
const email = readFileSync(marker, 'utf8').trim();
if (!/^e2e\d+@inkpager\.test$/.test(email)) throw new Error('Expected a production e2e account');
// Any CLI call refreshes the stored OAuth token before we read it.
execFileSync('npx', ['firebase', 'projects:list', '--json'], { stdio: 'ignore' });
const token = JSON.parse(readFileSync(`${homedir()}/.config/configstore/firebase-tools.json`, 'utf8')).tokens.access_token;
const call = async (path, body) => (await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${project}/${path}`, {
  method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Goog-User-Project': project },
  body: JSON.stringify(body),
})).json();
const found = await call('accounts:lookup', { email: [email] });
if (found.error) throw new Error(`lookup failed: ${found.error.message}`);
for (const u of found.users ?? []) {
  execFileSync('npx', ['firebase', 'firestore:delete', `users/${u.localId}`, '--recursive', '--force', '--project', project], { stdio: 'inherit' });
  const deleted = await call('accounts:delete', { localId: u.localId });
  if (deleted.error) throw new Error(`delete failed: ${deleted.error.message}`);
  console.log(`deleted ${email} (${u.localId}) and users/${u.localId}`);
}
unlinkSync(marker);

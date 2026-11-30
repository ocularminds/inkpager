// Fetches Firebase app configs for the linked project into apps/pager/config (gitignored).
// Usage: pnpm --filter @inkpager/pager config
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const project = process.env.FIREBASE_PROJECT ?? 'decionis-inkpager';
const cli = (...args) => execFileSync('npx', ['firebase', ...args, '--project', project], { encoding: 'utf8' });
const apps = JSON.parse(cli('apps:list', '--json')).result;
const pick = (platform) => apps.find((a) => a.platform === platform)?.appId ?? (() => { throw new Error(`no ${platform} app`); })();

mkdirSync('config', { recursive: true });
cli('apps:sdkconfig', 'ANDROID', pick('ANDROID'), '--out', 'config/google-services.json');
cli('apps:sdkconfig', 'IOS', pick('IOS'), '--out', 'config/GoogleService-Info.plist');
const web = JSON.parse(cli('apps:sdkconfig', 'WEB', pick('WEB'), '--json')).result.sdkConfig;
const env = Object.entries({
  EXPO_PUBLIC_FIREBASE_API_KEY: web.apiKey, EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: web.authDomain,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: web.projectId, EXPO_PUBLIC_FIREBASE_APP_ID: web.appId,
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: web.messagingSenderId,
}).map(([k, v]) => `${k}=${v}`).join('\n');
writeFileSync('.env.local', env + '\n');
console.log('wrote config/google-services.json, config/GoogleService-Info.plist, .env.local');

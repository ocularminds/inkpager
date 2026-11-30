/**
 * Spike S8a: real Firebase AI Logic call through the shared TransportEngine + WebTransport.
 * Node has no local model, so PREFER_ON_DEVICE falls back to cloud — exactly the fallback path.
 * Run: npx vitest run --config spikes/vitest.config.ts   (needs apps/pager/.env.local)
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { initializeApp } from 'firebase/app';
import { GoogleAIBackend, getAI } from 'firebase/ai';
import { DEFAULT_AI_CONFIG, TransportEngine, groundingVars, parseCaptureSpec, triageSignalSpec } from '../src/index.js';
import { WebTransport } from '../src/firebase/transport.js';

const env = Object.fromEntries(readFileSync(new URL('../../../apps/pager/.env.local', import.meta.url), 'utf8')
  .trim().split('\n').map((l) => l.split('=') as [string, string]));
const app = initializeApp({
  apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY, projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: env.EXPO_PUBLIC_FIREBASE_APP_ID, authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
});
const transport = new WebTransport(getAI(app, { backend: new GoogleAIBackend() }));
const engine = new TransportEngine(transport, (task) => ({ model: DEFAULT_AI_CONFIG.models[task], mode: DEFAULT_AI_CONFIG.modes[task] }));

it('triageSignal via Firebase AI Logic (cloud fallback)', async () => {
  expect(await transport.onDeviceAvailable()).toBe(false);
  const out = await engine.run(triageSignalSpec, {
    ...groundingVars(Date.parse('2026-11-30T10:00:00Z'), 'Europe/Prague'), source: 'mirror', app: 'Slack', sender: 'Dana', vip: 'yes',
    agenda: '14:00 Call Alex', rules: '', feedback: '', title: 'Dana', text: 'Prod DB is down and customers are failing checkout. Can you join the incident call now?',
  });
  console.log(JSON.stringify(out, null, 2));
  expect(out.ok).toBe(true);
  if (out.ok) {
    expect(out.source).toBe('cloud');
    expect(out.value.priority).toBeGreaterThanOrEqual(4);
    expect(Array.from(out.value.headline).length).toBeLessThanOrEqual(40);
  }
}, 60_000);

it('parseCapture via Firebase AI Logic (cloud fallback)', async () => {
  const out = await engine.run(parseCaptureSpec, {
    ...groundingVars(Date.parse('2026-11-30T10:00:00+01:00'), 'Europe/Prague'), contacts: 'Alex Novak',
    draft: { kind: 'reminder', title: 'Call Alex about the invoice' }, text: 'Remind me to call Alex Tuesday at 2pm about the invoice',
  });
  console.log(JSON.stringify(out, null, 2));
  expect(out.ok).toBe(true);
  if (out.ok) {
    expect(out.value.kind).toBe('reminder');
    expect(out.value.start).toBe(Date.parse('2026-12-01T14:00:00+01:00'));
  }
}, 60_000);

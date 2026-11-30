/**
 * AI evals through the production path: Firebase AI Logic (Gemini Developer API) via the shared TransportEngine.
 * In Node there is no local model, so this measures the cloud branch; on-device numbers come from device runs
 * of the AI spike screen. Config: apps/pager/.env.local or EXPO_PUBLIC_FIREBASE_* env vars (CI secrets).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { initializeApp } from 'firebase/app';
import { GoogleAIBackend, getAI } from 'firebase/ai';
import {
  DEFAULT_AI_CONFIG, TransportEngine, captureVars, defaultSettings, parseCapture, parseCaptureSpec, pendingAi,
  triageSignalSpec, triageVars, zonedParts, type SignalSource,
} from '@inkpager/core';
import { WebTransport } from '@inkpager/core/firebase';
import { scoreCapture, scoreTriage, type CaptureRow, type TriageRow } from './score.js';

const envFile = new URL('../apps/pager/.env.local', import.meta.url);
const env: Record<string, string | undefined> = existsSync(envFile)
  ? Object.fromEntries(readFileSync(envFile, 'utf8').trim().split('\n').map((l) => l.split('=') as [string, string]))
  : process.env;
const app = initializeApp({ apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY, projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID, appId: env.EXPO_PUBLIC_FIREBASE_APP_ID });
const engine = new TransportEngine(new WebTransport(getAI(app, { backend: new GoogleAIBackend() })),
  (task) => ({ model: DEFAULT_AI_CONFIG.models[task], mode: DEFAULT_AI_CONFIG.modes[task] }));
const pause = () => new Promise((r) => setTimeout(r, 300));
const load = (f: string) => JSON.parse(readFileSync(new URL(`./cases/${f}`, import.meta.url), 'utf8'));
const localDate = (ms: number, tz: string) => { const z = zonedParts(ms, tz); return `${z.year}-${String(z.month).padStart(2, '0')}-${String(z.day).padStart(2, '0')}`; };

it('evals: triage + capture meet the brief thresholds', async () => {
  const t = load('triage.json'); const c = load('capture.json');
  const settings = defaultSettings(t.tz);
  const triage: TriageRow[] = [];
  for (const k of t.cases) {
    const vars = triageVars({ source: k.source as SignalSource, app: k.app, sender: k.sender, title: k.title, text: k.text },
      { now: Date.parse(t.now), settings, vip: Boolean(k.vip), agenda: [], rules: [], feedback: [] });
    const out = await engine.run(triageSignalSpec, vars);
    triage.push(out.ok
      ? { id: k.id, ok: true, source: out.source, expected: k.priority, got: out.value.priority, headlineLen: Array.from(out.value.headline).length }
      : { id: k.id, ok: false, expected: k.priority, error: out.error });
    await pause();
  }
  const capture: CaptureRow[] = [];
  const now = Date.parse(c.now);
  for (const k of c.cases) {
    const draft = parseCapture(k.text, { now, settings: defaultSettings(c.tz) });
    const entry = { raw: k.text, title: draft.title, kind: draft.kind, start: draft.start, due: draft.due, priority: draft.priority, ai: pendingAi('parseCapture') };
    const out = await engine.run(parseCaptureSpec, captureVars(entry, { now, settings: defaultSettings(c.tz), contacts: [] }));
    if (!out.ok) { capture.push({ id: k.id, ok: false, error: out.error }); await pause(); continue; }
    const v = out.value;
    const when = v.start ?? v.due;
    const timeOk = k.start ? v.start === Date.parse(k.start)
      : k.due ? when !== undefined && localDate(when, c.tz) === k.due
      : k.startDate ? when !== undefined && localDate(when, c.tz) === k.startDate
      : null;
    capture.push({ id: k.id, ok: true, source: out.source, kindOk: v.kind === k.kind, timeOk });
    await pause();
  }

  const report = { at: new Date().toISOString(), model: DEFAULT_AI_CONFIG.models, triage: scoreTriage(triage), capture: scoreCapture(capture),
    misses: { triage: triage.filter((r) => !r.ok || Math.abs((r.got ?? 0) - r.expected) > 1), capture: capture.filter((r) => !r.ok || !r.kindOk || r.timeOk === false) } };
  mkdirSync(new URL('./out', import.meta.url), { recursive: true });
  writeFileSync(new URL('./out/report.json', import.meta.url), JSON.stringify({ ...report, rows: { triage, capture } }, null, 2));
  writeFileSync(new URL('./out/report.md', import.meta.url), [
    `# Eval report ${report.at}`, '', `Models: ${JSON.stringify(report.model)}`, '',
    `Triage (n=${report.triage.n}): schema ${report.triage.schemaValid}% · headline≤40 ${report.triage.headlineFits}% · exact ${report.triage.exact}% · ±1 ${report.triage.withinOne}% · sources ${JSON.stringify(report.triage.sources)}`,
    `Capture (n=${report.capture.n}): schema ${report.capture.schemaValid}% · kind ${report.capture.kind}% · time ${report.capture.time}% · sources ${JSON.stringify(report.capture.sources)}`,
    '', '## Misses', '```json', JSON.stringify(report.misses, null, 2), '```',
  ].join('\n'));

  // Brief §10 thresholds.
  expect(report.triage.schemaValid).toBe(100);
  expect(report.triage.headlineFits).toBe(100);
  expect(report.triage.withinOne).toBeGreaterThanOrEqual(90);
  expect(report.capture.schemaValid).toBe(100);
  expect(report.capture.kind).toBeGreaterThanOrEqual(90);
  expect(report.capture.time).toBeGreaterThanOrEqual(85);
});

# InkPager

A calm, offline-first PIM with a pager as its interface. See `docs/brief.md`, `docs/design.md`,
`docs/implementation-plan.md` and `docs/adr/`.

## Layout

On-device first: every prompt runs through **Firebase AI Logic hybrid inference**: Gemini Nano in Chrome,
Gemini Nano via AICore on Android, Apple Foundation Models on iOS, with cloud Gemini only when no local model exists (ADR 0003).

| Path | What |
|---|---|
| `apps/pager` | Expo app for iOS, Android and Web (`EXPO_PUBLIC_USE_EMULATORS=1` for local emulators on web) |
| `apps/extension` | TypeScript Chrome extension (M5) |
| `modules/<capability>` | Expo native modules: `ai`, `pager`, `mirror`, `widget`, `eink` (M1/M3) |
| `packages/core` | TypeScript domain: models, parser, policy, capability-aware lease, AI specs/validation, Firebase web layer |
| `packages/ink` | React Native "Ink" design system (1-bit, zero motion, pager grid) |
| `contracts/ai`, `contracts/vectors` | AI task specs (prompt + JSON Schema) and golden test cases |
| `functions` | Cloud Functions: signal state machine, on-device-first FCM wake-ups, page fan-out, sweep, feeds (`ingest`, `pollCalendars`), App Check minting. **No inference** |
| `integrations/gmail/script` | Gmail Apps Script feed (`inkpager.gs`, `setup.md`) |
| `firebase` | Firestore rules, indexes, Remote Config template, rules tests |

Publishing (web hosting, TestFlight, Play, Chrome Web Store) is assigned to Codex: `AGENTS.md`, `docs/handoff/publishing.md`.

Code rules: no hyphenated names, nested directories instead of compound names, single-word files,
≤ 500 lines per class, single responsibility. Tool-mandated names are the only exceptions.

## Prerequisites

Node ≥ 22, pnpm 12, Xcode 26+ (iOS), Android Studio / SDK,
**Java 21+** for the emulators (`export JAVA_HOME=/opt/homebrew/opt/openjdk@21`).

## Commands

```sh
pnpm install
pnpm typecheck && pnpm test                    # TypeScript packages
pnpm test:rules                                # Firestore rules (emulator)
pnpm --filter @inkpager/functions test:emu     # end-to-end pipeline on emulators (AI faked)
pnpm --filter @inkpager/functions build && npx firebase emulators:exec --only auth,firestore,functions \
  --project demo-inkpager "npx playwright test"   # Expo web app end-to-end (Chrome)
(cd packages/core && npx vitest run --config spikes/vitest.config.ts)  # real Firebase AI Logic call (needs apps/pager/.env.local)
```

Firebase AI Logic has no emulator. Against the `demo-inkpager` project, AI calls fail by design and
items fall back to deterministic triage after 3 attempts.
# inkpager

# InkPager

**A calm pager for your life, with hybrid AI that runs on your devices first.**

Phones treat every calendar alert, chat message and email the same way: they buzz. InkPager is a personal information
manager built around an old-school pager. You see one line of 40 characters or fewer, and the device buzzes only for
priority 4 and 5. Everything else waits quietly in stored messages. It is designed for e-ink pocket devices (Boox, Bigme)
and also runs on iOS, Android, desktop Chrome and as a Chrome extension.

Every AI prompt goes through **Firebase AI Logic hybrid inference**. It runs **on-device** when a local model exists and
falls back to the **cloud** only when none does:

| Platform | On-device model | Code |
|---|---|---|
| Web / desktop PWA / Chrome extension | Gemini Nano (Chrome Prompt API) via `firebase/ai` `PREFER_ON_DEVICE` | `packages/core/src/firebase/transport.ts` |
| Android | Gemini Nano via AICore (`firebase-ai` + `firebase-ai-ondevice`) | `modules/ai/android/` |
| iOS | Apple Foundation Models (`SystemLanguageModel`), cloud Gemini via `FirebaseAILogic` | `modules/ai/ios/` |

Devices that have no local model, such as e-ink readers, **borrow on-device inference from your other devices** through a
capability-aware lease before anything goes to the cloud. A privacy rule allows the cloud fallback only for your own
captures. Mirrored notifications, email and calendar content stay on-device or are handled deterministically. Each
page's WHY screen shows where its inference ran: `on_device`, `cloud` or `deterministic`.

## Try it

- Web app (installable PWA): https://decionis-inkpager.web.app. Sign up with any email and password.
- In desktop Chrome with on-device AI enabled (`chrome://settings/ai`), triage runs on Gemini Nano. Otherwise it falls back to cloud Gemini.
- The rest of the tester guide is in [`docs/beta.md`](docs/beta.md).

## How it works

```
capture / feed ─► Firestore (offline cache) ─► signal ─► leased AI worker (any of your devices)
                                                         │  Firebase AI Logic hybrid: on-device ▸ cloud
                                                         ▼
                         Cloud Functions: deterministic policy (quiet hours, VIP, P4/P5) ─► page ─► FCM buzz
```

- **Capture:** text such as "Remind me to call Alex Tue 2pm" is saved instantly through a deterministic parser, even offline.
  AI then tidies the title, the 40-character headline and the priority (spec `parseCapture.v3`).
- **Triage:** signals from mirrored Android notifications, Gmail through Apps Script, and iCal changes in the next 24 hours
  get a priority, a headline and a reason (spec `triageSignal.v3`). The schema is enforced on-device through
  `responseConstraint`, `@Generable` or `DynamicGenerationSchema`.
- **Policy:** Cloud Functions never call a model. They apply quiet hours, VIPs, burst collapsing and digests, and they
  page through FCM. If no worker answers within 60 seconds, a deterministic fallback still pages.
- **Firebase services:** AI Logic, Auth, Firestore, Functions, FCM, Remote Config (model names and grace windows), App
  Check (reCAPTCHA Enterprise, Play Integrity, App Attest, and a custom provider for the extension), and Hosting.

## Repository

| Path | What |
|---|---|
| `packages/core` | Shared TypeScript domain code: parser, policy, AI specs, lease, Firebase adapters (111 tests) |
| `packages/ink` | E-ink design system for React Native: no motion, no grey, paged lists |
| `apps/pager` | Expo app (React Native 0.88) for iOS, Android and web |
| `apps/extension` | Chrome MV3 extension (WXT): side panel, highlight-to-capture, badge |
| `modules/*` | Expo native modules: `ai` (hybrid inference), `mirror`, `eink`, `widget` |
| `functions` | Cloud Functions: signal state machine, feeds, sweep, App Check minting (**no inference**) |
| `contracts/ai` | AI task specs (prompt + JSON Schema) and golden vectors |
| `integrations/gmail/script` | Gmail Apps Script feed |
| `firebase` | Firestore rules, indexes, Remote Config template |
| `evals` | 50-case evaluation set (triage within ±1: 100 %; capture time: 100 %) |
| `docs` | Brief, design, plan and ADRs 0001–0009 |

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

Code rules: no hyphenated names, nested directories instead of compound names, single-word files,
≤ 500 lines per class, single responsibility. Tool-mandated names are the only exceptions.
Publishing (web hosting, TestFlight, Play, Chrome Web Store): `docs/handoff/publishing.md`.

## License

[Apache 2.0](LICENSE)

# InkPager — Implementation Plan

> **Revision 3 (React Native + Expo, on-device-first AI)** · 2026-11-30 · Decided in ADR 0003.
> Estimates assume one developer working with AI assistance. They are rough and meant for sequencing.

## Core concept

On-device models are fast, private and free, but not on every device. Every prompt goes through the **Firebase AI Logic hybrid inference** SDKs:
on-device when a local model exists, cloud otherwise.

| Platform | On-device | SDK |
|---|---|---|
| Web (Chrome) | Gemini Nano | `firebase/ai` hybrid |
| Android | Gemini Nano via AICore | `firebase-ai` + `firebase-ai-ondevice` |
| iOS | Apple Foundation Models | Foundation Models + Firebase `GeminiLanguageModel` |

## Status

| Done (kept) | Evidence |
|---|---|
| TypeScript core: models, parser, policy, lease, AI specs, Firebase web layer, web hybrid engine | 88 Vitest tests, incl. shared vectors |
| Cloud Functions: signal state machine, page fan-out, sweep | 10 unit + 4 emulator end-to-end |
| Firestore rules, indexes, TTL, Remote Config template | 6 rules tests |
| ADRs 0001 (SDK findings), 0003 (stack), 0004 (native transports, project) | `docs/adr/` |
| Core refactored to be SDK-agnostic: `store/` (FirestoreKit port + web adapter) and `ai/transport` (TransportEngine + web hybrid transport) | 96 core tests; 6 end-to-end on emulators |
| Firebase project `decionis-inkpager`: web/Android/iOS apps registered, repo linked, config fetch script | `.firebaserc`, `apps/pager/scripts/config.mjs` |
| Expo app package created with SDK 58 + React Native Firebase dependencies | `apps/pager/` |
| `packages/ink` (React Native design system) + Expo app screens: login, pager, capture, agenda, tasks, stored, page/WHY, settings, AI spike | Playwright end-to-end on Expo web vs emulators: sign-up → capture → agenda → signal → ticker → WHY → ACK (passes) |
| Session layer: live data, device registration (with on-device capability), capability-aware AI worker, in-app reminders | `apps/pager/src/state/*` |
| iOS AI module Swift compiles against Foundation Models + FirebaseAILogic 13.1.1 | ADR 0004 |
| Real Firebase AI Logic cloud fallback verified for both specs (paid Gemini); date grounding + rate-limit handling | ADR 0005, `packages/core/spikes` |
| **Backend feeds + App Check provider live:** `ingest` (Gmail Apps Script, hashed feed tokens), `createFeedToken`/`revokeFeed`, `setCalendarFeeds` + `pollCalendars` (iCal → read-only entries + `gcal_change` signals for next-24 h changes), `mintAppCheckToken` (extension custom provider) | 19 Functions unit + 10 emulator + 7 rules tests; production endpoint auth verified |
| **Feeds UI, push and Android mirror (code):** Feeds screen (Gmail token / iCal), FCM token registration + channels + background handler + tap-to-WHY, iOS alert vs Android data push shape, `modules/mirror` (Kotlin listener) | Web e2e 2/2 (feeds + pager), Functions unit 21, emulator 10; ADR 0006. **Mirror Kotlin uncompiled; push untested on device** |
| **M2 done (code):** App Check clients (web reCAPTCHA Enterprise, native Play Integrity/App Attest, debug) + callable enforcement switch; rules (with TEST), contacts/VIP, triage log screens; evals (50 cases, all thresholds met: triage ±1 100 %, capture time 100 %); CI workflows | ADR 0007; web e2e 3/3; production e2e green |
| **M3 (code):** home-screen widgets (Android + iOS) and OS-scheduled reminders (exact alarm-clock), e-ink module (detection, volume/page keys via config plugin, flash full-refresh), Android status-line notification | ADR 0008; web e2e 4/4; core 111. Widgets: Android AppWidget + iOS WidgetKit (App Group) — generated/type-checked, **not built; Kotlin uncompiled** |
| **M5 (code):** desktop PWA (service worker, wide layout, hotkeys, browser notifications) and Chrome extension (side panel with on-device AI worker, context menu/hotkey capture queue, badge, App Check custom provider) | ADR 0009; web e2e 5/5; extension e2e runs in CI |
| **M6 slice (beta readiness):** export/delete account callables + YOUR DATA screen, client diagnostics (7-day TTL), ingest rate limit (120 items/h/feed), tester guide `docs/beta.md` | emulator 12/12 |
| **Android native modules compile** (ai with KSP `@Generable` schemas, mirror, eink, widget): `@inkpager/ai` Gradle config plugin, Kotlin 2.3.21, non-deprecated on-device status check with background Gemini Nano download when AICore reports it downloadable | Gradle `compileDebugKotlin` for all 4 modules; CI job `android` assembles a debug APK |
| **Publishing assigned to Codex** | `AGENTS.md`, `docs/handoff/publishing.md` |
| **Production live:** Firestore (default, nam5), rules/indexes/TTL, Remote Config, 3 Functions; production browser e2e passes (Gemini-triaged P5 page) | ADR 0005, `e2e/production.spec.ts` |
| Removed: React PWA (rev 1), Dart domain + Flutter plan (rev 2) | — |

---

## M0 — On-device spikes (≈ 1 week)

| # | Question | Pass criteria | Fallback |
|---|---|---|---|
| S1 | **Android** *(blocked: no AICore device; cloud fallback only)*: `firebase-ai-ondevice` with `PREFER_ON_DEVICE` on an AICore phone returns schema-valid JSON for both specs, plus latency. Confirm the Boox reports "unavailable" and falls back cleanly | p90 < 2 s on-device; 100 % schema-valid | Simplify the schema for Nano; triage via cloud with Remote Config |
| S2 | **iOS**: `SystemLanguageModel` with a JSON Schema → `DynamicGenerationSchema`, falling back to `GeminiLanguageModel` | Same | `@Generable` structs per spec (still schema-equivalent) |
| S3 | **Web**: hybrid in a Chrome PWA and the extension offscreen document (JSON Schema via `responseConstraint`) | Same | Cloud for triage, on-device for capture |
| S4 | Expo module bridging plus an **RNFB headless task** calling `modules/ai` with the app swiped away (Android) | Background on-device triage succeeds | Foreground-only, plus the fleet and server fallback |
| S5 | Boox rendering with RN (ghosting, ticker isolation, Onyx EPD, hardware keys) and FCM wake while asleep | As revision 1 | Device refresh modes; foreground service |
| S6 | On-device quality: 50-case seed eval per platform, on-device vs cloud | Priority within ±1 ≥ 85 % on-device | Per-task mode in Remote Config |

## M1 — Expo foundation and walking skeleton (≈ 2.5 weeks)

1. ✅ `packages/core`: Firebase access behind the `FirestoreKit` port (web adapter done; the React Native Firebase adapter lives in the app).
2. ✅ **Capability-aware lease** (`mayClaim`, on-device grace window) and on-device-first FCM targeting.
3. `modules/ai`: the transport interface plus Android (Kotlin), iOS (Swift) and web implementations, and `NANO`/`CLOUD` source reporting.
4. `packages/ink`: React Native design system (theme, no motion, StatusLine, Ticker, PagedList, Button).
5. `apps/pager`: Expo Router screens (pager, stored, page/WHY, agenda, tasks, capture, settings, login), device registration with `capabilities.onDeviceAi` detected from `modules/ai`, and in-app reminders.

**Exit:** on an AICore Android phone, an Apple Intelligence iPhone and Chrome, captures and test signals are enriched **on-device** and the WHY screen shows `on_device`. With airplane mode on and no local model, the deterministic parse is used. With no local model but online, it falls back to cloud.

## M2 — Triage completion, App Check and evals (≈ 2 weeks)
**App Check first** (AI Logic enforcement is automatic from 21 Jan 2027; ADR 0005): Play Integrity, App Attest/DeviceCheck, reCAPTCHA Enterprise (web), custom provider (extension). Then rules, contacts/VIP and feeds UI; triage log with feedback few-shots; eval runner with the on-device/cloud split per platform; CI gate.

## M3 — Pocket pager: Android e-ink + iOS (≈ 2.5 weeks)
- **Android:** `modules/pager` (vibration channels), `modules/eink`, `modules/widget`, headless FCM worker, exact-alarm reminders, Play internal track.
- **iOS:** APNs, WidgetKit, TestFlight.
- **E-ink:** confirm the e-ink device defers to on-device peers (fleet grace window).

## M4 — Feeds (≈ 2 weeks)
`modules/mirror` (NotificationListener) with inline on-device triage on AICore phones; iCal polling; Gmail Apps Script + ingest.

## M5 — Desktop and extension (≈ 1.5 weeks)
- Chrome-installed PWA polish (desktop layout, notifications, keyboard capture).
- WXT extension (capture, badge, on-device parse).

**🎯 MVP.**

## M6 — Hardening and private beta (≈ 1.5 weeks + 2-week dogfood)
AI limits, budgets, backups, battery, and an on-device share metric in the dogfood report.

## After v1
Native macOS menu-bar ticker (Foundation Models), Google OAuth feeds, ESP32 desk ticker, voice capture.

## Risks

| Risk | Mitigation |
|---|---|
| `firebase-ai-ondevice` is beta; iOS Foundation Models support is a public preview | Thin transport modules isolate API churn; cloud fallback always available |
| Small on-device models are worse at triage | Per-task mode in Remote Config, eval gate, deterministic policy still governs delivery |
| On-device structured output differs per platform | One JSON Schema; validation and repair in TypeScript; S1–S3 spikes |
| Few devices have local models (AICore, Apple Intelligence, Chrome HW) | Fleet on-device-first leases; cloud fallback; deterministic offline parse |
| Headless JS + native AI in the background on Boox | S4/S5; server timeout fallback still pages |
| Tool-mandated names conflict with code rules (`expo-module.config.json`, Gradle/Xcode files) | Documented exceptions only; our own files follow the rules |

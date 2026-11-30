# InkPager — Product Brief (refined)

> Status: **Approved; revision 3 (React Native + Expo, on-device-first AI; ADR 0003)** · Supersedes `brief.concept.md` (kept for history)
> Last updated: 2026-11-30

## 1. One-liner

A calm, offline-first personal information manager (PIM) built around a pager. You see one 40-character line at a time, and the device only buzzes when something really matters.

## 1a. AI positioning (core concept)

On-device models are fast, private and free to run, but they aren't on every device. InkPager uses both.
Through the **Firebase AI Logic hybrid inference** SDKs, every prompt runs **on-device when a local model is available**
and **falls back to the cloud only when it isn't**:

| Platform | On-device model (via Firebase AI Logic) | Fallback |
|---|---|---|
| Web (Chrome, incl. desktop PWA and extension) | Gemini Nano (Chrome Prompt API) | Gemini in the cloud |
| Android | Gemini Nano via AICore (`firebase-ai-ondevice`) | Gemini in the cloud |
| iOS (and macOS later) | Apple Foundation Models (`SystemLanguageModel`) | Gemini via Firebase AI Logic (`GeminiLanguageModel` once on Xcode 27; ADR 0004) |
| Android e-ink (no AICore) | borrowed from the user's other on-device-capable devices | Gemini in the cloud |

Each page records where its inference ran (`on_device` / `cloud` / `deterministic`) and shows it on the WHY screen.

## 2. Problem

Phones interrupt you all the time. Calendar alerts, chat messages, email and task reminders all get the same buzz. E-ink pocket devices like the Boox Palma and Bigme HiBreak are calm by design, but the apps on them are ordinary Android apps. Those apps ghost, flicker and waste battery on e-ink, and they forward every notification without filtering.

## 3. Product principles

1. **Silent by default.** Only priority 4–5 items interrupt you. Everything else waits in *stored messages*, like an old pager.
2. **One line is enough.** Every item has a headline of at most 40 characters. If it needs more, you open it.
3. **Built for e-ink.** No animation, no grey, and pages instead of scrolling. An update redraws the smallest possible part of the screen.
4. **Works offline.** You can capture, view and acknowledge without a network. AI cleans items up later.
5. **Explainable triage.** Every page shows why it paged. Your corrections tune future triage.
6. **On-device first, through one gateway.** Every model call goes through **Firebase AI Logic** hybrid inference, from day 0. It runs on-device when a local model exists and in the cloud only when none does.
7. **Your data, kept short.** External content (mail, notifications) is trimmed to what triage needs and expires automatically.

## 4. Audience (v1)

A **personal tool / private beta**: the owner plus a handful of testers. There are no store listings and no billing.

Primary persona: a knowledge worker who carries an e-ink device as their "pager", leaves the main phone in a drawer, and spends the day at a laptop.

## 5. Surfaces

| Surface | Runtime | Role(s) | v1 |
|---|---|---|---|
| **Pocket pager** | Android e-ink device (Boox/Bigme), React Native app | `pocket`: buzzes, reads, acknowledges, captures; AI worker | ✅ |
| **Mirror companion** | The same Android app on the user's main Android phone | `mirror`: forwards that phone's notifications; AI worker | ✅ |
| **Desktop ticker** | Chrome-installed PWA (Gemini Nano on-device) + extension badge; native macOS menu bar later | `ticker`: 40-character readout in the menu bar or tray, global capture hotkey; AI worker | ✅ |
| **Browser extension** | Chrome MV3, thin TypeScript app | `capture`: highlight-to-capture, badge; on-device AI (Gemini Nano) | ✅ |
| **Web app** | React Native Web (Expo), Chrome for on-device AI | Full management: agenda, tasks, contacts, rules, feeds, triage log | ✅ |
| **iOS app** | React Native (Expo) with Apple Foundation Models | `pocket` receiver: pages, reminders, capture, widget (no mirror, no custom vibration) | ✅ |
| Physical desk ticker (ESP32 e-paper) | — | — | post-v1 |

## 6. Feeds: what can page you

| Feed | v1 mechanism (lowest-friction for a personal tool) | Upgrade path |
|---|---|---|
| InkPager's own PIM (captures → events, tasks, reminders, notes) | Native | — |
| Google Calendar (read-only) | Polls the calendar's *secret iCal address* | Calendar API with OAuth |
| Android notification mirror (SMS, WhatsApp, Slack, …) | `NotificationListenerService` in the companion app, filtered by a per-app allowlist | — |
| Email (Gmail) | A Google Apps Script in the user's own account posts headers and a snippet to InkPager | Gmail API `watch` → Pub/Sub |

## 7. Core concepts

- **Entry**: a PIM item. One of `event`, `task`, `reminder` or `note`. Can be recurring and may link to contacts.
- **Signal**: something that arrives from outside (a mirrored notification, an email, a calendar change). Short-lived (TTL).
- **Page**: the pager message delivered to you. It has a `headline` (≤ 40 chars), `priority` 1–5, a `reason`, a source and a state (`new → delivered → acked | snoozed | expired`).
- **Device role**: decides what each device does with a page (buzz, show, ignore) and whether it acts as an AI worker.
- **Priority ladder**

  | P | Meaning | Pocket behaviour |
  |---|---|---|
  | 5 | Needs you now | Pager buzz, repeats until acked, breaks quiet hours, full refresh |
  | 4 | Needs you soon | Pager buzz once (not during quiet hours) |
  | 3 | Worth knowing | Silent; appears on the ticker line and in stored messages |
  | 2 | Later | Silent; added to the next digest |
  | 1 | Noise | Logged only |

## 8. Key user stories (v1)

**Capture**
- C1. On any surface I type "Remind me to call Alex Tue 2pm about the invoice". It shows up instantly, even offline, thanks to a deterministic parse. Firebase AI Logic tidies the title, headline and priority within seconds once I'm online.
- C2. In Chrome I highlight text, press a hotkey, and it becomes a task or event. Parsing runs on-device when Gemini Nano is available.
- C3. On the desktop a global hotkey opens a one-line capture bar.

**Pager**
- P1. The pocket home screen shows today's agenda and a single ticker line. Hardware or volume keys page through stored messages.
- P2. P4 and P5 items trigger distinct vibration patterns. Everything else is silent.
- P3. Acknowledging a page on any device clears it everywhere. I can snooze for 15 minutes, 1 hour or until tomorrow.
- P4. "WHY?" shows the triage reason. I can mark a page as "shouldn't have paged" or "should have paged", and that feedback tunes future triage.
- P5. A daily digest (at configurable times) collects P2 items.

**Feeds and rules**
- R1. I set VIP contacts and senders, keywords, quiet hours, digest times and the mirror's app allowlist.
- R2. Meetings that move or get cancelled within the next 24 hours become signals and are triaged.
- R3. Bursts are collapsed. "5 msgs from Dana" is one page, not five buzzes.

**Desktop and browser**
- D1. The menu bar shows the top unacked headline. Clicking it opens a mini pager.
- D2. The extension badge shows the count of unacked P4+ pages.

## 9. Non-goals (v1)

Linux desktop · sharing or collaboration · editing Google Calendar · replying to messages or email · voice capture · physical desk ticker · public store distribution · billing · non-Gmail email.

## 10. Success criteria (dogfooding, 2 weeks)

- Pocket buzzes: median ≤ 3 per day (tunable), with **zero missed P5** (self-reported).
- Capture → visible: < 300 ms offline. AI-enriched: < 10 s online (p90).
- Signal → page on pocket: < 15 s p90 when online.
- Pocket device: no full-screen redraw except for P5 or user navigation. Battery life is at least 80 % of the device's idle baseline.
- Triage evaluation set: ≥ 90 % of priorities within ±1 of the label, and 100 % schema-valid output with headlines ≤ 40 chars.

## 11. Constraints and assumptions

- **Firebase is the platform**, on the Blaze plan: Auth, Firestore, Cloud Functions, FCM, Hosting, Remote Config, App Check and **Firebase AI Logic**.
- **Firebase AI Logic is the only path to an LLM, from day 0.** No Genkit, Vertex SDK or direct Gemini calls from servers. Cloud Functions do no inference.
- The Firebase AI Logic backend is the **Vertex AI Gemini API**, not the Gemini Developer API free tier, because personal mail and messages must not be used for model training.
- Model names live in Remote Config and are never hard-coded.
- The pocket device runs Android with Google Play services (Boox Palma or Palma 2, Bigme HiBreak). The main phone is Android, which the mirror requires.
- Android builds are distributed through a **Play internal testing track** so that App Check / Play Integrity works and updates are simple.

## 12. What changed from the concept, and why

| Concept said | Refined | Why |
|---|---|---|
| "InkPage", Flutter *or* React Native, then React + Capacitor + Tauri | **InkPager**: **React Native + Expo** for iOS, Android and Web; thin Kotlin/Swift modules for on-device AI; a TypeScript Chrome extension (rev. 3, ADR 0003) | On-device AI through Firebase AI Logic is only reachable natively or in Chrome JavaScript. TypeScript keeps one domain codebase |
| On-device AI on Android e-ink via AICore | **Cloud Gemini via Firebase AI Logic on e-ink.** On-device only in Chrome or the extension (Gemini Nano), plus Android hybrid mode on devices that support it | Gemini Nano / AICore runs only on a small set of recent flagship chips, not on e-ink devices. A Capacitor WebView doesn't expose Chrome's built-in AI |
| On-device via AICore on e-ink | **On-device on Android (AICore), iOS (Foundation Models) and Chrome (Nano).** E-ink borrows on-device inference from the user's other devices before going to the cloud | E-ink chips lack AICore (ADR 0003) |
| SQLite, Dexie, chrome.storage *and* PowerSync | **Firestore with persistent offline cache** as the only store and sync engine | Four stores means four sync bugs. PowerSync needs a Postgres backend, which doesn't fit Firebase |
| "No middle-tier server" | **No AI server**: all inference stays on clients through Firebase AI Logic. A **thin Cloud Functions layer** handles ingestion, scheduling, policy and FCM push | Email, calendar polling and push can't run on clients. AI stays on the client as the concept intended |
| Who runs triage was unspecified | **Leased triage workers**: any online client with an AI-worker role claims pending items and runs Firebase AI Logic. The pocket device wakes for this through FCM | The incoming feeds are server-side, so some client has to own the inference |
| App controls partial refresh | **Design for minimal dirty regions**, plus an optional Onyx EPD plugin for forced full refresh | A WebView can't choose e-ink waveforms. The device's controller refreshes dirty regions |
| Lock-screen widget, Haptics vibration | **Home-screen widget plus an ongoing notification.** Vibration patterns come from **native notification channels** driven by a native FCM handler | E-ink Android builds have no lock-screen widgets. Haptics only works while the app is in the foreground |
| `gemini-2.5-flash` hard-coded | Model in **Remote Config** | Models change. Switching should be a config change |

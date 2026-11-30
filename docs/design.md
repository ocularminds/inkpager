# InkPager — Technical Design

> Status: **Revision 3 (React Native + Expo, on-device-first AI)**, 2026-11-30 · Companion to `docs/brief.md`, `docs/plan.md` and `docs/adr/` (0001 SDK findings, 0003 stack).

## 1. Architecture at a glance

```
 FEEDS                         FIREBASE (no inference)                     CLIENTS: Firebase AI Logic hybrid, ON-DEVICE FIRST
 ─────                         ───────────────────────                     ─────────────────────────────────────────────────
 Mirror phone (Android) ──Firestore──▶ users/{uid}/signals ◀──────────┐   Android (Expo)  firebase-ai-ondevice → Gemini Nano (AICore)
 Gmail Apps Script ──HTTPS──▶ fn ingest ──────▶        │             │   iOS (Expo)      Foundation Models → SystemLanguageModel
 Google Cal iCal ◀──poll── fn pollCalendars ───▶       │             ├── Web / PWA (Chrome) + extension: firebase/ai → Gemini Nano
                                                       ▼             │   …each falls back to Gemini in the cloud only when no local model
                                          fn onSignalWrite           │
                                          prefilter → wait AI → page │   E-ink Android (no AICore): defers to the fleet's on-device
                                          FCM "work" → on-device     │   workers; cloud only when none is available
                                          workers first ─────────────┘
                                          policy (TypeScript) ──▶ users/{uid}/pages ──FCM "page"──▶ Android/iOS (vibrate · notify · widget)
                                          fn sweep: AI timeout fallback, due/snoozed delivery, digests
 Captures from any surface ──▶ users/{uid}/entries (ai.state=pending) ──▶ same lease protocol
```

**The core split**

- **Clients own inference, on-device first.** Every LLM call goes through Firebase AI Logic hybrid inference: on-device when a local model exists, cloud Gemini (Agent Platform backend) otherwise.
- **The fleet is on-device first too.** The lease protocol lets on-device-capable devices claim work before cloud-only devices (§5.3).
- **Cloud Functions own determinism** (TypeScript): ingestion, prefilter, policy, scheduling, timeouts and FCM fan-out. No inference.
- **Firestore owns state and sync.** Native persistence on mobile, IndexedDB cache on web.

## 2. Key decisions (ADR-lite)

| # | Decision | Rationale |
|---|---|---|
| D1 | **React Native + Expo** (New Architecture, Expo Router) for iOS, Android and Web (react-native-web). **Thin Expo native modules** (Kotlin/Swift) for on-device AI and OS integration. A **TypeScript MV3 extension**. Desktop = Chrome-installed PWA (+ native macOS menu bar later) | On-device Firebase AI Logic is reachable only from native Kotlin, native Swift or Chrome JavaScript (ADR 0003). TypeScript gives one domain codebase shared with Functions and the extension |
| D2 | **Firestore offline cache** is the only store: `@react-native-firebase/firestore` on mobile, web SDK on web/extension, both behind repository **ports** in `packages/core` | One sync system with swappable adapters |
| D3 | **Firebase AI Logic hybrid inference, on-device first, from day 0.** Agent Platform cloud backend | Product core concept |
| D4 | **Capability-aware leased workers** plus a deterministic **timeout fallback** in Functions | One inference per item, on-device preferred across the fleet, and a P5 is never lost |
| D5 | **Prompts, schemas and validation live only in TypeScript** (`contracts/ai`, `packages/core/ai`). Native AI modules are dumb transports: `generate({system, prompt, schema, mode, model}) → {text, source}` | No prompt duplication in Kotlin or Swift |
| D6 | **Time-based pages are scheduled locally** (`expo-notifications` / native exact alarms). **Event-based pages are pushed** over FCM | Reminders fire offline |
| D7 | Native code only in Expo modules under `modules/<capability>/`: `ai`, `mirror` (NotificationListener), `pager` (vibration channels), `widget`, `eink` (Onyx EPD, volume keys) | Single responsibility per module |
| D8 | **Email/password auth** for the beta | Identical everywhere |
| D9 | Low-friction feeds: iCal secret URL, Apps Script, own NotificationListener | No OAuth verification |
| D10 | Model names, modes, spec versions and the on-device grace window in **Remote Config** | Tune without shipping a build |
| D11 | **Code rules**: no hyphenated names, nested directories instead of compound names, single-word files, ≤ 500 lines per class, single responsibility. Tool-mandated names are the only exceptions | Owner's standard |

## 3. Repository layout

```
inkpager/
├─ apps/
│  ├─ pager/           Expo app: iOS, Android, Web (Expo Router; app/ routes are screens)
│  └─ extension/       TypeScript MV3 (WXT): capture, badge, on-device parse
├─ modules/            Expo native modules (Kotlin + Swift + web), one capability each
│  ├─ ai/              Firebase AI Logic hybrid transport: Android firebase-ai-ondevice,
│  │                   iOS Foundation Models + GeminiLanguageModel, web firebase/ai
│  ├─ pager/           vibration-pattern notification channels (Android), sounds (iOS)
│  ├─ mirror/          Android NotificationListenerService
│  ├─ widget/          home-screen widget / WidgetKit snapshot
│  └─ eink/            Onyx EPD refresh + hardware keys
├─ packages/
│  ├─ core/            TypeScript domain: models, parser, policy, lease, AI specs/validation, ports
│  └─ ink/             design system (React Native components, render on web too)
├─ contracts/          ai/ (prompt + JSON Schema specs), vectors/ (golden test cases)
├─ functions/          Cloud Functions (TypeScript)
├─ firebase/           rules · indexes · Remote Config · rules tests
├─ integrations/gmail/script/
├─ evals/              labelled cases + runner (web hybrid in headless Chrome; device runs via the app)
└─ docs/
```
## 4. Data model (Firestore)

Everything lives under `users/{uid}/…`. Every document has `createdAt`, `updatedAt`, `deletedAt?` (soft delete so deletions sync) and `rev`.

```ts
Entry {            // users/{uid}/entries/{id}
  kind: 'event'|'task'|'reminder'|'note'
  title: string; body?: string; raw?: string          // raw = original capture text
  start?: Timestamp; end?: Timestamp; allDay?: boolean; tz: string
  due?: Timestamp; rrule?: string; remindAt?: Timestamp[]
  status: 'open'|'done'|'cancelled'
  contactIds: string[]
  source: { kind: 'capture'|'gcal'; device?: string; externalId?: string; readOnly?: boolean }
  userEdited: string[]                                 // field mask; AI never overwrites these
  ai: AiState & { headline?: string; priority?: 1|2|3|4|5 }
}

Signal {           // users/{uid}/signals/{id}   TTL: 7 days
  source: 'mirror'|'email'|'gcal_change'|'capture'
  app?: string; sender?: string; threadKey?: string     // threadKey drives dedupe/collapse
  title: string; text: string                           // trimmed (≤ 500 chars)
  receivedAt: Timestamp
  prefilter: { verdict: 'pass'|'muted'|'duplicate'|'collapsed'; ruleId?: string }
  ai: AiState & { result?: TriageResult }
}

Page {             // users/{uid}/pages/{id}   TTL: 30 days
  headline: string /* ≤40 */; priority: 1..5; reason: string
  sourceRef: { coll: 'signals'|'entries'; id: string }
  state: 'new'|'delivered'|'acked'|'snoozed'|'expired'
  deliverAt: Timestamp; snoozeUntil?: Timestamp
  ackedBy?: deviceId; ackedAt?: Timestamp
  triage: { by: 'ai'|'fallback'|'rule'; model?: string; mode?: 'cloud'|'on_device'; specVersion: string }
  feedback?: 'should_not_page'|'should_page'|'ok'
}

Device   { role: ('pocket'|'mirror'|'ticker'|'capture')[]; platform; fcmToken?; aiWorker: boolean;
           capabilities: { onDeviceAi; eink; background }; buzzAt: 1..5|null; lastSeen }
Contact  { name; aliases[]; vip: boolean; handles: { email[]; phone[]; app: Record<string,string[]> } }
Settings { tz; quietHours; digestTimes[]; cooldown: { maxBuzzPerHour }; defaults per source }
Rule     { match: { source?; app?; sender?; keyword?; contactVip? }; action: 'mute'|'min'|'max'|'set'; priority? }
Feed     { kind: 'gcal_ical'|'gmail_script'; label; tokenHash?; lastRunAt; status }
private/ { icalUrls }      // client may write, never read; Functions read
feedTokens/{sha256}  → { uid, feedId }   (top-level; Functions only)
```

```ts
AiState {
  state: 'pending'|'leased'|'done'|'failed'|'skipped'
  task: 'parseCapture'|'triageSignal'
  leaseOwner?: deviceId; leaseUntil?: Timestamp; attempts: number
  model?: string; mode?: 'cloud'|'on_device'|'deterministic'; specVersion?: string; doneAt?: Timestamp
}
```

**Conflict rules:** Firestore's per-field last-write-wins, applied through `update()` with field paths (never whole-document `set` on edits). AI writes only to `ai.*` and to fields not listed in `userEdited`.

## 5. AI design (Firebase AI Logic)

### 5.1 Tasks

| Task | Input | Output (JSON schema enforced) | Preferred mode |
|---|---|---|---|
| `parseCapture` | raw text, now, tz, top contacts | `{kind, title, start?, end?, allDay?, due?, rrule?, contactNames[], headline, priority}` | `PREFER_ON_DEVICE` everywhere |
| `triageSignal` | signal text, sender/app, VIP flag, today's agenda summary, active rules summary, recent feedback few-shots | `{headline, priority, category, reason, actionable, collapseKey?}` | `PREFER_ON_DEVICE` everywhere (eval gate: if on-device quality misses the threshold, raise it via Remote Config) |

Digests are assembled deterministically from existing headlines. That keeps Functions free of inference.

### 5.2 Engines (one TypeScript orchestrator, three native transports)

```
AiEngine.run(spec, vars)                         packages/core (TypeScript): render prompt, validate, normalise, retry
  └─ transport.generate({system, prompt, schema, mode, model}) → {text, source: on_device | cloud}
       ├─ Android  modules/ai (Kotlin): firebase-ai + firebase-ai-ondevice, InferenceMode PREFER_ON_DEVICE
       ├─ iOS      modules/ai (Swift):  SystemLanguageModel.default if available, else Firebase GeminiLanguageModel;
       │                                JSON Schema → DynamicGenerationSchema (guided generation)
       └─ Web      firebase/ai hybrid: system prompt via initialPrompts, schema via responseConstraint (ADR 0001)
DeterministicEngine: parser + fallbackTriage (offline with no local model, or failure)
```

- Every result is validated and normalised (headline ≤ 40, priority 1–5), and invalid output is retried once.
- On-device context windows are small, so prompts keep the agenda, rules and feedback sections compact (they are truncated in `apply.ts`).

### 5.3 Lease protocol (exactly-once-ish inference)

1. An item is created with `ai.state = 'pending'`. Captures created offline stay pending in the Firestore write queue.
2. A worker (any online device with `aiWorker: true`) claims the item **subject to `mayClaim`**. On-device-capable workers may claim at once. Cloud-only workers wait `onDeviceGraceMs` (default 15 s) after creation if an on-device-capable worker was seen in the last 10 minutes. It then claims in a **transaction**: `pending`, or `leased` with an expired `leaseUntil`, becomes `leased` with `owner = me` and `leaseUntil = now + 30s`. Transactions need a network connection, so offline devices never claim work.
3. The worker runs the AI call and writes `ai.state = 'done'` plus the result. On error it increments `attempts`, and after 3 attempts the state becomes `failed`.
4. Wake-up paths:
   - **Foreground clients** (the app on any platform while open) run a worker loop subscribed to pending items.
   - **Background**: `onSignalWrite` sends a high-priority FCM `work` message to **on-device-capable workers first**, or to all AI workers if none exist. On Android, a React Native Firebase headless task runs the same TypeScript worker and calls `modules/ai`.
   - **Mirror**: the phone creates the signal already leased to itself and triages inline, because it is awake and online.
5. **Timeout**: the one-minute `sweep` finds items still pending 60 s after creation. If triage isn't `done`, Functions run `policy.fallbackTriage()` (source defaults, VIP rules, keyword rules, truncated title) and mark the page `triage.by = 'fallback'`.

### 5.4 Security and cost for AI

- **App Check is enforced for AI Logic** from milestone M7. Providers:
  - Android: Play Integrity (needs the Play internal track).
  - iOS and macOS: App Attest / DeviceCheck. Web: reCAPTCHA Enterprise.
  - Windows desktop and the extension: a **custom provider** backed by a callable Function that mints App Check tokens for authenticated, registered devices.
- Firebase AI Logic **per-user rate limits** are enabled, with GCP budget alerts.
- Prefiltering (mutes, dedupe, burst collapse) runs *before* AI, so muted or duplicate items cost nothing.
- Privacy: only trimmed text is sent, signals expire after 7 days, the mirror uses an app allowlist, and email uses headers plus a snippet only.

## 6. Paging pipeline

```
signal ─▶ prefilter (rules: mute/allowlist · dedupe by threadKey 10 min · burst collapse) 
       ─▶ AI triage (lease) ─▶ policy:
            final = clamp(ai.priority by rules: VIP→min 4, mute→1, set/min/max)
            quiet hours: P4→P3 (stored), P5 passes
            cooldown: > maxBuzzPerHour → downgrade P4→P3, bundle into "+N more"
            deliverAt = now | snoozeUntil | nextDigest (P2)
       ─▶ page doc ─▶ FCM "page" to devices where page.priority ≥ device.buzzAt
       ─▶ ack/snooze on any device ─▶ FCM "ack" (collapse_key=pageId) cancels notification everywhere
```

**Time-based pages** come from reminders and event lead times (default 10 minutes):
- **Pocket**: `ReminderScheduler` keeps exact alarms for the next 48 hours and re-arms them whenever an entry changes. The alarm posts a notification on the right channel. When the app next comes online, it creates the page record with `idempotencyKey = entryId+fireAt`.
- **Web/desktop PWA**: in-tab timers while open.
- **Extension**: none by default, to avoid triple alerts.

**Calendar changes**: `pollCalendars` diffs the expanded instances for the next 24 hours. Added, moved or cancelled meetings become `gcal_change` signals.

## 7. Feeds

| Feed | Implementation |
|---|---|
| Google Calendar | Scheduled Function every 10 min per feed. Fetches the secret iCal URL from `private/`, parses with `ical.js`, expands recurrences for the next 60 days, and upserts `entries` (`source.kind = 'gcal'`, `readOnly`, stable id = UID + RECURRENCE-ID). Changes to instances within the next 24 hours emit signals. |
| Email | `integrations/gmail-apps-script`: a 1-minute time trigger searches `is:unread newer_than:1d -category:{promotions social}` without the label `inkpager/seen`. For each match it POSTs `{from, subject, snippet, threadId, labels, date}` to `ingest` with a bearer feed token, then applies the label. |
| Android mirror | `MirrorListenerService` (Kotlin `NotificationListenerService`). Filters against the allowlist synced to SharedPreferences, skips ongoing, group-summary and own-app notifications, builds `threadKey = app + conversation`, and writes the signal through native Firestore (offline-persistent) before running inline triage. |
| Captures | Any surface writes an `Entry` with `ai.state = pending` after a deterministic parse. |

## 8. UX and the "Ink" design system

### 8.1 Rules (`packages/ink`, React Native)
- **Palette**: black and white only in the `ink` theme. Emphasis uses inverse video, bold and 1–2 px borders. No elevation, shadows or ripples (`android_ripple` off, Pressable feedback by inversion).
- **Motion**: none. Expo Router/react-navigation `animation: 'none'`, no `Animated`/LayoutAnimation, no `ActivityIndicator`. Status is static text (`SYNC`, `AI…`, `OFFLINE`, `NANO`/`CLOUD`).
- **Type and grid**: a bundled OFL monospace font, 40-column character grid on the pocket device.
- **Pages, not scroll**: a `PagedList` component with ◀ ▶ buttons and hardware keys (`modules/eink`).
- **Refresh discipline**: fixed-height regions. The ticker subscribes to its own store slice, so agenda components never re-render because of it. Minute-resolution clock. On Boox, a full refresh only for P5 or navigation.
- **Themes**: `ink`, `lcd` and `inverse`. Touch targets are at least 48 dp.

### 8.2 Pocket: Pager screen (home)

```
┌────────────────────────────────────────┐
│INKPAGER          TUE 02 DEC 09:41  ▮▮▮ │  status line (minute res.)
├────────────────────────────────────────┤
│10:00-10:15  Standup                    │
│14:00        Call Alex re invoice     4 │  agenda block — static,
│16:30-17:00  1:1 Dana                   │  repaints only on change
│                                        │
│TASKS 3 due · 1 overdue                 │
│ ▢ Send Q4 deck to Priya                │
│ ▢ Renew passport                       │
├────────────────────────────────────────┤
│▶5 Prod down — Dana needs you on call   │  ticker: 1 line, 40 ch
│[ACK] [SNOOZE] [WHY] [OPEN]      1/4 ◀▶ │  only region that updates
└────────────────────────────────────────┘
```

Other pocket screens:
- **Stored messages**: 8 per page, highest priority first.
- **Page detail**: headline, source, reason and actions, including "shouldn't have paged" and "should have paged".
- **Agenda**: day and 3-day views.
- **Tasks**.
- **Capture**: one input plus a live parsed-preview line.
- **Settings**: role, buzz threshold, quiet hours.

### 8.3 Desktop, extension and web
- **Web/desktop**: the Expo web build, installed as a Chrome PWA, is both the management UI and the desktop pager. It gets **Gemini Nano on-device** on Windows, macOS, Linux and ChromeOS. A native macOS menu-bar ticker (Swift, Foundation Models) is post-v1.
- **Extension (TypeScript)**: capture-only. Context-menu and hotkey capture, a badge showing unacked P4+ pages (the toolbar "ticker"), and on-device parsing through `firebase/ai` hybrid in an offscreen document.

### 8.4 Pager feel
- Vibration patterns are defined on Android notification channels: `pager.p5` repeats a long-long-long pattern up to 3 times until acked, `pager.p4` is short-short, and `pager.silent` doesn't vibrate. An optional retro beep sound per channel.
- Uses pager vocabulary throughout: `ACK`, `STORED`, `PAGE`, `NO NEW MSGS`.

## 9. Platform services

Each capability is an Expo module (`modules/<capability>`) with a small TypeScript interface. Screens depend on interfaces from `packages/core` ports, never on native APIs directly.

| Capability | Android | iOS | Web |
|---|---|---|---|
| `ai` | firebase-ai-ondevice (Gemini Nano/AICore) → cloud | Foundation Models → GeminiLanguageModel | firebase/ai hybrid (Chrome Nano) → cloud |
| `pager` (notify/buzz) | notification channels with vibration patterns | sounds per priority | Notification + vibrate |
| `widget` | home-screen widget + ongoing notification | WidgetKit | tab title / extension badge |
| `mirror` | NotificationListenerService | unsupported (OS) | — |
| `eink` | Onyx EPD + hardware keys | — | — |
| push | `@react-native-firebase/messaging` + headless task | RNFB messaging (APNs) | — |

## 10. Security and privacy
- Firestore rules: `request.auth.uid == uid` for everything under `users/{uid}`. `private/` is write-only for clients. `feedTokens` is Functions-only. Rules are unit-tested against the emulator.
- Feed tokens are random 256-bit values, stored hashed and revocable in the PWA.
- TTL policies cover `signals` (7 days) and `pages` (30 days). Raw email bodies are never stored.
- App Check, AI Logic per-user limits and budget alerts (see §5.4).
- Backups: scheduled Firestore export, plus point-in-time recovery (PITR) enabled.

## 11. Testing and evaluation
- **Unit tests (Vitest)**: `packages/core` covers domain and shared vectors (88 tests). Functions pipeline (10). Ink components with `@testing-library/react-native`, including a ticker-isolation test.
- **Emulator integration**: Functions + lease worker end to end (4) and rules (6). Add capability-aware claiming cases.
- **Native modules**: Kotlin/Swift unit tests for schema conversion and fallback selection. On-device runs need real hardware (a Pixel/Galaxy with AICore, an Apple Intelligence iPhone, Chrome with Nano).
- **AI evals**: about 150 labelled cases. The runner reports the **on-device vs cloud** split, schema validity, headline length, priority accuracy and date extraction, per platform.
- **E2E**: Maestro flows on Android/iOS, Playwright on web, against the emulators. A manual Boox checklist.

## 12. Observability and cost
- Functions use structured logs. Each page stores its `triage` metadata, which the PWA triage log displays.
- Crashlytics on Android. Client errors from the web surfaces are written to a capped `users/{uid}/diagnostics` collection during the beta.
- Expected AI volume: roughly 100–300 triage calls per day per user after prefiltering, using a Flash-class model with short prompts. That's on the order of cents per day. Budget alerts are set at $10 and $25 per month.

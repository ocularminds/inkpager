# Devpost submission: #BuildHybridAI 2026

Paste each section into the matching Devpost field.

**Project name:** InkPager

**Tagline (elevator pitch):** A calm pager for your life. One 40-character line, buzzes only when it matters, and triaged on your own devices first through Firebase AI Logic hybrid inference.

**Platforms:** Web (Chrome) including Chrome extension · iOS · Android

**Repository:** https://github.com/ocularminds/inkpager (Apache 2.0)

**Try it:** https://decionis-inkpager.web.app

**Built with:** firebase-ai-logic, gemini-nano, apple-foundation-models, gemini, firebase-auth, cloud-firestore, cloud-functions, firebase-cloud-messaging, remote-config, app-check, firebase-hosting, react-native, expo, typescript, kotlin, swift, chrome-extension, wxt

---

## Inspiration

Phones interrupt us all day, and every calendar alert, chat message and email gets the same buzz. E-ink pocket devices like
the Boox Palma are calm by design, but the apps on them forward every notification unfiltered. We wanted the old pager back:
one line, and a buzz only when something truly needs you.

Deciding *what* needs you takes judgment, and judgment means an LLM reading your messages, mail and calendar. That's
exactly the data you don't want to send to a server. Hybrid inference fixes that: triage runs on the devices you already
own, and the cloud is only a fallback, kept to the content you created yourself.

## What it does

- **Pager:** the home screen is today's agenda and a single ticker line of 40 characters or fewer. Only priority 4 and 5
  pages buzz; P5 repeats until acknowledged and breaks quiet hours. P3 shows silently, P2 goes to a daily digest and P1 is
  logged. Acknowledging a page on any device clears it everywhere.
- **Capture anywhere:** type "remind me to call Alex Tue 2pm about the invoice" on your phone, the web app, the desktop
  PWA hotkey or a highlighted selection in the Chrome extension. It appears instantly, even offline, through a deterministic
  parser. AI then tidies the title, the headline and the priority.
- **Feeds:** mirrored Android notifications (per-app allowlist), Gmail through an Apps Script in your own account, and
  Google Calendar over iCal. Meetings that move or get cancelled in the next 24 hours become signals. Bursts collapse, so
  "5 msgs from Dana" is one page.
- **Explainable triage:** the WHY screen shows the reason and **where the inference ran: on-device, cloud or
  deterministic**. You can mark a page "shouldn't have paged" or "should have paged", and that feedback becomes few-shot
  examples for future triage.
- **Surfaces:** Android (including e-ink, with hardware page keys and full-refresh flashes), iOS (TestFlight build with a
  WidgetKit widget), installable desktop PWA, a Chrome extension side panel with a badge, and home-screen widgets.
- **Your data:** contacts and VIPs, rules, quiet hours, a triage log, one-tap export and account deletion.

## How we built it

**Firebase AI Logic is the only path to a model, from day 0, and it is on-device first on every platform:**

| Platform | On-device | Cloud fallback |
|---|---|---|
| Web, desktop PWA, Chrome extension | Gemini Nano through `firebase/ai` `InferenceMode.PREFER_ON_DEVICE` with `responseConstraint` (JSON Schema) and `initialPrompts` | Gemini (`gemini-3.5-flash-lite`) |
| Android | Gemini Nano via AICore through `firebase-ai` + `firebase-ai-ondevice`, structured output with `@Generable` classes (Kotlin Expo module) | Gemini |
| iOS | Apple Foundation Models `SystemLanguageModel`, with the JSON Schema converted to `DynamicGenerationSchema` (Swift Expo module) | Gemini via `FirebaseAILogic` |

- **One prompt contract, three runtimes.** Each task (`parseCapture.v3`, `triageSignal.v3`) is a versioned spec with a
  prompt and a JSON Schema in `contracts/ai`. The native modules stay small (`generate({system, prompt, schema}) →
  {text, source}`). Validation, repair and merging happen once, in a shared TypeScript core. Prompts are grounded with the
  local time and a 14-day calendar so "Tue 2pm" resolves correctly on a 3-billion-parameter model.
- **Fleet-wide on-device first.** The interesting part is that the device receiving a signal often has no local model
  (an e-ink reader, or an old phone). Signals go into Firestore, and any of *your* online devices can lease them.
  On-device-capable workers claim immediately. Cloud-only workers wait a 15 s grace window (Remote Config) unless no
  on-device device has been seen recently. So the e-ink pager **borrows Gemini Nano from your Chrome laptop or Apple
  Intelligence iPhone** before anything touches the cloud.
- **Privacy rule in code** (`packages/core/src/ai/privacy.ts`): cloud fallback is allowed only for the user's own
  captures. Mirrored notifications, email and calendar content are triaged on-device or deterministically.
- **No AI on the server.** Cloud Functions run a deterministic signal state machine: quiet hours, VIPs, burst collapsing,
  digests, FCM delivery with native vibration channels, and a 60 s fallback so a P5 still pages if no AI worker answers.
- **Firebase across the stack:** Auth, Firestore with an offline cache as the only store and sync engine, Functions, FCM,
  Remote Config (model names, grace windows, the triage mode for each task), Hosting, and App Check (reCAPTCHA Enterprise
  on web, App Attest on iOS, Play Integrity on Android, and a custom provider minted by a Function for the Chrome
  extension).
- **Stack:** React Native 0.88 + Expo SDK 58 (one UI for iOS, Android and web), an e-ink design system with no motion, no
  grey and paged lists, WXT for the MV3 extension, and pnpm + Turborepo.
- **Quality:** 111 core unit tests, Functions unit and emulator tests, Firestore rules tests, Playwright end-to-end tests
  for the web app and the real extension against the emulators, and a production end-to-end test that produced a
  Gemini-triaged P5 page. A 50-case eval set meets our thresholds: 100 % of triage priorities within ±1 and 100 %
  schema-valid captures with headlines of 40 characters or fewer.

## Challenges we ran into

- **Native on-device APIs.** Cross-platform Firebase plugins for React Native and Flutter are cloud-only, so on-device
  inference is reachable only from Kotlin, Swift or Chrome JavaScript. That ruled out Flutter and shaped the
  architecture: thin native modules with one TypeScript brain.
- **Structured output differs per runtime.** Chrome uses `responseConstraint`, Android needs KSP `@Generable` classes, and
  iOS needs a `DynamicGenerationSchema` built at runtime from JSON Schema. The on-device web path also ignores
  `systemInstruction`, so instructions move into `initialPrompts`.
- **Small-model date reasoning.** "Tue 2pm" was mis-resolved until we grounded every prompt with the local ISO time and
  an explicit 14-day calendar.
- **Hardware reality.** E-ink chips have no AICore, which led to the fleet lease design. Chrome's Prompt API can hang when
  it's disabled, so the availability check is time-bounded and never blocks startup.
- **iOS linking.** FirebaseAILogic is shipped only through Swift Package Manager, alongside CocoaPods-based React Native
  Firebase and dynamic frameworks, which needed a custom podspec linkage hook.

## Accomplishments that we're proud of

- One prompt contract drives three very different on-device runtimes (Chrome Prompt API, AICore, Foundation Models)
  through one SDK family, and the WHY screen shows where each page's inference ran.
- A device with **no** local model still gets on-device triage by borrowing it from your other devices.
- The product is calm: an e-ink-first design where AI decides *less* noise, not more.
- A live web app, a working Chrome extension, an iOS TestFlight build and green CI.

## What we learned

Hybrid inference is most valuable as **architecture**, not as a single API call. Once on-device is the default, you design
for capability: which device can run the model, what may leave the device, and what happens when nothing can answer. A
deterministic policy layer around a small on-device model turned out to be more reliable than a large model alone.

## What's next for InkPager

Verify the on-device paths on real hardware (we had no AICore Android phone, and our iPhone 14 Pro lacks Apple
Intelligence; the cloud fallback is verified in production), compile and ship the Android build to Play internal testing, run two weeks of dogfooding (a
median of 3 or fewer buzzes per day, zero missed P5), add a native macOS menu-bar ticker with Foundation Models, and add
voice capture.

---

## Built during the submission period

The whole project was built from scratch during the submission period: the brief, the design, the ADRs and all of the
code. Pre-existing work used is limited to open-source frameworks and libraries (Expo, React Native, Firebase SDKs, WXT,
zod, Playwright, Vitest). AI coding assistants (Claude Code for the backend and core, Codex for publishing) were used
under the author's direction.

## Testing instructions

1. Open https://decionis-inkpager.web.app in **desktop Chrome**. Sign up with any email and password; no verification is
   needed.
2. For on-device inference, enable on-device AI in `chrome://settings/ai` (Gemini Nano). Without it, the app falls back to
   cloud Gemini through Firebase AI Logic. That fallback is the hybrid behaviour we're demonstrating.
3. Choose **CAPTURE** and type `remind me to call Alex tomorrow 2pm about the invoice`. It appears instantly, and within
   seconds the AI-tidied title and headline replace it.
4. In **SETTINGS**, press **SEND TEST SIGNAL**. It becomes a page on the ticker line. Open it and choose **WHY** to see the
   reason and where the inference ran (`ON_DEVICE` / `CLOUD` / `DETERMINISTIC`), then **ACK**.
5. The Chrome extension is in `apps/extension`. Build it with `pnpm --filter @inkpager/extension build` and load
   `apps/extension/.output/chrome-mv3` unpacked. The side panel offers capture with a live preview, plus a right-click
   **Capture to InkPager** menu item.
6. iOS: TestFlight build (internal testing; invitation on request). Android: build from source with `apps/pager`
   (`expo run:android`).

The tester guide is in `docs/beta.md`, and the developer setup is in `README.md`.

## Video outline (3 minutes or less, YouTube, public)

| Time | Shot |
|---|---|
| 0:00–0:20 | The problem: a phone buzzing at everything, next to a calm e-ink pager showing one line |
| 0:20–0:50 | Capture in Chrome, shown instantly, then the AI-tidied version. WHY shows **ON_DEVICE** (Gemini Nano) |
| 0:50–1:20 | The same capture on iPhone (Apple Foundation Models) and in the extension's highlight-to-capture |
| 1:20–1:50 | A TEST signal or a moved meeting becomes a P5 page: buzz, ticker, WHY with reason and source, then ACK clears it everywhere |
| 1:50–2:20 | Turn off on-device AI: the same flow falls back to **CLOUD**. Go offline: **DETERMINISTIC**. Explain the fleet lease (e-ink borrows Nano) |
| 2:20–2:50 | Architecture slide: one spec, three on-device runtimes, a privacy rule, Functions without AI. Close with "one line, only when it matters" |

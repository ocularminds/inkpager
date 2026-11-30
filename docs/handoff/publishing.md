# Hand-off: publishing apps and extensions (assigned to Codex)

Owner: **Codex** · Assigned 2026-11-30 by the project owner · Backend and core remain with Claude Code.
Read `AGENTS.md` first. Report status by editing the checklist below; add questions under "Open questions".

## Current state (verified)
| Target | Status |
|---|---|
| Firebase project `decionis-inkpager` | Blaze; Firestore `(default)` nam5; Auth email/password; Functions (us-central1), rules, indexes, Remote Config deployed; Gemini prepaid |
| Registered Firebase apps | Web, Android `com.decionis.inkpager`, iOS `com.decionis.inkpager` |
| Web (Expo web / PWA) | **Live.** Firebase Hosting released version `d1772ae28a08c6ed` on 2026-11-30. Desktop Chrome installed it and opened the sign-in screen in a standalone window. [Open InkPager](https://decionis-inkpager.web.app) |
| iOS | `apps/pager` builds and launches on the simulator (Debug). **No signing, no device build, no App Store Connect record yet.** |
| Android | Not yet built. `modules/ai` Android code is uncompiled; needs AICore-capable test device for on-device path (owner has none). |
| Chrome extension | **Not built yet** (milestone M5, `apps/extension`). Publishing starts once it exists. |

Config files come from `pnpm --filter @inkpager/pager config` (writes gitignored `apps/pager/config/` and `.env.local`).

## Tasks
### 1. Web (Firebase Hosting)
- [x] Exported to `apps/pager/dist`. All 38 hosted files matched the export. Direct requests to `/agenda`, `/capture` and `/page/releasecheck` returned the app shell.
- [x] Deployed with `firebase deploy --only hosting`. A fresh Chrome profile signed in, recovered a saved capture, reopened its agenda offline and ran the capture AI spike. The test signal produced a cloud-triaged P5 page and the acknowledgement reached Firestore.
- [x] Chrome 158 accepted the manifest and both PNG icon sizes (192 and 512 px), installed InkPager and opened it in standalone mode. The signed-in web device registered the `ticker` and `capture` roles.
- [x] Used the default `decionis-inkpager.web.app` domain and verified it is on Firebase Auth's authorized-domain list.

To repeat the hosted smoke, run these commands from the repository root. Run cleanup after either a pass or a failure to remove the test account and its Firestore data. Concurrent runs can set `INKPAGER_E2E_OUT` to separate directories for both commands.

```sh
INKPAGER_HOSTED=1 pnpm exec playwright test -c playwright.prod.config.ts
node e2e/cleanup.mjs
```

### 2. iOS (TestFlight, private beta)
- [ ] Obtain the owner's Apple Developer Team ID; set signing (EAS credentials or Xcode automatic signing).
- [ ] App Store Connect app record for `com.decionis.inkpager`; privacy manifest; export compliance.
- [ ] Register App Group `group.com.decionis.inkpager` for `com.decionis.inkpager` and the widget extension `com.decionis.inkpager.widget` (needs its own provisioning); verify the iOS widget renders (ADR 0008).
- [ ] APNs key → upload to Firebase Cloud Messaging (push is implemented: ADR 0006; iOS background mode `remote-notification` is set in `app.json`).
- [ ] Time Sensitive Notifications capability (P5 pages use `interruption-level: time-sensitive`).
- [ ] **App Check: App Attest** capability + Firebase App Check registration (required before 2027-01-21, ADR 0005).
- [ ] Build with EAS Build (preferred: the dev machine is disk-constrained, ~12 GB needed locally) or Xcode archive;
      submit to TestFlight internal testing. Deployment target iOS 26 (Apple Foundation Models).
- [ ] Verify on device: AI spike screen shows `ON_DEVICE` on an Apple Intelligence iPhone.

### 3. Android (Play internal testing)
- [ ] Play Console app `com.decionis.inkpager`; upload key / Play App Signing.
- [ ] First release build (AAB) via EAS Build; internal testing track.
- [ ] **App Check: Play Integrity** registration (needs the Play-distributed build).
- [ ] Data safety form; **NotificationListener policy declaration** for `modules/mirror` (implemented, ADR 0006; first Android build must also verify the Kotlin compiles).
- [ ] Play policy declaration for **`USE_EXACT_ALARM`** (reminders fire via exact alarm-clock; calendar/reminder use case, ADR 0008).
- [ ] On a Boox/Bigme: verify volume keys page lists and the flash full-refresh clears ghosting (`modules/eink`, ADR 0008).
- [ ] Verify push channels (P5/P4 vibration patterns) and background wake on a real device.
- [ ] Note: the e-ink devices (Boox/Bigme) install via Play internal testing.

### 4. Chrome extension (`apps/extension` is built, ADR 0009)
- [ ] Register the extension as its own Firebase web app; build with `INKPAGER_EXT_APP_ID=<app id> pnpm --filter @inkpager/extension build`
      and add the id to `functions/.env` → `EXTENSION_APP_IDS`, then redeploy Functions (App Check custom provider).
- [ ] `pnpm --filter @inkpager/extension zip`; Chrome Web Store unlisted listing for testers.
- [ ] Privacy disclosures: selection text you capture; on-device Gemini Nano first, cloud fallback only for your own captures.
## App Check rollout (required before 2027-01-21, ADR 0007)
- [ ] Create a reCAPTCHA Enterprise key for the web domain(s); set `EXPO_PUBLIC_RECAPTCHA_SITE_KEY` for web builds.
- [ ] Register in Firebase App Check: web (reCAPTCHA Enterprise), iOS (App Attest + DeviceCheck), Android (Play Integrity, app SHA-256).
- [ ] Register debug tokens for dev builds/CI (`EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN`).
- [ ] After all clients ship with App Check: enforce for Firestore and Firebase AI Logic in the console, and set
      `ENFORCE_APP_CHECK=true` in `functions/.env` and redeploy Functions (or ask Claude Code).

## Guardrails
- Do not change AI routing, prompts (`contracts/ai`), privacy rules, Firestore rules, or Functions.
- Never commit store credentials, keystores, `.p8` keys, or `apps/pager/config/`.
- Keep `useFrameworks: "dynamic"` and do not disable Expo precompiled modules (ADR 0004).

## Backend endpoints available to publishing
- `ingest` (HTTPS, Gmail Apps Script): `https://us-central1-decionis-inkpager.cloudfunctions.net/ingest`
- Callables: `createFeedToken`, `revokeFeed`, `setCalendarFeeds`, `mintAppCheckToken` (us-central1)

## Open questions
- Is `5J6XF5LUH4` the Apple Developer team for `com.decionis.inkpager`? This Mac has valid Apple Development and Apple Distribution identities for that team. The Firebase iOS registration and Xcode target have no team assigned, and there is no installed provisioning profile for this bundle ID.
- Who owns the Play developer account?

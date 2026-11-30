# Hand-off: publishing apps and extensions (assigned to Codex)

Owner: **Codex** · Assigned 2026-11-30 by the project owner · Backend and core remain with Claude Code.
Read `AGENTS.md` first. Report status by editing the checklist below; add questions under "Open questions".

## Current state (verified)
| Target | Status |
|---|---|
| Firebase project `decionis-inkpager` | Blaze; Firestore `(default)` nam5; Auth email/password; Functions (us-central1), rules, indexes, Remote Config deployed; Gemini prepaid |
| Registered Firebase apps | Web, Android `com.decionis.inkpager`, iOS `com.decionis.inkpager` |
| Web (Expo web / PWA) | **Live.** Firebase Hosting released version `d1772ae28a08c6ed` on 2026-11-30. Desktop Chrome installed it and opened the sign-in screen in a standalone window. [Open InkPager](https://decionis-inkpager.web.app) |
| iOS | Apple accepted version `0.1.0` build `1`. France is in scope for the private beta. TestFlight reports `MISSING_EXPORT_COMPLIANCE` pending the French encryption declaration. [InkPager in TestFlight](https://appstoreconnect.apple.com/apps/6841149070/testflight) |
| Android | **Native modules compile** (2026-11-30): the earlier `org.jetbrains.kotlin.plugin.serialization ... was not found` failure is fixed by the `@inkpager/ai` config plugin (adds kotlin-serialization + KSP to the root classpath) and Kotlin 2.3.21 via `expo-build-properties` (Firebase/ML Kit artifacts carry Kotlin 2.4 metadata). Re-run `expo prebuild --platform android` before building. CI job `android` assembles a debug APK. On-device path still needs an AICore test device (owner has none). |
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

- [x] Set team `5J6XF5LUH4` on the generated Xcode target and Firebase iOS app. The active signing certificates and existing `com.decionis.*` provisioning profiles belong to this team.
- [x] Generated the opaque 1024 px App Store icon and the app privacy manifest. Verified the account-linked data declarations and React Native’s three required-reason API entries after CocoaPods installation.
- [x] Added the Time Sensitive Notifications and production App Attest entitlements. Verified `remote-notification` background mode. Registered the Firebase App Attest provider and read back its one-hour token lifetime.
- [x] Built version `0.1.0` (1) for a physical iPhone with signing disabled. Verified the Hermes bytecode, app icon, Firebase configuration and privacy manifest inside the compiled bundle. The local copy is at `build/ios/InkPager.app`.
- [x] The Account Holder accepted the updated agreements. Xcode registered the explicit bundle ID with push notifications, Time Sensitive Notifications and App Attest. Apple's API confirmed the capabilities.
- [x] Created the limited-access iOS app record `InkPager` with SKU `com.decionis.inkpager` and primary language English (U.S.). Apple's API confirmed app ID `6841149070`.
- [x] Signed and exported version `0.1.0` build `1` for internal TestFlight. Verified Apple Distribution signatures on the app and WidgetKit extension, production push and App Attest, Time Sensitive Notifications and their shared App Group. The archive and IPA are in `build/ios/`.
- [x] Created the `Internal` TestFlight group with manual build assignment and added the Account Holder as its sole tester.
- [x] The owner confirmed distribution in France. Verified that Firestore’s gRPC transport includes BoringSSL in the shipped `RNFBFirestore` binary. Selecting standard encryption in addition to Apple’s OS and answering **Yes** to France led to Apple’s request for a **French encryption declaration approval form**. The form requires the document before it can be saved. [Apple’s export compliance guidance](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/)
- [x] Prepared the French company presentation (`societe.pdf`), product brochure (`produit.pdf`) and technical brochure (`technique.pdf`) in the local release folder `build/ios/output/pdf/`.
- [ ] Obtain InkPager’s ANSSI-issued **attestation de déclaration** with its dossier number. The owner reported acceptance and requested the upload. The PDF or the download link from the acceptance email is still needed. It can also be retrieved by signing in to the account that filed the declaration. [ANSSI dossiers](https://demarche.numerique.gouv.fr/dossiers)
- [ ] Upload the ANSSI-issued attestation under **App Encryption Documentation** in App Store Connect. Once Apple approves it, associate the declaration with build `1`. [InkPager App Information](https://appstoreconnect.apple.com/apps/6841149070/distribution/info)
- [x] Verified registered App Group capability for `com.decionis.inkpager` and `com.decionis.inkpager.widget`. Both distribution provisioning profiles include `group.com.decionis.inkpager`.
- [x] Rendered the release widget view with sample normal and P5 data on an iOS 26.4 simulator. Verified the inverted P5 ticker, agenda and counts in `build/ios/widget.png`. Home Screen installation on a physical iPhone still needs a device check.
- [ ] Configure production APNs for InkPager and test delivery on a signed build. Firebase lists no APNs key or certificate for this app. The team's existing production push key is scoped to Decionis Shield.
- [x] Apple accepted the internal-only upload for `0.1.0` (1), delivery `82faab0b-f391-4bde-a874-a45e4e248182`, built with the iOS 26.4 SDK. Warning `ITMS-90725` requires Xcode 27 or later and the iOS 27 SDK or later for uploads and submissions starting in April 2027. Build 1 can proceed through export compliance on the existing upload.
- [ ] Assign the processed build to the internal group and verify tester availability.
- [ ] Verify the AI spike reports `ON_DEVICE` on an Apple Intelligence iPhone. The paired iPhone 14 Pro does not support Apple Intelligence.

For a first ANSSI filing, the company representative signs the accuracy attestation and includes the company presentation and a registry extract issued within three months, or its foreign equivalent. ANSSI sends the link to its declaration certificate in the acceptance email. [ANSSI filing guide](https://demarche.numerique.gouv.fr/commencer/declaration-relative-a-un-moyen-de-cryptologie)

To archive locally, open `apps/pager/ios/InkPager.xcworkspace`, choose the `InkPager` scheme and a generic iOS device, then use **Product → Archive**. Choose **TestFlight Internal Only** in Xcode Organizer for private internal builds.

For EAS, the build and submit profiles are named `testflight` in `apps/pager/eas.json`. From `apps/pager`, sign in to EAS and link the Expo project. Set the production **file** environment variable `GOOGLE_SERVICES_PLIST` from `config/GoogleService-Info.plist`. Verified that Expo can generate the iOS project from the EAS source archive using this external file. Build with `eas build --platform ios --profile testflight` and submit that build with `eas submit --platform ios --profile testflight --id <build-id>`.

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
- [ ] Finish Firebase App Check registration for web (reCAPTCHA Enterprise), iOS (DeviceCheck fallback) and Android (Play Integrity, app SHA-256). iOS App Attest is registered. Firebase reported `privateKeySet: false` for DeviceCheck on 2026-11-30.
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
- Who owns the Play developer account?

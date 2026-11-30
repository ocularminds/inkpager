# Agent instructions (Codex and other coding agents)

InkPager is a calm, pager-style PIM. Read `docs/brief.md`, `docs/design.md`, `docs/plan.md` and `docs/adr/` first.

## Ownership
- **Publishing of apps and extensions is assigned to Codex**: see `docs/handoff/publishing.md`.
- Backend (Cloud Functions, Firestore rules/indexes, Remote Config, feeds) and core logic are developed in parallel by
  Claude Code. Do not change them; open a note in `docs/handoff/publishing.md` if publishing needs a backend change.

## Non-negotiables
- **AI = Firebase AI Logic hybrid inference, on-device first, from day 0.** Gemini Nano (Chrome, Android AICore) or Apple
  Foundation Models (iOS) first, cloud Gemini only as fallback (ADR 0003–0005). Never add another LLM path.
- Cloud fallback only for the user's own captures (privacy rule, `packages/core/src/ai/privacy.ts`).
- **Code rules:** no hyphenated file or directory names; split compound directories into nested ones; single-word file
  names; ≤ 500 lines per class; single responsibility; reuse via `packages/*`. Generated or tool-mandated files (Gradle,
  Xcode, `expo-module.config.json`, lockfiles, `AGENTS.md`) keep their required names.
- Never commit secrets: `apps/pager/config/` (Firebase app configs), `.env*`, signing keys, store credentials, keystores.

## Tooling facts
- pnpm 12 workspace + Turborepo. Use `CI=true` with `pnpm add` (it otherwise blocks on an interactive prompt).
- Expo SDK 58, React Native 0.88, React Native Firebase 27 (Firebase iOS SDK 13.1.1 via **Swift Package Manager**).
- iOS needs `useFrameworks: "dynamic"`, Expo precompiled modules left **on**, and the `InkAi.podspec` linkage hook (ADR 0004).
- Emulators need Java 21: `export JAVA_HOME=/opt/homebrew/opt/openjdk@21`.
- Checks: `pnpm typecheck && pnpm test`, `pnpm test:rules`, `pnpm --filter @inkpager/functions test:emu`, Playwright e2e
  (`npx playwright test`, `npx playwright test -c playwright.prod.config.ts` + `node e2e/cleanup.mjs`).
- AI evals: `pnpm --filter @inkpager/evals run` (real model calls; thresholds from brief §10). CI: `.github/workflows/ci.yml`
  (unit, rules, emulator, web e2e); `.github/workflows/evals.yml` is manual and needs `EXPO_PUBLIC_FIREBASE_*` repo secrets.

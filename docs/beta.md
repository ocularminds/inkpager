# InkPager private beta: tester guide

InkPager is a calm pager for your life. It stays silent unless something matters, and it shows one 40-character line at a time.
AI runs **on your device first** (Gemini Nano in Chrome or on supported Android phones, Apple Foundation Models on
iPhone). The cloud is used only for notes you type yourself when no local model is available.

## 1. Get in
- **Web / desktop (Chrome):** open the beta URL, create an account (email + password) and use Chrome's *Install* to add it as
  an app. Settings → NOTIFICATIONS lets P5 pages pop up while it's open. Keys: `c` capture, `a` agenda, `t` tasks,
  `s` stored, `l` log.
- **Chrome extension:** install from the unlisted Chrome Web Store link. Select text → right-click *Capture to InkPager* or
  press **Alt+Shift+I**. Click the toolbar icon for the side panel.
- **iPhone:** TestFlight invite. Allow notifications (time-sensitive alerts are used only for P5).
- **Android (incl. Boox / Bigme e-ink):** Play internal-testing link. Allow notifications.

## 2. E-ink devices (Boox, Bigme)
- Turn off battery optimisation for InkPager (Settings → Apps → InkPager → Battery → Unrestricted) so P5 pages and reminders
  arrive while the screen sleeps. On Boox, also allow it in *App Freeze*.
- The **volume keys turn pages** in lists. Screens flash once when you navigate or when a P5 page arrives: that is a
  deliberate full refresh that clears ghosting.
- Add the **InkPager widget** to the home screen. The ongoing "status line" notification shows the current page.

## 3. Feeds (optional)
- **Google Calendar:** Settings → FEEDS → paste your calendar's *secret address in iCal format*. Changes to meetings in the
  next 24 hours can page you.
- **Gmail:** Settings → FEEDS → NEW GMAIL FEED, then follow `integrations/gmail/script/setup.md` (an Apps Script in your own
  Gmail). Only sender, subject and a short excerpt are sent.
- **Android notification mirror (main phone):** Settings → MIRROR → grant notification access → tick the apps to forward.
- Email, mirrored messages and calendar changes are triaged **on-device or by rules only**, never by a cloud model.

## 4. Tune it
- **Rules** (sender/app/keyword → mute, min, max or set priority) with a TEST box. **Contacts** → mark VIPs.
- Every page has **WHY** (reason, where the AI ran) and **TOO LOUD / RIGHT / TOO QUIET** feedback that tunes future triage.
- Settings → *Buzz this device at* P3+/P4+/P5/NEVER, plus quiet hours (P5 still pages).

## 5. Your data
Settings → YOUR DATA → **EXPORT DATA** (JSON) or **DELETE ACCOUNT** (removes everything, including your sign-in).

## 6. Report problems
Errors are sent automatically to your account's diagnostics (kept 7 days). For anything else, send: the device, what you
expected, what happened, and the page's WHY screen if it is about triage.

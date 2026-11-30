# Gmail → InkPager (Apps Script)

1. In InkPager settings, create a **Gmail feed** (calls the `createFeedToken` Function) and copy the token (shown once).
2. Open https://script.google.com → New project → paste `inkpager.gs`.
3. Project Settings → Script properties → add `INKPAGER_TOKEN` = the token.
4. Run `install` once and approve the Gmail + external-request permissions (your own script, your own account).
5. New unread mail (not Promotions/Social) is sent every 5 minutes and labelled `inkpager/seen`.

Only sender, subject and a 300-character excerpt leave Gmail. Email is triaged on-device or by the deterministic
fallback, never by the cloud model (ADR 0005). Revoke anytime from InkPager settings (`revokeFeed`).

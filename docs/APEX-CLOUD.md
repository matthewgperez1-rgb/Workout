# APEX Cloud · 6.3.0

The original GitHub Pages PWA, schema-2 records, workout calendar, local storage key, Home Screen identity, and offline logging are retained. A dedicated private Supabase project holds the current account snapshot and up to 20 preceding revisions. No embedded AI API, paid AI service or direct Intervals.icu API integration is included.

## First connection
1. From the installed Home Screen APEX that contains your latest workouts, open Settings and export JSON and daily readings if present. Do not delete/reinstall the PWA.
2. Apply the app update using Settings. Open APEX Cloud and create an account with your email and a unique password. Confirm the email and return to APEX to sign in. If the confirmation link returns to an unavailable or default landing page, the confirmation may still have succeeded; return to APEX and sign in.
3. Verify the cloud status says **Cloud up to date** and the local record counts remain correct. Use the same account on other devices. If you have a second copy with different workouts, the first sync merges unique records and requires explicit review for conflicting changes.
4. When offline, the existing local auto-save remains the source of truth until a successful sync. Local drafts for in-progress run forms, timers and device settings are not cloud-synced.

## Sync and recovery
- Changes sync while open after a 16-second debounce, on foreground/reconnection and periodically. No background sync while the app is closed.
- Snapshot changes are merged three ways against the last acknowledged cloud revision; disjoint records merge and corrections/deletions are preserved. The server rejects stale revision writes. Conflicting edits pause sync until explicitly reviewed, and the selected preference applies only to conflicts.
- Incoming cloud changes do not interrupt active workout forms. The next scheduled sync retries when safe.
- Before applying incoming changes, the client preserves the complete local payload in a recovery copy (export its training and readings separately in Settings). The database keeps the previous 20 revisions on update. JSON exports remain available.
- Local data becomes linked to the first account used on the device. Signing out does not delete records, and a different account cannot automatically upload those existing local records.
- The public client configuration contains only the publishable key. The current and historical database records enable RLS and restrict access to the authenticated owner. The SDK is vendored and cached offline with a pinned npm lockfile (rebuild from tools/cloud-sdk). No service-role key is included.

## Coaching connection
The connected Supabase tools can read the authenticated athlete's APEX row and make authorized calendar/record changes by writing a schema-valid payload with revision = previous revision + 1. Use a revision predicate and retain all unrelated records; never write an unconfirmed change. The app pulls the new revision at its next sync. Intervals.icu remains separately connected to the coaching conversation. A direct automatic bridge from Intervals.icu into APEX is a future integration, not part of this release.

For development: run `node --test tests/model.test.mjs tests/domain.test.mjs tests/training-core.test.mjs tests/cloud.test.mjs`.

## Intervals.icu (6.4.0)
Connect once in APEX Settings using a personal API key from Intervals.icu Developer Settings. It is submitted through the authenticated Edge Function, encrypted at rest using AES-GCM with a server-only key and user-bound associated data, and never put in browser storage or this repository. If the server encryption key rotates, reconnect. The connection and snapshot are inaccessible to client roles. Disconnect deletes both from APEX; rotate/revoke the personal key in Intervals.icu to revoke it at the provider. Only GET endpoints are used. Recent (30 day) available activity and wellness summaries and upcoming (14 day) planned workout summaries are displayed separately; they do not create duplicate APEX sessions or alter any plan. Provider-restricted data is never reconstructed. API key permissions may be broader than APEX's read-only operations. Sync now refreshes the connected data and checks the app version; an app update is activated only from Settings. No AI API.

### Garmin activity matching (6.7.0)
In an activity editor, compatible same-day Garmin-origin summaries from the available Intervals.icu window appear as selectable candidates. Choosing a run or cardio activity fills empty elapsed time, distance and average HR fields; an existing manual measurement is retained. Choosing a strength activity attaches its available device summary without logging or changing sets. Explicit selection is required, even when there is only one candidate; different types, dates, unavailable/unsupported sources and already linked records are excluded. Links may be removed while retaining entered measurements. Nothing is automatically marked complete. The optional deviceActivity metadata travels with the existing private APEX record; no new backend, data migration, external writes or model API are required. Provider cadence, elevation and detailed GPS/splits are not available in this summary. Cross-device simultaneous offline linking is not globally locked; review duplicates after a conflicting merge. Test fixtures are fictional.

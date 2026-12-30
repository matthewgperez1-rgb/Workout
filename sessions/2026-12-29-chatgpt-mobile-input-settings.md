# APEX 7.2.1 — Mobile input and Settings

- Actor: ChatGPT. Base `a29b5916ef0b31561bd8e6bf1228798605c4dc9f`; branch `fix/mobile-input-settings`.
- Room review: coordination issue #1, reviewed through comment 8199176857; claim 8205515526. Latest 7.1 session and 7.2 main head reviewed; no open Workout PR at start.
- Scope: explicit mobile UI fixes. No training data, credentials or personal records included in source.

## Changes
- Mobile viewport limits and touch-action; 16px minimum input text with theme-aware color/caret and WebKit text fill.
- Cloud sync and theme at top; profile, connected integrations, private archive, imports/exports and device details collapsed. Account sign-out remains available behind disclosure. Recovery/conflict alerts retained. Cache/version bumped to 7.2.1.
- Updated browser tests for hidden records export and added mobile contrast/disclosure checks.

## Evidence
- PASS: `node --input-type=module --check` on candidate views and browser test; `node --check` on service worker. Browser engine QA and production checks pending CI, not locally run. Physical iPhone gesture behavior not independently verified.
- Changed paths: index.html, app.css, modules/views.mjs, sw.js, tests/browser.test.mjs, this record.
- Independent review: NOT PERFORMED. Merge/publish only after applicable verification; sync existing app rather than reinstall.

# APEX 8.0 — Explainable adaptive coaching

- Actor: ChatGPT. Base `048f3f4ae45f199b60e246ec18a93c84d8cfac72`; branch `feat/adaptive-coach`.
- Room review: coordination issue #1 reviewed through comment 8206311769; claim 8206365889. Read 7.2.1 session, current coaching, schedule, storage and view source. No open Workout PR at start.
- Scope: first adaptive coaching iteration; no new tabs, no external calendar edits, no personal records in repository.

## Changes
- Deterministic coach uses completed/deduplicated APEX records, reported effort/limiter, same-day wellness against personal medians (minimum three prior readings of same metric), and upcoming unstarted local workouts. Distinct hard days and repeated limiter dates, no treating missing data as readiness. Exercise log outliers excluded from pull-up progression. Single recommendation and optional explanations on Today.
- Conservative short-session or carry-volume reductions with exact before/after counts, confirmation, fresh-data guard, recovery snapshot and local plan override. Date, exercises, weights/repetition targets and completed records preserved. No automatic writes or Intervals calendar changes. Other recommendations link to the relevant session without altering it.
- Rule thresholds are training heuristics, not clinical thresholds or autonomous AI. Progression is conditional and not a max-test estimate. More PFT benchmarking, private archive cloud sync and longitudinal outcome learning deferred to later increments.
- Version/cache 8.0.0; offline adaptation module included.

## Checks
- PASS: `node --check` on candidate module, app, views, SW, tests; local `node --test tests/model.test.mjs` 70/70 on source copy and actual icon assets. First local run omitted icon assets (69/70); re-run with real assets passed. New tests cover missing data, duplicate linked activities, distinct recovery metrics, repeat grip, discomfort, time, hard days, easy-run effort, outlier rejection and immutable plans.
- Browser QA pending CI; new browser regression previews then cancels and applies a synthetic recommendation, asserting completed history and schedule dates unchanged. Physical iPhone not tested.
- Changed paths: modules/adaptive-coach.mjs, app.mjs, modules/views.mjs, app.css, sw.js, tests/model.test.mjs, tests/browser.test.mjs, session note.
- Independent review: NOT PERFORMED. Next action: complete browser QA, merge if green, verify release; observe real-world recommendations before widening rules.

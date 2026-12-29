# APEX 6.9.0 — run stage experience

- Actor: ChatGPT, 2026-12-29 (local US Eastern).
- Base: 856ee46eac27a3e1bb0b558fe6cb6bb36cdb373b; branch feat/run-stage-experience. Room claim 8198097373. Prior coaching PR #14 passed QA and merged.
- User requested a clearer running app with workout-type color, ordered stages and more variety. Implemented an original APEX dark-theme treatment, not a replica.
- Calendar: title-based categories and weekly required planned minutes, completion count and optional count. Preview and manual logger show chronological stages, optional recovery disclosures, unchanged split keys for unchanged workouts; historical saved splits take precedence in preview.
- Programming: keep dates and total planned time, preserve lifts (only Jan 13 mobility cue changes). Jan 13 switches to introductory tempo 2 x 4 minutes with 2-minute easy recoveries and same 30-minute enclosing session. Jan 9/16/30 clarify endurance titles. Existing Intervals calendar not changed in this session; reconcile before treating provider prescriptions as identical.
- Local unit/domain checks: PASS 86/86 (node --test tests/model.test.mjs tests/domain.test.mjs tests/training-core.test.mjs tests/run-plan.test.mjs), syntax PASS. Mobile browser QA: NOT RUN locally; CI requested; do not mark deployed until verified. Synthetic-only test inputs; no personal readings or credentials committed.
- No storage migration or deletion. No paid API. Follow-up: verify CI, release and external calendar parity.

- First remote QA run 52602528929: Chromium FAIL for prohibited aria-label on generic colored summary spans; all other Chromium checks including stage logging passed. Corrected using a labeled image role on the parent and hidden decorative segments; fresh CI requested.

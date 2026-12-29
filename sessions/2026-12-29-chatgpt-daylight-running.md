# APEX 7.0 — Daylight appearance and January running

2026-12-29 US Eastern. Base c5e6f60dfd07c9ceed8f820836864a18d12556f0. Branch feat/light-january-running. Coordination claim 8198526767. APEX 6.9 passed both browser engines (52602966741) and merged first.
- Light default, persistent per-device dark option. Existing dark colors remain fallback; explicit light palette and higher-contrast stage colors.
- Dec 29 unchanged, remaining 16 scheduled runs revised through Jan 30; Jan 31 recovery unchanged. All dates and durations retained, with classified easy/interval/tempo/endurance/technique/recovery stages, two optional jogs, lower-stress deload. No added training volume. Strength schedule and historical data are unchanged.
- Calendar changes previewed separately; user confirmation required by provider. No event IDs, athlete readings, or credentials in repo.
- Unit/domain: PASS 87/87, syntax PASS. Browser QA requested: NOT RUN locally. Do not merge until both engines pass. Check production separately after merge.

First browser QA 52605241588: FAIL one accessibility contrast issue for small green pill on Plan in light mode; all other Chromium functional checks passed. Stronger small-text contrast added and repeat CI requested.

# Session: APEX installed icon refresh
- Actor/tool: ChatGPT
- Reviewed: 2026-12-27T17:59:37-05:00
- Scope: refresh Home Screen/touch/favicon assets, retain existing APEX mark and app identity.
- Branch / base: fix/apex-home-icon / 740df39e25936235211ccebcbc00fdd689f957b3
- Room review: through 7500266686; claim 8132614581; reviewed deferred Workout issue #3 and open PR list (none).
- Recent session: 2026-12-27-wods.md.
## Changes
Original SVG and Apple touch PNG already contained APEX rather than T; likely iOS cached the installed image. Add fresh filenames, Apple root fallback, updated manifest references, offline cache v6.2.1 and matching settings version. Preserve old filenames, manifest id/scope/start URL, workouts and storage.
## Evidence
PASS: inspected original 180 and maskable icon; Python PIL verified all new PNG dimensions and format, same bytes as the existing APEX mark; manifest identity unchanged, HTML links and SW cache list verified. Syntax checks for app, SW, model test passed. Added regression test. Full browser QA/production verification pending Actions. Installed physical iPhone icon NOT RUN; iOS may retain icon until bookmark is re-added. Export records and verify backup before removal or reinstallation.
## Handoff
No independent review. Changes limited to branded assets, references, cache/version, build/test and documentation. No records or training plan modifications.

# APEX 8.0.1 — Multiple limiting factors

- Actor: ChatGPT. Base `9dc9a86bc8b13ee2d948a01ae110b8aaaf5b4af3`; branch `feat/multiple-limiters`.
- Room review: coordination issue #1 through comment 8206549166; claim 8207282156. Read AGENTS, STATUS, working agreement, adaptive coaching session and current source. No overlapping open Workout PR observed.
- Scope: multi-select optional lift and run feedback, preservation of legacy records, all coaching consumers and exports updated. No production workout records or external calendar changes.

## Changes
- Accessible checkbox groups with exclusive None; no selection means unknown. Additive `limiters` array, legacy `limiter` retained as first selected factor for backwards compatibility; original single-value records read without migration. Run draft restoration supports old choices; workout corrections preserve feedback when skipped.
- Adaptive, exercise and weekly coaching read all factors; discomfort overrides grip and explicit None required for pull-up progression. History and review/export include every factor. Added Soreness separate from Discomfort.
- Version/cache 8.0.1.

## Evidence
- PASS: 73/73 model tests; 90/90 combined model/cloud/intervals/workspace tests on candidate scratch copy of prior verified files with replacements. Syntax checks PASS. Synthetic fixtures only.
- Browser QA pending. Enhanced checks cover multi-selection, exclusive None, correction skip, run draft retention and save. Physical iPhone NOT RUN.
- Independent review NOT PERFORMED.
- Next: verify PR CI, then merge if green and verify published release.

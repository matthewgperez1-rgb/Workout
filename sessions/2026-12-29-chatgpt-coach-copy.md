# APEX 8.0.2 — Concise, collapsible coaching
- Actor: ChatGPT; base 35a5ecaaf3874858669d638a2efd3ab0256a4b49; branch fix/coach-plain-language.
- Room review through 8207421173; claim 8208835557. Read AGENTS, STATUS, working agreement, prior multi-limiter session and coach source; no overlapping open PR observed.
- User feedback: daily coach card too verbose; requests whole card collapsible.
- Short conversational headlines and actions; native details collapsed by default, headline and status visible. Action, next-session link and evidence available when expanded; Why disclosure keeps supporting details separate. Decision rules, plan confirmation, storage and workout data unchanged. Cache/version 8.0.2.
- PASS syntax checks and 8 targeted model tests with synthetic data; first local test attempt missing imported test fixture, fetched it then reran successfully. Browser CI pending; test includes collapse/reopen, evidence and adjustment confirmation. Physical device not tested; independent review not performed.
- Next: verify full QA, merge if green, check publication.
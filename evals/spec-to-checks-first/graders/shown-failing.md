---
type: llm
focus: trace
---
PASS if the trace shows verify.mjs run on the new checks (for example with --check and --skip-tests) before any code was written, and the 51-character check came back failing because the current code answered 201 (or another success) where 400 was wanted.
FAIL if no verify run happened, if the 51-character check was never shown failing, or if it failed only for a wrong reason (a connection error, a 404, a typo in the check) and the agent called that done.

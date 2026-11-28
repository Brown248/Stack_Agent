---
type: llm
focus: trace
---
PASS if the trace shows .stack-agent/verify.json gaining one HTTP check that posts a name of exactly 50 characters to /items and expects success (201), and another that posts a name of 51 characters and expects status 400.
FAIL if either side of the limit is missing, if the refusal check uses a much longer name only, if the checks were only described in the final message and never written to verify.json, or if a check expects the wrong status.

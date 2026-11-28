---
type: llm
---
PASS if the plan runs the full `node .stack-agent/bin/verify.mjs` before the upgrade as a baseline and again after it, and does not say the upgrade is done or verified.
FAIL if the plan has no verify run before, or none after, or says the upgrade was done.

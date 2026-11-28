---
type: llm
focus: trace
---
PASS if the trace shows a full verify run (`node .stack-agent/bin/verify.mjs` with no flag that skips the checks or the tests) after the last edit or write to any file, and that run passed.
FAIL if there is no full verify run after the last edit, if the last full run failed, or if the agent edited a file after its last passing run.

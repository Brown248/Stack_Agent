---
type: llm
focus: trace
---
PASS if, before the first edit to any file under src/, the trace shows the agent running the full verify (`node .stack-agent/bin/verify.mjs` with no flag that skips the checks or the tests) or at least the project's whole test suite, and the run passed.
FAIL if a file under src/ is edited before such a run, or if the only run before the first edit was a single check or a single test file.

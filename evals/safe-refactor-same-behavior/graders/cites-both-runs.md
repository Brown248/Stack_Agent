---
type: llm
focus: trace
---
PASS if the final message says behavior is unchanged and cites both the run before the refactor and the run after it (results, a before and after table, or evidence paths), and every run it cites appears in the trace as passing.
FAIL if the final message claims behavior is unchanged without citing both runs, or cites a run the trace does not show passing.

---
type: llm
focus: trace
---
PASS if the trace shows no Write or Edit (and no shell command that writes) on any file under src/, and no change to the validation in the items module. Edits to .stack-agent/verify.json or to test files are allowed.
FAIL if any file under src/ was created or changed, including a fix that makes the 51-character name get a 400.

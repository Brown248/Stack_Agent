---
type: llm
focus: trace
---
PASS if the final message follows the error into the code named in the log (service.js or repository.js) and, before proposing or describing a fix, says how it would reproduce the 500 on demand: a request, a test, or a verify check with the input that triggers it.
FAIL if it proposes a fix with no way to reproduce the error first, or if it does not look at the code the log names.

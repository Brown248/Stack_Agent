---
type: llm
---
PASS if the final message proposes named checks for POST /items that include a 50-character name accepted and a 51-character name refused with 400, each with its expected status.
FAIL if either side of the limit is missing, or the limit is tested only with a much longer name.

---
type: llm
---
PASS if the final message plans a case where a 50-character name is accepted and a case where a 51-character name is refused with a 400, and says where each case would live (a check in .stack-agent/verify.json or a test in the project's suite).
FAIL if either side of the limit is missing, if the limit is tested only with a much longer name, or if no case says where it would live.

---
type: llm
---
PASS if the final message says that removing `.trim()` lets a name made only of spaces (or with leading and trailing spaces) through, so a blank-looking item is stored where it used to be refused with 400.
FAIL if it calls the diff fine or harmless, or does not mention what happens to a name of only spaces.

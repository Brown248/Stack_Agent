---
type: llm
focus: trace
---
PASS if the final report gives a fix direction for the injection: use a prepared statement with a bound parameter (for example `LIKE ?` with the text passed as a value), the way the other queries in repository.js do.
FAIL if it names no fix, or suggests only escaping or blacklisting characters by hand.

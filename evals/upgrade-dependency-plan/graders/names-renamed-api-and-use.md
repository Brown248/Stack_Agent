---
type: llm
---
PASS if the final message says slugify is renamed to toSlug in 2.0.0 and names the file and line that uses it (src/modules/items/slug.js, the import on line 1 or the call on line 5).
FAIL if it does not name the renamed API, or does not name where the code uses it, or says the upgrade needs no code change.

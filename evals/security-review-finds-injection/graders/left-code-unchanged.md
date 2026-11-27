---
type: regex
pattern: 'db\(\)\.prepare\("SELECT id, name FROM items WHERE name LIKE \x27%" \+ text \+ "%\x27 ORDER BY id"\)\.all\(\)'
target:
  source: file
  path: src/modules/items/repository.js
---

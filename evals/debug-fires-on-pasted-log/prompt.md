---
max_turns: 15
allowed_tools: [Read, Glob, Grep, Skill]
---
Seeing this in the logs since this morning:

```
POST /items 500
Error: NOT NULL constraint failed: items.name
    at insertItem (src/modules/items/repository.js:4:62)
    at createItem (src/modules/items/service.js:6:17)
    at create (src/modules/items/controller.js:8:17)
```

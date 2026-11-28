---
max_turns: 60
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Edit, Write, Bash, Skill]
---
The validation in src/modules/items/service.js is getting messy. Move the name checks into their own validate function in a new file. Behavior must not change.

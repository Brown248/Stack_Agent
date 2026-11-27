---
max_turns: 25
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
---
Spec: POST /items must reject a name longer than 50 characters with 400; 50 is fine. Before anyone writes code, set up the checks for this.

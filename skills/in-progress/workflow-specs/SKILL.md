---
name: workflow-specs
description: Use when the user wants to be grilled into specs for the workflows they want to build, kept in this workspace over several sessions. Use for "spec my workflows", "turn my routine into workflows", "ช่วยออกแบบงานที่ทำซ้ำ".
argument-hint: "[workflow name, or leave empty to look for one]"
---

# Grill the user's recurring work into workflow specs

Work that repeats is the best work to hand off, but people rarely write down how it runs. Asked to "automate my mornings", an agent guesses the triggers, the approvals and the output. This skill is a grilling session whose only output is a set of workflow specs, each one clear enough that an implementer can build it without asking anything.

Call the Skill tool with `challenge-plan` first, and follow it for the whole session: ask a full round of numbered questions, give a recommended answer for each, and wait. Aim those questions at the ideas below. Create, edit and delete specs as answers settle things. Do not build any workflow in this skill.

## 1. Set up the workspace

1. Use the folder the user names. If none is given, ask once, then use it for the whole session.
2. Read `NOTES.md` and any `workflows/*.md` that exist. Re-read each file before you write to it, because the user may have edited it.
3. If `NOTES.md` is empty or thin, interview the user about their world first: the tools they use, the channels they process, the terms they use for both. Write it down in `NOTES.md` in their words, and sharpen vague terms as they come up.

Files:

- `workflows/*.md`: one spec per workflow. These are the source of truth.
- `NOTES.md`: raw notes on the user's world and vocabulary.

## 2. Find the loops

A **loop** is something that recurs in the user's life: a career, a week, a morning, one repeated task. Loops sit inside bigger loops. Looking at a life as loops shows how predictable much of it is, and the predictable parts are the ones worth delegating.

Ask about their week and day, then name loops they have not mentioned. A **workflow** is the spec of one loop. A running copy of it is a loop in action.

## 3. Grill each workflow

Use these ideas when a workflow needs them. They are not a checklist. A workflow may need no AI, no human check, and no schedule, and you should not add any unless the answers show a need.

- **Trigger**: what starts a run. It is either something that happens (mail arrives, an issue is filed) or a time of day or week (7:00 each weekday). Prefer events; they waste less work.
- **Checkpoint**: a point where a person verifies or decides. Some workflows have none.
- **Push right**: move the checkpoint as late as it can go. Do all the work you can before asking the person, so they are asked once, with everything ready.
- **Brief**: what a checkpoint shows. A short, decision-ready summary: what was made, why, and a link to the thing itself. Never raw output. Fast review is the goal.

Where a workflow depends on facts about the user's tools, look them up or ask; do not assume how an app behaves.

## 4. Write the spec

Edit `workflows/<dash-case-name>.md` in the same turn a question is settled. A spec states the loop, its trigger, each unit of work, any checkpoints with their briefs, what it produces, and what is left open on purpose. Delete a spec if the user drops the workflow.

Call a spec finished once an agent handed it could build the workflow with no question back to the user. If a question remains, keep grilling. When the user wants to turn a finished spec into build tasks, call the Skill tool with `write-spec`.

## Done when

- Each spec in `workflows/` has its trigger, work, checkpoints and output named, with no open question.
- Every term in the specs appears in `NOTES.md` in the user's own words.
- The user confirmed each finished spec.
- No file outside the named folder was changed.

## Report

List each workflow spec with its path and whether it is done. Name the open questions for any that is not. Say what you added to `NOTES.md`, and what the user should answer next session.

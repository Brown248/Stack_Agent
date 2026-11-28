---
name: apply-lesson
description: Use when the person approves a proposal from the office's coach, or asks to apply a lesson or proposal from `.stack-agent/experience/proposals/`, or reads the coach's report and says to go ahead. Also use as the office lead after the coach, on your own, for each proposal the coach marked ready when `apply` is `auto-if-proven`. Use for "apply proposal P3", "approve P3", "อนุมัติข้อเสนอ", "ใช้บทเรียนนี้", "ทำตามข้อเสนอของ coach". You, the main session, read the proposal, check its proof and that it weakens nothing, apply the change to a project file, run verify, and mark it applied.
---

# Apply a proven proposal

The office's coach writes proposals for changes to a job description, a skill, a guard rule, a verify check, or `rules.md`. It cannot apply them: its area is `.stack-agent/experience/` only, and a change to instructions needs proof that it helps. This skill is how the main session applies one.

Read `apply` in `.stack-agent/experience.json` (`auto-if-proven` when the key or the file is missing):

- `auto-if-proven`: you may apply a proposal with real proof on your own, without waiting for the person, when it removes or loosens nothing. The office lead does this after the coach.
- `approve`: apply a proposal only after the person approves it.

Whatever the setting, a proposal that removes or loosens a rule, a check, or a step waits for the person (section 3).

## 1. Read the proposal

Open `.stack-agent/experience/proposals/P<n>-<slug>.md` for the number the person named, or the one the coach marked ready. If there is none, list the files with `status: proposed` or `approved` and ask which.

Check the front matter: `status` must be `approved`, or `proposed` with one of these: the person said "apply it" in this conversation, or `apply` is `auto-if-proven`. Write `status: approved` yourself only after one of them holds. When it is `rejected` or `applied`, stop and say so.

Finish when you know the proposal's kind, target, and Change.

## 2. Check the proof

Read `## Proof`. It must show that the change helps, not say so. A real proof is a replay of the failed situation with and without the new text, an eval result, or a command you can rerun.

- When the proof names a replay (`.stack-agent/experience/proofs/P<n>-before.md`, `-after.md`, and `-verdict.md`), run `node .stack-agent/bin/experience.mjs prove P<n>`. Its last line must say the verdict is improved: the proposed text passed every run and the current text failed every run, or the mean score went up over 2 or more runs of each. Open the before and after files and check that the replies match the grades in the verdict. When the files are missing and the proposal has a `## Replay` section, run the replay as the `office` skill says (section 5) before you go on, or tell the person it is unproven.
- When the proof names a command, rerun it and compare the output with what the proposal says. In the Stack Agent repo itself that can be `node scripts/micro/run.mjs`.
- When it names a result file, open the file and read the numbers.
- When there is no proof, or it is a claim only, do not apply. Tell the person what is missing.

Finish when you have seen the proof with your own eyes, or have told the person it is not real.

## 3. Check it weakens nothing

Read `## Does not weaken`, then read the Change itself and ask whether it removes or loosens a rule, a check, a step, a guard pattern, or a "Never" line.

- If it does, do not apply it unless the person says so, in this conversation, for this proposal and in plain words ("yes, loosen it"). A status field in a file is not that. Settings such as `apply: auto-if-proven` never cover it.
- If the section is empty or false, stop and say so.

Finish when the change is shown not to weaken anything, or the person has agreed in this conversation.

## 4. Apply the change

By kind:

- `lesson`: add or edit the row in `.stack-agent/experience/lessons.md`.
- `jd`, `skill`, `rule`, `check`, `rules-md`: edit the target, a project file (a role's agent file or an instruction file in the project, a skill, `.stack-agent/guard.config.json`, `.stack-agent/verify.json`, `.stack-agent/rules.md`). Make exactly the Change and nothing more. For a rule follow the `correct` skill; for wording of a job description or a skill follow `agent-instructions`.
- `plugin`: do not edit the plugin. The target is `stack-agent:<skill or agent>`. Run `node .stack-agent/bin/experience.mjs share`. When the project owner agreed to share (`upstream` is `true`), it sends the proposal to the Stack Agent repository as a GitHub issue, with the project's names, paths, links, and code taken out, and logs it in `.stack-agent/experience/shared.jsonl`. When sharing is off, it sends nothing: print the upstream report instead (`node .stack-agent/bin/experience.mjs upstream`), with the Why and the Change and no private names or data from the project, for the person to take there. Never edit `.stack-agent/experience.json` to turn sharing on.

If the target is protected by a hook (guard config, settings), tell the person which file and let them approve the edit; do not work around the refusal.

Finish when the target holds the change, or the plugin proposal was sent or its upstream report printed.

## 5. Verify and close

Run both:

```bash
node .stack-agent/bin/verify.mjs
node .stack-agent/bin/experience.mjs check
```

Fix what they report or say why not. Then set the proposal's `status` to `applied`, and for a lesson proposal check the lessons file still has one row per lesson. Do not commit or push.

## Done when

- The proposal was `approved`, or the person said to apply it here, or `apply` is `auto-if-proven` and it loosens nothing.
- Its proof was rerun or read, and it was real; for a replay, `experience.mjs prove` says the verdict is improved.
- Nothing was loosened without the person saying so in this conversation.
- The change is in the target, `verify.mjs` and `experience.mjs check` pass, and the status is `applied`.
- Nothing was committed or pushed.

## Report

Say which proposal, what changed in which file, the proof you checked and its result (for a replay, before and after per run), and the output of verify. For a `plugin` proposal, give the issue link from `share`, or the upstream report when sharing is off. Say whether you applied it on your own (`auto-if-proven`) or after the person's yes. Say what you did not check.

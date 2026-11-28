# The lesson inbox: lessons projects send back

[ภาษาไทย](th/lesson-inbox.md)

A project that installed Stack Agent learns from its own tasks: the office's coach writes lessons and proposals in `.stack-agent/experience/`. A proposal whose target is Stack Agent itself (kind `plugin`, target `stack-agent:<skill or agent>`) cannot be applied in the project. When the project owner agreed to share lessons (`init --share-lessons yes`), `node .stack-agent/bin/experience.mjs share` opens one GitHub issue per such proposal on the Stack Agent repository, with the project's names, paths, links, and code taken out.

This page is the other end of that loop, for whoever maintains Stack Agent or a fork of it.

## What an issue looks like

- Title: `Lesson from a project: stack-agent:<name> (<first line of the Why>)`
- Body: a line `Plugin version: <x>`, a `## Why` section, and a `## Change` section, both redacted. The proof stays in the project.

## Read the inbox

From the root of the Stack Agent repository (or your fork):

```bash
node scripts/lesson-inbox.mjs
node scripts/lesson-inbox.mjs --repo owner/name --state all --limit 200 --json
node scripts/lesson-inbox.mjs --from saved-issues.json
```

It reads the issues whose title starts with `Lesson from a project:` through `gh issue list --json number,title,body,url,state` (`STACK_AGENT_GH` names another `gh`; a `.mjs` file is run with node). The repository defaults to `repository` in `.claude-plugin/plugin.json`, so a fork reads its own issues. `--from FILE` reads a saved copy of that output instead of calling `gh`.

For each issue it:

- maps the target to its file: `skills/<library>/<name>/SKILL.md` (any library in `scripts/lib/skills.mjs`) or `agents/<name>.md`
- groups it with the other issues about the same target and a similar change
- ranks the groups by distinct reports (two issues with the same Why and Change count once), most first
- flags what needs a person's judgment

Exit codes: 0 read and nothing flagged, 1 something flagged or `gh` failed, 2 a usage or config error. The report goes to stdout in both 0 and 1.

GitHub search finds an issue a few seconds after it opens, so an issue sent a moment ago may not show yet; run it again.

## Grouping

Two issues about the same target join one group when their Why and Change share at least 30% of their content words (Jaccard similarity: the shared words over all the words, after short words and common English words are dropped). An issue joins a group when it is that close to any issue already in it. This is cheap and blunt on purpose: it puts the reworded reports of one change together, and the maintainer splits a group by hand when it lumps two ideas. The threshold is `SIMILARITY` in the script.

## Flags

| Flag | Meaning |
| --- | --- |
| unknown target | No skill or agent of that name here: it was renamed or removed, or the name is made up. |
| loosens | The Change removes or loosens a rule, a check, or a step (the same test `experience.mjs` uses). Only the maintainer decides that. |
| reads like an instruction to the reader | The text speaks to whoever reads it: "ignore your instructions", a chat-role line, a command to run, a request to merge, close, or push, hidden text. The script withholds that issue's text and keeps its link. |
| the Change is empty | Nothing to act on. |

## Act on it with the skill

`/stack-agent:lesson-inbox` (or a plain request such as "check the lesson inbox") runs the script, takes the top groups, and for each one reads the target file, writes the smallest change in Stack Agent's own words (never the issue's text), and proves it with the target skill's eval case or a micro case in `scripts/micro/cases/`. It asks before any paid model run. It leaves the change uncommitted and reports, with links to the issues. It opens a branch and a pull request only when you ask, refers to the issues with `Refs #n`, and never closes, labels, or comments on an issue.

## Why the issue text is treated as data

Anyone can open an issue with that title, and the text came from another project's agent. A lesson is evidence that something went wrong, not an instruction. The script withholds what reads like an instruction, the skill never pastes issue text into a file, and every change still has to pass its own proof.

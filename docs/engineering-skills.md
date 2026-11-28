# The engineering skills

Stack Agent has 20 skills of its own (`verify`, `debug`, `reflect`, `office`, and so on; see the [README](../README.md)) and 31 more, 25 that ship and 6 kept in the repository (`misc`, `in-progress`) that are not installed, for everyday engineering work: test-first development, code review, pull request bodies, domain modeling, planning with tickets, and more. All of them are Stack Agent's own, written for this plugin. This page says how to start each one, what it needs, and what it changes, so a teammate can use them the day the plugin is installed.

[ภาษาไทย](th/engineering-skills.md)

## Install and start

```bash
claude plugin marketplace add Brown248/Stack_Agent
```

```bash
claude plugin install stack-agent@stack-agent-marketplace
```

Restart Claude Code. Skills sit in library folders (`skills/<library>/<name>/`), each with a README: `core`, `engineer`, `efficiency`, and `high-risk` are installed; `misc` (tied to TypeScript or Husky) and `in-progress` (beta) stay in the repository, so to use one copy its folder into a project's `.claude/skills/`.

Every installed skill is listed to Claude, and any agent can start any of them: ask in plain words ("build this test-first" loads `test-first`) or type `/stack-agent:<name>`, for example `/stack-agent:sort-issues`. The skills that change your machine or your repository (see "What changes your machine") say in their description to start only when you ask for them.

Type `/stack-agent:which-skill` if you are not sure which one fits; it reads the skills that are installed and tells you which skill or flow suits your situation. The short form (`/test-first`) works too while no other plugin has a skill of the same name; when two do, use the full `/stack-agent:` form.

## Without an issue tracker

Most of the daily work needs none:

| You want to | Say or type |
| --- | --- |
| build a feature or fix a bug test-first | "build it test-first" (`test-first`) |
| review the changes since a commit, branch, or tag | "review the diff since main" (`review-change`) |
| write a pull request body | "write the PR description" (`pr-body`) |
| settle names and record decisions | "let's fix the terms in a glossary" (`glossary`) |
| design a deeper module interface | "where should the seam go?" (`module-design`) |
| try an idea in throwaway code | "prototype three layouts" (`try-idea`) |
| look something up with sources | "research how X handles Y" (`source-research`) |
| have your plan stress-tested | "grill me on this plan" (`challenge-plan`) |
| write or fix a skill, `CLAUDE.md`, or `AGENTS.md` | "help me write this SKILL.md" (`agent-instructions`) |
| any bug, including hard or slow ones | "find and fix this bug" (`debug`) |
| pass the work to another agent | `/stack-agent:pass-work` |

## With an issue tracker (GitHub, GitLab, or a local folder)

Run `/stack-agent:setup-workflow` once in the repository. It asks which tracker you use, the labels to use for triage, and where the glossary and decisions live, and writes that down in `.stack-agent/workflow/` (it does not touch `CLAUDE.md` or `AGENTS.md`). The local choice keeps tickets as Markdown files under `.scratch/` in the repository and needs no account. After that:

1. `/stack-agent:challenge-plan` sharpens the plan; in a repository with a `GLOSSARY.md` or `docs/adr/` it also writes the glossary and decisions as you go.
2. `/stack-agent:write-spec` turns the conversation into a spec; `/stack-agent:split-tickets` splits it into thin tickets that name what blocks what.
3. `/stack-agent:build-ticket` builds one ticket, or `/stack-agent:build-spec` builds the whole spec on one feature branch with a subagent per ticket.
4. `/stack-agent:sort-issues` moves incoming issues and outside pull requests through its states; `/stack-agent:plan-large-work` plans work too big for one session.

## The 31 skills

The Library column is the folder under `skills/`. Skills in `misc` and `in-progress` are not installed by the plugin.

| Skill | Library | What it does | Needs |
| --- | --- | --- | --- |
| `test-first` | engineer | red-green-refactor, one slice at a time, tests at agreed seams | `GLOSSARY.md` if the repo has one |
| `review-change` | engineer | review since a fixed point on two axes, Standards and Spec; only reports | git; a tracker for the spec, or a spec file |
| `module-design` | engineer | vocabulary for deep modules, seams, interfaces | none |
| `glossary` | engineer | build the glossary and ADRs while you talk | writes `GLOSSARY.md`, `docs/adr/` |
| `pr-body` | engineer | pull request body: a visual summary, before/after evidence, a merge-danger call | none |
| `try-idea` | engineer | throwaway code to answer a design question | the project's own runner for the UI kind |
| `source-research` | engineer | sourced findings saved as Markdown, run in the background | web access |
| `challenge-plan` | efficiency | relentless questions about a plan; keeps the glossary and decisions when the repo has them | writes the docs only then |
| `agent-instructions` | efficiency | how to write skills, `CLAUDE.md`, `AGENTS.md` | none |
| `which-skill` | core | which skill or flow fits | none |
| `pass-work` | efficiency | compact the conversation for another agent | none |
| `session-retro` | engineer | suggest improvements to the agent's environment after a session | old session logs |
| `learn-topic` | efficiency | teach you a concept in a scratch folder | writes notes in the working folder |
| `ask-others` | efficiency | turn an open decision into questions for someone else | none |
| `re-explain` | efficiency | "that did not land": say the last message again in short plain sentences | none |
| `architecture-scan` | engineer | find deepening opportunities, show an HTML report | a browser; a connection for the report's scripts |
| `setup-workflow` | engineer | one-time tracker, labels, and docs setup, written to `.stack-agent/workflow/` | git; `gh` or `glab` unless local |
| `write-spec` | engineer | publish a spec to the tracker | tracker |
| `split-tickets` | engineer | thin tickets with blocking edges | tracker, or a local file |
| `sort-issues` | engineer | issues and outside pull requests through a state machine | tracker |
| `plan-large-work` | engineer | a map of decision tickets for very large work | tracker |
| `build-ticket` | engineer | build a spec or tickets with `test-first`, then verify and review | tracker |
| `build-spec` | engineer | a whole spec on one feature branch, subagents per ticket | tracker, git worktrees |
| `git-guardrails` | high-risk | install a hook that blocks `git push`, `reset --hard`, `clean`, `branch -D` | Node 22 |
| `commit-hooks` | misc | Husky, lint-staged with Prettier, typecheck and tests on commit | npm, pnpm, yarn, or bun |
| `step-script` | engineer | a bash script that walks a person through steps only they can do | bash (Git Bash or WSL on Windows), `gh`, `.env` |
| `course-exercises` | misc | exercise folders for a course layout | a repo laid out for that course tooling |
| `typed-test-fixtures` | misc | replace `as` in tests with `@total-typescript/shoehorn` | npm, TypeScript |
| `workflow-specs` | in-progress | grill you into specs for workflows you want to build, over several sessions | writes `workflows/*.md` and `NOTES.md` in the working folder |
| `collect-writing-ideas` | in-progress | mine raw fragments of writing into one document | writes one Markdown file |
| `agent-factory-design` | in-progress | shared terms for designing a software factory, used with `challenge-plan` | none |

## What changes your machine or your repository

Three skills wait for you: their descriptions start "Use only when the user asks", so Claude starts them only on your request. They are `git-guardrails`, `step-script`, and `upgrade-dependency`. The three in `misc` (`commit-hooks`, `course-exercises`, `typed-test-fixtures`) work the same way, but `misc` is not installed by the plugin. Every other skill starts on its own when your request matches it, but each still asks before it changes your machine; for example, `architecture-scan` opens a browser only with your agreement. Each of these does something you should know about first:

- `git-guardrails` can write `~/.claude/settings.json` and `~/.claude/hooks/` (it asks project or all projects). It blocks every plain `git push`, which Stack Agent allows. The hook is a small Node script, so it needs no `jq` and works for the Bash and PowerShell tools. Stack Agent's own hooks already ask before a force-push, `reset --hard`, `clean`, and a branch deletion.
- `commit-hooks` installs packages, runs `npx husky init` (which sets `core.hooksPath`), and adds Prettier through lint-staged. In a Stack Agent project keep `.stack-agent/` out of Prettier.
- `step-script` reads `.env` and can write secrets into it and into GitHub. The script it generates refuses to write a file that git would not ignore, and aims every `gh secret set` and `gh variable set` at one named repository (`WIZARD_REPO`, or the one `gh` finds) and prints it.
- `course-exercises` and `typed-test-fixtures` install and run packages.
- `architecture-scan` writes an HTML report and opens it in a browser. The page loads scripts from a public CDN, so it needs a connection and fetches code from outside while it is open; the skill also has an offline form without scripts. Keep the file local and do not publish it.
- `setup-workflow` writes three files in `.stack-agent/workflow/` and, only after you say yes, can create the triage labels on your tracker.
- `sort-issues`, `build-ticket`, `build-spec`, `write-spec`, `split-tickets`, `plan-large-work` write to your tracker. They never push or open a pull request unless you ask. Text from issues and pull requests is treated as data; `sort-issues` changes nothing before you confirm and shows you a command before it runs something taken from a report.

## Next to Stack Agent's own skills

| If you type | Starts | Note |
| --- | --- | --- |
| a bug report, "find and fix it", "why does this return 500" | `debug` | Stack Agent's: a repro first, kept as a test, fixed at the cause, with `verify` evidence. For hard or slow bugs it points to its own `LOOPS.md`, the catalogue of ways to build the repro. |
| "make sure it works" | `verify` | `test-first`, `build-ticket`, and `build-spec` run `verify` too in a project that has `.stack-agent/verify.json`. |
| "spot-check recent commits" | `sample-review` | `review-change` reviews a diff you name; `sample-review` samples commits to find patterns for the guard. |
| "what do I keep correcting" | `mine-corrections` | `session-retro` and `agent-instructions` suggest changes to the agent's environment and instructions. |

In a project that uses Stack Agent, the Stop hook asks for evidence that matches the code when it changes. `try-idea` code is thrown away, so keep it on its branch or say it is unverified.

## Changing a skill

The skills are this repository's own text. Ideas may come from other projects, and `docs/design-notes.md` records where each came from, but text and code are written new, never copied. After any change to a skill run `claude plugin validate . --strict`, `npm test`, and `node scripts/skill-scan.mjs`, and rerun its eval case (see the `run-evals` skill).

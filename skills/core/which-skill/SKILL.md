---
name: which-skill
description: Use when the user is unsure which skill or flow fits their situation, or asks what this plugin can do. A router over the skills in this plugin that names one skill or flow and its command. Use for "which skill", "what should I use", "ใช้ skill ไหนดี".
argument-hint: "[your situation, optional]"
---

# Which skill fits

Nobody remembers every skill in this plugin. This skill maps a situation to the skill or the flow that fits. It suggests and stops: it names the skill and its command, and the user, or Claude on the user's yes, starts it. Every skill here can be started by Claude from a plain request, or typed as `/stack-agent:<name>`.

## 1. Answer from what exists

The tables below were built from each skill's front matter and can go stale. Before answering, list what is really installed, and before describing what a skill does, read the skill itself. Do not describe a skill from memory.

```bash
ls skills/*/
grep -H -E '^(name|description):' skills/*/*/SKILL.md
```

```powershell
Get-ChildItem skills -Directory -Depth 1 | Select-Object FullName
Select-String -Path skills/*/*/SKILL.md -Pattern '^(name|description):'
```

In a project that uses the plugin, run the same commands in the plugin's `skills/` folder. Skills sit in library folders (`skills/<library>/<name>/SKILL.md`). The plugin ships `core`, `engineer`, `efficiency`, and `high-risk`; `misc` and `in-progress` stay in the repository and are not installed, so a skill found only there is not available to start.

If the user gave a situation, answer with one skill or one flow (section 3), the exact command, and one sentence on why it fits. If they gave nothing, ask what they are trying to do, then answer. Do not print all the tables unasked.

The Library column says which library folder holds the skill.

## 2. The map

### An idea, not yet a plan

| Situation | Skill | Library |
| --- | --- | --- |
| Pressure-test a plan or design by questions | `challenge-plan` | efficiency |
| A design question that only running code can answer | `try-idea` | engineer |
| Look something up in official sources while work goes on | `source-research` | engineer |
| The answer sits in someone else's head | `ask-others` | efficiency |
| Two names for one thing, or a hard-to-undo decision to record | `glossary` | engineer |
| Where a module's interface and seam should go | `module-design` | engineer |
| An effort too big for one session | `plan-large-work` | engineer |

### Planning with a tracker

| Situation | Skill | Library |
| --- | --- | --- |
| Turn a discussion into a spec on the tracker | `write-spec` | engineer |
| Split a spec into thin tickets with blocking links | `split-tickets` | engineer |
| Sort incoming issues and outside pull requests | `sort-issues` | engineer |

### Building

| Situation | Skill | Library |
| --- | --- | --- |
| Build one ticket test-first and send it to review | `build-ticket` | engineer |
| Build a whole spec on one integration branch | `build-spec` | engineer |
| Test-first work without a spec | `test-first` | engineer |
| Turn a spec into failing checks before building | `spec-to-checks` | engineer |
| Restructure code without changing what it does | `safe-refactor` | engineer |
| Upgrade a library or package | `upgrade-dependency` | engineer |
| A new HTTP endpoint (backend-http preset) | `add-endpoint` | core |
| Any database change | `add-migration` | core |
| Which file handles an endpoint (API map) | `api-map` | core |
| You maintain Stack Agent (or a fork) and want to read or act on the lesson issues projects sent back | `lesson-inbox` | core |
| Where a user-facing feature lives in the code | `feature-map` | core |
| How a business process runs end to end, or what a large task touches | `business-flow` | core |
| Hand a large task to the team and get a report back | `office` | core |
| The person approved a proposal from the office coach, or asks to apply a lesson, or the office lead applies a proven proposal | `apply-lesson` | core |

### Finishing and reviewing a change

| Situation | Skill | Library |
| --- | --- | --- |
| Prove a change works before calling it done | `verify` | core |
| Review a branch or PR against the spec and standards | `review-change` | engineer |
| Check a change for security problems | `security-review` | engineer |
| Where a change stands in the SDLC, and what is left before it ships | `sdlc` | engineer |
| A test plan, test cases, or a test report for a change | `stlc` | engineer |
| Write the pull request body | `pr-body` | engineer |
| Spot-check a random sample of recent commits | `sample-review` | core |

### A bug

| Situation | Skill | Library |
| --- | --- | --- |
| Anything broken, wrong, slow, or flaky | `debug` | engineer |
| Where does this endpoint or feature live, before debugging | `api-map`, `feature-map` | core |

### Keeping the agent's environment healthy

| Situation | Skill | Library |
| --- | --- | --- |
| Look back over a session and fix the environment | `session-retro` | engineer |
| This session went wrong; make the lesson permanent | `reflect` | core |
| The same mistake keeps coming back; make it impossible | `correct` | core |
| Find repeated corrections in past sessions | `mine-corrections` | core |
| Check that an edited skill still helps | `run-evals` | core |
| Find modules worth deepening | `architecture-scan` | engineer |
| Write or fix a skill, `CLAUDE.md`, or `AGENTS.md` | `agent-instructions` | efficiency |

### In the middle of a conversation

| Situation | Skill | Library |
| --- | --- | --- |
| The last message did not land; say it again, simply | `re-explain` | efficiency |
| Move the work to a fresh session | `pass-work` | efficiency |
| Learn a concept over several sessions | `learn-topic` | efficiency |
| Not sure which skill fits, or what the plugin can do | `which-skill` | core |

### One-off setup

| Situation | Skill | Library |
| --- | --- | --- |
| Set up Stack Agent in a repo | `stack-agent-init` | core |
| Set up the issue tracker, triage labels, domain docs | `setup-workflow` | engineer |
| Block dangerous git commands with a hook | `git-guardrails` | high-risk |
| A procedure only a human can do (credentials, dashboards) | `step-script` | engineer |

## 3. Typical flows

- **Idea to shipped change:** `challenge-plan`, then `/stack-agent:write-spec`, `/stack-agent:split-tickets`, then `/stack-agent:build-ticket` per ticket or `/stack-agent:build-spec` for all of them, then `review-change`, then `pr-body`. A small change skips the spec and tickets: `challenge-plan` if it is unclear, then `/stack-agent:build-ticket` on a described task or `test-first`.
- **An idea that needs running code first:** `challenge-plan`, `try-idea`, carry the answer back, then continue as above. The prototype and the main work can live in different folders; `/stack-agent:pass-work` carries the answer between sessions.
- **Bug:** `debug`. After the fix, `/stack-agent:session-retro` asks what would have prevented it. If the finding is that nothing could lock the bug down, that is a job for `/stack-agent:architecture-scan`.
- **A large, foggy effort:** `/stack-agent:plan-large-work` charts a map of decision tickets and resolves them one at a time. It plans and does not build. When the map clears, go to `/stack-agent:write-spec`, not straight to implementation, unless the effort turned out small.
- **Incoming issues:** `/stack-agent:sort-issues` is only for issues the user did not write. Tickets from `split-tickets` are already ready: do not triage them.
- **A new repo:** `/stack-agent:stack-agent-init`, then `/stack-agent:setup-workflow` if the team plans with a tracker.

The tracker family (`write-spec`, `split-tickets`, `sort-issues`, `plan-large-work`, `build-ticket`, `build-spec`, and in part `review-change`, `pr-body`, `try-idea`) reads `.stack-agent/workflow/`. Run `/stack-agent:setup-workflow` once first; it writes `tracker.md`, `triage-labels.md` and `domain.md` there. Without it these skills stop and say so.

## 4. When nothing fits

Say so plainly: "none of these skills fits that". Then do one of two things. Offer to do the task directly without a skill, or, if it is a job that will recur, suggest `agent-instructions` to write a new skill. Do not stretch a nearby skill over a request it was not made for, and do not invent a skill name that `ls skills/*/` does not show.

## 5. Where to cut the context

For the choice between carrying on, `/compact`, `/clear`, a handoff note, or a subagent at the end of a phase, read [PHASE-BOUNDARIES.md](PHASE-BOUNDARIES.md). One rule here: keep grilling, the spec, and the tickets in a single conversation, so all three build on the same reasoning. Start each `/stack-agent:build-ticket` fresh from its ticket. Run `/stack-agent:session-retro` in the session it looks back on, before clearing.

## Done when

- The answer names one skill or one flow, with the exact command, taken from the skills that exist now.
- A skill from `misc` or `in-progress` is never offered as installed.
- If nothing fit, that was said in plain words.

## Report

Give the command first, then one sentence on why it fits, then any skill that must come before it (usually `/stack-agent:setup-workflow`). Say so if a skill named in the map is missing from `ls skills/*/`.

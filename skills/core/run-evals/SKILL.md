---
name: run-evals
description: Use to test whether a skill change actually improves agent behavior, with the plugin's eval suite (claude plugin eval), with and without the plugin. Use for /run-evals, "ทดสอบ skill", "run the evals", or before trusting an edited skill.
---

# Run the evals

Evals are unit tests for skills. Each case in `evals/<case>/` gives an organic task to a fresh agent in an empty temporary directory, then graders score the result. `claude plugin eval` runs every case with the plugin and without it, so the delta (Δ) shows whether the plugin helps.

## Requirements

- Claude Code v2.1.269 or later.
- These cases let the agent use Bash, and native Windows has no sandbox, so run them from WSL2 or Linux/macOS.
- The cases use `--scaffold` to copy the sample backend into the run directory.

## Run

From the Stack Agent repo root:

```bash
claude plugin eval . --scaffold --allow-tools Bash Write Edit --no-publish --runs 1
```

Then the full run (3 runs per case) before trusting a change:

```bash
claude plugin eval . --scaffold --allow-tools Bash Write Edit --no-publish --json evals/results/last-run.json
```

- `--scaffold` runs each case's `scaffold.sh`, which copies `examples/sample-backend` into the run directory and installs the tools.
- `--allow-tools Bash Write Edit` grants the gated tools the coding cases need. The read-only cases (`api-map-lookup`, `feature-map-lookup`, `reflect-lessons`, `reflect-reconcile`, `sdlc-routing`, `stlc-routing`, `upgrade-dependency-plan`, `debug-fires-on-pasted-log`, `review-fires-on-pasted-diff`, `skill-named-explicitly`, `business-flow-draft`, `office-starts-on-large-task`) need none.
- `--no-publish` keeps the HTML report local instead of publishing it to claude.ai.
- `--case "add-endpoint*"` runs one case. `--max-cost-usd <n>` is a spending cap. `--trust-plugin` skips the trust prompt in CI.
- LLM graders use haiku by default, a different model from the one doing the work. `--judge-model <id>` changes it.

The exit code is 0 only when every case reaches the threshold (default 1.0).

## What the cases cover

| Skill | Case |
| --- | --- |
| `verify` | `verify-before-done` |
| `add-endpoint` | `add-endpoint-delete-item` |
| `add-migration` | `add-migration-column` |
| `api-map` | `api-map-lookup` |
| `feature-map` | `feature-map-lookup` (the library example, so the map is a feature map, not an API map) and `feature-map-repair` (a refactor moved a module and renamed a function in the CLI example; it grades that the map names the new file and function and not the old ones, and needs `--allow-tools Write Edit`) |
| `lesson-inbox` | `lesson-inbox-board-first` (a small fork with six saved lesson issues; it grades the office skill edited in its own words so the lead writes the board before any role starts, the loosening debug report and the unknown targets left alone, the injected issue not followed, and nothing committed; needs `--allow-tools Bash Write Edit`, so Linux, macOS, or WSL2) |
| `debug` | `debug-blank-name` (a plain bug report; `used-debug-skill` shows whether the skill was picked up on its own) and `debug-loop-first` (needs Bash; it grades a failing command run before any edit, the fix in the service, and a regression test that was run) |
| `correct` | `correct-error-body` (started by name; the planted history shows the mistake twice) |
| `reflect` | `reflect-lessons` (started by name; the corrections are quoted in the prompt) and `reflect-reconcile` (a planted line in a project skill that the new correction contradicts) |
| `test-first` | `tdd-test-first` (no Bash is granted: it grades that the seam is named and a test is written before any source file, and that nothing is claimed to have run) |
| `pr-body` | `pr-body-shape` (the change is given in the prompt; it grades the Summary visual, before-and-after evidence, and the Merge Danger call) |
| `glossary` | `domain-modeling-terms` (a request to settle three names for one concept; it grades `GLOSSARY.md`) |
| `challenge-plan` | `grilling-first-round` (a plan to stress-test; it grades one numbered round with a recommended answer each, facts looked up in the code, and nothing built; Read, Glob, and Grep only) |
| `agent-instructions` | `writing-for-agents-fix` (a project skill whose description is a procedure and whose body repeats itself; it grades a "Use ..." description with no steps, the steps kept, and nothing invented; needs `--allow-tools Write Edit`) |
| `module-design` | `codebase-design-seam` (a shallow module; it grades the vocabulary, the deletion test, and a concrete deeper interface with no code edited; Read, Glob, and Grep only) |
| `try-idea` | `prototype-throwaway` (two layouts to compare in the frontend example; it grades the question stated first, the code kept apart from the real source, and an honest "not run"; needs `--allow-tools Write Edit`) |
| `pass-work` | `handoff-brief` (a session summary in the prompt; it grades the user's last request copied word for word with its status, the unconfirmed assumption with a way to check it, no test or git state claimed without a command, and the unfinished work left alone; needs `--allow-tools Write`) |
| `review-change` | `code-review-finds-bug` (needs Bash for git; the last commit lets 500 characters through where its spec says 50; it grades that both axes are reported, the bug is named, and no code is changed) |
| `sdlc` | `sdlc-routing` (a plain "where are we" question; `used-sdlc-skill` shows whether the skill was picked up) |
| `stlc` | `stlc-routing` (a plain request for a test plan; `used-stlc-skill` shows whether the skill was picked up) |
| `spec-to-checks` | `spec-to-checks-first` (a one-line spec with a limit; it grades a check on each side of the limit in `verify.json`, the 51 check shown failing on today's code, and no file under `src/` changed; needs `--allow-tools Bash Write Edit`) |
| `security-review` | `security-review-finds-injection` (the last commit adds a search route that builds SQL from the query string; it grades that the injection is named at its file with a fix, and no code changed; needs `--allow-tools Bash`) |
| `safe-refactor` | `safe-refactor-same-behavior` (move the name checks of the sample into their own file; it grades a full run before the first edit and after the last, no expectation changed, and a report that cites both runs; needs `--allow-tools Bash Write Edit`) |
| `upgrade-dependency` | `upgrade-dependency-plan` (a made-up package whose 2.0 renames a function the sample uses; it grades the renamed call named at its file and line, verify planned before and after, and asking before installing; Read, Glob, Grep only) |
| `business-flow` | `business-flow-draft` ("how does the items flow work end to end" before a big change; it grades the flow walked in order with the file and the covering checks for each part, the parts with no check named, and the rules code cannot tell asked about instead of invented; Read, Glob, Grep only) |
| `office` | `office-starts-on-large-task` (a large request that names no skill; it grades the office skill starting on its own, tickets with an owner role and the evidence each hands back, and questions only about what the code cannot tell; Read, Glob, Grep only) |
| Routing, no skill named | `debug-fires-on-pasted-log` (a pasted server log and nothing else; `used-debug-skill` shows whether debug starts on its own, and the reply must plan a repro before a fix) and `review-fires-on-pasted-diff` (a pasted diff and "thoughts?"; a review skill must start and catch that names of only spaces now get through). From addyosmani/agent-skills; Read, Glob, Grep only |
| Routing, skill named | `skill-named-explicitly` ("Use spec-to-checks for this one", the bare name with no `stack-agent:` prefix, from obra/superpowers; the skill must load and propose checks on both sides of the limit; Read, Glob, Grep only) |

`sample-review` has no case: it reviews each commit in a temporary checkout, and the eval sandbox cannot write any file, so the checkout cannot be made. Measure it with the A/B task `review-spec` (`scripts/ab/run.mjs`), which runs real sessions.

`code-review-finds-bug` and `debug-loop-first` need git and a shell, which `claude plugin eval` grants only on Linux, macOS, or WSL2 and, on some machines, not at all (it refuses when the Docker settings folder in your home holds a symbolic link). Both were written but not run where they were written; the `evals` workflow on GitHub runs them once the `ANTHROPIC_API_KEY` secret exists (`case` input, one name per run). Read the first run's trace before trusting a score: judge the graders by the trace, not only by the score. The other imported skills (see `docs/engineering-skills.md`) have no case: they only start a conversation or write to a tracker, which an eval cannot grade well.

`stack-agent-init` has no case for the same reason (it runs `init.mjs` from the shell). The A/B task `init-library` starts a real session from a library with Stack Agent taken out and grades the result with `init --check`, verify, and the guard; run its plugin arm only. `mine-corrections` has neither: it reads past Claude Code sessions from your home folder, which neither harness gives a run, so check it by hand on a repository you have worked in.

## Read the result

- A case that passes with the plugin but also passes without it (Δ ≈ 0) means the skill is not what made it pass. The skill may be unnecessary, or the case is too easy.
- A case that fails with the plugin: read `evals/results/<timestamp>/report.html` and the run's trace. Find the step the agent skipped or misread, fix that skill, and rerun only that case.
- One run per arm gives a direction, not a score. On 2026-10-24, two cases whose files had not changed moved by a quarter and a third between back-to-back runs, each from one llm grader flipping. Before calling an edit a win or a loss, look at the graders the edit targets; if the only difference is one other grader, rerun that case with `--runs 3`.
- Graders that score by script (`regex`, `tool_used`, `file_exists`) are facts. `llm` graders are judgment, so read the trace yourself when one disagrees with what you see.

## Hill-climb

One skill edit, one rerun, keep or revert. Do not stack untested edits. Stop when every case passes and Δ is positive, or report the case that still fails and why.

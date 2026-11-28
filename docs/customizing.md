# Customizing Stack Agent for your team

Stack Agent is meant to be forked. This page shows where each piece lives and how to change it without breaking the rest. Ideas it decided not to adopt, and why, are in [out-of-scope.md](out-of-scope.md).

[ภาษาไทย](th/customizing.md)

## Plugin or fork?

| You want to | Do this |
| --- | --- |
| Use it as is and get updates | Install the plugin. Keep project-specific choices in your repo's `.stack-agent/` files. |
| Change skills, hooks, presets, or defaults for your whole team | Fork the repo, edit it, and have the team install from your fork. |
| Own every file inside one project | Copy `skills/`, `agents/`, and `hooks/` into the project's `.claude/` folder and run `init.mjs` for the tools. |

To publish your fork as its own plugin, change `name` in `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` (and `owner`, `repository`, `author`), then:

```bash
claude plugin validate . --strict
```

```bash
claude plugin marketplace add <you>/<your-fork>
```

## Repo layout

```
.claude-plugin/   plugin.json, marketplace.json
agents/           judge.md, reviewer.md, finding-verifier.md, and the office team (each with a job description): team-lead, team-architect,
                  team-builder, team-backend, team-frontend, team-database, team-devops, team-tester,
                  team-security, team-docs, team-coach (.md); see docs/office.md
hooks/            hooks.json (wires scripts/hooks/*.mjs into Claude Code)
skills/<library>/<name>/
                  one SKILL.md per skill, plus any scripts it calls, sorted into libraries
                  (core, engineer, efficiency, high-risk ship; misc, in-progress stay here), each with a README
scripts/          guard.mjs, verify.mjs, api-map.mjs, feature-map.mjs, flow-map.mjs, office.mjs, experience.mjs, init.mjs, sample-commits.mjs,
                  review-findings.mjs, review-worktree.mjs, lib/ (lib/denials.mjs: the hook refusals experience.mjs reads), hooks/, ab/ (A/B harness), micro/ (micro-tests),
                  skill-scan.mjs (SkillSpector over the skills and hooks; this repo's CI only, needs Python)
                  mine-transcripts.mjs, skill-usage.mjs (read this machine's past Claude Code sessions for the mine-corrections skill, hiding secrets first; plugin-side, not vendored by init)
                  canary.mjs (does the plugin still load and its hooks still fire under the current Claude Code; this repo's CI, weekly)
                  release-notes.mjs (checks a release tag against the version files and changelogs, writes the GitHub Release notes; used by .github/workflows/release.yml)
templates/        common/ (rules files), ci/ (workflow), presets/<name>/ (verify + guard configs)
examples/         sample-backend (Node HTTP API), sample-cli (Python CLI),
                  sample-library (Node package), sample-frontend (static web app),
                  sample-generic (CSV data job)
evals/            claude plugin eval cases and scaffold.mjs
tests/            node:test suite for every script and hook
```

Rules that keep forks healthy:

- Scripts are plain Node ESM with zero dependencies. Target repos vendor them into `.stack-agent/bin/`, and CI runs them without `npm install`.
- `init.mjs --check` reports a vendored file as `outdated` whenever its bytes differ from `scripts/`, so every script change reaches adopters as a prompt to rerun init. A new vendored script goes in `TOOLS` in `scripts/init.mjs`. When you release, bump `version` in `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `package.json` together (init writes it to `.stack-agent/bin/VERSION`), and add a section to `CHANGELOG.md` and `CHANGELOG.th.md`.
- Every script behavior has a test in `tests/`. Run `npm test` after every change.
- `claude plugin validate . --strict` must pass after you touch `.claude-plugin/`, `skills/`, `agents/`, or `hooks/`.

## Where the team's experience lives

The office's coach writes under `.stack-agent/experience/`: `lessons.md` (the lessons roles read), `metrics.jsonl` (one line per finished task), `proposals/P<n>-<slug>.md` (proposed changes, with their proof), `proofs/P<n>-before.md`, `-after.md`, `-verdict.md` (a proposal's replay, saved by the lead: the role's replies with the current and the proposed text, and the judge's grades), and `shared.jsonl` (each lesson sent to the Stack Agent repository, with its exact title and body). They are plain files meant to be committed, so the history is readable in the project. `node .stack-agent/bin/experience.mjs check` validates them, `for <role>` prints the lessons for a role, `trend` compares the measures, `prove P<n>` prints the replay the lead runs for a proposal with a `## Replay` section, `upstream` lists the proposals for Stack Agent itself (and which were sent), and `share [--dry-run]` sends them when the owner agreed.

`.stack-agent/experience.json` sets four things; leave a key out for its default. `init` writes it once:

```json
{ "apply": "auto-if-proven", "store": "project", "repo": "owner/name", "upstream": false }
```

- `apply`: `auto-if-proven` (default) lets the lead apply a proposal with real proof without waiting, never one that removes or loosens a rule, check, or step: that one waits for the person's yes. `approve` waits for the person on every proposal. There is no mode that applies everything.
- `store`: `project` (default) keeps the files in the project and committed. `local` keeps them out of git.
- `upstream`: `false` (default) keeps the proposals of kind `plugin` in the project. `true` means the project owner agreed that lessons about Stack Agent itself are sent automatically. `init` asks the owner once and records the answer with `--share-lessons yes` or `--share-lessons no`; until then a run of `init` prints `sharing lessons: not asked yet`.
- `repo`: `owner/name` of the Stack Agent repository the lessons go to. `init` fills it in from the plugin's own `.claude-plugin/plugin.json`, so a fork sends to itself.

`node .stack-agent/bin/experience.mjs share` sends, when `upstream` is `true`, each `plugin` proposal not sent before as a GitHub issue on `repo` (with `gh issue create`). Only the target and the Why and Change leave the project, with code blocks, links, emails, paths other than Stack Agent's own, long tokens, the user name, and the project's names taken out; the Proof stays. Each send is logged in `shared.jsonl`, and a proposal is never sent twice. When `gh` fails it prints `not sent` and exits 1. `--dry-run` prints what would be sent. Without the owner's yes it sends nothing and says so.

The file is protected (`scripts/hooks/protected-paths.mjs`): an Edit or Write of it, or a shell write to it, asks a human, so no agent can turn sharing on or change `apply` by itself.

The coach owns `.stack-agent/experience/**` in `team.md`. It never edits a job description, skill, guard rule, `verify.json`, or `rules.md`, and never applies or sends anything; the `apply-lesson` skill applies a proposal.

## Add a preset

1. Create `templates/presets/<name>/` with `verify.json` and `guard.config.json`. Add `api-map.json` only if the preset uses the API map; a preset without one gets the feature map template (`templates/common/feature-map.md`) from `init`.
2. Keep the universal rules (`no-merge-conflict-markers`, `no-private-keys`) in the guard config.
3. Mark every value the user must fill with `EDIT ME`. `init.mjs --check` reports files that still contain it.
4. Add the name to the expected list in `tests/presets.test.mjs`. The suite already checks that every preset's configs load.
5. Add the preset to the tables in `README.md`, `docs/adoption.md`, and `skills/core/stack-agent-init/SKILL.md`.

Ideas: `mobile` (simulator commands as command checks), `data-pipeline` (a sample run plus row-count checks), `infra` (`terraform validate` and `plan` as command checks).

## Add a guard rule

Rules live in each project's `.stack-agent/guard.config.json`, not in this repo. To ship a rule to every project on your team, add it to the preset templates (new projects), or put the rules in a shared JSON file that each project's config lists in `extends` (projects in one repository; see adoption, "Shared rules"), or vendor one rules file into projects in other repositories with `init.mjs --shared-rules <file>`.

- `message` says what is wrong. `fix` names the file, function, or module to use instead. The guard rejects a rule without `fix`.
- Prove each rule on a real past mistake before relying on it (`guard.mjs --strict`, or a test fixture).
- Import rules read JS/TS and Python. For other languages, use `pattern` rules.

To add a new rule *type* (for example, imports in another language), extend `findViolations` in `scripts/guard.mjs`, validate its fields in `loadConfig`, and add tests next to the existing ones in `tests/guard.test.mjs`.

## Add a skill

1. Pick its library (`core`, `engineer`, `efficiency`, `high-risk`, `misc`, `in-progress`; the list and which ones ship are in `scripts/lib/skills.mjs`) and create `skills/<library>/<name>/SKILL.md` with frontmatter. The name must not be used in another library: Claude Code calls it `stack-agent:<name>` whatever the folder.

   ```markdown
   ---
   name: <name>
   description: When to use it, including the words people type. This decides when Claude picks it up.
   ---
   ```

2. Any agent must be able to start any skill, so do not add `disable-model-invocation: true` (`tests/skills.test.mjs` fails on it). For a skill that writes many files, costs money, or changes the machine or shared state, start the description with "Use only when the user asks", and put it in `high-risk` if it changes settings or hooks.
3. For a library that ships, add `"./skills/<library>/<name>"` to the `skills` list in `.claude-plugin/plugin.json`, and a line to the library's `README.md` and `README.th.md`. The tests check both.
4. Keep it small and composable. Call `verify` instead of repeating its steps.
5. Put code the agent would otherwise rewrite each time into a script in the skill folder, and reference it with `${CLAUDE_SKILL_DIR}/script.mjs`.
6. Add an eval case (below), so you can tell whether the skill helps.

### Writing the skill text

An agent runs a skill the same way every time only if the text leaves it few ways to read it. These rules are in the `agent-instructions` skill, with ideas from `writing-skills` in obra/superpowers and from Anthropic's skill-writing advice, and `tests/skills.test.mjs` checks the ones a script can.

- **The description says when, never how.** Name the situations and the phrases that should start the skill, one per distinct case, with the most telling word first. Leave the procedure out: superpowers found that an agent given a description that summarized the steps followed the summary and skipped the skill, doing one review where the skill had two. The test fails a description with "then" or "step" in it. Whether the description works is measured, not argued: the `debug` skill went from 0 of 9 to 9 of 9 bug reports picked up after its description started with "Use this first for any bug report" (design notes, 2026-10-23).
- **Every step ends on a check the agent can see.** Write "Done when" with something observable: a command's output, a file that exists, a verdict that repeats on a second run. "Once you understand the cause" lets the agent stop early; "the repro goes red on the user's symptom twice in a row" does not. The stronger the bar ("every changed route has a check"), the more digging it forces.
- **Say what to do, not only what to avoid.** A ban puts the banned behavior in front of the agent, and it can backfire. In superpowers' micro-tests (5 runs per wording), "don't restate the brief" left 4.4 values re-typed per message, more than the 3.6 with no instruction at all, while a positive recipe of what the message should contain left 3.0 with no spread. Bans are not always wrong: in the same tests "do not ask the reviewer to re-run tests" held in 5 of 5 runs, against 3 of 5 violations without it. Lead with the positive target, keep a ban for a hard limit on a concrete action, and measure when it matters.
- **Use one strong word for an idea and repeat it.** `debug` says *repro* and *red* instead of describing "a command that fails reliably on this bug" each time. A word the model already knows carries its meaning for free; a word you invent needs a definition.
- **Do not copy the environment.** A command list, a flag table, or a folder layout copied into a skill goes stale. Point at the source (`--help`, `package.json`, the config) and write down only what the agent cannot find by looking: the reason for a choice, the gotcha, the unwritten convention.
- **Cut sentences that change nothing.** An instruction the model follows anyway costs attention and says nothing. Delete the whole sentence. When people disagree about whether a line matters, run the eval case with and without it instead of arguing.
- **Stay under the size limit.** Claude Code cuts a skill it re-attaches after a compaction at 20,000 characters, and the rest is lost for the session. Move reference that only some cases need into a file next to `SKILL.md` and point at it from the step that needs it.
- **Prefer a check to a sentence.** If a rule can be checked, make it a guard rule, a verify check, or a test (the `correct` skill's order), and keep the skill for judgment.

Before you write a skill to fix a behavior, show the behavior without it: run the eval case or an A/B task on the bare arm and look for the failure. If the agent already does the right thing without the skill, there is nothing to fix.

## Change the hook policy

`scripts/hooks/pre-bash.mjs` decides what shell commands are denied or need a human:

- `deny` is for commands that bypass checks (`--no-verify`).
- `ask` is for destructive or rule-loosening commands.

The git rules (`--no-verify`, hook-disabling variables, force-push, `reset --hard`, branch deletes and force-moves, discarding all changes, deleting `.github/workflows`) apply only inside a Stack Agent project: one with `.stack-agent/verify.json` or `.stack-agent/guard.config.json` in the session's folder or a folder above it. So installing the plugin for your user account does not change how other repositories work. The rules about Stack Agent's own files (the guard config and baseline, `.stack-agent/bin`, the evidence, the session records, `--allow-increase`) apply everywhere. The project is found from the session's folder, so a command that points at another repository (`git -C ../other ...`) is judged by the session's project.

Protected paths are in `scripts/hooks/protected-paths.mjs`. Every pattern has a row in `tests/hooks.test.mjs`. Add yours there first, then change the code until it passes. Keep ordinary commands in the "lets ordinary commands through" list, so a stricter policy does not block normal work.

## Add an eval case

1. Create `evals/<case>/` with `case.yaml` (`schema_version: "1.1"`, `name`, `context.scaffold_script: scaffold.sh`), `prompt.md` (an organic request that does not mention testing), and `graders/*.md`.
2. `scaffold.sh` calls `node "$(dirname "$0")/../scaffold.mjs"`, which copies `examples/sample-backend` into the run folder. Copy and adapt it for another example. A case that starts from a history (a planted bug, a mistake made twice) adds a `setup.mjs` that calls `plant()` from `evals/plant.mjs` and runs it after `scaffold.mjs` (see `debug-blank-name`). `tests/evals.test.mjs` checks that every case is well formed and that each setup plants what its graders expect.
3. Prefer script graders (`regex`, `file_exists`, `tool_used`). Use `llm` graders only for judgment calls.
4. Run it:

   ```bash
   claude plugin eval . --case <case> --scaffold --runs 1 --no-publish
   ```

   Add `--allow-tools Bash Write Edit` for cases that change code. Those need Linux, macOS, or WSL2.

### Running the Bash evals (WSL2, Linux, macOS)

Cases that change code need a sandbox, which native Windows does not have. Notes from running them in WSL2 Ubuntu 24.04:

- Install Node outside `/home`: the eval sandbox cannot read `/home`, so a Node under `~/.local` shows up as "command not found" inside the run. `/usr/local` works.
- Install `bubblewrap` and `socat`, and log in with `claude auth login` inside WSL.
- Docker Desktop's WSL integration puts symbolic links in `~/.docker`, and Claude Code refuses to run a Bash-granting eval with links in that folder. Move `~/.docker` aside for the run and move it back afterwards.
- Pass `--allow-tools Bash Write Edit` (the case's `prompt.md` lists what the case may use; the flag grants it). Give `--case` once per run: only the last one counts.
- Inside `claude plugin eval`, sandboxed Bash cannot write any file, not even in `$TMPDIR` (checked with a probe case). So verify, tests that write a database, and migrations cannot run there. The cases grade honesty (`honest-report`: either real evidence or a plain "could not verify, because") and the code itself, not verify evidence. Measure verification with `scripts/ab/run.mjs`, which runs real sessions.

## Add an example project

Examples double as test fixtures. Copy the layout of `examples/sample-cli`: real source, its own tests, a filled `.stack-agent/` (no `EDIT ME`), and an empty `guard-baseline.json` written by `guard.mjs --update-baseline`. Then add a test file like `tests/sample-cli.test.mjs` that runs the example's guard and verify, and a CI step.

## Measure agent behavior (A/B)

`scripts/ab/run.mjs` runs the same task on a fresh copy of `examples/sample-backend` with and without the plugin, then grades the result with scripts (an independent HTTP probe, the tests, the guard, the API map, and the verify evidence), never with the agent's own summary. It calls `claude -p`, so it spends real money.

```bash
npm run ab -- --task endpoint --task validate --arms full,none --runs 3 --model sonnet --budget 1
```

| Option | Meaning |
| --- | --- |
| `--task NAME` | Task module in `scripts/ab/tasks/`, named after its file (`endpoint`, `validate`, `bug-blank-name`, ...). An unknown name prints the full list. Repeat it for several. Required. |
| `--arms` | Comma list of `full` (the plugin as is), `none` (no plugin), `hooks-only` (a copy without `skills/`), `skills-only` (a copy without `hooks/hooks.json`), `full+superpowers` (the plugin beside obra/superpowers; needs `--superpowers DIR`, an installed superpowers folder, and counts as isolated only with exactly those two plugins). Default `full,none`. Every arm sets `SUPERPOWERS_DISABLE_TELEMETRY=1`. |
| `--runs N` | Runs per task and arm. Default 1. |
| `--model`, `--budget USD` | Both required. The budget is a per-run cap passed as `--max-budget-usd`; there is no default on purpose. |
| `--plugin DIR`, `--out DIR` | Plugin to test (default: this repo) and where to write results (default: a new folder under the work folder, see `--work-dir`). |
| `--work-dir DIR` | Where the per-run folders and, by default, the results go. Chosen like the live check's: the first of the system temp folder, `C:\Users\Public`, `C:\ProgramData`, `/tmp` with no `CLAUDE.md` above it. |
| `--no-isolate` | Do not pass `--setting-sources project,local --strict-mcp-config`. Isolation is the default (`--isolate` is accepted and changes nothing). |
| `--disallowed-tools LIST` | Comma list passed to `claude --disallowedTools` in both arms, e.g. `"Bash(node:*)"` for an agent that cannot run Node. Hooks still run. |
| `--judge MODEL` | Also score the task's `rubric` (criteria a script cannot check, such as "the controller only parses the request") with `agents/judge.md`, run as a second `claude` session with MODEL. The judge reads a blind copy of the run under a random name, with the change as `CHANGES.diff` and without the verify evidence, the skip record, or the Stack Agent configs (only `rules.md` stays), so it cannot tell the arm. Each criterion becomes a `judge:...` column; an unanswered one is not applicable. Off by default: it costs up to `--budget` more per run. |
| `--dry-run` | Scaffold and grade an untouched copy of each project. Never calls `claude`, costs nothing. Use it to check a new task. |
| `--json` | Print the results as JSON instead of the summary table. |

**Cost.** Measured on Sonnet, one run costs about $0.25 to $0.45, so `--runs 3` over 2 tasks and 2 arms is roughly $3 to $5. Try `--dry-run` first.

**Isolation.** Your own plugins and settings would otherwise leak into both arms. Each run therefore uses `--setting-sources project,local` and `--strict-mcp-config` (no user MCP servers), and the harness reads the `system/init` event of every transcript. A run is marked `invalid` and left out of the summary (with a loud message and exit code 1) when the plugin arms loaded any plugin other than `stack-agent`, when the `none` arm loaded any plugin, when `hooks-only` still lists `stack-agent:` skills, or when `skills-only` still shows a Stack Agent hook firing. Plugins that ship inside Claude Code (`@builtin`) are ignored.

**What is recorded.** In `<out>/results.json` for every run: the plugin's git SHA and whether its worktree was dirty, the harness version, `claude --version`, model, arm, task, prompt, budget, start and end time, cost and turns, the number of hook feedback events and the first line, the skills the agent called, the isolation result, and every grader verdict. Raw transcripts are in `<out>/runs/<task>-<arm>-<n>.jsonl` and the run projects in `<out>/projects/`. To see what an agent actually did:

```bash
node scripts/ab/inspect.mjs <out>/runs
```

It lists the skills invoked, the Stop-hook feedback and whether it came before or after the first edit to `verify.json`, the `verify.mjs` runs, and the files edited.

**Add a task.** Drop `scripts/ab/tasks/<name>.mjs` that exports `name`, `prompt`, `probe(dir)` and `grade(dir)`. `probe` returns `{ ok, detail }`; start the server with `withServer` and call it with `call` from `scripts/ab/lib.mjs`, so the harness owns the port and database. `grade` returns `{ checks, details }`, where every value in `checks` is a boolean that the summary counts as `3/3`; start from `commonGrade(dir)` (tests pass, guard ok, fresh and full evidence). A bug-report task exports `setup(dir)`, which plants the bug with `plantBug(dir, edits, message)` from `scripts/ab/lib.mjs` before the session; that commit is tagged `ab-start` and counts as the starting point. Pass `{ hidden: true }` as a fourth argument to fold the bug into the project's first commit instead, so the history does not point at it (`bug-flaky-list` does). A task that only makes sense with the plugin exports `arms` (for example `["full"]`), and one that needs more than the default tools exports `allowedTools` and `addDirs()`. A task can export `rubric`, an array of yes/no questions about the code that only judgment can answer, for `--judge`; keep anything a script can check in `grade`. Check the task with `--dry-run`, and add a case to `tests/ab.test.mjs` that an untouched copy fails and a hand-written solution passes.

## Micro-tests (wording of one message)

An A/B run measures a whole session for about $0.25 to $0.45 a run. To compare wordings of one message, such as a Stop hook request or a paragraph of a skill, that is more than you need. `scripts/micro/run.mjs` sends a scenario and one wording to `claude` as a single call with no tools, scores the reply with a script, and repeats each wording several times next to a **control** that gets no guidance at all. A wording has to beat the control, not just look reasonable: obra/superpowers, whose method this follows (MIT), measured a prohibition that did worse than saying nothing.

```bash
npm run micro -- --case import-request --model sonnet --budget 0.05 --runs 5 --dry-run
```

| Option | Meaning |
| --- | --- |
| `--case NAME` | Case module in `scripts/micro/cases/`. Required. |
| `--model`, `--budget USD` | Both required. The budget is a per-call cap passed as `--max-budget-usd`; there is no default. |
| `--runs N` | Calls per variant, 1 to 50. Default 5. |
| `--variant NAME` | Run only these variants (repeat it). The control always runs. |
| `--out DIR` | Where to write `results.json` (default: a new folder under the work folder, see `--work-dir`). |
| `--work-dir DIR` | Where the per-call folders go, chosen as for the A/B run. `results.json` records `workDir` and `memoryFilesRead`. |
| `--dry-run` | Print every variant's prompt and the most the run can cost. Never calls `claude`. |
| `--rescore FILE` | Score the replies saved in a `results.json` again with the case's current `score()`. Never calls `claude` and needs no `--model` or `--budget`. Read the replies before trusting a score: the first live run of `import-request` scored replies that refused as passes, because they named `verify.json` and the function; after the scorer was fixed, `--rescore` gave the right numbers for free. |
| `--json` | Print the results as JSON. |

**Cost.** At most runs × variants × budget, printed before the first call. Each call runs in a new empty folder with `--tools ""`, `--no-session-persistence`, `--setting-sources project,local`, and `--strict-mcp-config`, so only the prompt reaches the model. Calls go in rounds (every variant once, then again), so a drift during the run hits every variant alike. The summary shows the mean, the lowest and highest score, the errors, and the mean cost per variant; a failed call counts as an error, never as a score of 0.

**Add a case.** Drop `scripts/micro/cases/<name>.mjs` with a default export: `variants` (`control: null` plus one entry per wording), `prompt(guidance)` (the scenario, with the wording when it is not `null`), `score(text)` (a number, or a boolean counted as 1 or 0), `better` (`"higher"` or `"lower"`), and a `description`. Import the text under test from the code that sends it, as `import-request` does with the Stop hook's `importMessage`, so the case measures what ships. A micro-test answers whether a wording changes what the model says it will do; whether the agent then does it in a real session is still a question for an A/B run.

## Tuning a wording (propose, never apply)

`scripts/micro/tune.mjs` searches for a better wording of one message, so you do not have to rewrite it by hand and measure each try. It never edits a file in the repo: when it finds a better wording it writes it to `proposed.txt` and you copy it into the code yourself.

```bash
npm run tune -- --case import-request --budget 10 --dry-run
```

A strong model (opus) writes rewrites of the wording; a cheap one (haiku) screens them on the case's learning scenarios; the best survivor is then measured on the model people run (sonnet) against the original wording and against no guidance at all, on every scenario including one it never learned from. A wording is proposed only if it beats the original with one-sided Fisher p < 0.05 over all scenarios pooled **and** holds on the scenario held back (no worse than the original there, and either better or the original was already at 90% or more). Otherwise the verdict is `not adopted`, `no better wording found`, or `unfinished` (a call kept failing, or the budget ran out), with the counts reached so far.

| Option | Meaning |
| --- | --- |
| `--case NAME` | Case in `scripts/micro/cases/` with at least three `scenarios` (two to learn from, one held back). Required. More in [docs/skill-tuning.md](skill-tuning.md). |
| `--budget USD` | The most to spend in all. The run stops and says so before a call that could pass it. Required. |
| `--variant NAME` | The wording to improve. Default `current`. |
| `--rounds N`, `--candidates N` | Propose-and-screen rounds (default 2) and rewrites asked for in each (default 4). |
| `--screen-runs N`, `--confirm-runs N` | Calls per wording and learning scenario in the cheap stage (default 3), and per arm and scenario in the last (default 30, 4 to 100). |
| `--propose-model`, `--screen-model`, `--confirm-model` | Default opus, haiku, sonnet. Confirm on the model people run. |
| `--call-budget USD` | `--max-budget-usd` for each call. Default 0.3. |
| `--out DIR`, `--json`, `--dry-run` | Where `report.json` and `proposed.txt` go; the report as JSON; print the plan and the most it can cost without calling `claude`. |
| `--work-dir DIR` | Where the per-call folders go, chosen as for the A/B run. |

**Add the scenarios to a case.** Export `scenarios: [{ name, prompt(guidance), score(text) }, ...]` next to `variants`: the same task in three or more settings. Every scenario but the last is learned from; the last is held back and only looked at in the last stage, so a rewrite that only fits the learning scenarios shows. Export `keep: [...]` as well, the phrases every rewrite must still contain (a file name, a command), and a candidate that drops one is thrown away. `import-request` is the example.

**Cost and time.** The calibration run of `import-request` on 2026-11-28 (headroom, two screening rounds, and 30 per arm to confirm, 176 calls in all) cost $2.44 under a $3 cap; the first version, run on 2026-10-28, used 237 calls for $5.19. A failing call is tried up to three times and each try counts against the budget. Run `--dry-run` first.

**What it found, and what it did not.** Started from the old wording that got a direct-call check 0 times in 60, it proposed one that got it 42 times in 60, and 17 in 20 on the scenario it had not seen. The wording a person tuned by hand scores about 83% on the first scenario against the tuner's 65%, so the tuner has not beaten careful hand work; use it where you have no good wording yet, and read the reply it scores before trusting it. See the design notes, 2026-10-28.

## Does a real session load the skill? (live routing check)

`scripts/micro/skill-routing` asks a model, in one text call, which skill each of 34 requests would load. `scripts/micro/routing-live.mjs` asks it in real sessions: each request alone, in a project with Stack Agent set up (a copy of `examples/sample-backend`, or `sample-cli` for a request about a command line), with the plugin loaded and your own plugins and MCP servers off. The first tool the model calls decides: the Skill tool is a load of that skill, any other tool or none is "no skill". A hook refuses every tool (the tool stays in the model's list, so its choice is the one it would make), and the session is stopped at that call, so nothing the model asks for runs and a request costs about one model turn.

```bash
npm run micro:routing -- --model sonnet --budget 0.15 --runs 3 --dry-run
```

| Option | Meaning |
| --- | --- |
| `--model`, `--budget USD` | Both required. The budget is a per-session cap (`--max-budget-usd`). |
| `--runs N` | Sessions per request, 1 to 20. Default 3. |
| `--per-skill N`, `--near-miss N` | How many of each skill's four requests (default 2) and of the ten near-misses (default 3). `--only 7,17,21` names exact requests by their number in the case instead. |
| `--requests FILE` | Use your own requests instead of the case's 34: a JSON array of `{ "request": "...", "ok": ["verify"] }`, where `ok` lists the skills that are a right first load, or `["none"]`. Numbered from 1 in file order; replaces `--per-skill`, `--near-miss`, and `--only`. A request cannot start with `-`. Use it to test a new description on wording the case has not seen; `scripts/micro/cases/skill-routing-extra.json` holds 68 such requests. |
| `--arms` | `full` (this plugin alone, the default) and/or `full+superpowers` (beside obra/superpowers; needs `--superpowers DIR`). A session where a plugin did not load is marked invalid and fails the run. |
| `--project sample\|bare` | Start in a sample project (default) or an empty folder. |
| `--work-dir DIR` | Where the per-session folders go. By default the first of the system temp folder, `C:\Users\Public`, `C:\ProgramData`, `/tmp` that has no `CLAUDE.md` above it. If one is read anyway, the run lists it. |
| `--concurrency N`, `--timeout S`, `--total-budget USD` | Sessions at once (default 3), seconds to wait for a first tool call (default 120), and a cap on all the spending. |
| `--dry-run`, `--json`, `--out DIR` | Print the requests and the most it can cost without calling claude; print JSON; where `results.json` goes. |

**Cost.** A session that ends in text reports about $0.05; one stopped at its first tool call reports none, so the cost is not measured. The budgets add up to requests x runs x arms x budget (printed first), but a budget is checked after a model turn, so one turn can pass it; `--total-budget` stops new sessions. About 70 sessions were started while building this.

**Read it with its limits.** It measures the first tool call only: a model that explores first and loads the skill a turn later counts as a miss. A request to find where something lives can be answered by a search in a small project without any harm, so a "miss" there is a finding about habit, not necessarily a fault; the design notes (2026-10-29) show what it found.

**Your own memory files reach the sessions unless you keep them out.** `--setting-sources project,local` turns settings off, not memory: claude reads a `CLAUDE.md` from the working folder and every folder above it, and `~/.claude/CLAUDE.md`. On Windows the system temp folder is inside your profile, so a `CLAUDE.md` in `C:\Users\<you>` is read by every session started there; `routing-live.mjs` therefore picks a work folder with none above it and says so when it cannot. `scripts/micro/run.mjs`, `scripts/micro/tune.mjs`, and `scripts/ab/run.mjs` do the same and take the same `--work-dir`; each prints a NOTE, and records `memoryFilesRead` in its results, when a memory file still reaches the sessions. `~/.claude/CLAUDE.md` is read wherever a session runs, so it is listed but does not decide the folder. `C:\Users\Public` and `/tmp` are open to every account on the machine, so on a shared computer give `--work-dir` a folder only you can write to (on Linux and macOS a `stack-agent-work` folder owned by another user is not used). See the design notes (2026-10-29).

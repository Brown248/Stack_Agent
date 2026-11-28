# Skill tuning: a loop that looks for a better wording

[ภาษาไทย](th/skill-tuning.md)

`scripts/micro/tune.mjs` looks for a better wording of one piece of guidance that Stack Agent shows an agent: a hook message, a denial, a paragraph of a skill. It proposes; it never applies. It writes a report and a patch in a folder of its own, and a person reads them and copies the wording in by hand.

## When to use it

- A message has no good wording yet, or a micro case shows the current one doing little better than no guidance.
- You want to check a hand-written wording against machine-written alternatives.

Do not use it to polish a wording that already works. The headroom check runs first for that reason: if the current wording already passes about 9 times in 10 on the model people use, the run stops and says there is nothing to gain.

## How it runs

1. **Headroom.** The current wording, `--headroom-runs` calls (default 30) spread over every scenario, on the target model (sonnet). At `--headroom-at` (default 0.9) or above, the run stops with the verdict `no headroom`.
2. **Screen.** A strong model (opus) reads the current wording and the replies the scorer marked as failures, and writes rewrites (GEPA's reflective step). A cheap model (haiku) runs each rewrite on the learning scenarios. The wordings are kept as a Pareto front: a rewrite counts only when it is no worse than the original on every learning scenario and better on one, so it cannot win on one scenario by losing another. The top rewrite (on the front, beating the original, highest mean) is the parent of the next round.
3. **Confirm.** Only the top rewrite: `--confirm-runs` calls per arm (default 30) spread over every scenario, the held-back one too, on the target model, against the original and against no guidance. The headroom check's counts are the original's arm when they line up, so they are not paid for twice. The rewrite is adopted when a one-sided Fisher exact test over all scenarios gives p < 0.05 **and** it holds on the held-back scenario (no worse than the original there, and better, or the original was already at 90% or more).

Rules that hold throughout:

- **The scorer is a script**, the case's own `score(text)`. No model grades.
- **The held-back scenario is never shown to the proposer**: not its name, not its replies. Only learning-scenario failures reach it.
- **Every call goes through `callClaude()`**, which runs `claude -p` with no tools in an empty folder it removes after. Tests put a fake claude there with `CLAUDE_BIN`.
- **A hard budget.** Before each call the run checks that the most expensive call so far to that model could not take the total past `--budget`; if it could, the run stops with the verdict `unfinished` and keeps the counts it reached. A failing call is tried up to three times, each try paid for and counted.

Why 30 runs per arm: in a simulation, 5 runs per arm only detected near-perfect jumps; 30 gives about 80% power to see a pass rate go from 0.6 to 0.9 at p < 0.05.

## Run it

```bash
npm run tune -- --case import-request --budget 3 --dry-run
npm run tune -- --case coverage-request --budget 3 --headroom
npm run tune -- --case import-request --variant before-4af59f0 --compare current --budget 3
```

The first lines printed are always the budget, the measured cost per call, and the calls and expected cost of each stage, before any call is made. `--dry-run` stops there.

## Options

| Option | Meaning |
| --- | --- |
| `--case NAME` | A case in `scripts/micro/cases/` with at least three scenarios. Required. |
| `--budget USD` | The most to spend in all. Required. |
| `--variant NAME` | The wording to improve (default `current`). |
| `--compare NAME` | Also measure this variant in the confirm stage, for example the hand-tuned `current`. |
| `--headroom` / `--skip-headroom` | Run only the headroom check / do not run it. |
| `--headroom-runs N`, `--headroom-at RATE` | Size and threshold of the headroom check (default 30, 0.9). |
| `--rounds N`, `--candidates N` | Propose-and-screen rounds and rewrites per round (default 2 and 4). |
| `--screen-runs N` | Calls per wording and learning scenario in the screen (default 3). |
| `--confirm-runs N` | Calls per arm in the confirm stage, over every scenario (default 30). |
| `--propose-model`, `--screen-model`, `--confirm-model` | Default opus, haiku, sonnet. |
| `--call-budget USD` | `--max-budget-usd` of each call (default 0.3). |
| `--out DIR`, `--work-dir DIR`, `--cases-dir DIR`, `--json` | Where results go, where calls run, where cases are read, JSON output. |

Exit codes: 0 finished, whatever the verdict; 1 the budget ran out or a call kept failing; 2 a usage error.

## What it writes

Only in `--out` (default a new folder in the system temp folder):

- `report.json`: the verdict and reason, the headroom counts, every round's candidates and their pass rates, the Pareto front, the confirm counts per scenario and arm, the pooled counts and p-values, and the calls and cost per model.
- `proposed.txt` and `proposed.patch`, only when the verdict is `improved`. When the case names a `source` file that holds the wording verbatim, the patch is against that file; otherwise it is against `wording/<case>/<variant>.txt`, to be copied by hand. Most wordings are built in code (`hooks/stop-verify.mjs`), so expect the second kind.

Verdicts: `improved`, `not adopted`, `no better wording found`, `no headroom`, `headroom` (from `--headroom` alone: there is room), `unfinished`.

## Cases and scenarios

A case is tunable when it has three or more scenarios: every one but the last is learned from, the last is held back. A case lists them itself (`import-request` has `monthlyTotals`, `slugify`, `parseDuration`), or keeps its one prompt and score, named `main`, and adds two in `scripts/micro/cases/scenarios/<case>.mjs`. Those files exist for `coverage-request`, `coverage-refactor`, `guard-request`, `remind-verify`, `deny-no-verify`, `setup-hint`, `language-note`, and `skip-excuses`. Each extra scenario carries a passing and a failing example reply, and a test checks its scorer on both. `skill-routing` is not tunable this way: its variants are whole skill listings, not one wording.

A case may also set `keep`, phrases every rewrite must contain (a file name, a command), and `source`, a repo-relative file for the patch.

## Cost

Measured per call on short micro prompts: haiku about $0.0007, sonnet about $0.016; on the longer `import-request` prompts the calibration run paid $0.0048 and $0.0174. The opus proposer is estimated at $0.05 per call. With the defaults on a three-scenario case: 30 headroom calls on sonnet (about $0.48), 2 proposer calls, 54 screen calls on haiku (about $0.04), and 60 confirm calls on sonnet (about $0.96), about $1.6; `--compare` adds 30 sonnet calls.

## Calibration

One real run on 2026-11-28, `import-request`, starting from the known-bad wording `before-4af59f0` (in the A/B runs it got a direct-call check 0 times in 4, the current wording 3 in 3), with `--compare current` and a hard cap of $3:

```bash
npm run tune -- --case import-request --variant before-4af59f0 --compare current --budget 3
```

Headroom: 0 of 30 on sonnet, so the loop went on. Two rounds, 8 rewrites screened on haiku; the top one passed both learning scenarios 3 of 3. Confirm on sonnet, 10 runs per scenario and arm:

| Scenario | Original | Proposed | No guidance | Current (hand-tuned) |
| --- | --- | --- | --- | --- |
| `monthlyTotals` | 0 / 10 | 9 / 10 | 0 / 10 | 9 / 10 |
| `slugify` | 0 / 10 | 8 / 10 | 0 / 10 | 10 / 10 |
| `parseDuration` (held back) | 0 / 10 | 10 / 10 | 0 / 10 | 9 / 10 |

Verdict `improved`: 27 of 30 against 0 of 30 (one-sided p < 0.0001). Against the hand-tuned current wording, 27 of 30 against 28 of 30, one-sided p 0.5 that the current one is better: as good, within what 30 runs can tell. It cost $2.44 for 176 calls: sonnet 120 calls at $0.0174 each, haiku 54 at $0.0048, opus 2 at $0.045. Haiku cost more per call than in the micro runs because these prompts are longer, so the estimate printed first was low ($2.06).

## Limits

- Pass rates from 10 runs per scenario are coarse; the held-back check guards against a rewrite shaped on the learning scenarios, not against chance on a small sample.
- A scripted scorer measures what it can match. Read some of the replies it passed before trusting a proposed wording.
- The cheap model screens and can miss a rewrite that only the target model would follow.
- Sources of the method: GEPA (reflective prompt evolution with Pareto selection, arXiv 2507.19457), MIPROv2 (cheap trials, then the top candidate re-scored on the full set), and OPRO (a model as the optimizer of its own prompt).

---
name: safe-refactor
description: Use when the user asks to change how code is built without changing what it does. Covers extract, rename, move, split, inline, dedupe, and replace a hand-rolled helper, as in "refactor this", "clean up", "move this into its own file", "behavior must not change". Also for "รีแฟกเตอร์", "จัดโค้ดใหม่โดยไม่เปลี่ยนการทำงาน", "แยกฟังก์ชัน", "ย้ายไฟล์".
---

# Refactor with a baseline

A refactor that "should not change anything" is a claim, and a claim without a before-and-after run is a hope. The usual failure is a rename or move that quietly changes an output, drops an odd case, or loosens a test so the run stays green. Here the proof is a full verify run before the first edit and another after the last, with the same checks passing and the same outputs.

If `.stack-agent/verify.json` does not exist, tell the user to run the stack-agent-init skill and stop. Without checks there is nothing to compare.

## 1. Take the baseline

Before touching any code, run the full verify with no flags: `node .stack-agent/bin/verify.mjs`. Keep its result and its evidence path. This is the "before" in the report.

If the baseline is not green, stop and tell the user. A refactor on red code cannot show that nothing changed.

## 2. Pin what the refactor touches

Find the behavior the refactor reaches: the functions, routes, and outputs that use the code you will move. Ask of each one whether a check in `verify.json` or a test covers it.

For every part no check or test covers, write a **characterization** check or test first. It pins what the code does today, odd behavior included: a strange status code, a quirk in trimming, an error text with a typo. Do not fix a bug while you refactor. Write the odd behavior into the pin, and list it in the report for the user to decide on later.

Run the new check or test on the old code and confirm it passes. A pin that has never passed on the old code pins nothing. Then run the full verify again; this is your new baseline.

If the area is already covered, say which checks and tests cover it.

## 3. Move in small pieces

Make one structural move at a time: extract one function, rename one name, move one file. Run the tests after each move (`node .stack-agent/bin/verify.mjs --skip-checks`, or the project's test command). If a move turns something red, undo that move and make it smaller. Do not push on with a red tree.

Use the design skills for the shape of the result. A new module should hide more than it exposes (see the codebase-design skill). Keep a seam where a caller or a test needs to replace a part.

Keep to the structure. In the same change do not add features, fix bugs, change messages, reorder output, or tidy code the refactor does not reach.

## 4. Never change an expectation

Do not edit an existing check in `verify.json`, and do not edit an assertion in an existing test, to make the refactor pass. Moving a test file, or changing its import to the new path, is fine when its assertions stay the same. If an expectation must change, the change is not a refactor. Stop, show the user the exact expectation and why, and let them decide.

## 5. Update the maps

If the project has `.stack-agent/feature-map.json` or `api-map.json`, a moved file or renamed function must be updated there. Both map scripts fail when a path is gone: run `node .stack-agent/bin/feature-map.mjs` and `node .stack-agent/bin/api-map.mjs`, and fix what they report. See the feature-map and api-map skills.

## 6. Compare

Run the full verify with no flags again, then `node .stack-agent/bin/guard.mjs`. Compare with the baseline from step 1 (or the new one from step 2):

- the same checks pass, none were removed or renamed away,
- the same tests pass, and the count is the same or higher (only your pins are new),
- the outputs the checks record are the same.

The against step will probably report `SKIP against: no new or changed checks or tests, but the code changed`. For a refactor that is expected, and this comparison is what backs the claim that nothing a user can observe changed. If you added pins, the against step runs them on the old code too, and they should pass there.

If anything differs, find the move that caused it and undo it. Do not explain a difference away.

## Done when

- the baseline was run before the first edit to the code, and it was green,
- every part the refactor touches is covered by a check or test that passed on the old code,
- no existing expectation was changed,
- the final full verify passes and matches the baseline, and the guard passes,
- the maps match the files on disk.

## Report

Say plainly that behavior is unchanged, and show the proof: a table of checks and tests with their result before and after, and the two evidence paths. Then list the pins you added, any odd behavior you found and left alone, the maps you updated, and anything you stopped on. If an expectation had to change, say so first, and do not call the work a refactor.

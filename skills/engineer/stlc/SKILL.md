---
name: stlc
description: Use when asked about the software testing life cycle (STLC), a test plan, test cases, test coverage, or a test report for a change, and for "วางแผนทดสอบ", "เคสทดสอบ", "สรุปผลทดสอบ", or "how should we test this" before running verify.
---

# STLC: from what changed to a test report

Six phases, from requirements to closure. ISTQB names seven activities instead (planning, monitoring and control, analysis, design, implementation, execution, completion) and says they overlap and repeat; here monitoring is rerunning as you go. Keep the plan and the cases in your reply, not in a document, unless the user asks for one. Running the cases is the verify skill's job: this skill decides what to run and reports what it showed.

## 1. Requirement analysis

List each behavior the change adds or changes as one line: an input and the expected result. Include what must be refused (bad input, a missing field, no permission, an unknown flag). Done when every behavior has a line, and each one you could read two ways has the user's answer.

If `.stack-agent/flow-map.md` exists, read the flows this work touches, and list a behavior for each part and each failure branch of those flows; for large work without one, call the Skill tool with `business-flow` first.

## 2. Planning

Say what this round tests and what it does not, with the reason for each item left out (it needs a third-party key, it is not part of this change). Pick where each behavior is proven: a check in `.stack-agent/verify.json` for what a user observes (a request, a command), a test in the project's suite for logic a user cannot reach directly. Done when every behavior from phase 1 is either assigned a place or listed as not tested with a reason.

## 3. Case design

For each behavior write named cases:

- the success case,
- at least one refusal,
- at a limit, both sides of it: the largest value accepted and the first value refused (50 and 51 characters for "at most 50"),
- an empty or missing input when the behavior reads one.

Name each case after what it checks (`reject-name-51`, `accept-name-50`). Done when every behavior from phase 1 maps to at least one named case, and every limit has a case on each side.

## 4. Environment

Use what `.stack-agent/verify.json` already starts (`server`, `baseUrl`). A check runs the program the way a user does, not an internal function, unless nothing a user runs reaches the code yet (see `/stack-agent:verify`). Done when `node .stack-agent/bin/verify.mjs --skip-tests --check <name>` runs one of the new cases, red or green.

## 5. Execution

Run the cases with `/stack-agent:verify`. A case that fails because the code is wrong is a bug: fix it, or for a bug in code the change did not touch, follow `/stack-agent:debug`. Never change a case's expectation to match a wrong result. Done when the full verify run passes and its against step lists at least one new case as detecting, or the report says why it cannot.

## 6. Closure

Report:

| Behavior | Case | Result |
| --- | --- | --- |

- one row per behavior from phase 1, with the case name and pass, fail, or not run,
- what was not tested, and why,
- the risk left: what could still break that no case covers,
- the evidence path from verify.

Done when every behavior from phase 1 has a row, and every row marked pass is backed by the verify run whose evidence path you give.

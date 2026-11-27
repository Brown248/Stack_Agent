---
name: business-flow
description: Use this first, before reading code, for any question about how a business process runs across its parts (an order, a signup, a refund, an approval), "how does checkout work end to end", "what happens after the customer pays", "business flow", "ขั้นตอนธุรกิจ", "flow ของระบบ". Also use before a large task, to learn which flows and parts it touches ("งานนี้กระทบ flow ไหน"), and after a change that adds, moves, renames, or removes a part of a flow. Reads, drafts, or updates the repo's flow map (.stack-agent/flow-map.md).
---

# Business flow

An agent fixes one endpoint and breaks the next part of the process, because it never looked at what comes before and after that endpoint. The flow map writes the process down once: each part, where it lives, how the state changes, which part can follow, and which check proves it. Read it before you read the code.

The map is `.stack-agent/flow-map.md`. Each flow is a `## <name>` section with a `Goal:` line and a table:

```markdown
## Order checkout
Goal: a customer pays for an order and it ships.

| Step | Where | State | Rule | Next | Check |
| --- | --- | --- | --- | --- | --- |
| Place order | src/orders/controller.js#createOrder | - -> pending | total must be above 0 | Pay, Cancel | create-order, reject-empty-order |
| Pay | src/payments/service.js#charge | pending -> paid | card is charged once per order | Ship, Payment failed (card declined) | pay-order |
| Ship | src/shipping/service.js:40 | paid -> shipped | - | end | ship-order |
```

- `Where` is a place in the code: `path`, `path:line`, or `path#text`. Prefer `path#text`, because a line number drifts with every edit.
- `State` is the state before and after the part, `before -> after`. `-` means none.
- `Rule` is a business rule the code states. `-` means none is known.
- `Next` lists the names of the parts that can follow, in the same flow, each with an optional condition in parentheses, or `end`.
- `Check` names checks in `.stack-agent/verify.json`, or `-`.

If the repo has no `.stack-agent/` folder, tell the person to run the `stack-agent-init` skill, and stop.

## 1. Read the map first

For a question about how a process runs, open `.stack-agent/flow-map.md` before you search the code. Find the flow by its goal, walk its parts in order, and open the `Where` places only for the parts the question needs.

If the map has no flow for the process, or a row is wrong, that is a gap or drift. Go to section 2 for a missing flow, and fix a wrong row in the same task.

Finish when you can name the flow, the part the question is about, and the parts before and after it.

## 2. Draft a flow that is missing

Draft from the code, then have the person confirm. Look for:

- the entry points: the API map, the feature map, routes, CLI commands;
- the state fields and their values: enums, status columns in migrations, constants;
- the transitions: the services that change a state;
- scheduled jobs and timeouts;
- calls to outside systems;
- the existing tests and the checks in `.stack-agent/verify.json`.

Write one row per part with `Where`, `State`, `Next`, and `Check`. Add a row for each way a part can fail or be refused, and name it in the `Next` of the part that can hit it. Leave `Rule` as `-` unless the code states it. Never invent a rule.

Finish when every part you found has a row and every `Next` names a row or `end`.

## 3. Ask for the rules the code cannot tell

Collect every business rule the code cannot tell you: a time limit, who may do it, an amount, what happens on failure. Ask them in one round, each with the answer you recommend and why. When there are more than a few, call the Skill tool with `challenge-plan`.

Write the answers into `Rule`. A rule the person did not answer stays `-`, and you say so in the report.

Finish when every question has an answer in the map or is listed as open.

## 4. Run the check

```bash
node .stack-agent/bin/flow-map.mjs
```

Fix every problem it reports: a place that does not exist, a check that `verify.json` does not have, a `Next` that names no part, a duplicate part, a wrong column. It also notes parts with no check and parts nothing leads to. Add `--strict` to fail on parts with no check, and `--json` to print everything.

Report the unchecked parts and offer to cover them: call the Skill tool with `spec-to-checks`.

Finish when the script prints `flow-map: ok`.

## 5. Keep it current

After a change that adds, moves, renames, or removes a part of a flow, update the map in the same task and run section 4 again. A flow that no longer matches the code is worse than none, because the next agent trusts it.

## 6. Large tasks

When the person hands over a large piece of work (several parts of a process, a whole feature, a spec with several tickets, a migration of a process), understand the flows it touches before you plan or build.

1. Read the flows the work touches, or draft them with section 2.
2. Name the flows and parts the work changes, and the ones it must not break.
3. Confirm that list with the person before you plan.

Finish when the person has confirmed the list.

## Done when

- The answer or the plan names the flow and its parts, in order, from the map or from a drafted flow.
- Every rule in the map came from the code or from the person.
- `node .stack-agent/bin/flow-map.mjs` prints `flow-map: ok`.
- For a large task, the person confirmed which flows and parts the work touches.

## Report

State which flows you read, drafted, or changed. List the rules you asked the person for and the ones still open. List the parts with no check. Say what you did not verify. Do not commit.

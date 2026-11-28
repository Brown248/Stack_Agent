# Business flows

How the business works across steps, and where each step lives in the code. `node .stack-agent/bin/flow-map.mjs` fails when a place, a check, or a step name in the map no longer matches the code or `.stack-agent/verify.json`. It does not check the rules: a Rule is what the code cannot tell, written by a person.

Each flow is a `## ` heading, an optional `Goal:` line, and one table with exactly these columns:

- **Step**: a name, unique within the flow.
- **Where**: one or more places, separated by commas: a repo path, `path:line`, or `path#text`, where text must appear in that file.
- **State**: the state before and after the step (`pending -> paid`), or `-`.
- **Rule**: the business rule at this step, or `-`.
- **Next**: the steps that can follow, separated by commas, or `end`. A condition goes in parentheses after the name and is not checked.
- **Check**: the names of the checks in `.stack-agent/verify.json` that exercise the step, separated by commas, or `-`. `--strict` fails on `-`.

Copy the flow below out of the fence into `.stack-agent/flow-map.md` and replace it with your own.

```markdown
# Business flows

## Order checkout
Goal: a customer pays for an order and it ships.

| Step | Where | State | Rule | Next | Check |
| --- | --- | --- | --- | --- | --- |
| Place order | src/orders/controller.js#createOrder | - -> pending | total must be above 0 | Pay, Cancel | create-order, reject-empty-order |
| Pay | src/payments/service.js#charge | pending -> paid | card is charged once per order | Ship, Payment failed (card declined) | pay-order |
| Payment failed | src/payments/service.js#onDecline | pending -> pending | the order stays open 24 hours | Pay, Cancel | - |
| Ship | src/shipping/service.js:40 | paid -> shipped | - | end | ship-order |
| Cancel | src/orders/service.js#cancel | pending -> cancelled | only before payment | end | cancel-order |
```

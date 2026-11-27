# Example tasks

Each task below solves a problem. Start from the problem, then answer the five questions in [SKILL.md](SKILL.md) for the task you pick. Throttle the trigger and keep human review on until the brakes have earned trust.

| Problem | Task | Trigger | Reads and writes | Skills to reuse |
| --- | --- | --- | --- | --- |
| New tickets pile up unsorted | Triage | a ticket is filed | reads the ticket and codebase, writes labels and a comment | `sort-issues` |
| Tickets are vague | Spec | a human labels a ticket ready to spec | writes a spec on the ticket | `write-spec`, `split-tickets` |
| PRs wait for a first review | Review | a PR is opened or updated | reads the diff and ticket, comments on the PR | `review-change` |
| A ready ticket needs code | Implement | a ticket reaches the ready state | opens a PR on its own branch | `build-ticket`, `build-spec`, `verify` |
| Nobody knows where to go next | Explore | a clock, once a day | reads the codebase and tracker, writes tickets | `plan-large-work`, `source-research` |
| A rule should become stricter | Ratchet | a clock, once a week | fixes a few violations per run, tightens the rule | `guard.mjs`, `verify` |
| Reviews miss things | Sample | a clock | re-reviews a few merged PRs, files what was missed | `sample-review` |
| Bugs reported by users | Intake | a feedback button or monitor | files a ticket, never a duplicate | a ticket source, then `sort-issues` |

Notes:
- A task that opens a PR must pass the automated checks on a clean runner before it asks for review.
- A task never waits for a human. It ends, and the human's change triggers the next run.
- Give each loop a cap of a few tries, then label the ticket for a human.

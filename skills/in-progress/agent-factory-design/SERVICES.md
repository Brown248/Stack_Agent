# Choosing a product for each slot

These notes describe kinds of products and the questions that decide each slot. They go stale. Before you recommend a product, check current options with the `source-research` skill.

## Ticket tracker

Kinds: the issues feature of a git host; a hosted tracker built for teams; a self-hosted tracker; your own small app.

Questions:
- Can a run read and write tickets, comments, labels, and status through an API?
- Can a change to a ticket trigger a webhook or event?
- Can outside users file and comment without a paid seat?
- Does it express the states the ticket flow needs? Check what `.stack-agent/workflow/` says, and run the `setup-workflow` skill if it is empty.
- Can it show which agent or run touched a ticket?

## Git host

Kinds: a hosted git platform with PRs and built-in CI; a self-hosted one; a plain git server with a review tool added.

Questions:
- Can a bot account open PRs, comment, and request changes without human credentials?
- Can branch protection require the automated checks to pass before merge?
- Does a PR event trigger the orchestrator?
- Can a run push only to its own branch, never to the default branch?
- Are runner minutes and API rate limits enough for the expected run volume?

## Orchestrator and runner

Kinds of runner: the CI vendor's hosted machines; self-hosted CI machines; short-lived cloud sandboxes started by API; a rented server you reset between runs.

Kinds of orchestrator: the CI vendor's own event system; a small server with a queue and a database; a workflow engine.

Questions:
- Is every run started from a clean checkout, so nothing leaks from the run before?
- How are secrets given to a run, and what is the most a leaked one can do?
- Can the runner reach only what the task needs?
- What is the time limit, and what happens to a run that hits it?
- Does the orchestrator record queued, running, and finished runs, and prevent two runs on the same work?
- Can a loop of runs be capped?
- What does it cost to leave idle, and at peak?

## Observability platform

Kinds: the run pages of the CI vendor; a log service; a tracing platform for model calls; your own page.

Questions:
- Is the run page enough? If so, choose none on purpose.
- Can a human find what an agent read, ran, and decided in one run?
- Does it keep prompts and outputs, and is that allowed for this code?
- Who can see the data?
- Can a finding be written back to the ticket or PR, since a run does not act on this platform?

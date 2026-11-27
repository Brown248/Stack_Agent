---
name: agent-factory-design
description: Use when the user is designing a software factory, meaning agents that turn tickets, PRs, and schedules into merged code on remote machines. Gives the shared terms for tasks, triggers, runs, runners, and the service slots, and the brakes to build before any trigger is automatic. Pair it with the challenge-plan skill.
---

# Design a software factory with brakes

A factory is easy to start and hard to stop. The usual failure is to wire up the triggers first and only later notice that agents open PRs faster than anyone can read them. This skill gives the design one vocabulary and puts the brakes in place before the accelerators.

Use the terms below, and only these, when you talk or sketch. If the user says a word listed under _Avoid_, say which term in this list means it. To pressure-test a design with the user, call the Skill tool with `challenge-plan`.

## 1. Learn the terms

**Task**: a kind of work, defined once and run many times (review, explore, implement, ratchet). It may work on a ticket, a PR, or the whole codebase. _Avoid_: job, workflow, action. A workflow file in a CI product only wires a task up; it is not the task itself.

**Trigger**: whatever starts a run. It can be a ticket or PR changing, a schedule kept by the orchestrator, or a run that finished and asks for the next one.

**Run**: a single go of one task on one runner, start to finish, judged only by what it leaves behind. No run sits waiting on a person. It finishes; when a person later edits the ticket or PR, that edit starts a fresh run. _Avoid_: session.

**Runner**: a throwaway machine that hosts one run and is wiped afterwards. A run learns about earlier runs only from the ticket tracker, the git host, and the orchestrator. _Avoid_: server, box, sandbox.

**Ticket tracker**: where tickets live. It is how people steer the factory: they queue work by filing tickets, answer agents in comments, and each of their edits can start a run. _Avoid_: issue tracker, project board.

**Ticket source**: anything outside the factory that files tickets (a feedback button, a monitor, an error tracker, an inbox). _Avoid_: intake, data source.

**Git host**: where branches, PRs, and reviews live. _Avoid_: forge, code host.

**Orchestrator**: takes in triggers, hands runs to runners, and keeps the list of runs waiting, running, and done. _Avoid_: dispatcher, control plane.

**Observability platform**: where runners send logs and traces so a person can look inside a run. Optional. Nothing there counts as a decision until it is written into the ticket tracker or the git host.

## 2. Start from a problem

Begin with what hurts: untriaged tickets, PRs that wait for review, a stricter check to roll out, bugs nobody reads. Do not begin with the factory. If the user has a problem or no idea, read [EXAMPLE-TASKS.md](EXAMPLE-TASKS.md) for tasks that solve common ones.

## 3. Build the brakes first

Each automatic trigger speeds the factory up. Speed with nothing to slow it down floods the repo with low-quality PRs. Stack Agent already ships most of the brakes:

- **Automated checks**: deterministic gates every run must pass. Use `node .stack-agent/bin/verify.mjs` (it leaves evidence in `.stack-agent/evidence/`), `node .stack-agent/bin/guard.mjs` (rules that only ratchet tighter), and the CI workflow that the `stack-agent-init` skill writes. A runner has no memory, so these must run on it from a clean checkout.
- **Automated review**: a separate run that reads the diff cold. Use the `review-change` skill. For a sampled check of the reviewer itself, the `sample-review` skill uses the reviewer and finding-verifier agents.
- **Human review**: a person reads every PR before merge. What they catch becomes a new check or a sharper review rule, through the `reflect` and `correct` skills.

Add one automated trigger at a time. Throttle it (one bug report in ten, a schedule once a day) and keep human review on every PR. Open the throttle only as the brakes earn trust. Cap every loop of runs at a few tries and hand it to a person after that.

The ticket flow is already there to reuse as tasks: `write-spec`, `split-tickets`, `sort-issues`, `build-ticket`, `build-spec`, and `plan-large-work`. The tracker settings they read live in `.stack-agent/workflow/`, written by the `setup-workflow` skill. Run that skill before you design tasks that touch tickets. If the factory changes how work moves from a request to a release, map that flow with the `business-flow` skill first.

## 4. Fill every slot

Think of each service as a slot to fill. A single product may cover more than one slot, and a single server may run more than one service. Write the design as a table with the slot in one column and the chosen product in the other. One common layout puts everything on a single git host and uses its own issues and CI. Another pairs a separate tracker with a small self-hosted orchestrator. Either can work. Record the choice and the reason.

Off-the-shelf products should fill the slots; the tasks are what the user writes, because the tasks hold the design and the slots do not. Lean toward a ticket tracker people already use, since they need no training and outsiders can be given access easily.

For the questions that decide each slot, read [SERVICES.md](SERVICES.md). Its notes describe kinds of products and can go stale, so check current options with the `source-research` skill before recommending one.

## 5. Question every task

Every task needs an answer to each of these:

1. Which trigger starts it?
2. What work does it do, and which services does it read from or write to?
3. Which trigger, if any, does it fire when it ends?
4. At what point does a person step back in?
5. How is the same work kept from being done twice by two runs at once?

Every ticket source needs one answer: how is it kept from filing a ticket that already exists?

## Done when

- Each slot has a product in the table; the observability slot may say none on purpose.
- Every task and ticket source has an answer to every question above.
- The automated checks run on a clean runner, and the first trigger is throttled with human review on.
- Every loop has a cap and a place where a person takes over.

## Report

Give the slot table, the task list with the five answers each, which brakes are in place and which are missing, and the one trigger to turn on first.

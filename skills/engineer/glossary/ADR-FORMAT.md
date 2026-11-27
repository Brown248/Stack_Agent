# ADR format

An ADR (architecture decision record) is a short file that says what was decided and why. ADRs live in `docs/adr/` and are numbered in order: `0001-slug.md`, `0002-slug.md`.

Make the `docs/adr/` folder the first time a decision qualifies, not before.

## Template

```md
# {The decision, in a few words}

{One to three sentences: the context, what was decided, and why.}
```

That is a complete ADR. A single paragraph is fine. The value is that the decision and its reason are written down, not that every heading is filled.

## Optional parts

Add one only when it carries information a reader would otherwise lack.

- **Status** at the top (`proposed`, `accepted`, `deprecated`, or `superseded by ADR-NNNN`): when decisions get revisited.
- **Considered options**: when the rejected alternatives are worth remembering.
- **Consequences**: when a downstream effect is not obvious.

## Numbering

List the folder and take the highest number plus one.

```bash
ls docs/adr
```

```powershell
Get-ChildItem docs/adr -Name
```

Never reuse or renumber an existing ADR. To change a decision, write a new ADR and mark the old one `superseded by ADR-NNNN`.

## When to write one

All three must hold:

1. **Hard to reverse.** Changing your mind later costs real effort.
2. **Surprising without context.** A reader of the code will wonder why it was done this way.
3. **A real trade-off.** There were genuine alternatives and one was picked for specific reasons.

If a decision is easy to undo, it will simply be undone. If it is not surprising, nobody will ask why. If there was no alternative, there is nothing to record beyond "we did the obvious thing".

## What usually qualifies

- **Architectural shape.** One repository for every service; bookings stored as an append-only event log with a queryable copy kept in Postgres.
- **How contexts talk to each other.** Rentals and Payments pass messages through a queue instead of calling each other over HTTP.
- **Technology that is hard to leave.** The datastore, the queue, the identity provider, where the code runs. Skip ordinary libraries; record only the choices that would take months to replace.
- **Boundary and scope rules.** Member details belong to the Members context; every other context keeps only the member's ID. Written-down "no" decisions are as useful as "yes" ones.
- **Deliberate departures from the obvious path.** Hand-written SQL instead of an ORM, for a stated reason. Without a record, the next engineer "fixes" it.
- **Constraints the code cannot show.** A compliance rule that rules out a cloud provider; a partner contract that caps response time at 200 ms.
- **Rejected alternatives that will be proposed again.** If GraphQL was considered and REST chosen for subtle reasons, write that down before someone suggests GraphQL in six months.

## What does not qualify

Naming choices (those go in `GLOSSARY.md`), library picks that are easy to swap, bug fixes, and anything that is a plan rather than a decision already made.

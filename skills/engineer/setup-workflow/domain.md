# Domain docs

Layout: `single-context`

This file tells every skill where the project's vocabulary and past decisions are written down, so they are read before the code is explored.

## What to read

- **The glossary.** In a single-context repo it is `GLOSSARY.md` at the root. In a multi-context repo, `GLOSSARY-MAP.md` at the root lists one `GLOSSARY.md` per context; open the ones that cover the topic at hand.
- **Decision records.** `docs/adr/` at the root holds decisions that apply to the whole repo. In a multi-context repo, a context may also keep its own `docs/adr/` beside its glossary. Read the records that touch the code you are about to change.

A missing file is normal. Work on without it, and do not suggest creating it: the `glossary` skill writes these files when a term or a decision is actually agreed, usually when `challenge-plan` or `architecture-scan` brings one up.

## Layouts

Single context (the usual case):

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-append-only-booking-log.md
│   └── 0002-queue-between-rentals-and-payments.md
└── src/
```

Several contexts (`GLOSSARY-MAP.md` present):

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                       <- whole-repo decisions
└── services/
    ├── rentals/
    │   ├── GLOSSARY.md
    │   └── docs/adr/               <- decisions for rentals only
    └── payments/
        ├── GLOSSARY.md
        └── docs/adr/
```

## Write with the glossary's words

Anything you produce that names a domain idea, whether a ticket title, a test name, a commit message, or a design proposal, uses the glossary's term for it, never a word from that term's `_Avoid_` line.

When the idea you need has no glossary entry, stop for a moment. Either the word is yours and not the project's (pick the project's word instead), or the glossary has a real hole (mention it, so `glossary` can fill it).

## Name a clash with a decision

If what you propose goes against a recorded decision, say so in the same place you propose it rather than working around it quietly, for example:

> _Goes against ADR-0002 (queue between rentals and payments); worth reopening because ..._

# GLOSSARY.md format

## Layout

One heading for the context, a sentence on what it covers, and then the terms. Each term gets a bold name, a short definition, and the words people should stop using for it.

```md
# {Context name}

{A sentence or two on what this part of the product covers and why it is separate.}

## Language

**Rental**:
One member borrowing one or more tools for an agreed period, from pickup to return.
_Avoid_: Loan, hire, checkout

**Deposit**:
Money held against a rental and given back when every tool comes back undamaged.
_Avoid_: Bond, hold, security fee

**Member**:
Someone with a verified account who may rent tools.
_Avoid_: User, renter, client
```

## Rules

- **Choose a winner.** If three words circle one idea, keep the clearest, define it, and move the others to its `_Avoid_` line. Listing synonyms side by side decides nothing.
- **Say what it is.** A definition is one or two sentences about the thing itself, not about the code that handles it.
- **Only words this project owns.** Leave out general programming vocabulary (retries, caches, error classes) however often it appears. For each candidate ask whether a newcomer to this domain would need it explained; if not, skip it.
- **Group once groups show up.** Add subheadings when terms fall into clear clusters. A short context can stay one flat list.
- **Keep code out.** No column names, class names, or paths. The glossary records meaning; specs and code record structure.

## One context or several

**One context (the usual case).** One `GLOSSARY.md` at the repo root holds every term.

**Several contexts.** A `GLOSSARY-MAP.md` at the root names each context, links its glossary, and says how the contexts depend on each other:

```md
# Glossary Map

## Contexts

- [Catalog](./services/catalog/GLOSSARY.md): which tools exist, their condition, and where each one is stored
- [Rentals](./services/rentals/GLOSSARY.md): bookings, pickups, returns, and late fees
- [Payments](./services/payments/GLOSSARY.md): deposits, charges, and refunds

## Relationships

- **Rentals → Catalog**: Rentals asks Catalog whether a tool is free before confirming a booking
- **Rentals → Payments**: a confirmed booking asks Payments to take the `Deposit`; a clean return asks for it back
- **Catalog ↔ Rentals**: both use the same `ToolId`
```

## Which layout applies

- `GLOSSARY-MAP.md` is present: read it to learn the contexts.
- Only a root `GLOSSARY.md` is present: there is one context.
- Neither is present: write a root `GLOSSARY.md` when the first term is agreed.

With several contexts, decide which one owns the topic before writing. Ask when you cannot tell.

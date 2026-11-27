---
name: typed-test-fixtures
description: Use only when the user asks to replace `as` type assertions in TypeScript test fixtures with the fromPartial, fromAny, and fromExact helpers of @total-typescript/shoehorn. Adds the package as a dev dependency after the user agrees, rewrites the casts, and proves the type check and tests still pass.
---

# Swap `as` casts in test fixtures for shoehorn helpers

Tests often need an object of a large type while caring about two of its fields, and the quick answer is a cast such as `{ plan: "pro" } as Customer`. A cast turns the compiler off for that value. A typo in a field name passes, the type name is repeated by hand, and data that is wrong on purpose needs the double cast `as unknown as`. The helpers in `@total-typescript/shoehorn` say what the test means instead, and the compiler keeps checking the fields that are there.

Shoehorn belongs in test files only. Production code must never import it.

## 1. Ask first

Tell the user, and wait for a yes:

- `@total-typescript/shoehorn` would be added as a dev dependency. Its latest release is 0.1.2, from February 2024, and it declares no TypeScript peer dependency, so only the project's own type check can show it works with the TypeScript in use. Ask whether a small package that rarely changes is acceptable.
- Which test files hold casts and would be edited (from section 2).

Skip the package question when it is already in `package.json`.

## 2. Count the casts

Test files here are `*.test.ts`, `*.test.tsx`, `*.test.mts`, `*.spec.ts`, `*.spec.tsx`, and `*.spec.mts`.

In a git repository:

```bash
git grep -nE " as (unknown as )?[A-Z]" -- "*.test.ts" "*.test.tsx" "*.test.mts" "*.spec.ts" "*.spec.tsx" "*.spec.mts"
```

In PowerShell outside git:

```powershell
Get-ChildItem -Recurse -File -Include *.test.ts,*.test.tsx,*.test.mts,*.spec.ts,*.spec.tsx,*.spec.mts |
  Where-Object FullName -notmatch "node_modules" |
  Select-String -Pattern " as (unknown as )?[A-Z]"
```

Not every hit is a type assertion. Leave out `as const` and import or export renames (`import { a as b }`). Write the remaining number down as the "before" count, per file.

## 3. Install

Match the lockfile: `package-lock.json` npm, `pnpm-lock.yaml` pnpm, `yarn.lock` yarn, `bun.lock` or `bun.lockb` bun.

```bash
npm install --save-dev @total-typescript/shoehorn
# pnpm add -D @total-typescript/shoehorn
# yarn add -D @total-typescript/shoehorn
# bun add --dev @total-typescript/shoehorn
```

## 4. Rewrite the casts

Choose by what the cast was for:

- The fixture fills in only some fields, and those fields are right: `fromPartial`. It takes a deep partial of the target type and still rejects a value that shares nothing with it.
- The fixture is wrong on purpose, to test bad input: `fromAny`. It accepts anything but keeps autocomplete for the target type.
- Every field must be present: `fromExact`. It errors on a missing field, and it can later be swapped for `fromPartial` or `fromAny` without other edits.

A partial fixture, before and after:

```ts
// before
const invoice = formatInvoice({ plan: "pro", seats: 3 } as Customer);

// after
import { fromPartial } from "@total-typescript/shoehorn";
const invoice = formatInvoice(fromPartial({ plan: "pro", seats: 3 }));
```

Deliberately bad data, before and after:

```ts
// before: seats must be a number, this test checks the guard
expect(() => formatInvoice({ plan: "pro", seats: "three" } as unknown as Customer)).toThrow();

// after
import { fromAny } from "@total-typescript/shoehorn";
expect(() => formatInvoice(fromAny({ plan: "pro", seats: "three" }))).toThrow();
```

Inside a call, the parameter type tells the helper what to build, so no type argument is needed. For a fixture kept in a variable, name the type on `fromPartial` or `fromExact` (`fromPartial<Customer>({ ... })`). Leave it off `fromAny`, which takes two type parameters. Where a test spells out a big object only to satisfy the type, cut it down to the fields the code under test reads and pass it through `fromPartial`.

Add the import to each file you change. A cast that is not building a test fixture stays, and goes in the report.

## 5. Prove it

- Run the type check: the project's `typecheck` script if it has one, otherwise `npx --no -- tsc --noEmit` with the project's own `tsconfig.json`. `--no` stops npx from downloading anything: without it, a project with no TypeScript installed gets the unrelated npm package named `tsc`. If it stops for that reason, say TypeScript is missing and do not install it unasked. Read what it prints.
- Run the search from section 2 again and record the "after" count. The migrated files must have fewer casts, and none of the casts you were asked to replace may remain.
- Search the non-test source for `@total-typescript/shoehorn`. There must be no hit.
- In a project with `.stack-agent/verify.json`, run `node .stack-agent/bin/verify.mjs`, which runs the test suite, and read its result line. Otherwise run the project's test command.

A test that fails after the change has a cause to fix. Never loosen the test to make it pass.

## 6. Leave committing to the user

Do not commit or push. List the changed files and stop.

## Done when

- The user agreed to the dev dependency before it was installed.
- The before and after cast counts are recorded, and the after count in the migrated files is lower.
- The type check passed, and the tests passed through verify or the project's test command.
- No production file imports shoehorn.
- Nothing was committed or pushed.

## Report

Give the before and after counts, the number of files changed, each cast left alone and why, the type check result, and the verify result line (or the test command's result when there is no verify config). Name anything that was not run.

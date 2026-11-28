---
name: commit-hooks
description: Use only when the user asks to add a git pre-commit hook to a JavaScript or TypeScript project with Husky and lint-staged, formatting staged files with Prettier and running the type check and tests before each commit. Installs dev dependencies and changes git's hooks path, so it waits for the user's yes before touching anything.
---

# Set up a pre-commit hook with Husky, lint-staged, and Prettier

A problem found at commit time costs a few seconds. The same problem found in review or CI costs a round trip. A pre-commit hook formats the staged files and runs the type check and tests before git records the commit, so an unformatted or broken change stops on the author's machine.

In a Stack Agent project the guard and the Stop hook already check the agent's work as it goes, and `node .stack-agent/bin/verify.mjs` is what proves a change. The pre-commit hook adds a gate for every commit, made by anyone. It does not replace verify.

## 1. Get a yes before changing anything

Husky works by pointing git's `core.hooksPath` setting into `.husky/`, which changes which hooks git runs for this clone. Explain the whole change and wait for the user to agree:

- `husky`, `lint-staged`, and `prettier` go into devDependencies. A package that is already listed keeps its version.
- `husky init` creates `.husky/` with a `pre-commit` file and sets the `prepare` script in package.json to `husky`, so every later install sets the hooks path again.
- `.husky/pre-commit` is rewritten, and a lint-staged config and a Prettier config are created where none exists.
- The package manager you will use (section 2), so the user can correct it.

Current lint-staged (17.x) needs Node 22.22.1 or newer. Run `node --version`; on an older Node, tell the user and ask whether to pin an older lint-staged or stop.

## 2. Find the package manager

| Lockfile | Manager | Add dev packages | Run a bin |
| --- | --- | --- | --- |
| `package-lock.json` | npm | `npm install --save-dev` | `npx` |
| `pnpm-lock.yaml` | pnpm | `pnpm add -D` | `pnpm exec` |
| `yarn.lock` | yarn | `yarn add -D` | `yarn` |
| `bun.lock` or `bun.lockb` | bun | `bun add --dev` | `bunx` |

With no lockfile, or more than one, use npm and tell the user why.

## 3. Install and initialize

Install `husky lint-staged prettier` with the "add dev packages" command from the table.

Initialize Husky with `npx husky init`, `pnpm exec husky init`, or `bunx husky init`. Husky's documentation gives Yarn its own instructions because of differences between Yarn versions; read the current page and follow it rather than guessing.

## 4. Write the hook

Replace the sample that `husky init` put in `.husky/pre-commit`. The file is plain shell lines, one command each. Husky's documentation shows hooks without a shebang. With npm:

```
npx lint-staged
npm run typecheck
npm test
```

For another manager use its forms from the table, for example `pnpm exec lint-staged` and `pnpm run typecheck`, or `bunx lint-staged` and `bun run typecheck`. Leave out the `typecheck` or the test line when package.json has no such script, and tell the user which one you left out. On Windows, Git for Windows runs the hook in its bundled `sh`, so keep each line plain POSIX shell.

## 5. Configure lint-staged

Look for a config already in place: a `lint-staged` key in `package.json` or `package.yaml`, `.lintstagedrc` (JSON or YAML), `.lintstagedrc.json`, `.lintstagedrc.yaml`, `.lintstagedrc.yml`, `.lintstagedrc.mjs`, `.lintstagedrc.cjs`, `.lintstagedrc.js`, or `lint-staged.config.{js,mjs,cjs,ts}`. When one exists, add the Prettier task to it rather than creating a second config. Otherwise create `.lintstagedrc`:

```json
{
  "*": "prettier --ignore-unknown --write"
}
```

`--ignore-unknown` tells Prettier to pass over files it has no parser for, such as images, instead of failing.

## 6. Configure Prettier when nothing is there

A Prettier config already exists if the repo has any `.prettierrc*` file, a `prettier.config.*` file, or a `prettier` key in package.json. Leave it alone. Otherwise create `.prettierrc` with the current defaults spelled out, so a later change of defaults does not reformat the codebase on its own:

```json
{
  "printWidth": 80,
  "tabWidth": 2,
  "useTabs": false,
  "semi": true,
  "singleQuote": false,
  "trailingComma": "all",
  "bracketSpacing": true,
  "arrowParens": "always",
  "endOfLine": "lf"
}
```

## 7. Keep Prettier away from `.stack-agent/`

When the project has a `.stack-agent/` folder, list `.stack-agent/` in `.prettierignore` (create the file if it is missing), and keep it out of any lint-staged pattern. The tools in `.stack-agent/bin/` are compared byte for byte, and a reformatted copy shows up as outdated.

## 8. Show that it runs

- `.husky/pre-commit` exists. On macOS and Linux it must be executable; Windows has no executable bit.
- The lint-staged config and the Prettier config exist, and `prepare` in package.json is `husky`.
- Run lint-staged once by hand (`npx lint-staged`, or the manager's form) and read what it prints. It must finish without an error. With nothing staged there is nothing for it to format, which is fine.
- In a project with `.stack-agent/`, run `node .stack-agent/bin/verify.mjs` and read its result line.

Do not say the hook works before lint-staged has run. If the test suite is slow, tell the user that every commit will now wait for it.

## 9. Leave committing to the user

Do not commit or push. List the files that were created or changed, and stop. A test commit is the user's call; when they make one, it runs through the new hook and exercises the whole chain.

## Done when

- The user agreed before anything was installed or changed.
- The three packages are in devDependencies, `.husky/pre-commit` only calls scripts the repo has, and `prepare` is `husky`.
- lint-staged ran by hand and its output was read.
- In a project with `.stack-agent/`, that folder is in `.prettierignore` and in no lint-staged pattern, and verify ran.
- Nothing was committed or pushed.

## Report

Say which packages were installed and with which manager, which files were created or edited, which of the typecheck and test lines were left out because the script is missing, what the lint-staged run printed, and the verify result line if it ran. Name anything not run, such as a test commit.

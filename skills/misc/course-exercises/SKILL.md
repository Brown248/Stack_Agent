---
name: course-exercises
description: Use only when the user asks to add or renumber exercise folders in a course repository, where each exercise has problem, solution, or explainer subfolders with a readme. Creates the folders and stub readmes from an agreed plan and checks the layout.
---

# Lay out exercise folders in a course repo

Course repos of this kind are read by tooling that finds lessons by folder name alone. A section whose number is off, an exercise with no variant folder, or an empty readme makes a lesson vanish or breaks the build of the course site, and nobody notices until a student does. Creating the folders from a written plan, and checking them against the layout afterwards, keeps that from happening.

## 1. Agree on the plan

If the repo has no `exercises/` folder yet, ask the user whether this layout is the one they want before you create anything. Other course tools use other layouts.

Turn the user's outline into a list of paths and show it. For an outline like this:

```
Section 03: HTTP caching
- 03.01 What a cache header does
- 03.02 ETags (problem and solution)
- 03.03 Stale while revalidate
```

the list is:

```
exercises/03-http-caching/03.01-what-a-cache-header-does/explainer/readme.md
exercises/03-http-caching/03.02-etags/problem/readme.md
exercises/03-http-caching/03.02-etags/solution/readme.md
exercises/03-http-caching/03.03-stale-while-revalidate/explainer/readme.md
```

Wait for the user to agree. A path that already exists is left untouched, and you say so.

## 2. The layout

| Level | Folder name | Example |
| --- | --- | --- |
| section | two-digit number, dash, name | `03-http-caching` |
| exercise | section number, dot, two-digit number, dash, name | `03.02-etags` |
| variant | `problem`, `solution`, or `explainer` | `problem` |

- Names are lowercase words joined by hyphens.
- Every exercise has at least one variant. `problem/` is the student's starting point with TODOs, `solution/` is the finished code, and `explainer/` teaches a concept and has no TODOs.
- When the plan names no variant, use `explainer/`.
- Each variant folder has a `readme.md` with real text (a heading and one sentence is enough for a stub) and no links that point nowhere.
- A variant that holds code also has a `main.ts` longer than one line. A readme-only stub needs none.

## 3. Create the folders and stubs

Node is a safe choice because it behaves the same in bash and PowerShell. Put the agreed paths in the list and run it once:

```bash
node -e '
const fs = require("node:fs"), path = require("node:path");
const stubs = [
  ["exercises/03-http-caching/03.01-what-a-cache-header-does/explainer", "What a cache header does"],
  ["exercises/03-http-caching/03.02-etags/problem", "ETags"],
  ["exercises/03-http-caching/03.02-etags/solution", "ETags"],
  ["exercises/03-http-caching/03.03-stale-while-revalidate/explainer", "Stale while revalidate"],
];
for (const [dir, title] of stubs) {
  const file = path.join(dir, "readme.md");
  if (fs.existsSync(file)) { console.log("kept " + file); continue; }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, `# ${title}\n\nA stub. The lesson text is still to be written.\n`);
  console.log("made " + file);
}'
```

In PowerShell, keep the same script but wrap it in a here-string (`@' ... '@`) and pass it to `node -e`, or save it to a scratch `.mjs` file and run that.

## 4. Renumber with git

To move or renumber an exercise, use `git mv`, so the history follows the folder:

```bash
git mv exercises/03-http-caching/03.03-stale-while-revalidate exercises/03-http-caching/03.04-stale-while-revalidate
```

Keep the numbers in a section continuous and in order, and check the layout again after every move. `git mv` stages the move. It does not commit it.

## 5. Check the layout

Look in `package.json` and the repo's README for a script that checks exercises (often named `lint`, `check`, or similar). If there is one, run it, read what it prints, fix what it names, and run it again until it passes. Where it disagrees with section 2, it wins.

If the repo has no such check, go through the new and moved folders against section 2 by hand, and also confirm there is no `.gitkeep` left in a variant folder that now has a readme.

In a project with `.stack-agent/`, run `node .stack-agent/bin/verify.mjs` and read its result line. If the course repo runs Prettier, `.stack-agent/` belongs in `.prettierignore`.

## 6. Leave committing to the user

Do not commit or push. List what was created or moved, and stop.

## Done when

- The user agreed to the path list before any folder was made, and no existing file was overwritten.
- Every new exercise has at least one variant folder, and every variant folder has a readme with text in it.
- The repo's own exercise check passed, or there is none and every rule in section 2 was checked by hand.
- Moves were made with `git mv`.
- Nothing was committed or pushed.

## Report

List the sections and exercises created or moved, say which command checked them and what it printed (or that the rules were checked by hand), give the verify result line if it ran, and name anything left unchecked, such as links inside the readmes.

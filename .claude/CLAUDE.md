# Stack Agent: working in this repo

This repo is a Claude Code plugin and a template others fork. Read `README.md` for what it is, `docs/design-notes.md` for why each piece exists, `docs/customizing.md` for where things live, and `docs/out-of-scope.md` for what was decided against (check it before adding a feature).

- Keep it generic. Nothing here may assume one company, codebase, or language. Project-specific choices belong in a target repo's `.stack-agent/` files or in a preset template.
- Scripts in `scripts/` are plain Node ESM with zero dependencies. Target repos vendor them into `.stack-agent/bin/`, and CI runs them without `npm install`.
- Every behavior in `scripts/` has a test in `tests/`. Create temp folders only through `tempDir()` or `copySample()` / `copyExample()` in `tests/helpers.mjs`, so they are cleaned up. Run `npm test` before you report a change.
- Run `claude plugin validate . --strict` after touching `.claude-plugin/`, `skills/`, `agents/`, or `hooks/`.
- `examples/sample-backend` (Node API) and `examples/sample-cli` (Python CLI) are fixtures for tests and evals. The legacy `module-boundary` violation in `examples/sample-backend/src/modules/reports/controller.js` is the ratchet demo. Do not fix it.
- Docs come in English (`README.md`, `docs/*.md`) and Thai (`README.th.md`, `docs/th/*.md`). Change both together.
- After editing a skill, rerun its eval case (see `skills/core/run-evals/SKILL.md`).
- Skills live in library folders, `skills/<library>/<name>/SKILL.md`. The libraries, and which ones ship, are in `scripts/lib/skills.mjs`. A skill in a shipped library is also listed in `.claude-plugin/plugin.json` and in its library's `README.md` and `README.th.md`. Any agent must be able to start any skill: never set `disable-model-invocation: true`; a skill that changes the machine starts its description with "Use only when the user asks".
- Every skill is Stack Agent's own text. Ideas may come from other projects (record the source in `docs/design-notes.md`), but never copy their text or code into `skills/`; write it new. To use this repo's skills while working on it, start Claude Code with `claude --plugin-dir .`.
- Do not commit, push, or merge unless asked.

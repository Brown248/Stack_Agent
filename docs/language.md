# Messages in Thai

[ภาษาไทย](th/language.md)

Stack Agent speaks English by default. A project can ask for the messages a person reads to be in plain spoken Thai: short, saying what to do next, with commands, file paths, and flags left in English. The English output does not change at all when the setting is off.

## How to switch

The language comes from the first of these that is set:

1. the environment variable `STACK_AGENT_LANG` (`th` or `en`), for one person or one shell;
2. `"language": "th"` in `.stack-agent/verify.json`, for the whole project;
3. otherwise English.

A value other than `th` or `en` means English, because a hook must not fail over a display setting. `STACK_AGENT_LANG=en` turns Thai off for you even when the project asks for it.

The hooks read the setting from the plugin, so they need nothing more. The command-line tools run from `.stack-agent/bin/`, so rerun `init` once after upgrading the plugin; until then they print English.

## What turns Thai

- **What Claude Code shows you directly.** The notice at session start that the vendored tools differ from the plugin's, the message when the Stop hook lets the agent go without verified work, and the questions in the permission prompt before a risky command or an edit to a protected file.
- **The tools you run at a terminal.** The verdicts and step lines of `verify` (`PASS`/`FAIL` lines, the partial-run note, `--doctor`), `guard` (verdict, `found:`/`fix:` labels, the baseline notes), `api-map`, `feature-map`, and `flow-map` (verdicts and labels, the api-map drift lines), and `init` (the unfinished-setup list, the notes, the not-proven-yet line, the sharing question). These turn Thai only when the output goes to a terminal.
- **The agent's replies.** At session start the agent is told the reader prefers short plain Thai, and that when a hook or `verify` reports something, the reply says in plain Thai what happened and what to do next.

## What stays English

- **What the agent reads.** A tool run by the agent goes through a pipe, not a terminal, so it gets English; so do denials of a command and most hook requests to the agent. Thai costs about twice the tokens, and only the few reminders that were measured to work as well in Thai are sent in Thai (see [design notes](design-notes.md)).
- **CI logs**, for the same reason: they are not a terminal.
- **Stored evidence and `--json` output.** They are data, and nothing may depend on the language. Text is translated only when it is shown.
- **The project's own words.** A guard rule's message and fix line, what your tests and checks print, the names in your maps, and the problem text inside a line (for example `output does not include "zzz"`).
- **Not yet converted.** The `verify --repeat` lines, the flow-map problem text, the file-by-file report of `init` (`created`, `kept`), and a few `init` notes (branch, Node version, lint).

## Examples

| English | Thai |
|---|---|
| `verify: FAIL, evidence <file>` | `verify: ไม่ผ่าน ดูรายละเอียดข้างบน หลักฐานอยู่ที่ <file>` |
| `guard: ok (1 known violation(s) within baseline)` | `guard: ผ่าน (มีของเก่า 1 จุด อยู่ในที่ baseline ยอมให้)` |
| `stale in map: GET /nope (no route in code)` | `ค้างในแผนที่: GET /nope (ในโค้ดไม่มี route นี้แล้ว) ให้ลบแถวนี้ออก` |
| `flow-map: DRIFT (3 problem(s))` | `flow-map: แผนที่ไม่ตรงกับโค้ด (3 ข้อ)` |

## Adding a message

Both languages live in one catalog: `scripts/lib/messages.mjs` for the hooks, `scripts/lib/cli-text.mjs` for the command-line tools. Add the English and the Thai together, with the same `{placeholders}`; `tests/thai-messages.test.mjs` fails if the two differ, if a Thai text has no Thai in it, or if it drops a command or flag the English names.

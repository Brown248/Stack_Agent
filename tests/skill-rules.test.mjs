// Rules every skill keeps, whatever library holds it: the skills that change the machine wait for the user, a skill
// another skill starts through the Skill tool exists, the guide lists each skill in its real library, and no skill
// carries another project's name or text (they are Stack Agent's own since 2026-11-27, and the notice is gone).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { listSkills } from "../scripts/lib/skills.mjs";
import { repoRoot } from "./helpers.mjs";

const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");
const all = listSkills(repoRoot);
const names = all.map((s) => s.name);
const dirOf = (name) => all.find((s) => s.name === name)?.dir;
const frontOf = (name) => /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(dirOf(name), "SKILL.md"), "utf8"))?.[1] ?? "";
const typedOnly = (name) => /^disable-model-invocation: true\s*$/m.test(frontOf(name));
const filesOf = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesOf(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// install packages, change hooks or settings, or touch .env: the model may start them, but only when the user asks
const RISKY = ["git-guardrails", "commit-hooks", "step-script", "course-exercises", "typed-test-fixtures", "upgrade-dependency"];

test("the skills that install packages, change hooks or settings, or touch .env say the model starts them only when the user asks", () => {
	for (const n of RISKY) {
		assert.ok(dirOf(n), `${n} exists`);
		assert.match(/^description: (.*)$/m.exec(frontOf(n))?.[1] ?? "", /^Use only when the user asks\b/, `${n}: description`);
	}
});

test("every skill that another skill starts through the Skill tool exists and is one the model may start", () => {
	let found = 0;
	for (const s of all) {
		for (const file of filesOf(s.dir).filter((f) => f.endsWith(".md"))) {
			for (const m of fs.readFileSync(file, "utf8").matchAll(/Skill tool[^.\n]*/g)) {
				for (const q of m[0].matchAll(/["`](?:stack-agent:)?([a-z][a-z0-9-]+)["`]/g)) {
					if (q[1] === "Skill" || q[1] === "name" || q[1] === "skill") continue;
					found++;
					const where = path.relative(repoRoot, file);
					assert.ok(names.includes(q[1]), `${where} starts "${q[1]}", which is not a skill`);
					assert.ok(!typedOnly(q[1]), `${where} starts "${q[1]}" through the Skill tool, but the model cannot start it`);
				}
			}
		}
	}
	assert.ok(found >= 8, `only ${found} references found; the pattern has stopped matching`);
});

test("the guide lists skills by their current name and the library that holds them, in English and Thai", () => {
	for (const file of ["docs/engineering-skills.md", "docs/th/engineering-skills.md"]) {
		const rows = [...read(file).matchAll(/^\| `([a-z][a-z0-9-]+)` \| (\S+) \|/gm)].map((m) => [m[1], m[2]]);
		assert.ok(rows.length >= 20, `${file} has the skills table`);
		for (const [n, lib] of rows) {
			const s = all.find((x) => x.name === n);
			assert.ok(s, `${file} lists ${n}, which is not a skill`);
			assert.equal(lib, s.library, `${file}: ${n}`);
		}
	}
});

test("no skill file names another skill collection or carries a credit for copied text", () => {
	for (const s of all) {
		for (const file of filesOf(s.dir)) {
			const text = fs.readFileSync(file, "utf8");
			assert.doesNotMatch(text, /mattpocock|ask-matt|setup-matt-pocock|THIRD_PARTY_NOTICES/i, path.relative(repoRoot, file));
			assert.doesNotMatch(text, /^\s*credits:/m, `${path.relative(repoRoot, file)} has a credits block`);
		}
	}
	assert.ok(!fs.existsSync(path.join(repoRoot, "THIRD_PARTY_NOTICES.md")), "the notice is gone; nothing in skills/ is copied text");
});

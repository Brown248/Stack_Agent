// Limits a skill must stay within for Claude Code to keep and route it. Sizes and the description rule come from
// obra/superpowers (tests/skill-size, tests/diagnosing-superpowers/test-skill-structure.sh, MIT).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { LIBRARIES, listSkills } from "../scripts/lib/skills.mjs";
import { repoRoot } from "./helpers.mjs";

const all = listSkills(repoRoot);
const skills = all.map((s) => s.name);
const read = (name) => fs.readFileSync(path.join(all.find((s) => s.name === name).dir, "SKILL.md"), "utf8");
const field = (text, key) => new RegExp(`^${key}: (.*)$`, "m").exec(/^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "")?.[1] ?? null;

// After a compaction Claude Code re-attaches each skill cut to its first 5,000 tokens (about 20,000 characters), within a
// shared budget of 25,000 tokens; the rest is gone for the session (code.claude.com/docs/en/skills).
const SKILL_LIMIT = 20000;
// Anthropic's skill-writing advice caps a description at this length; Claude Code's own listing is cut at 1,536
// characters (description and when_to_use together), so staying under 1,024 stays under both.
const DESCRIPTION_LIMIT = 1024;

test("every skill is named after its folder and has a description", () => {
	assert.ok(skills.length >= 10, skills.join(", "));
	for (const name of skills) {
		const text = read(name);
		assert.equal(field(text, "name"), name, `${name}: name`);
		assert.ok(field(text, "description"), `${name}: description`);
	}
});

test("every SKILL.md fits in what survives a compaction", () => {
	for (const name of skills) {
		const { length } = read(name);
		assert.ok(length < SKILL_LIMIT, `${name}/SKILL.md is ${length} characters; move detail into a file the skill points to`);
	}
});

// A description that summarizes the procedure gets followed instead of the skill (one that said "code review between
// tasks" got one review where the skill had two). The description names when to start; the steps live in the body.
// This is about what the model reads to choose a skill, so it holds for the skills the model may invoke; a skill only the
// user can start (disable-model-invocation: true) is never chosen that way and its description is a menu label.
// Every skill here leaves it out, so any agent can start any skill (see the test below); the check stays for a skill that sets it.
const userOnly = (name) => /^disable-model-invocation: true$/m.test(/^---\r?\n([\s\S]*?)\r?\n---/.exec(read(name))?.[1] ?? "");
test("descriptions say when to use a skill, not the steps it takes", () => {
	for (const name of skills) {
		const description = field(read(name), "description");
		assert.ok(description.length <= DESCRIPTION_LIMIT, `${name}: description is ${description.length} characters`);
		if (userOnly(name)) continue;
		assert.doesNotMatch(description, /\b(then|steps?)\b/i, `${name}: the description reads as a procedure`);
		assert.match(description, /\bUse\b/, `${name}: the description names when to use it`);
	}
});


test("the verify skill asks for a test in the project's own suite as well as a check, found in an A/B where loading it more often meant no test", () => {
	const text = read("verify");
	assert.match(text, /also add or extend a test for the new behavior there/);
	assert.match(text, /`test` in `verify\.json`/, "only when the project has a suite");
});

// Skills sit in library folders (scripts/lib/skills.mjs). plugin.json ships a library by naming each of its skills, so a
// skill added to a shipped library but not to plugin.json is never installed, and one from misc/ or in-progress/ that is
// named there ships by mistake.
test("plugin.json ships exactly the skills of the shipped libraries", () => {
	const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, ".claude-plugin", "plugin.json"), "utf8"));
	const listed = (manifest.skills ?? []).map((p) => p.replace(/^\.\//, ""));
	assert.deepEqual([...listed].sort(), all.filter((s) => s.shipped).map((s) => s.rel).sort());
});

test("every folder under skills/ is a known library, and holds only skill folders", () => {
	const known = LIBRARIES.map((l) => l.name);
	for (const entry of fs.readdirSync(path.join(repoRoot, "skills"), { withFileTypes: true })) {
		assert.ok(entry.isDirectory() && known.includes(entry.name), `skills/${entry.name} is not a library in scripts/lib/skills.mjs`);
		for (const sub of fs.readdirSync(path.join(repoRoot, "skills", entry.name), { withFileTypes: true })) {
			if (sub.isFile() && /^README(\.th)?\.md$/.test(sub.name)) continue;
			assert.ok(sub.isDirectory() && fs.existsSync(path.join(repoRoot, "skills", entry.name, sub.name, "SKILL.md")), `skills/${entry.name}/${sub.name} is not a skill folder`);
		}
	}
});

test("a skill name is used once across all libraries", () => {
	assert.equal(new Set(skills).size, skills.length, skills.filter((n, i) => skills.indexOf(n) !== i).join(", "));
});

test("each library has an English and a Thai README that links every skill in it, and no other", () => {
	for (const lib of LIBRARIES) {
		const inLib = all.filter((s) => s.library === lib.name).map((s) => s.name).sort();
		if (!inLib.length) continue;
		for (const file of ["README.md", "README.th.md"]) {
			const text = fs.readFileSync(path.join(repoRoot, "skills", lib.name, file), "utf8");
			const linked = [...text.matchAll(/\]\(\.\/([a-z0-9-]+)\/SKILL\.md\)/g)].map((m) => m[1]).sort();
			assert.deepEqual(linked, inLib, `skills/${lib.name}/${file}`);
		}
	}
});

// The owner of this repository decided on 2026-11-27 that any agent must be able to start any skill: none is typed-only.
// A skill that changes the machine says "Use only when the user asks" in its description instead.
test("no skill is typed-only", () => {
	for (const name of skills) assert.ok(!userOnly(name), `${name} sets disable-model-invocation: true`);
});

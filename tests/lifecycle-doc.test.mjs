// The SDLC/STLC map points at skills by name. A map that names a skill the plugin does not have sends the agent
// looking for nothing, and an English and a Thai page that list different skills say different things.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { listSkills } from "../scripts/lib/skills.mjs";
import { repoRoot } from "./helpers.mjs";

const skills = new Set(listSkills(repoRoot).filter((s) => s.shipped).map((s) => s.name));
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");
const named = (text) => new Set([...text.matchAll(/\/stack-agent:([a-z][a-z0-9-]*)/g)].map((m) => m[1]));

const FILES = ["docs/lifecycle.md", "docs/th/lifecycle.md", "skills/engineer/sdlc/SKILL.md", "skills/engineer/stlc/SKILL.md"];

test("every skill the lifecycle map and the sdlc and stlc skills name exists", () => {
	for (const file of FILES) {
		const names = named(read(file));
		assert.ok(names.size >= 2, `${file} names at least two skills`);
		for (const name of names) assert.ok(skills.has(name), `${file} names /stack-agent:${name}, which the plugin does not ship`);
	}
});

test("the English and Thai lifecycle pages name the same skills", () => {
	assert.deepEqual([...named(read("docs/th/lifecycle.md"))].sort(), [...named(read("docs/lifecycle.md"))].sort());
});

test("the lifecycle map names every skill the sdlc and stlc skills route to", () => {
	const map = named(read("docs/lifecycle.md"));
	for (const file of ["skills/engineer/sdlc/SKILL.md", "skills/engineer/stlc/SKILL.md"])
		for (const name of named(read(file))) assert.ok(map.has(name), `${file} routes to ${name}, which docs/lifecycle.md does not show`);
});

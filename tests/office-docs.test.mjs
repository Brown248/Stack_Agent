// Every office role has a job description in its agent file, and docs/office.md carries the same text word for word,
// so the page a person reads and the instructions an agent follows cannot drift apart. The Thai page lists every role.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { ROLES } from "../scripts/lib/team.mjs";
import { repoRoot } from "./helpers.mjs";

const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");
const LABELS = ["Mission", "Responsibilities", "Owns", "Takes from", "Hands back", "Skills", "Done when", "Never"];
const jdOf = (role) => /## Job description\n([\s\S]*?)(?=\n## )/.exec(read(`agents/${role}.md`))?.[1]?.trim();

test("every office role has an agent file with a job description that has every part", () => {
	for (const role of ROLES) {
		assert.ok(fs.existsSync(path.join(repoRoot, "agents", `${role}.md`)), `agents/${role}.md`);
		const jd = jdOf(role);
		assert.ok(jd, `${role} has a ## Job description section`);
		for (const label of LABELS) assert.match(jd, new RegExp(`\\*\\*${label}:\\*\\*`), `${role}: ${label}`);
		assert.match(read(`agents/${role}.md`), new RegExp(`^name: ${role}$`, "m"), `${role}: name`);
	}
});

test("docs/office.md carries each job description word for word, and the Thai page names every role", () => {
	const en = read("docs/office.md");
	const th = read("docs/th/office.md");
	for (const role of ROLES) {
		assert.ok(en.includes(jdOf(role)), `docs/office.md has the job description of ${role} as in agents/${role}.md; copy that section into the page`);
		assert.ok(th.includes(`agents/${role}.md`), `docs/th/office.md links ${role}`);
	}
});

test("no role that edits files lacks an Owns line that points at team.md or a folder", () => {
	for (const role of ROLES) {
		const owns = /\*\*Owns:\*\*\s*(.*)/.exec(jdOf(role))?.[1] ?? "";
		assert.ok(/team\.md|nothing|\.stack-agent\/office|docs\/adr/.test(owns), `${role}: Owns says where its area comes from (${owns})`);
	}
});

import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { CODE_ROLES, REPORT_ROLES, ROLES, draftTeam, globToRegExp, mayEdit, parseTeam, readTeam, roleOf, teamAreas } from "../scripts/lib/team.mjs";
import { copySample, tempDir, write } from "./helpers.mjs";

const TEAM = ["| Role | Owns | On |", "| --- | --- | --- |", "| team-builder | src/**, lib/*.js | yes |", "| team-tester | test/** | yes |", "| reviewer | - | yes |", "| team-docs | docs/** | no |"].join("\n");

test("roleOf knows the office roles with or without the plugin prefix", () => {
	assert.equal(roleOf("stack-agent:team-builder"), "team-builder");
	assert.equal(roleOf("Team-Builder"), "team-builder");
	assert.equal(roleOf("reviewer"), "reviewer");
	assert.equal(roleOf("Explore"), null);
	assert.equal(roleOf(undefined), null);
	assert.equal(roleOf(""), null);
	assert.equal(ROLES.length, 11);
	assert.equal(roleOf("stack-agent:team-database"), "team-database");
	for (const r of [...CODE_ROLES, ...REPORT_ROLES]) assert.ok(ROLES.includes(r), r);
	assert.equal(new Set([...CODE_ROLES, ...REPORT_ROLES]).size, CODE_ROLES.length + REPORT_ROLES.length, "a role is a code role or a report role, not both");
});

test("parseTeam reads the table and reports each problem", () => {
	const ok = parseTeam(`# Team\n\ntext\n\n${TEAM}\n`);
	assert.deepEqual(ok.problems, []);
	assert.deepEqual(ok.roles.get("team-builder"), { owns: ["src/**", "lib/*.js"], on: true });
	assert.deepEqual(ok.roles.get("reviewer"), { owns: [], on: true });
	assert.equal(ok.roles.get("team-docs").on, false);

	const bad = parseTeam(["| Role | Owns | On |", "| --- | --- | --- |", "| janitor | src/** | yes |", "| team-builder | src/** | maybe |", "| team-tester | ../x, /abs | yes |", "| team-tester | a | yes |", "| reviewer | - |", "| team-docs | docs/** | yes |", "| team-docs | docs/** | yes |"].join("\n"));
	const text = bad.problems.join("\n");
	assert.match(text, /janitor is not a role/);
	assert.match(text, /team-builder: On must be yes or no, not maybe/);
	assert.match(text, /\.\.\/x must be a path inside the project/);
	assert.match(text, /\/abs must be a path inside the project/);
	assert.match(text, /a row has 2 cells/);
	assert.match(text, /team-docs is listed twice/);
});

test("parseTeam without a table has no roles and no problems", () => {
	const t = parseTeam("nothing here");
	assert.equal(t.roles.size, 0);
	assert.deepEqual(t.problems, []);
});

test("globToRegExp: ** any depth, * one folder, ? one character", () => {
	const m = (g, p) => globToRegExp(g).test(p);
	assert.ok(m("src/**", "src/a.js"));
	assert.ok(m("src/**", "src/a/b/c.js"));
	assert.ok(!m("src/**", "lib/a.js"));
	assert.ok(m("**/*.md", "README.md"));
	assert.ok(m("**/*.md", "docs/a/b.md"));
	assert.ok(m("lib/*.js", "lib/a.js"));
	assert.ok(!m("lib/*.js", "lib/a/b.js"));
	assert.ok(m("a?.js", "ab.js"));
	assert.ok(!m("a?.js", "a/.js"));
	assert.ok(!m("a?.js", "abc.js"));
	assert.ok(m("README*.md", "README.th.md"));
	assert.ok(!m("a.js", "ajs"), "a dot is a dot");
});

test("mayEdit: area, other owner, switched off, missing, nothing owned, outside the project", () => {
	const team = parseTeam(TEAM);
	const root = path.resolve("proj");
	assert.equal(mayEdit(team, "team-builder", "src/a.js", root).ok, true);
	assert.equal(mayEdit(team, "team-builder", path.join(root, "src/a.js"), root).ok, true);
	const denied = mayEdit(team, "team-builder", "test/a.test.js", root);
	assert.equal(denied.ok, false);
	assert.match(denied.reason, /belongs to team-tester/);
	assert.match(mayEdit(team, "team-builder", "README.md", root).reason, /belongs to no role/);
	assert.match(mayEdit(team, "team-docs", "docs/a.md", root).reason, /switched off/);
	assert.match(mayEdit(team, "team-security", "src/a.js", root).reason, /not in/);
	assert.match(mayEdit(team, "reviewer", "src/a.js", root).reason, /edits nothing/);
	assert.match(mayEdit(team, "team-builder", path.join(root, "..", "other", "a.js"), root).reason, /outside the project/);
	assert.equal(mayEdit(null, "team-builder", "x", root).ok, true);
	assert.equal(mayEdit(team, null, "x", root).ok, true);
});

test("readTeam is null without a team file", () => {
	assert.equal(readTeam(tempDir()), null);
	const dir = tempDir();
	write(dir, ".stack-agent/team.md", TEAM);
	assert.equal(readTeam(dir).roles.size, 4);
});

test("draftTeam on the sample gives a valid team that follows its folders", () => {
	const dir = copySample();
	const team = parseTeam(draftTeam(dir));
	assert.deepEqual(team.problems, []);
	assert.equal(team.roles.size, 11);
	assert.ok(team.roles.get("team-builder").owns.includes("src/**"));
	assert.ok(team.roles.get("team-tester").owns.includes("test/**"));
	assert.ok(team.roles.get("team-tester").owns.includes(".stack-agent/verify.json"));
	assert.deepEqual(team.roles.get("reviewer").owns, []);
	assert.deepEqual(team.roles.get("team-security").owns, []);
	assert.equal(mayEdit(team, "team-builder", "src/app.js", dir).ok, true);
	assert.equal(mayEdit(team, "team-builder", "test/x.test.js", dir).ok, false);
});

test("draftTeam switches roles on from the folders a project has", () => {
	const on = (dir) => [...parseTeam(draftTeam(dir)).roles].filter(([, e]) => e.on).map(([r]) => r).sort();
	// the sample backend: one code folder and migrations, so one builder and a database role, no front end
	const backend = copySample();
	assert.ok(on(backend).includes("team-builder"));
	assert.ok(on(backend).includes("team-database"));
	assert.ok(!on(backend).includes("team-frontend") && !on(backend).includes("team-backend"));
	// a project with apps/web and apps/api splits the code: frontend and backend on, builder off
	const split = tempDir();
	for (const p of ["apps/web/src/page.tsx", "apps/api/src/server.ts", "prisma/schema.prisma", ".github/workflows/ci.yml", "Dockerfile", "tests/a.test.ts", "docs/adr/0001.md"]) write(split, p, "x");
	const s = on(split);
	assert.ok(s.includes("team-frontend") && s.includes("team-backend"), s.join(","));
	assert.ok(!s.includes("team-builder"), "builder is off when the code is split");
	assert.ok(s.includes("team-database") && s.includes("team-devops"));
	const team = parseTeam(draftTeam(split));
	assert.equal(mayEdit(team, "team-frontend", "apps/web/src/page.tsx", split).ok, true);
	assert.match(mayEdit(team, "team-frontend", "apps/api/src/server.ts", split).reason, /belongs to team-backend/);
	assert.equal(mayEdit(team, "team-devops", "Dockerfile", split).ok, true);
	assert.equal(mayEdit(team, "team-database", "prisma/schema.prisma", split).ok, true);
	assert.equal(mayEdit(team, "team-architect", "docs/adr/0002.md", split).ok, true);
	assert.match(mayEdit(team, "team-architect", "apps/web/src/page.tsx", split).reason, /may edit only docs.adr/);
	// an empty folder: one builder for src, no database and no devops
	const bare = on(tempDir());
	assert.ok(bare.includes("team-builder") && !bare.includes("team-database") && !bare.includes("team-devops"));
	assert.equal(teamAreas(tempDir()).split, false);
});

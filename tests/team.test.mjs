import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { CODE_ROLES, REPORT_ROLES, ROLES, draftTeam, globToRegExp, isBoardFile, mayEdit, parseTeam, readTeam, roleNamed, roleOf, teamAreas } from "../scripts/lib/team.mjs";
import { copySample, tempDir, write } from "./helpers.mjs";

const TEAM = ["| Role | Owns | On |", "| --- | --- | --- |", "| team-builder | src/**, lib/*.js | yes |", "| team-tester | test/** | yes |", "| reviewer | - | yes |", "| team-docs | docs/** | no |"].join("\n");

test("roleOf knows the office roles: stack-agent:<role>, or a bare team- name", () => {
	assert.equal(roleOf("stack-agent:team-builder"), "team-builder");
	assert.equal(roleOf("Team-Builder"), "team-builder");
	assert.equal(roleOf("Stack-Agent:Reviewer"), "reviewer");
	assert.equal(roleOf("stack-agent:reviewer"), "reviewer");
	// a bare "reviewer" may be a user's own agent, and another plugin's prefix is not ours
	assert.equal(roleOf("reviewer"), null);
	assert.equal(roleOf("other-plugin:team-builder"), null);
	assert.equal(roleOf("other-plugin:reviewer"), null);
	assert.equal(roleOf("a:b:reviewer"), null);
	assert.equal(roleOf("stack-agent:stack-agent:team-builder"), null);
	assert.equal(roleNamed("reviewer"), "reviewer", "a team table and a ticket owner may name the bare role");
	assert.equal(roleNamed("stack-agent:team-docs"), "team-docs");
	assert.equal(roleNamed("janitor"), null);
	assert.equal(roleOf("Explore"), null);
	assert.equal(roleOf(undefined), null);
	assert.equal(roleOf(""), null);
	assert.equal(ROLES.length, 16);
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

test("parseTeam without a table has no roles and says so: a missing table is not an empty team", () => {
	const t = parseTeam("nothing here");
	assert.equal(t.roles.size, 0);
	assert.match(t.problems.join("; "), /no team table/);
	assert.match(parseTeam("").problems.join("; "), /no team table/);
});

test("parseTeam accepts a GFM separator row of any width", () => {
	const t = parseTeam("| Role | Owns | On |\n|:-|:-:|-:|\n| team-builder | src/** | yes |\n");
	assert.deepEqual(t.problems, []);
	assert.deepEqual(t.roles.get("team-builder"), { owns: ["src/**"], on: true });
});

test("isBoardFile matches the board path, ignoring case on Windows", () => {
	assert.equal(isBoardFile(".stack-agent/office/board.md"), true);
	assert.equal(isBoardFile(".stack-agent\\office\\board.md"), true);
	assert.equal(isBoardFile(".stack-agent/office/other.md"), false);
	assert.equal(isBoardFile(".Stack-Agent/Office/BOARD.md"), process.platform === "win32");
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
	assert.equal(team.roles.size, 16);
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

test("Stack Agent's own CI workflow does not switch team-devops on; a project's own workflow does", () => {
	const onRoles = (dir) => [...parseTeam(draftTeam(dir)).roles].filter(([, e]) => e.on).map(([r]) => r);
	const dir = tempDir();
	write(dir, "src/a.js", "x");
	write(dir, ".github/workflows/stack-agent.yml", "x");
	write(dir, ".github/workflows/stack-agent-api.yml", "x");
	assert.ok(!onRoles(dir).includes("team-devops"), "only init's workflows: devops stays off");
	write(dir, ".github/workflows/release.yml", "x");
	assert.ok(onRoles(dir).includes("team-devops"), "a workflow of the project's own: devops on");
});

test("draftTeam finds code in a folder of the project's own name when there is no src/ or lib/", () => {
	const dir = tempDir();
	for (const p of ["wordfreq/core.py", "wordfreq/cli.py", "tests/test_core.py", "samples/poem.txt", "docs/x.md", "node_modules/a/index.js"]) write(dir, p, "x");
	const team = parseTeam(draftTeam(dir));
	assert.deepEqual(team.roles.get("team-builder").owns.slice(0, 1), ["wordfreq/**"], "the package, not samples, tests, docs, or dependencies");
	assert.equal(mayEdit(team, "team-builder", "wordfreq/core.py", dir).ok, true);
	assert.equal(mayEdit(team, "team-builder", "tests/test_core.py", dir).ok, false);
});

test("draftTeam gives the builder the source files at the top of the project", () => {
	const dir = tempDir();
	for (const p of ["job.mjs", "src/a.mjs", "test/a.test.mjs", "README.md"]) write(dir, p, "x");
	const team = parseTeam(draftTeam(dir));
	assert.ok(team.roles.get("team-builder").owns.includes("*.mjs"));
	assert.equal(mayEdit(team, "team-builder", "job.mjs", dir).ok, true);
	assert.equal(mayEdit(team, "team-builder", "test/a.test.mjs", dir).ok, false, "*.mjs is one folder deep only: tests stay the tester's");
});

test("by default the docs role writes the agent instruction files but never the settings that hold permissions and hooks", () => {
	const dir = tempDir();
	write(dir, "src/a.js", "x");
	const team = parseTeam(draftTeam(dir));
	for (const f of ["CLAUDE.md", "AGENTS.md", ".claude/CLAUDE.md", ".claude/rules/style.md", ".claude/skills/x/SKILL.md"]) assert.equal(mayEdit(team, "team-docs", f, dir).ok, true, f);
	for (const f of [".claude/settings.json", ".claude/settings.local.json", ".claude/hooks/x.mjs"]) assert.equal(mayEdit(team, "team-docs", f, dir).ok, false, f);
	assert.equal(mayEdit(team, "team-architect", "GLOSSARY.md", dir).ok, true);
});

// every source file has at least one role that is on and may edit it
function owners(dir, file) {
	const team = parseTeam(draftTeam(dir));
	return [...team.roles].filter(([r, e]) => e.on && mayEdit(team, r, file, dir).ok).map(([r]) => r);
}

test("split mode leaves no code without an owner: team-builder keeps what no front or back glob covers", () => {
	const express = tempDir();
	for (const f of ["src/api/x.js", "src/services/y.js", "src/index.js", "public/index.html", "package.json"]) write(express, f, "x\n");
	for (const f of ["src/api/x.js", "src/services/y.js", "src/index.js", "public/index.html"]) assert.ok(owners(express, f).length, `${f} has an owner`);
	const mono = tempDir();
	for (const f of ["apps/web/a.ts", "apps/api/b.ts", "packages/shared/c.ts", "package.json"]) write(mono, f, "x\n");
	for (const f of ["apps/web/a.ts", "apps/api/b.ts", "packages/shared/c.ts"]) assert.ok(owners(mono, f).length, `${f} has an owner`);
	assert.deepEqual(owners(mono, "packages/shared/c.ts"), ["team-builder"]);
	// nothing left over: team-builder stays off
	const clean = tempDir();
	for (const f of ["frontend/a.js", "backend/b.js"]) write(clean, f, "x\n");
	assert.equal(parseTeam(draftTeam(clean)).roles.get("team-builder").on, false);
});

test("manifests, lockfiles, maps, and .gitignore have owners; team.md, guard, verify.json, settings have none but the tester's", () => {
	const dir = tempDir();
	for (const f of ["src/api/x.js", "src/services/y.js", "public/index.html", "package.json", "package-lock.json", "requirements-dev.txt", "go.mod"]) write(dir, f, "x\n");
	assert.deepEqual(owners(dir, "package.json").sort(), ["team-backend", "team-builder", "team-frontend"]);
	for (const f of ["package-lock.json", "requirements-dev.txt", "go.mod", ".stack-agent/api-map.json", ".stack-agent/feature-map.md", ".stack-agent/flow-map.md"]) assert.ok(owners(dir, f).includes("team-builder"), f);
	assert.deepEqual(owners(dir, ".gitignore"), ["team-builder"]);
	const none = [".stack-agent/team.md", ".stack-agent/guard.json", ".stack-agent/guard-extra.json", ".claude/settings.json", ".claude/settings.local.json"];
	for (const f of none) assert.deepEqual(owners(dir, f), [], f);
	assert.deepEqual(owners(dir, ".stack-agent/verify.json"), ["team-tester"]);
	assert.ok(!owners(dir, "Cargo.toml").length, "a manifest the project does not have is not listed");
});

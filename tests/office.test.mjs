import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { main, parseBoard } from "../scripts/office.mjs";
import { ROLES, draftTeam } from "../scripts/lib/team.mjs";
import { codeFingerprint } from "../scripts/lib/fingerprint.mjs";
import { copySample, git, repoRoot, runNode, tempDir, write } from "./helpers.mjs";

const officeScript = path.join(repoRoot, "scripts", "office.mjs");
const initScript = path.join(repoRoot, "scripts", "init.mjs");
const HEAD = "| Ticket | Owner | Status | Needs | Evidence |\n| --- | --- | --- | --- | --- |\n";
const PASS = ".stack-agent/evidence/verify-pass.json";
const PARTIAL = ".stack-agent/evidence/verify-partial.json";
const FAILED = ".stack-agent/evidence/verify-failed.json";
const REPORT = ".stack-agent/office/review-t3.md";

// a project with the drafted team, three verify evidence files in the real format, and a findings report
function project(rows, { task = "Task: add the 50-character limit\n", messages = "", team = true } = {}) {
	const dir = copySample();
	if (team) write(dir, ".stack-agent/team.md", draftTeam(dir));
	const record = (ok, full) => JSON.stringify({ at: "2026-11-27T10:15:00.000Z", ok, full, flags: full ? [] : ["--skip-tests"], git: null, fingerprint: null, steps: [{ step: "check", ok }] }, null, 2) + "\n";
	write(dir, PASS, record(true, true));
	write(dir, PARTIAL, record(true, false));
	write(dir, FAILED, record(false, true));
	write(dir, REPORT, "no findings\n");
	if (rows !== null) write(dir, ".stack-agent/office/board.md", `# Office board\n\n${task}Flows: -\n\n${HEAD}${rows}\n## Messages\n\n${messages}`);
	return dir;
}
const run = (dir, ...args) => main(["--root", dir, ...args]);
const GOOD = `| T1 Checks for the limit | team-tester | done | - | ${PASS} |\n| T2 Enforce the limit | team-builder | done | T1 | ${PASS} |\n| T3 Review T2 | reviewer | done | T2 | ${REPORT} |\n`;

test("parseBoard reads task, flows, tickets, and messages; fences are skipped", () => {
	const b = parseBoard(`# Office board\n\nTask: do it\nFlows: Order, Pay\n\n${HEAD}| T1 First thing | team-builder | todo | - | - |\n| T2 Second | reviewer | todo | T1, T3 | a.md, b.md |\n\n\`\`\`\nTask: fenced\n\`\`\`\n\n## Messages\n\n- T1 team-builder -> reviewer: ok?\n`);
	assert.equal(b.task, "do it");
	assert.equal(b.flows, "Order, Pay");
	assert.deepEqual(b.rows.map((r) => [r.id, r.title, r.owner, r.status, r.needs, r.evidence]), [
		["T1", "First thing", "team-builder", "todo", [], []],
		["T2", "Second", "reviewer", "todo", ["T1", "T3"], ["a.md", "b.md"]],
	]);
	assert.deepEqual(b.messages, ["- T1 team-builder -> reviewer: ok?"]);
});

test("a good board is ok, exit 0", () => {
	const r = run(project(GOOD));
	assert.equal(r.code, 0, r.text);
	assert.match(r.text, /office: ok \(3 ticket\(s\), 3 done\)/);
});

test("a missing team.md is a config error (exit 2) that says to run init; team problems fail", () => {
	const dir = project(GOOD, { team: false });
	assert.throws(() => run(dir), /team\.md.*run init/);
	const r = runNode(officeScript, ["--root", dir]);
	assert.equal(r.code, 2);
	assert.match(r.stderr, /run init/);
	write(dir, ".stack-agent/team.md", "| Role | Owns | On |\n| --- | --- | --- |\n| wizard | - | yes |\n");
	const bad = run(dir);
	assert.equal(bad.code, 1);
	assert.match(bad.text, /wizard is not a role/);
});

test("no board yet is exit 0; --board naming a missing file is a config error", () => {
	const dir = project(null);
	const r = run(dir);
	assert.equal(r.code, 0);
	assert.match(r.text, /no board yet/);
	assert.equal(JSON.parse(run(dir, "--json").text).board, null);
	assert.throws(() => run(dir, "--board", "nope.md"), /board not found/);
	assert.equal(runNode(officeScript, ["--root", dir, "--bogus"]).code, 2);
});

test("a board with no Task line, wrong columns, or no table fails", () => {
	assert.match(run(project(GOOD, { task: "" })).text, /no Task line/);
	const dir = project(GOOD);
	write(dir, ".stack-agent/office/board.md", "Task: x\n\n| Ticket | Owner | State | Needs | Evidence |\n| --- | --- | --- | --- | --- |\n");
	assert.match(run(dir).text, /wrong columns/);
	write(dir, ".stack-agent/office/board.md", "Task: x\n");
	const r = run(dir);
	assert.equal(r.code, 1);
	assert.match(r.text, /no table of tickets/);
});

test("ticket ids must be well formed and unique; a row needs five cells", () => {
	const r = run(project(`| First | team-builder | todo | - | - |\n| T1 A | team-builder | todo | - | - |\n| T1 B | team-builder | todo | - | - |\n| T3 C | team-builder | todo |\n`));
	assert.equal(r.code, 1);
	assert.match(r.text, /"First" is not a ticket/);
	assert.match(r.text, /T1: ticket id listed twice/);
	assert.match(r.text, /row "T3 C" does not have 5 cells/);
});

test("the owner must be a role that is on in team.md; the status must be one of the four", () => {
	const dir = project(`| T1 A | wizard | todo | - | - |\n| T2 B | team-docs | todo | - | - |\n| T3 C | team-builder | waiting | - | - |\n`);
	write(dir, ".stack-agent/team.md", fs.readFileSync(path.join(dir, ".stack-agent/team.md"), "utf8").replace(/\| team-docs \|(.*)\| yes \|/, "| team-docs |$1| no |"));
	const r = run(dir);
	assert.equal(r.code, 1);
	assert.match(r.text, /T1: owner wizard is not a role/);
	assert.match(r.text, /T2: owner team-docs is not on in \.stack-agent\/team\.md/);
	assert.match(r.text, /T3: status waiting is not one of todo, doing, blocked, done/);
});

test("Needs must name existing tickets and must not form a cycle", () => {
	const r = run(project(`| T1 A | team-builder | todo | T9 | - |\n| T2 B | team-builder | todo | T3 | - |\n| T3 C | team-builder | todo | T2 | - |\n| T4 D | team-builder | todo | T4 | - |\n| T5 E | team-builder | todo | nonsense | - |\n`));
	assert.equal(r.code, 1);
	assert.match(r.text, /T1: needs T9, which is not on the board/);
	assert.match(r.text, /needs form a cycle: T2 -> T3 -> T2/);
	assert.equal((r.text.match(/needs form a cycle/g) ?? []).length, 1);
	assert.match(r.text, /T4: needs itself/);
	assert.match(r.text, /T5: Needs names nonsense/);
});

test("a done ticket must not need a ticket that is not done", () => {
	const r = run(project(`| T1 A | team-tester | doing | - | - |\n| T2 B | reviewer | done | T1 | ${REPORT} |\n`));
	assert.equal(r.code, 1);
	assert.match(r.text, /T2: is done but needs T1, which is doing/);
});

test("a done ticket lists evidence and every path exists", () => {
	const none = run(project(`| T1 A | reviewer | done | - | - |\n`));
	assert.match(none.text, /T1: is done but lists no evidence/);
	const missing = run(project(`| T1 A | reviewer | done | - | .stack-agent/office/none.md |\n`));
	assert.equal(missing.code, 1);
	assert.match(missing.text, /evidence \.stack-agent\/office\/none\.md does not exist/);
	assert.match(run(project(`| T1 A | reviewer | done | - | ../outside.md |\n`)).text, /outside the project/);
	// a ticket that is not done is not asked for evidence
	assert.equal(run(project(`| T1 A | reviewer | doing | - | - |\n`)).code, 0);
});

test("builder and tester evidence must be a full passing verify run; partial and failed runs are named", () => {
	for (const owner of ["team-builder", "team-tester"]) {
		assert.equal(run(project(`| T1 A | ${owner} | done | - | ${PASS} |\n`)).code, 0);
		const partial = run(project(`| T1 A | ${owner} | done | - | ${PARTIAL} |\n`));
		assert.equal(partial.code, 1);
		assert.match(partial.text, new RegExp(`${PARTIAL.replace(/[.]/g, "\\.")} is a partial run`));
		const failed = run(project(`| T1 A | ${owner} | done | - | ${FAILED} |\n`));
		assert.equal(failed.code, 1);
		assert.match(failed.text, /verify-failed\.json is a failed run/);
		const other = run(project(`| T1 A | ${owner} | done | - | ${REPORT} |\n`));
		assert.match(other.text, /has no verify evidence/);
	}
	// one full passing run among the paths is enough
	assert.equal(run(project(`| T1 A | team-builder | done | - | ${PARTIAL}, ${PASS}, ${REPORT} |\n`)).code, 0);
	const dir = project(`| T1 A | team-builder | done | - | .stack-agent/evidence/verify-broken.json |\n`);
	write(dir, ".stack-agent/evidence/verify-broken.json", "{nope");
	assert.match(run(dir).text, /cannot be read as verify evidence/);
});

test("reviewer and security evidence must be a findings file", () => {
	assert.equal(run(project(`| T1 A | reviewer | done | - | ${REPORT} |\n| T2 B | team-security | done | - | ${REPORT} |\n`)).code, 0);
	for (const owner of ["reviewer", "team-security"]) {
		const r = run(project(`| T1 A | ${owner} | done | - | .stack-agent/office |\n`));
		assert.equal(r.code, 1);
		assert.match(r.text, new RegExp(`${owner} is done but has no findings report`));
	}
});

test("notes: blocked tickets and malformed messages, not the last tickets nothing needs; they do not fail", () => {
	const dir = project(`| T1 A | team-builder | blocked | - | - |\n| T2 B | team-builder | doing | T1 | - |\n`, { messages: "- T2 team-builder -> team-tester: spec says 422?\nthis is not a message\n- T1 nobody -> reviewer: hi\n" });
	const r = run(dir);
	assert.equal(r.code, 0, r.text);
	assert.match(r.text, /note: T1: blocked/);
	assert.doesNotMatch(r.text, /nobody needs/, "a ticket at the end of the chain is normal");
	assert.match(r.text, /note: malformed message .*: this is not a message/);
	assert.match(r.text, /note: malformed message .*: - T1 nobody -> reviewer: hi/);
	assert.doesNotMatch(r.text, /spec says 422/);
});

test("--json prints team, tickets, problems, and notes", () => {
	const r = run(project(`| T1 A | team-builder | blocked | - | - |\n| T2 B | team-builder | done | - | - |\n`), "--json");
	assert.equal(r.code, 1);
	const j = JSON.parse(r.text);
	assert.equal(j.ok, false);
	assert.deepEqual(j.team.map((t) => t.role), ROLES);
	assert.deepEqual(j.tickets.map((t) => [t.id, t.owner, t.status]), [["T1", "team-builder", "blocked"], ["T2", "team-builder", "done"]]);
	assert.equal(j.board.task, "add the 50-character limit");
	assert.ok(j.problems.some((p) => p.ticket === "T2"));
	assert.ok(j.notes.some((n) => n.ticket === "T1" && n.text === "blocked"));
});

test("--summary lists each ticket, the open questions, and says ready to report only when all is done", () => {
	const ready = run(project(GOOD), "--summary");
	assert.equal(ready.code, 0, ready.text);
	assert.deepEqual(ready.text.split("\n").slice(-2), ["ready to report", 'then record the task for the coach: node .stack-agent/bin/experience.mjs record --task "add the 50-character limit"']);
	assert.match(ready.text, /T2 Enforce the limit {2}team-builder {2}done {2}evidence: \.stack-agent\/evidence\/verify-pass\.json/);

	const messages = "- T2 team-builder -> team-tester: the 51-character check expects 400 but the spec says 422; which is right?\n- T2 team-tester -> team-builder: fixed it.\n";
	const open = run(project(`| T1 A | team-tester | done | - | ${PASS} |\n| T2 B | team-builder | doing | T1 | - |\n| T3 C | reviewer | todo | T2 | - |\n`, { messages }), "--summary");
	assert.equal(open.code, 0, open.text);
	assert.match(open.text, /open questions:\n {2}- T2 team-builder -> team-tester: .*which is right\?/);
	assert.doesNotMatch(open.text, /fixed it/);
	assert.equal(open.text.split("\n").at(-1), "not ready: 2 ticket(s) not done (T2, T3)");

	const failing = run(project(`| T1 A | team-builder | done | - | ${PARTIAL} |\n`), "--summary");
	assert.equal(failing.code, 1);
	assert.equal(failing.text.split("\n").at(-1), "not ready: 1 problem(s) to fix");
});

test("init writes team.md adapted to the project's folders, never overwrites it, and ignores the office dir", () => {
	const dir = copySample();
	const first = runNode(initScript, [dir]);
	assert.equal(first.code, 0, first.stderr);
	const team = fs.readFileSync(path.join(dir, ".stack-agent/team.md"), "utf8");
	assert.equal(team, draftTeam(dir));
	assert.match(team, /\| team-builder \| src\/\*\*(, [^|,]+)* \| yes \|/);
	assert.match(team, /\| team-tester \| test\/\*\*, \.stack-agent\/verify\.json \| yes \|/);
	assert.match(first.stdout, /created {2}\.stack-agent\/team\.md/);
	assert.match(fs.readFileSync(path.join(dir, ".gitignore"), "utf8"), /^\.stack-agent\/evidence\/\r?\n\.stack-agent\/office\/\r?\n$/m);
	write(dir, ".stack-agent/team.md", "mine\n");
	const second = runNode(initScript, [dir]);
	assert.equal(fs.readFileSync(path.join(dir, ".stack-agent/team.md"), "utf8"), "mine\n");
	assert.match(second.stdout, /kept {5}\.stack-agent\/team\.md/);
	assert.equal((fs.readFileSync(path.join(dir, ".gitignore"), "utf8").match(/office/g) ?? []).length, 1, "the office line must not repeat");
});

test("init adds only the office line to a .gitignore that already ignores evidence", () => {
	const dir = tempDir("stack-agent-office-");
	write(dir, ".gitignore", "node_modules/\n.stack-agent/evidence/\n");
	runNode(initScript, [dir]);
	assert.equal(fs.readFileSync(path.join(dir, ".gitignore"), "utf8"), "node_modules/\n.stack-agent/evidence/\n.stack-agent/office/\n");
});

test("init --check notes a missing team.md without failing on it", () => {
	const dir = tempDir("stack-agent-office-");
	runNode(initScript, [dir]);
	fs.rmSync(path.join(dir, ".stack-agent/team.md"));
	const r = runNode(initScript, [dir, "--check"]);
	assert.match(r.stdout, /\.stack-agent\/team\.md is missing/);
	assert.doesNotMatch(r.stdout, /team.md: missing/, "a missing team.md is a note, not unfinished setup");
	assert.match(r.stdout, /notes \(do not affect the exit code\)/);
});

test("init vendors office.mjs and lib/team.mjs, and the vendored copy runs", () => {
	const dir = tempDir("stack-agent-office-");
	runNode(initScript, [dir]);
	for (const f of ["office.mjs", "lib/team.mjs"]) assert.ok(fs.existsSync(path.join(dir, ".stack-agent/bin", f)), f);
	const r = runNode(path.join(dir, ".stack-agent/bin/office.mjs"), ["--root", dir]);
	assert.equal(r.code, 0, r.stderr);
	assert.match(r.stdout, /no board yet/);
	// the CI workflow does not run it: boards are not committed
	assert.doesNotMatch(fs.readFileSync(path.join(dir, ".github/workflows/stack-agent.yml"), "utf8"), /office/);
});

test("a done ticket needs a verify run that matches the code now; latest.json counts when it is a verify record", () => {
	const dir = project(null);
	git(dir, "init", "-q");
	git(dir, "add", "-A");
	git(dir, "commit", "-q", "-m", "x");
	const rec = (fingerprint) => JSON.stringify({ at: "2026-11-27T10:15:00.000Z", ok: true, full: true, flags: [], git: null, fingerprint, steps: [{ step: "check", ok: true }] }) + "\n";
	const fp = codeFingerprint(dir, {});
	write(dir, ".stack-agent/evidence/verify-old.json", rec("0".repeat(40)));
	write(dir, ".stack-agent/evidence/verify-now.json", rec(fp.value));
	write(dir, ".stack-agent/evidence/latest.json", rec(fp.value));
	const board = (e) => write(dir, ".stack-agent/office/board.md", `# Office board\n\nTask: x\nFlows: -\n\n${HEAD}| T1 Do it | team-builder | done | - | ${e} |\n\n## Messages\n\n`);
	board(".stack-agent/evidence/verify-old.json");
	const stale = run(dir);
	assert.equal(stale.code, 1, stale.text);
	assert.match(stale.text, /verify-old\.json was run on older code; run verify again/);
	board(".stack-agent/evidence/verify-old.json, .stack-agent/evidence/verify-now.json");
	assert.equal(run(dir).code, 0, run(dir).text);
	board(".stack-agent/evidence/latest.json");
	assert.equal(run(dir).code, 0, run(dir).text);
	write(dir, "src/new-file.js", "export const x = 1;\n");
	assert.match(run(dir).text, /latest\.json was run on older code/);
	write(dir, ".stack-agent/evidence/latest.json", '{"ok": true}\n');
	assert.match(run(dir).text, /no verify evidence/, "a latest.json that is not a verify record is not one");
});

test("person is an end of a message; its questions come first under open questions", () => {
	const dir = project(GOOD, { messages: "- T1 team-builder -> reviewer: is this ok?\n- T2 team-lead -> person: which limit do you want?\n- T2 person -> team-lead: 50\n" });
	const r = run(dir, "--summary");
	assert.doesNotMatch(r.text, /malformed/);
	assert.equal(run(dir).code, 0);
	assert.doesNotMatch(run(dir).text, /malformed/);
	const qs = r.text.split("open questions:")[1];
	assert.match(qs, /which limit do you want\?[\s\S]*is this ok\?/);
});

test("init --check names the office roles an older team.md has no row for, with rows to add, and never rewrites it", () => {
	const dir = copySample();
	assert.equal(runNode(path.join(repoRoot, "scripts/init.mjs"), [dir, "--preset", "backend-http"]).code, 0);
	const old = ["| Role | Owns | On |", "| --- | --- | --- |", "| team-lead | .stack-agent/office/** | yes |", "| team-builder | src/** | yes |", "| team-tester | test/** | yes |", "| reviewer | - | yes |"].join("\n") + "\n";
	write(dir, ".stack-agent/team.md", old);
	const r = runNode(path.join(repoRoot, "scripts/init.mjs"), [dir, "--check"]);
	assert.match(r.stdout, /has no row for .*team-auditor/);
	assert.match(r.stdout, /\| team-cartographer \| \.stack-agent\/api-map\.\*/);
	assert.equal(fs.readFileSync(path.join(dir, ".stack-agent/team.md"), "utf8"), old, "the file is left as it was");
	write(dir, ".stack-agent/team.md", draftTeam(dir));
	assert.doesNotMatch(runNode(path.join(repoRoot, "scripts/init.mjs"), [dir, "--check"]).stdout, /has no row for/);
});

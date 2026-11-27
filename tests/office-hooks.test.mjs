import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { classify, officeBashReason } from "../scripts/hooks/pre-bash.mjs";
import { parseTeam } from "../scripts/lib/team.mjs";
import { copySample, git, repoRoot, runNode, write } from "./helpers.mjs";

const hook = (name) => path.join(repoRoot, "scripts", "hooks", name);
const TEAM = [
	"| Role | Owns | On |",
	"| --- | --- | --- |",
	"| team-lead | .stack-agent/office/** | yes |",
	"| team-builder | src/**, migrations/** | yes |",
	"| team-tester | test/**, .stack-agent/verify.json | yes |",
	"| reviewer | - | yes |",
	"| team-security | - | yes |",
	"| team-docs | docs/** | no |",
].join("\n");

function office(team = TEAM) {
	const dir = copySample();
	if (team !== null) write(dir, ".stack-agent/team.md", team);
	return dir;
}

// what a hook said for one tool call: its hookSpecificOutput, or undefined when it said nothing
function decide(script, dir, agent, tool_name, tool_input) {
	const input = { tool_name, tool_input, cwd: dir, session_id: "office", ...(agent ? { agent_type: agent } : {}) };
	const r = runNode(hook(script), [], { input: JSON.stringify(input) });
	assert.equal(r.code, 0, r.stderr);
	return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : undefined;
}
const edit = (dir, agent, file, tool = "Edit") => decide("pre-edit-protect.mjs", dir, agent, tool, { file_path: file });
const bash = (dir, agent, command) => decide("pre-bash.mjs", dir, agent, "Bash", { command });

test("a builder edits src, and is denied test with the owner named", () => {
	const dir = office();
	assert.equal(edit(dir, "team-builder", "src/app.js"), undefined);
	assert.equal(edit(dir, "team-builder", path.join(dir, "src/app.js"), "Write"), undefined);
	const out = edit(dir, "team-builder", "test/x.test.js", "MultiEdit");
	assert.equal(out.permissionDecision, "deny");
	assert.match(out.permissionDecisionReason, /^Office rule: team-builder may edit only src\/\*\*, migrations\/\*\*; test\/x\.test\.js belongs to team-tester/);
});

test("a tester edits test and verify.json; security and a switched-off role edit nothing", () => {
	const dir = office();
	assert.equal(edit(dir, "team-tester", "test/x.test.js"), undefined);
	assert.equal(edit(dir, "team-tester", ".stack-agent/verify.json"), undefined);
	assert.equal(edit(dir, "team-security", "src/app.js").permissionDecision, "deny");
	assert.equal(edit(dir, "reviewer", "notes.ipynb", "NotebookEdit").permissionDecision, "deny");
	assert.match(edit(dir, "team-docs", "docs/a.md").permissionDecisionReason, /switched off/);
});

test("every role may write the board", () => {
	const dir = office();
	assert.equal(edit(dir, "reviewer", ".stack-agent/office/board.md"), undefined);
	assert.equal(edit(dir, "team-builder", ".stack-agent/office/board.md"), undefined);
});

test("the agent_type prefix does not matter", () => {
	const dir = office();
	assert.equal(edit(dir, "stack-agent:team-builder", "test/x.test.js").permissionDecision, "deny");
	assert.equal(edit(dir, "stack-agent:team-builder", "src/app.js"), undefined);
});

test("no team file, the main session, and other agents are unchanged", () => {
	const none = office(null);
	assert.equal(edit(none, "team-builder", "test/x.test.js"), undefined);
	assert.equal(edit(none, "reviewer", "src/app.js"), undefined);
	const dir = office();
	assert.equal(edit(dir, undefined, "test/x.test.js"), undefined);
	assert.equal(edit(dir, "Explore", "test/x.test.js"), undefined);
	// the protected-path ask still applies to the main session
	assert.equal(edit(dir, undefined, ".stack-agent/guard-baseline.json").permissionDecision, "ask");
});

test("a deny from the office wins over the protected-path ask", () => {
	const dir = office();
	assert.equal(edit(dir, "team-builder", ".stack-agent/guard-baseline.json").permissionDecision, "deny");
	assert.equal(edit(dir, "team-tester", ".stack-agent/guard-baseline.json").permissionDecision, "deny");
});

test("a malformed team.md denies team roles only", () => {
	const dir = office(`${TEAM}\n| janitor | src/** | yes |\n`);
	const out = edit(dir, "team-builder", "src/app.js");
	assert.equal(out.permissionDecision, "deny");
	assert.match(out.permissionDecisionReason, /janitor is not a role/);
	assert.equal(edit(dir, undefined, "src/app.js"), undefined);
	assert.equal(edit(dir, "Explore", "src/app.js"), undefined);
});

test("only the person commits: git is denied to every team role", () => {
	const dir = office();
	for (const cmd of ["git commit -m x", "git push", "git merge main", "git rebase main", "git reset HEAD~1", "git checkout -b x", "git switch -c x", "git branch -D x", 'bash -c "git commit -m x"', "git add . && git commit -m x"]) {
		for (const agent of ["team-builder", "reviewer", "stack-agent:team-lead"]) assert.equal(bash(dir, agent, cmd)?.permissionDecision, "deny", `${agent}: ${cmd}`);
		assert.notEqual(bash(dir, undefined, cmd)?.permissionDecision, "deny", `main session: ${cmd}`);
	}
	for (const cmd of ["git status", "git diff", "git log -3", "git checkout main", "git branch"]) assert.equal(bash(dir, "team-builder", cmd), undefined, cmd);
	assert.equal(bash(dir, "Explore", "git commit -m x"), undefined);
});

test("a role that owns nothing may read and write to temp, not write in the project", () => {
	const dir = office();
	for (const cmd of ["echo x > src/a.js", "echo x >> notes.md", "rm src/a.js", "mv a b", "cp a src/b", "sed -i s/a/b/ src/a.js", "touch x", "mkdir d", "Set-Content -Path src/a.js -Value x", "Remove-Item src/a.js", "New-Item x", "Out-File x", "cat a | tee src/b", 'bash -c "rm src/a.js"', "FOO=1 rm src/a.js"]) {
		const out = bash(dir, "reviewer", cmd);
		assert.equal(out?.permissionDecision, "deny", cmd);
		assert.match(out.permissionDecisionReason, /^Office rule: reviewer/);
		assert.equal(bash(dir, "team-security", cmd)?.permissionDecision, "deny", `security: ${cmd}`);
	}
	for (const cmd of ["cat src/a.js", "ls > $TMP/x", "ls > /dev/null", "ls 2>/dev/null", "echo x > $TMPDIR/x", "cp src/a.js /tmp/a.js", "rm /tmp/x", "grep -n x src/a.js | head", "sed -n 1,5p src/a.js", "Set-Content -Path $env:TEMP/x -Value y", "echo rm"]) {
		assert.equal(bash(dir, "reviewer", cmd), undefined, cmd);
	}
	// a role that owns files may write them with the shell; the edit hook and post-bash check the area
	assert.equal(bash(dir, "team-builder", "echo x > src/a.js"), undefined);
	// no team file: only the git rules
	const none = office(null);
	assert.equal(bash(none, "reviewer", "echo x > src/a.js"), undefined);
	assert.equal(bash(none, "reviewer", "git commit -m x")?.permissionDecision, "deny");
});

test("officeBashReason can be called directly", () => {
	const team = parseTeam(TEAM);
	assert.equal(officeBashReason("ls", "reviewer", team), null);
	assert.match(officeBashReason("git push", "team-builder", team), /only the person commits/);
	assert.equal(classify("git push")?.decision, undefined, "classify itself is unchanged");
});

function committed() {
	const dir = office();
	git(dir, "init", "-q");
	git(dir, "add", "-A");
	git(dir, "commit", "-qm", "base");
	return dir;
}
const postBash = (dir, agent, session) =>
	runNode(hook("post-bash-guard.mjs"), [], { input: JSON.stringify({ tool_name: "Bash", cwd: dir, session_id: session, tool_input: { command: "sed -i s/a/b/ x" }, ...(agent ? { agent_type: agent } : {}) }) });

test("post-bash tells a builder which role owns a file its command changed", () => {
	const dir = committed();
	const first = postBash(dir, "team-builder", "pb"); assert.equal(first.code, 0, first.stderr);
	write(dir, "test/x.test.js", "// changed by sed\n");
	write(dir, "src/ok.js", "export const ok = 1;\n");
	const r = postBash(dir, "stack-agent:team-builder", "pb");
	assert.equal(r.code, 2, r.stderr);
	assert.match(r.stderr, /test\/x\.test\.js: team-builder may edit only .*belongs to team-tester/);
	assert.doesNotMatch(r.stderr, /src\/ok\.js/);
	assert.match(r.stderr, /Revert/);
	assert.equal(postBash(dir, "team-builder", "pb").code, 0, "reported once");
});

test("post-bash leaves the main session and other agents alone", () => {
	const dir = committed();
	postBash(dir, undefined, "pb2");
	write(dir, "test/y.test.js", "// changed\n");
	assert.equal(postBash(dir, "Explore", "pb2").code, 0);
	write(dir, "test/z.test.js", "// changed\n");
	assert.equal(postBash(dir, undefined, "pb2").code, 0);
});

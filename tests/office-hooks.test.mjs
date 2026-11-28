import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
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
	assert.equal(edit(dir, "stack-agent:reviewer", "notes.ipynb", "NotebookEdit").permissionDecision, "deny");
	assert.match(edit(dir, "team-docs", "docs/a.md").permissionDecisionReason, /switched off/);
});

test("every role may write the board", () => {
	const dir = office();
	assert.equal(edit(dir, "stack-agent:reviewer", ".stack-agent/office/board.md"), undefined);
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
	assert.equal(edit(none, "stack-agent:reviewer", "src/app.js"), undefined);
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
		for (const agent of ["team-builder", "stack-agent:reviewer", "stack-agent:team-lead"]) assert.equal(bash(dir, agent, cmd)?.permissionDecision, "deny", `${agent}: ${cmd}`);
		assert.notEqual(bash(dir, undefined, cmd)?.permissionDecision, "deny", `main session: ${cmd}`);
	}
	for (const cmd of ["git status", "git diff", "git log -3", "git checkout main", "git branch"]) assert.equal(bash(dir, "team-builder", cmd), undefined, cmd);
	assert.equal(bash(dir, "Explore", "git commit -m x"), undefined);
});

test("a role that owns nothing may read and write to temp, not write in the project", () => {
	const dir = office();
	for (const cmd of ["echo x > src/a.js", "echo x >> notes.md", "rm src/a.js", "mv a b", "cp a src/b", "sed -i s/a/b/ src/a.js", "touch x", "mkdir d", "Set-Content -Path src/a.js -Value x", "Remove-Item src/a.js", "New-Item x", "Out-File x", "cat a | tee src/b", 'bash -c "rm src/a.js"', "FOO=1 rm src/a.js"]) {
		const out = bash(dir, "stack-agent:reviewer", cmd);
		assert.equal(out?.permissionDecision, "deny", cmd);
		assert.match(out.permissionDecisionReason, /^Office rule: reviewer/);
		assert.equal(bash(dir, "team-security", cmd)?.permissionDecision, "deny", `security: ${cmd}`);
	}
	for (const cmd of ["cat src/a.js", "ls > $TMP/x", "ls > /dev/null", "ls 2>/dev/null", "echo x > $TMPDIR/x", "cp src/a.js /tmp/a.js", "rm /tmp/x", "grep -n x src/a.js | head", "sed -n 1,5p src/a.js", "Set-Content -Path $env:TEMP/x -Value y", "echo rm"]) {
		assert.equal(bash(dir, "stack-agent:reviewer", cmd), undefined, cmd);
	}
	// a role that owns files may write them with the shell; the edit hook and post-bash check the area
	assert.equal(bash(dir, "team-builder", "echo x > src/a.js"), undefined);
	// no team file: only the git rules
	const none = office(null);
	assert.equal(bash(none, "stack-agent:reviewer", "echo x > src/a.js"), undefined);
	assert.equal(bash(none, "stack-agent:reviewer", "git commit -m x")?.permissionDecision, "deny");
});

test("officeBashReason can be called directly", () => {
	const team = parseTeam(TEAM);
	assert.equal(officeBashReason("ls", "reviewer", team), null);
	assert.match(officeBashReason("git push", "team-builder", team), /only the person commits/);
	assert.equal(classify("git push")?.decision, undefined, "classify itself is unchanged");
});

// Found in a live run on 2026-11-27: the project sat under the OS temp folder, so `echo x > apps/api/src/server.js`
// by team-security counted as a write to a temp path and passed. A file inside the project is never temp.
test("a role that owns nothing may not write a project file even when the project lives under the temp folder", () => {
	const team = parseTeam(TEAM);
	const root = path.join(os.tmpdir(), "a-project-in-temp");
	const where = { cwd: root, root };
	assert.match(officeBashReason("echo test > apps/api/src/server.js", "reviewer", team, 0, where) ?? "", /may not redirect output/);
	assert.match(officeBashReason("rm src/a.js", "reviewer", team, 0, where) ?? "", /may not run rm/);
	assert.equal(officeBashReason(`echo x > ${path.join(os.tmpdir(), "scratch.txt")}`, "reviewer", team, 0, where), null, "a temp file outside the project is still fine");
	assert.equal(officeBashReason("ls > /dev/null", "reviewer", team, 0, where), null);
});

function committed(team) {
	const dir = office(team);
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

// ---- the second round: what an adversarial probe of the office found ----

const TEAM_PATH = ".stack-agent/team.md";
const R = "stack-agent:reviewer";
const postAs = (dir, agent, session, extra = {}) =>
	runNode(hook("post-bash-guard.mjs"), [], { input: JSON.stringify({ tool_name: "Bash", cwd: dir, session_id: session, tool_input: { command: "x" }, ...(agent ? { agent_type: agent } : {}), ...extra }) });
function repoWith(team, files = {}) {
	const dir = office(team);
	for (const [rel, text] of Object.entries(files)) write(dir, rel, text);
	git(dir, "init", "-q");
	git(dir, "add", "-A");
	git(dir, "commit", "-qm", "base");
	return dir;
}

test("a team role may not name team.md or the session records in a command; the main session may", () => {
	const dir = office();
	for (const cmd of ["sed -i s/no/yes/ .stack-agent/team.md", `node -e "require('fs').rmSync('.stack-agent/team.md')"`, "rm .stack-agent/TEAM.MD", "cat .stack-agent/team.md", "rm -rf .stack-agent/evidence/sessions"]) {
		const out = bash(dir, "team-builder", cmd);
		assert.equal(out?.permissionDecision, "deny", cmd);
		assert.match(out.permissionDecisionReason, /^Office rule: team-builder may not name/, cmd);
	}
	assert.equal(bash(dir, undefined, "cat .stack-agent/team.md"), undefined);
	assert.equal(bash(office(null), "team-builder", "ls team.md"), undefined, "no team file, nothing to protect");
});

test("a role cannot lift its limits by rewriting or deleting team.md: the copy saved when it first acted rules", () => {
	const dir = office();
	assert.equal(edit(dir, "team-builder", "test/x.test.js").permissionDecision, "deny"); // saves the copy
	write(dir, TEAM_PATH, TEAM.replace("src/**, migrations/**", "**"));
	assert.equal(edit(dir, "team-builder", "test/x.test.js").permissionDecision, "deny", "the rewritten file does not count");
	fs.rmSync(path.join(dir, TEAM_PATH));
	assert.equal(edit(dir, "team-builder", "test/x.test.js").permissionDecision, "deny", "a removed file does not switch the office off");
	assert.equal(edit(dir, "team-builder", "src/app.js"), undefined);
	assert.equal(bash(dir, "stack-agent:team-security", "echo x > src/a.js")?.permissionDecision, "deny");
	assert.equal(edit(dir, undefined, "test/x.test.js"), undefined, "the main session is not held to it");
});

test("post-bash reports a changed or removed team.md and judges with the saved copy", () => {
	const dir = repoWith(TEAM);
	assert.equal(bash(dir, "team-builder", "ls"), undefined); // pre-bash saves the copy
	const first = postAs(dir, "team-builder", "office");
	assert.equal(first.code, 0, first.stderr);
	write(dir, TEAM_PATH, TEAM.replace("src/**, migrations/**", "**"));
	write(dir, "test/x.test.js", "// by sed\n");
	const changed = postAs(dir, "team-builder", "office");
	assert.equal(changed.code, 2, changed.stderr);
	assert.match(changed.stderr, /team\.md was changed by team-builder; restore it/);
	assert.match(changed.stderr, /test\/x\.test\.js: team-builder may edit only src\/\*\*/, "judged by the saved rules, not the rewritten ones");
	fs.rmSync(path.join(dir, TEAM_PATH));
	const removed = postAs(dir, "team-builder", "office");
	assert.equal(removed.code, 2, removed.stderr);
	assert.match(removed.stderr, /team\.md was removed by team-builder; restore it/);
	write(dir, TEAM_PATH, TEAM);
	assert.equal(postAs(dir, "team-builder", "office").code, 0, "restored");
});

test("when the person edits team.md, the roles get the new rules in the same session", () => {
	const dir = office();
	assert.equal(edit(dir, "team-builder", "test/x.test.js").permissionDecision, "deny", "the copy is saved with the old rules");
	write(dir, TEAM_PATH, TEAM.replace("src/**, migrations/**", "src/**, migrations/**, test/**"));
	const post = runNode(hook("post-edit-guard.mjs"), [], { input: JSON.stringify({ tool_name: "Edit", cwd: dir, session_id: "office", tool_input: { file_path: TEAM_PATH } }) });
	assert.equal(post.code, 0, post.stderr);
	assert.equal(edit(dir, "team-builder", "test/x.test.js"), undefined, "the person's change counts");
	// a role's own edit of team.md never moves the copy
	write(dir, TEAM_PATH, TEAM.replace("src/**, migrations/**", "**"));
	runNode(hook("post-edit-guard.mjs"), [], { input: JSON.stringify({ tool_name: "Edit", cwd: dir, session_id: "office", agent_type: "stack-agent:team-builder", tool_input: { file_path: TEAM_PATH } }) });
	assert.equal(edit(dir, "team-builder", "README.md").permissionDecision, "deny", "still judged by the person's rules");
});

test("a team.md with no table is a problem, and a role is denied or reported instead of being left unchecked", () => {
	const dir = repoWith("# Team\n\nnothing here yet\n");
	const out = edit(dir, "team-builder", "src/app.js");
	assert.equal(out.permissionDecision, "deny");
	assert.match(out.permissionDecisionReason, /no team table/);
	postAs(dir, "team-builder", "np");
	write(dir, "src/ok.js", "export const ok = 1;\n");
	const r = postAs(dir, "team-builder", "np");
	assert.equal(r.code, 2, r.stderr);
	assert.match(r.stderr, /src\/ok\.js: .*team\.md has problems.*no team table/);
	assert.equal(edit(dir, undefined, "src/app.js"), undefined);
});

test("post-bash still checks when team.md has a problem row", () => {
	const dir = repoWith(`${TEAM}\n| janitor | src/** | yes |\n`);
	postAs(dir, "team-builder", "pr");
	write(dir, "src/ok.js", "export const ok = 1;\n");
	const r = postAs(dir, "team-builder", "pr");
	assert.equal(r.code, 2, r.stderr);
	assert.match(r.stderr, /janitor is not a role/);
});

test("post-bash reports a deleted file outside the area, and a move out of it", () => {
	const dir = repoWith(TEAM, { "test/old.test.js": "// old\n", "test/old2.test.js": "// old2\n" });
	assert.equal(postAs(dir, "team-builder", "del").code, 0);
	fs.rmSync(path.join(dir, "test/old.test.js"));
	const gone = postAs(dir, "team-builder", "del");
	assert.equal(gone.code, 2, gone.stderr);
	assert.match(gone.stderr, /test\/old\.test\.js \(deleted or moved away\): team-builder may edit only/);
	assert.equal(postAs(dir, "team-builder", "del").code, 0, "reported once");
	git(dir, "mv", "test/old2.test.js", "src/old2.js");
	const moved = postAs(dir, "team-builder", "del");
	assert.equal(moved.code, 2, moved.stderr);
	assert.match(moved.stderr, /test\/old2\.test\.js \(deleted or moved away\)/);
	assert.doesNotMatch(moved.stderr, /src\/old2\.js/, "the new name is inside the area");
});

test("post-bash finds team.md above the working folder and judges paths from the folder that holds it", () => {
	const dir = repoWith(TEAM, { "apps/api/.gitkeep": "" });
	const sub = path.join(dir, "apps", "api");
	assert.equal(postAs(sub, "team-builder", "mono").code, 0);
	write(dir, "test/z.test.js", "// by a command run from apps/api\n");
	write(dir, "src/fine.js", "export const fine = 1;\n");
	const r = postAs(sub, "team-builder", "mono");
	assert.equal(r.code, 2, r.stderr);
	assert.match(r.stderr, /test\/z\.test\.js: team-builder may edit only src\//);
	assert.doesNotMatch(r.stderr, /fine\.js/);
});

test("each agent is judged on what changed since its own last command", () => {
	const dir = repoWith(TEAM);
	const as = (agent, id) => postAs(dir, agent, "own", id ? { agent_id: id } : {});
	assert.equal(as("team-builder", "b1").code, 0);
	assert.equal(as("stack-agent:team-security", "s1").code, 0);
	write(dir, "test/x.test.js", "// changed\n");
	assert.equal(postAs(dir, undefined, "own").code, 0, "the main session's own command checks nothing for the office");
	assert.equal(as("stack-agent:team-security", "s1").code, 2, "security sees the change first");
	const b = as("team-builder", "b1");
	assert.equal(b.code, 2, "and the builder is still told, whatever another agent's command absorbed");
	assert.match(b.stderr, /test\/x\.test\.js/);
	assert.equal(as("team-builder", "b1").code, 0, "once");
});

// what a live office run found: the tester's verify run was open while the builder wrote src with its own commands,
// and the tester was blamed for the builder's files
test("a command is judged on what changed while it ran, and a role busy at the same time answers for its own area", () => {
	const dir = repoWith(TEAM);
	const pre = (agent, id, command = "ls") => runNode(hook("pre-bash.mjs"), [], { input: JSON.stringify({ tool_name: "Bash", cwd: dir, session_id: "busy", agent_type: agent, agent_id: id, tool_input: { command } }) });
	const post = (agent, id) => postAs(dir, agent, "busy", { agent_id: id });
	// a file changed before the command started is not the command's
	write(dir, "src/before.js", "export const before = 1;\n");
	assert.equal(pre("stack-agent:team-tester", "t1").code, 0);
	assert.equal(post("stack-agent:team-tester", "t1").code, 0, "src/before.js was there when the tester's command started");
	// the tester's long command, and the builder's commands inside it
	pre("stack-agent:team-tester", "t1", "node --test");
	pre("stack-agent:team-builder", "b1", "sed -i s/1/2/ src/before.js");
	write(dir, "src/before.js", "export const before = 2;\n");
	write(dir, "src/new.js", "export const added = 1;\n");
	assert.equal(post("stack-agent:team-builder", "b1").code, 0, "src is the builder's");
	assert.equal(post("stack-agent:team-tester", "t1").code, 0, "the builder was busy in src while the tester's command ran");
	// an edit made with the edit tools counts as busy too
	pre("stack-agent:team-tester", "t1", "node --test");
	runNode(hook("post-edit-guard.mjs"), [], { input: JSON.stringify({ tool_name: "Edit", cwd: dir, session_id: "busy", agent_type: "stack-agent:team-builder", agent_id: "b1", tool_input: { file_path: path.join(dir, "src/edited.js") } }) });
	write(dir, "src/edited.js", "export const edited = 1;\n");
	assert.equal(post("stack-agent:team-tester", "t1").code, 0);
	// a file no busy role may edit is still the command's to answer for
	pre("stack-agent:team-tester", "t1", "node --test");
	pre("stack-agent:team-builder", "b1", "ls");
	write(dir, "docs/x.md", "# by someone\n");
	write(dir, "src/also.js", "export const also = 1;\n");
	const r = post("stack-agent:team-tester", "t1");
	assert.equal(r.code, 2, r.stderr);
	assert.match(r.stderr, /docs\/x\.md: team-tester may edit only/);
	assert.doesNotMatch(r.stderr, /src\/also\.js/);
	// with nobody else busy, the tester answers for src too
	post("stack-agent:team-builder", "b1");
	pre("stack-agent:team-tester", "t1", "node --test");
	write(dir, "src/sneaky.js", "export const sneaky = 1;\n");
	const alone = post("stack-agent:team-tester", "t1");
	assert.equal(alone.code, 2, alone.stderr);
	assert.match(alone.stderr, /src\/sneaky\.js: team-tester may edit only/);
});

test("the office check also runs when too many files changed for the guard", () => {
	const dir = repoWith(TEAM);
	assert.equal(postAs(dir, "team-builder", "many").code, 0);
	for (let i = 0; i < 2010; i++) write(dir, `gen/f${i}.txt`, "x\n");
	const r = postAs(dir, "team-builder", "many");
	assert.equal(r.code, 2, r.stderr);
	assert.match(r.stderr, /gen\/f\d+\.txt: team-builder may edit only/);
	assert.match(r.stderr, /and \d+ more/);
});

test("a junction inside an area does not open another area", () => {
	const dir = office();
	fs.mkdirSync(path.join(dir, "test"), { recursive: true });
	fs.symlinkSync(path.join(dir, "test"), path.join(dir, "src", "link"), "junction");
	const out = edit(dir, "team-builder", "src/link/x.test.js");
	assert.equal(out.permissionDecision, "deny");
	assert.match(out.permissionDecisionReason, /belongs to team-tester/);
	fs.symlinkSync(os.tmpdir(), path.join(dir, "src", "out"), "junction");
	assert.match(edit(dir, "team-builder", "src/out/x.js").permissionDecisionReason, /outside the project/);
	assert.equal(edit(dir, "team-builder", "src/app.js"), undefined);
	assert.equal(edit(dir, "team-builder", "src/new/deeper/file.js"), undefined, "a path that does not exist yet is judged by its nearest folder");
});

test("a team role may not make links from the shell", () => {
	const dir = office();
	for (const cmd of ["ln -s ../test src/link", "ln src/a src/b", "sudo ln -s a b", "cmd /c mklink /J src\\link test", "mklink /D a b", "New-Item -ItemType Junction -Path src/l -Target test", "New-Item -Path src/l -ItemType SymbolicLink -Value test", "ni src/l -Type HardLink -Value test"]) {
		for (const agent of ["team-builder", R]) {
			const out = bash(dir, agent, cmd);
			assert.equal(out?.permissionDecision, "deny", `${agent}: ${cmd}`);
			assert.match(out.permissionDecisionReason, /may not make links/, cmd);
		}
	}
	assert.equal(bash(dir, "team-builder", "New-Item -ItemType File src/a.txt"), undefined);
	assert.equal(bash(dir, undefined, "ln -s a b"), undefined, "the main session is not held to it");
});

// the quoted Windows path to git is still git
const GIT_EXE = String.raw`C:\Program Files\Git\cmd\git.exe`;
test("a double-quoted Windows path to git.exe is seen as git, for the office and for the main session", () => {
	const dir = office();
	const bashPath = `"${GIT_EXE}" commit --no-verify -m x`;
	const psPath = `& "${GIT_EXE}" commit --no-verify -m x`;
	assert.equal(classify(bashPath)?.decision, "deny");
	assert.equal(classify(psPath, 0, undefined, { shell: "powershell" })?.decision, "deny");
	assert.equal(classify(`"/c/Program Files/Git/cmd/git.exe" commit -n -m x`)?.decision, "deny");
	assert.equal(classify(`& '${GIT_EXE}' commit --no-verify`, 0, undefined, { shell: "powershell" })?.decision, "deny");
	assert.equal(classify(`"${GIT_EXE}" push --force`)?.decision, "ask");
	assert.equal(classify(`"${GIT_EXE}" status`), null);
	assert.match(officeBashReason(bashPath, "team-builder", parseTeam(TEAM)) ?? "", /only the person commits/);
	assert.match(officeBashReason(psPath, "team-builder", parseTeam(TEAM), 0, { shell: "powershell" }) ?? "", /only the person commits/);
	assert.equal(decide("pre-bash.mjs", dir, "team-builder", "PowerShell", { command: psPath })?.permissionDecision, "deny");
	assert.equal(decide("pre-bash.mjs", dir, "team-builder", "Bash", { command: bashPath })?.permissionDecision, "deny");
	// PowerShell: a backslash is not an escape, the backtick is
	assert.equal(classify('Write-Host "C:\\tools\\" ; git commit --no-verify', 0, undefined, { shell: "powershell" })?.decision, "deny");
	assert.equal(classify('echo "a`" b" ; git commit --no-verify', 0, undefined, { shell: "powershell" })?.decision, "deny");
	// bash: a backslash escapes only $ ` " \
	assert.equal(classify('echo "a\\"b ; git commit --no-verify"'), null, "the quote is escaped, so the rest is still inside it");
});

test("only the office's own role names count as office roles", () => {
	const dir = office();
	for (const agent of ["other-plugin:team-builder", "a:b:reviewer", "other:reviewer", "reviewer", "my-agent"]) {
		assert.equal(bash(dir, agent, "git commit -m x"), undefined, agent);
		assert.equal(edit(dir, agent, "test/x.test.js"), undefined, agent);
	}
	assert.equal(bash(dir, "team-builder", "git commit -m x")?.permissionDecision, "deny", "a bare team- name is a teammate");
	assert.equal(bash(dir, R, "git commit -m x")?.permissionDecision, "deny");
	assert.equal(bash(dir, "STACK-AGENT:Reviewer", "git commit -m x")?.permissionDecision, "deny");
});

test("a read-only role: a temp name is expanded and resolved before it counts as temp", () => {
	const dir = office();
	for (const cmd of ["echo x > $TMP/../src/a.js", "echo x > /tmp/../src/a.js", 'echo x > "$TEMP/../src/a.js"', "cp a $TMP/../src/b", "Set-Content -Path $env:TEMP/../src/a -Value x"]) assert.equal(bash(dir, R, cmd)?.permissionDecision, "deny", cmd);
	for (const cmd of ["echo x > /tmp/ok.txt", "echo x > $TMP/sub/../ok.txt", "cp src/a.js $TEMP/a.js", "Set-Content -Path $env:TEMP/x -Value y"]) assert.equal(bash(dir, R, cmd), undefined, cmd);
});

test("a read-only role: a PowerShell writer is judged by its destination, not by any argument", () => {
	const dir = office();
	for (const cmd of [
		"Copy-Item -Path /tmp/a -Destination src/b",
		"Copy-Item /tmp/a src/b",
		"Move-Item src/a /tmp/b",
		"Set-Content -Path src/a.js -Value /tmp/x",
		"Set-Content src/a.js /tmp/x",
		"Out-File -FilePath src/a.js -InputObject $env:TEMP/x",
		"New-Item -Path src/n.txt -Value $env:TEMP",
		"New-Item -Name n.txt",
		"Remove-Item -Recurse -Force src",
		"ni src/n.txt",
		"ri src/a.js",
		"mi a b",
		"cpi a src/b",
		"sc src/a x",
		"ac src/a x",
	])
		assert.equal(bash(dir, R, cmd)?.permissionDecision, "deny", cmd);
	for (const cmd of ["Set-Content -Path $env:TEMP/x -Value src/a.js", "Copy-Item src/a.js $env:TEMP/a.js", "Copy-Item -Path src/a.js -Destination /tmp/a.js", "Out-File -FilePath $TMP/x", "Get-Content src/a.js", "sc.exe query x"])
		assert.equal(bash(dir, R, cmd), undefined, cmd);
});

test("a read-only role: cp -t, redirections >| and >&, and the cmd built-ins", () => {
	const dir = office();
	for (const cmd of [
		"cp -t src a.js",
		"cp --target-directory=src a",
		"cp --target-directory src a",
		"mv -t src a",
		"echo x >| src/a.js",
		"echo x >& src/a.js",
		"echo x &> src/a.js",
		"echo x &>> src/a.js",
		"echo x 2>| src/a",
		"del src\\a.js",
		"del /q src/a.js",
		"erase src/a",
		"copy a src/b",
		"move a b",
		"ren a b",
		"md newdir",
		"rd /s /q src",
		"rmdir src",
	])
		assert.equal(bash(dir, R, cmd)?.permissionDecision, "deny", cmd);
	for (const cmd of ["cp -t /tmp src/a.js", "cp --target-directory=/tmp src/a.js", "ls 2>&1", "echo x >&2", "ls >&2 | head", "ls 2>&1 | cat", "ls >| /dev/null", "del /q /tmp/x", "copy src/a.js /tmp/a.js", "ls &> /dev/null"])
		assert.equal(bash(dir, R, cmd), undefined, cmd);
});

test("the git rule also covers cherry-pick, revert, pull, worktree add, and ways to create or force a branch", () => {
	const dir = office();
	for (const cmd of ["git cherry-pick abc", "git revert abc", "git am x.patch", "git pull", "git commit-tree abc", "git update-ref refs/heads/x abc", "git worktree add ../w", "git switch --create x", "git switch -c x", "git checkout --orphan x", "git branch -f x HEAD~1", "git branch --force x", "git branch --delete --force x", "git branch -D x"])
		assert.equal(bash(dir, "team-builder", cmd)?.permissionDecision, "deny", cmd);
	for (const cmd of ["git worktree list", "git branch", "git branch --list", "git checkout main", "git switch main", "git log --oneline", "git diff", "git stash list"]) assert.equal(bash(dir, "team-builder", cmd), undefined, cmd);
});

test("git is matched in command position only: echo git push is not a push", () => {
	const dir = office();
	for (const cmd of ["echo git push", "grep git commit notes.md", 'echo "git commit -m x"', "printf 'git reset --hard'"]) {
		assert.equal(bash(dir, "team-builder", cmd), undefined, cmd);
		assert.equal(classify(cmd.replace("git push", "git push --force")), null, cmd);
	}
	for (const cmd of ["FOO=1 git commit -m x", "sudo git commit -m x", "env A=1 git commit -m x", "time git push", "xargs git push", "nohup git commit -m x", "command git commit -m x", "echo a && git commit -m x", "if true; then git commit -m x; fi"])
		assert.equal(bash(dir, "team-builder", cmd)?.permissionDecision, "deny", cmd);
	assert.equal(classify("echo git commit --no-verify"), null);
	assert.equal(classify("sudo git commit --no-verify")?.decision, "deny");
});

test("the board is matched without regard to case on Windows", () => {
	const dir = office();
	assert.equal(edit(dir, R, ".stack-agent/office/board.md"), undefined);
	if (process.platform === "win32") assert.equal(edit(dir, R, ".Stack-Agent/Office/Board.md"), undefined);
});

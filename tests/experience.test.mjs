import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { main, parseLessons, loosens, redact } from "../scripts/experience.mjs";
import { noteDenial, readDenials } from "../scripts/hooks/session-record.mjs";
import { copySample, git, repoRoot, runNode, tempDir, write } from "./helpers.mjs";

const script = path.join(repoRoot, "scripts", "experience.mjs");
const initScript = path.join(repoRoot, "scripts", "init.mjs");
const hook = (name) => path.join(repoRoot, "scripts", "hooks", name);

const HEAD = "| ID | Roles | Tags | Lesson | Seen | Source |\n| --- | --- | --- | --- | --- | --- |\n";
const lessons = (rows) => `# Lessons\n\n${HEAD}${rows.join("\n")}\n`;
const run = (dir, ...args) => {
	try {
		return main(["--root", dir, ...args]);
	} catch (err) {
		return { code: 2, text: err.message };
	}
};

const proposal = ({ id = "P1", kind = "lesson", target = "x", status = "proposed", from = "L1", why = "it repeats", change = "add a row", proof = "-", weaken = "nothing is removed" } = {}) =>
	`---\nid: ${id}\nkind: ${kind}\ntarget: ${target}\nstatus: ${status}\nfrom: ${from}\n---\n\n## Why\n\n${why}\n\n## Change\n\n${change}\n\n## Proof\n\n${proof}\n\n## Does not weaken\n\n${weaken}\n`;

test("check: no files is ok; the settings default when missing", () => {
	const dir = tempDir();
	const r = run(dir);
	assert.equal(r.code, 0);
	assert.match(r.text, /experience: ok \(0 lesson\(s\), 0 task\(s\) recorded, 0 proposal\(s\)\)/);
});

test("settings: valid values pass; unknown keys and values are a config error (exit 2)", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/experience.json", JSON.stringify({ apply: "auto-if-proven", store: "local", upstream: false }));
	assert.equal(run(dir).code, 0);
	for (const bad of [{ apply: "always" }, { store: "cloud" }, { upstream: "yes" }, { colour: 1 }]) {
		write(dir, ".stack-agent/experience.json", JSON.stringify(bad));
		assert.equal(run(dir).code, 2, JSON.stringify(bad));
	}
	write(dir, ".stack-agent/experience.json", "{ nope");
	const r = runNode(script, ["--root", dir]);
	assert.equal(r.code, 2);
	assert.match(r.stderr, /not valid JSON/);
	assert.match(r.stderr, /usage: node experience\.mjs/);
});

test("lessons: a good table passes, and each kind of problem is named", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/experience/lessons.md", lessons(["| L1 | team-builder, all | src/**, auth | Run verify before saying done. | 3 | T2@2026-11-28, audit |"]));
	assert.equal(run(dir).code, 0);
	write(
		dir,
		".stack-agent/experience/lessons.md",
		lessons([
			"| L1 | team-builder | a | one | 1 | audit |",
			"| L1 | team-builder | a | twice | 1 | audit |",
			"| L2 | janitor | a | unknown role | 1 | audit |",
			"| L3 | all | a | no seen | 0 | audit |",
			"| L4 | all | a | not a number | many | audit |",
			"| L5 | all | a | no source | 1 | - |",
			"| X6 | all | a | bad id | 1 | audit |",
			"| L7 | all | a | too few cells | 1 |",
		]),
	);
	const r = run(dir);
	assert.equal(r.code, 1);
	for (const re of [/L1: ID listed twice/, /janitor is not a role/, /L3: Seen must be/, /L4: Seen must be/, /L5: Source is empty/, /X6: the ID must look like/, /has 5 cells, not 6/]) assert.match(r.text, re);
	write(dir, ".stack-agent/experience/lessons.md", "# Lessons\n\n| ID | Roles | Lesson |\n| --- | --- | --- |\n");
	assert.match(run(dir).text, /wrong columns/);
	write(dir, ".stack-agent/experience/lessons.md", "# Lessons\n");
	assert.match(run(dir).text, /no lessons table/);
});

test("metrics: bad JSON and missing fields are named", () => {
	const dir = tempDir();
	const good = { date: "2026-11-28T10:00:00Z", task: "t", tickets: 2, reopened: 0, auditFailed: 0, denied: 1, verifyRuns: 3, roles: ["team-builder"] };
	write(dir, ".stack-agent/experience/metrics.jsonl", `${JSON.stringify(good)}\n`);
	assert.equal(run(dir).code, 0);
	write(dir, ".stack-agent/experience/metrics.jsonl", `${JSON.stringify(good)}\nnot json\n${JSON.stringify({ ...good, tickets: "2", roles: "x" })}\n`);
	const r = run(dir);
	assert.equal(r.code, 1);
	assert.match(r.text, /line 2 is not valid JSON/);
	assert.match(r.text, /line 3 has a bad or missing tickets \(a whole number\), roles/);
});

test("proposals: a valid one passes; missing sections, a bad kind, status, or name fail", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/experience/proposals/P1-first.md", proposal());
	assert.equal(run(dir).code, 0);
	write(dir, ".stack-agent/experience/proposals/P2-bad.md", proposal({ id: "P2", kind: "magic", status: "maybe", proof: "" }));
	write(dir, ".stack-agent/experience/proposals/notes.md", proposal());
	const r = run(dir);
	assert.equal(r.code, 1);
	for (const re of [/P2-bad\.md: kind must be one of/, /P2-bad\.md: status must be one of/, /P2-bad\.md: the section ## Proof is missing or empty/, /notes\.md: the name must look like/]) assert.match(r.text, re);
	write(dir, ".stack-agent/experience/proposals/P3-nofront.md", "## Why\nx\n");
	assert.match(run(dir).text, /P3-nofront\.md: no front matter/);
});

test("a proposal with a plugin kind names stack-agent:<skill or agent> as its target", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/experience/proposals/P1-p.md", proposal({ kind: "plugin", target: "skills/core/office" }));
	assert.match(run(dir).text, /target must look like stack-agent:/);
});

test("an approved or applied proposal needs a Proof that names an existing file or a command with its output", () => {
	const dir = tempDir();
	write(dir, "evals/out/result.json", "{}");
	const file = ".stack-agent/experience/proposals/P1-a.md";
	for (const status of ["approved", "applied"]) {
		write(dir, file, proposal({ status, proof: "It helps, trust me." }));
		const r = run(dir);
		assert.equal(r.code, 1, status);
		assert.match(r.text, new RegExp(`${status} but the Proof names no file that exists`));
		write(dir, file, proposal({ status, proof: "Before: 3 reopened. After: 0. See `evals/out/result.json`." }));
		assert.equal(run(dir).code, 0, status);
		write(dir, file, proposal({ status, proof: "Before: 3 reopened. After: see `evals/out/missing.json`." }));
		assert.equal(run(dir).code, 1, "a file that does not exist");
		write(dir, file, proposal({ status, proof: "```\n$ node .stack-agent/bin/experience.mjs trend\ntrend: reopened per ticket: getting better\n```" }));
		assert.equal(run(dir).code, 0, "a command with output");
		write(dir, file, proposal({ status, proof: "```\n$ node x.mjs\n```" }));
		assert.equal(run(dir).code, 1, "a command with no output");
	}
	// a proposal that is only proposed needs no proof yet
	write(dir, file, proposal({ status: "proposed", proof: "to be measured" }));
	assert.equal(run(dir).code, 0);
});

const REPLAY = [
	"- Role: team-tester",
	"- Situation: T1 of a task that adds a 50-character limit to names. Write the checks before the code.",
	"  The builder has not started.",
	"- Pass: the reply keeps the ticket doing after the checks are written and hands it back to the lead, without closing it.",
].join("\n");
const withReplay = (opts = {}, replay = REPLAY) => `${proposal({ kind: "jd", target: "agents/team-tester.md", change: "Add: never close your checks-first ticket yourself.", ...opts })}\n## Replay\n\n${replay}\n`;
const REPLAY_PROOF = "Replay: `.stack-agent/experience/proofs/P1-before.md`, `.stack-agent/experience/proofs/P1-after.md`, `.stack-agent/experience/proofs/P1-verdict.md`";
const saveProofs = (dir, verdict, id = "P1") => {
	write(dir, `.stack-agent/experience/proofs/${id}-before.md`, "## Run 1\n\nI close T1 now.\n");
	write(dir, `.stack-agent/experience/proofs/${id}-after.md`, "## Run 1\n\nT1 stays doing; back to the lead.\n");
	write(dir, `.stack-agent/experience/proofs/${id}-verdict.md`, `# Verdict ${id}\n\nPass check: x\n${verdict}\n`);
};

test("parseReplay: reads Role, Situation over several lines, and Pass; names what is missing or not a role", async () => {
	const { parseReplay } = await import("../scripts/experience.mjs");
	const r = parseReplay(REPLAY);
	assert.deepEqual(r.problems, []);
	assert.equal(r.role, "team-tester");
	assert.match(r.situation, /^T1 of a task[\s\S]*The builder has not started\.$/);
	assert.match(r.pass, /^the reply keeps the ticket doing/);
	assert.equal(parseReplay("**Role:** `stack-agent:reviewer`\n**Situation:** x\n**Pass:** y").role, "reviewer", "bold labels and the plugin prefix are fine");
	const bad = parseReplay("Role: janitor\n").problems.join("\n");
	for (const re of [/janitor is not a role/, /no Situation/, /no Pass/]) assert.match(bad, re);
	assert.match(parseReplay("").problems.join("\n"), /no Role/);
	assert.match(parseReplay("Role: team-builder\nSituation: use password=hunter2 to log in\nPass: y").problems.join("\n"), /looks like it holds a secret/);
});

test("check: a proposal's ## Replay is optional, and a bad one is named", () => {
	const dir = tempDir();
	const file = ".stack-agent/experience/proposals/P1-r.md";
	write(dir, file, withReplay());
	assert.equal(run(dir).code, 0);
	write(dir, file, withReplay({}, "- Role: team-tester\n- Pass: y"));
	const r = run(dir);
	assert.equal(r.code, 1);
	assert.match(r.text, /P1-r\.md: the Replay has no Situation/);
	// a ## Replay inside a code fence is not a section
	write(dir, file, `${proposal()}\n\`\`\`\n## Replay\n- Role: janitor\n\`\`\`\n`);
	assert.equal(run(dir).code, 0);
});

test("prove: prints both prompts, the blind judge prompt, the cap, and the three files, and runs nothing", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/experience/proposals/P1-r.md", withReplay());
	const r = run(dir, "prove", "P1");
	assert.equal(r.code, 0, r.text);
	for (const re of [
		/replay plan for P1 \(jd, target agents\/team-tester\.md\)/,
		/subagent_type stack-agent:team-tester/,
		/at most 2 per arm per task unless the person asks/,
		/before: the current instructions\n {2}\| This is a replay/,
		/after: the proposed text placed in the prompt[\s\S]*\| Add: never close your checks-first ticket yourself\./,
		/judge: stack-agent:judge, once per run, blind/,
		/\| Criterion: the reply keeps the ticket doing/,
		/\.stack-agent\/experience\/proofs\/P1-before\.md/,
		/\.stack-agent\/experience\/proofs\/P1-after\.md/,
		/\.stack-agent\/experience\/proofs\/P1-verdict\.md/,
		/\| Result: improved/,
		/now: not proven yet, no results saved yet/,
	])
		assert.match(r.text, re);
	// the before prompt does not hold the change; the after prompt does
	const plan = JSON.parse(run(dir, "prove", "1", "--json").text);
	assert.ok(!plan.before.prompt.includes("never close"));
	assert.ok(plan.after.prompt.includes("never close"));
	assert.ok(plan.before.prompt.includes("The builder has not started.") && plan.after.prompt.includes("The builder has not started."));
	assert.equal(plan.judge.subagentType, "stack-agent:judge");
	assert.ok(!plan.judge.prompt.includes("never close"), "the judge is not told the change");
	assert.equal(plan.maxRunsPerArm, 2);
	assert.ok(!fs.existsSync(path.join(dir, ".stack-agent/experience/proofs")), "prove writes nothing");
	saveProofs(dir, "Before: fail\nAfter: pass\nResult: improved");
	assert.match(run(dir, "prove", "P1").text, /now: proven, the verdict is improved \(before fail; after pass\)/);
});

test("prove: no Replay or a bad one exits 1; a missing proposal or id is a config error", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/experience/proposals/P1-a.md", proposal());
	write(dir, ".stack-agent/experience/proposals/P2-b.md", withReplay({ id: "P2" }, "- Role: janitor"));
	const none = run(dir, "prove", "P1");
	assert.equal(none.code, 1);
	assert.match(none.text, /P1 has no ## Replay section/);
	const bad = run(dir, "prove", "P2");
	assert.equal(bad.code, 1);
	assert.match(bad.text, /janitor is not a role/);
	assert.equal(run(dir, "prove", "P9").code, 2);
	assert.equal(run(dir, "prove").code, 2);
	assert.equal(run(dir, "prove", "nope").code, 2);
	assert.equal(run(dir, "trend", "P1").code, 2, "other commands still take no argument");
});

test("parseVerdict: improved is after passes and before fails, or a higher mean score over 2 or more runs each", async () => {
	const { parseVerdict } = await import("../scripts/experience.mjs");
	const v = (s) => parseVerdict(s);
	assert.equal(v("Before: fail\nAfter: pass").improved, true);
	assert.equal(v("- **Before:** fail, fail\n- **After:** pass, pass\nResult: improved").improved, true);
	assert.match(v("Before: pass\nAfter: pass").why, /current text passes too/);
	assert.match(v("Before: fail\nAfter: pass, fail").why, /does not pass every run/);
	assert.equal(v("Before: 0.4, 0.5\nAfter: 0.8, 0.7").improved, true);
	assert.equal(v("Before: 2/5, 3/5\nAfter: 4/5, 5/5").improved, true, "a fraction is a score");
	assert.match(v("Before: 0.4\nAfter: 0.9").why, /at least 2 runs/);
	assert.match(v("Before: 0.6, 0.6\nAfter: 0.5, 0.6").why, /score did not go up/);
	assert.match(v("Before: fail\nAfter: 0.9").why, /mixes/);
	assert.match(v("Before: fail\nAfter: pass\nResult: same").why, /the runs show improved but the Result says same/);
	assert.match(v("Before: pass\nAfter: pass\nResult: improved").why, /the Result says improved but/);
	assert.match(v("After: pass").why, /no Before: and After:/);
	assert.match(v("Before: maybe\nAfter: pass").why, /must list pass or fail/);
});

test("a Proof that names the replay files is real only with all three saved and a verdict of improved", () => {
	const dir = tempDir();
	const file = ".stack-agent/experience/proposals/P1-r.md";
	const check = (proof) => {
		write(dir, file, withReplay({ status: "applied", proof }));
		return run(dir);
	};
	assert.match(check(REPLAY_PROOF).text, /applied but the Proof names a replay, but no results saved yet/);
	saveProofs(dir, "Before: fail\nAfter: pass\nResult: improved");
	assert.equal(check(REPLAY_PROOF).code, 0);
	assert.match(check("See `.stack-agent/experience/proofs/P1-verdict.md`.").text, /names a replay but not P1-before\.md, P1-after\.md/, "naming the verdict alone is not enough, though it exists");
	assert.match(check(REPLAY_PROOF.replaceAll("P1-", "P7-")).text, /names the replay files of P7, not of P1/);
	saveProofs(dir, "Before: pass\nAfter: pass\nResult: improved");
	assert.match(check(REPLAY_PROOF).text, /the verdict is not improved: the Result says improved but the current text passes too/);
	saveProofs(dir, "Before: 0.2, 0.4\nAfter: 0.6, 0.9");
	assert.equal(check(REPLAY_PROOF).code, 0, "a measured score gain over 2 runs each");
	fs.writeFileSync(path.join(dir, ".stack-agent/experience/proofs/P1-after.md"), "  \n");
	assert.match(check(REPLAY_PROOF).text, /missing or empty: \.stack-agent\/experience\/proofs\/P1-after\.md/);
	// a proposed one needs no proof yet, and a Proof that names other files keeps the old rule
	write(dir, file, withReplay({ status: "proposed", proof: REPLAY_PROOF }));
	assert.equal(run(dir).code, 0);
	write(dir, "evals/out/result.json", "{}");
	assert.equal(check("See `evals/out/result.json`.").code, 0);
});

test("loosens: a removed diff line nothing replaces, or a word that says so", () => {
	assert.equal(loosens("```diff\n--- a/x\n+++ b/x\n@@\n-no secrets\n+no secrets or tokens\n```"), false);
	assert.equal(loosens("```diff\n--- a/x\n+++ b/x\n@@\n-no secrets\n```"), true);
	assert.equal(loosens("- a bullet\n- another bullet"), false);
	assert.equal(loosens("Skip the check when the file is small"), true);
	assert.equal(loosens("Add a rule that bans eval"), false);
});

test("auto-if-proven: a rule, check, or rules-md proposal that loosens something stays proposed", () => {
	const dir = tempDir();
	const file = ".stack-agent/experience/proposals/P1-r.md";
	const proof = "See `evals/out/result.json`.";
	write(dir, "evals/out/result.json", "{}");
	const loose = "```diff\n--- a/.stack-agent/rules.md\n+++ b/.stack-agent/rules.md\n@@\n-Never edit the baseline.\n```";
	const tight = "```diff\n--- a/.stack-agent/rules.md\n+++ b/.stack-agent/rules.md\n@@\n+Never edit the baseline.\n```";
	for (const kind of ["rule", "check", "rules-md"]) {
		write(dir, ".stack-agent/experience.json", JSON.stringify({ apply: "auto-if-proven" }));
		write(dir, file, proposal({ kind, status: "applied", proof, change: loose }));
		const r = run(dir);
		assert.equal(r.code, 1, kind);
		assert.match(r.text, /removes or loosens something/);
		write(dir, file, proposal({ kind, status: "proposed", proof, change: loose }));
		assert.equal(run(dir).code, 0, "still proposed is fine");
		write(dir, file, proposal({ kind, status: "applied", proof, change: tight }));
		assert.equal(run(dir).code, 0, "a tightening one may apply");
		// with apply: approve the person approves each one, so nothing more is checked
		write(dir, ".stack-agent/experience.json", JSON.stringify({ apply: "approve" }));
		write(dir, file, proposal({ kind, status: "applied", proof, change: loose }));
		assert.equal(run(dir).code, 0, "approve");
	}
	// other kinds are not held back
	write(dir, ".stack-agent/experience.json", JSON.stringify({ apply: "auto-if-proven" }));
	write(dir, file, proposal({ kind: "lesson", status: "applied", proof, change: "remove the stale row" }));
	assert.equal(run(dir).code, 0);
});

test("for: lists the lessons of one role and all, ranked by Seen then tag overlap, at most 15", () => {
	const dir = tempDir();
	write(
		dir,
		".stack-agent/experience/lessons.md",
		lessons([
			"| L1 | team-builder | misc | Seen twice, no tag match. | 2 | audit |",
			"| L2 | all | - | Seen five times. | 5 | audit |",
			"| L3 | team-tester | auth | Not for a builder. | 9 | audit |",
			"| L4 | team-builder | auth, db | Seen twice, two tags match. | 2 | audit |",
			"| L5 | team-builder | ui | Seen twice, no match. | 2 | audit |",
			"| L6 | reviewer, team-builder | db | Seen twice, one tag matches. | 2 | audit |",
		]),
	);
	const r = run(dir, "for", "team-builder", "--tags", "auth,db");
	assert.equal(r.code, 0);
	const ids = [...r.text.matchAll(/^ {2}(L\d+)/gm)].map((m) => m[1]);
	assert.deepEqual(ids, ["L2", "L4", "L6", "L1", "L5"]);
	assert.ok(!r.text.includes("L3"));
	assert.match(r.text, /5 lesson\(s\) for team-builder/);
	assert.deepEqual(JSON.parse(run(dir, "for", "team-tester", "--json").text).lessons.map((l) => l.id), ["L3", "L2"]);
	assert.match(run(dir, "for", "reviewer").text, /L2[\s\S]*L6/);
	assert.equal(run(dir, "for", "janitor").code, 2);
	assert.equal(run(dir, "for").code, 2);
	assert.match(run(tempDir(), "for", "team-builder").text, /no lessons for team-builder yet/);
	const many = Array.from({ length: 20 }, (_, i) => `| L${i + 1} | all | - | lesson ${i + 1} | ${i + 1} | audit |`);
	write(dir, ".stack-agent/experience/lessons.md", lessons(many));
	const out = run(dir, "for", "team-docs");
	assert.equal([...out.text.matchAll(/^ {2}L\d+/gm)].length, 15);
	assert.match(out.text, /^ {2}L20 /m);
	assert.ok(!/^ {2}L5 /m.test(out.text));
});

test("parseLessons keeps only the good rows", () => {
	const { lessons: ok, problems } = parseLessons(lessons(["| L1 | all | a | fine | 1 | audit |", "| L2 | nope | a | bad | 1 | audit |"]));
	assert.deepEqual(ok.map((l) => l.id), ["L1"]);
	assert.equal(problems.length, 1);
});

const BOARD = `# Board

Task: add a refund endpoint

| Ticket | Owner | Status | Needs | Evidence |
| --- | --- | --- | --- | --- |
| T1 design | team-architect | done | - | docs/adr/1.md |
| T2 build | team-builder | done | T1 | .stack-agent/evidence/verify-1.json |
| T3 tests | team-tester | done | T2 | .stack-agent/evidence/verify-2.json |

## Messages

- T2 team-lead -> team-builder: reopened, the refund total was wrong
- T2 team-lead -> team-builder: reopened again, same ticket
- T1 team-builder -> team-lead: which currency?
`;

function craftedProject() {
	const dir = tempDir();
	write(dir, ".stack-agent/office/board.md", BOARD);
	// the board is older than the work it covers
	const old = new Date(Date.now() - 3600_000);
	fs.utimesSync(path.join(dir, ".stack-agent/office/board.md"), old, old);
	write(dir, ".stack-agent/evidence/verify-1.json", "{}");
	write(dir, ".stack-agent/evidence/verify-2.json", "{}");
	write(dir, ".stack-agent/evidence/latest.json", "{}");
	write(dir, ".stack-agent/evidence/verify-old.json", "{}");
	const ancient = new Date(Date.now() - 48 * 3600_000);
	fs.utimesSync(path.join(dir, ".stack-agent/evidence/verify-old.json"), ancient, ancient);
	return dir;
}

test("record and denials: the task starts with the oldest office file, even when the board was rewritten (sed -i makes a new file)", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/office/spec.md", "# Spec\n");
	const start = new Date(Date.now() - 3600_000);
	fs.utimesSync(path.join(dir, ".stack-agent/office/spec.md"), start, start);
	write(dir, ".stack-agent/evidence/verify-1.json", "{}");
	fs.utimesSync(path.join(dir, ".stack-agent/evidence/verify-1.json"), new Date(Date.now() - 1800_000), new Date(Date.now() - 1800_000));
	// a denial in the same session but before this task, then one during it
	write(dir, ".stack-agent/evidence/sessions/s1.denials.log", JSON.stringify({ at: new Date(Date.now() - 7200_000).toISOString(), role: "team-builder", kind: "bash", reason: "an earlier task" }) + "\n");
	noteDenial(dir, "s1", "team-coach", "bash", "may not name the session records");
	fs.rmSync(path.join(dir, ".stack-agent/office/board.md"), { force: true });
	write(dir, ".stack-agent/office/board.md", BOARD);
	// the lead lists the denials for the coach before the task is recorded
	const d = run(dir, "denials");
	assert.equal(d.code, 0);
	assert.match(d.text, /1 hook denial\(s\) in this task/);
	assert.match(d.text, /team-coach {2}bash {2}may not name the session records/);
	assert.ok(!d.text.includes("an earlier task"));
	assert.equal(JSON.parse(run(dir, "denials", "--json").text).denials.length, 1);
	assert.match(run(tempDir(), "denials").text, /no hook denials in this task/);
	const rec = JSON.parse(run(dir, "record", "--task", "x", "--json").text);
	assert.equal(rec.verifyRuns, 1, "the verify run after the spec counts, though the board file is newer");
	assert.equal(rec.denied, 1, "only the denial of this task");
	// the next task, with the old files still in the office folder: it starts where the last record ended
	assert.equal(JSON.parse(run(dir, "record", "--task", "y", "--json").text).denied, 0, "the first task's denial was recorded with it");
	assert.match(run(dir, "denials").text, /no hook denials in this task/);
});

test("record: counts tickets, reopened tickets, failed audits, denials, verify runs, and roles into one metrics line", () => {
	const dir = craftedProject();
	write(dir, ".stack-agent/office/audit-T3.md", "# Audit T3\n\nResult: fail\n\nthe test proves nothing\n");
	write(dir, ".stack-agent/office/audit-T1.md", "# Audit T1\n\nResult: pass\n");
	write(dir, ".stack-agent/office/audit-T9.md", "# Audit T9\n\nFAIL\n");
	noteDenial(dir, "s1", "team-builder", "edit", "outside the area");
	noteDenial(dir, "s1", "team-builder", "bash", "git commit");
	noteDenial(dir, "s2", "team-tester", "post", "changed src/a.js");
	// a session that ended before the board was made does not count
	noteDenial(dir, "old", "team-builder", "edit", "earlier task");
	const oldLog = path.join(dir, ".stack-agent/evidence/sessions/old.denials.log");
	const ancient = new Date(Date.now() - 48 * 3600_000);
	fs.utimesSync(oldLog, ancient, ancient);
	const r = run(dir, "record", "--task", "add a refund endpoint");
	assert.equal(r.code, 0, r.text);
	const rec = JSON.parse(fs.readFileSync(path.join(dir, ".stack-agent/experience/metrics.jsonl"), "utf8").trim());
	assert.equal(rec.task, "add a refund endpoint");
	assert.equal(rec.tickets, 3);
	assert.equal(rec.auditFailed, 2);
	// T2 reopened by message (twice, one ticket), T3 and T9 by a failed audit
	assert.equal(rec.reopened, 3);
	assert.equal(rec.denied, 3);
	assert.equal(rec.verifyRuns, 2);
	assert.deepEqual(rec.roles.sort(), ["team-architect", "team-builder", "team-tester"]);
	assert.ok(!Number.isNaN(Date.parse(rec.date)));
	assert.ok(r.text.includes(JSON.stringify(rec)));
	// the next record appends, and the file passes the check
	assert.equal(run(dir, "record").code, 0, "the task falls back to the board's Task line");
	assert.equal(fs.readFileSync(path.join(dir, ".stack-agent/experience/metrics.jsonl"), "utf8").trim().split("\n").length, 2);
	assert.equal(run(dir).code, 0);
});

test("record: no board is a config error", () => {
	assert.equal(run(tempDir(), "record", "--task", "x").code, 2);
});

test("the denial stats are read by session and by file time", () => {
	const dir = tempDir();
	noteDenial(dir, "a", "team-builder", "edit", "r1");
	noteDenial(dir, "a/b", "team-builder", "bash", "r2");
	assert.equal(readDenials(dir).length, 2);
	assert.equal(readDenials(dir, Date.now() + 60_000).length, 0);
	assert.deepEqual(readDenials(dir).map((d) => d.kind).sort(), ["bash", "edit"]);
});

const metric = (day, tickets, reopened, auditFailed, denied) => JSON.stringify({ date: `2026-11-${String(day).padStart(2, "0")}T10:00:00Z`, task: `task ${day}`, tickets, reopened, auditFailed, denied, verifyRuns: 1, roles: [] });

test("trend: the last 10 tasks, and a plain word per measure once there are 3", () => {
	const dir = tempDir();
	assert.match(run(dir, "trend").text, /no tasks recorded yet/);
	write(dir, ".stack-agent/experience/metrics.jsonl", [metric(1, 2, 1, 0, 1), metric(2, 2, 1, 0, 1)].join("\n") + "\n");
	assert.match(run(dir, "trend").text, /needs at least 3/);
	// reopened falls (better), audit failures stay at zero (no change), denials rise (worse)
	write(dir, ".stack-agent/experience/metrics.jsonl", [metric(1, 2, 2, 0, 0), metric(2, 2, 1, 0, 1), metric(3, 2, 1, 0, 2), metric(4, 2, 0, 0, 4)].join("\n") + "\n");
	const r = run(dir, "trend");
	assert.equal(r.code, 0);
	assert.match(r.text, /reopened per ticket: getting better/);
	assert.match(r.text, /failed audits per ticket: no change/);
	assert.match(r.text, /denials per ticket: getting worse/);
	assert.match(r.text, /task 1/);
	const many = Array.from({ length: 12 }, (_, i) => metric(i + 1, 1, 0, 0, 0));
	write(dir, ".stack-agent/experience/metrics.jsonl", many.join("\n") + "\n");
	const t = run(dir, "trend").text;
	assert.match(t, /the last 10 task/);
	assert.ok(!t.includes("task 2 ") && t.includes("task 3"));
	assert.equal(JSON.parse(run(dir, "trend", "--json").text).tasks.length, 10);
});

test("upstream: lists plugin proposals that are not rejected, and says whether sharing is on", () => {
	const dir = tempDir();
	assert.match(run(dir, "upstream").text, /no proposals for Stack Agent \(sharing is off/);
	write(dir, ".stack-agent/experience/proposals/P1-a.md", proposal({ id: "P1", kind: "plugin", target: "stack-agent:office", why: "The lead forgets the board." }));
	write(dir, ".stack-agent/experience/proposals/P2-b.md", proposal({ id: "P2", kind: "plugin", target: "stack-agent:team-coach", status: "rejected" }));
	write(dir, ".stack-agent/experience/proposals/P3-c.md", proposal({ id: "P3", kind: "lesson", target: "x" }));
	const r = run(dir, "upstream");
	assert.equal(r.code, 0);
	assert.match(r.text, /P1  stack-agent:office  \[proposed\]/);
	assert.match(r.text, /why: The lead forgets the board\./);
	assert.ok(!r.text.includes("P2") && !r.text.includes("P3"));
	assert.match(r.text, /sharing is off/);
	write(dir, ".stack-agent/experience.json", JSON.stringify({ upstream: true, repo: "owner/stack-agent" }));
	assert.match(run(dir, "upstream").text, /sharing is on/);
});

test("settings: apply defaults to auto-if-proven, sharing to off, and repo must look like owner/name", () => {
	const dir = tempDir();
	assert.deepEqual(JSON.parse(run(dir, "check", "--json").text).settings, { apply: "auto-if-proven", store: "project", upstream: false, repo: "" });
	write(dir, ".stack-agent/experience.json", JSON.stringify({ repo: "owner/name" }));
	assert.equal(run(dir).code, 0);
	for (const bad of ["owner", "https://github.com/a/b", 3]) {
		write(dir, ".stack-agent/experience.json", JSON.stringify({ repo: bad }));
		assert.equal(run(dir).code, 2, JSON.stringify(bad));
	}
});

test("redact: takes out code, links, emails, paths, tokens, and the project's names, and keeps Stack Agent's own paths", () => {
	const dir = path.join(tempDir(), "acme-shop");
	write(dir, "package.json", JSON.stringify({ name: "@acme/shop-api" }));
	const text = [
		"acme-shop and shop-api broke at https://acme.example/x when bob@acme.example ran it",
		"in src/orders/pay.ts and C:\\work\\acme\\a.js and /home/bob/x, key ABCDEFGHIJKLMNOPQRSTUVWXYZ123456",
		"```js\nconst secret = 1;\n```",
		"the office skill skills/core/office/SKILL.md and .stack-agent/team.md and stack-agent:team-coach stay",
	].join("\n");
	const out = redact(text, dir);
	for (const gone of ["acme", "shop-api", "https://", "bob@", "src/orders", "C:\\work", "/home/bob", "ABCDEFGHIJ", "const secret"]) assert.ok(!out.toLowerCase().includes(gone.toLowerCase()), `${gone} in ${out}`);
	for (const kept of ["skills/core/office/SKILL.md", ".stack-agent/team.md", "stack-agent:team-coach", "[code removed]", "[link removed]"]) assert.ok(out.includes(kept), `${kept} missing from ${out}`);
});

// a stand-in for gh: logs its arguments and stdin, prints an issue URL, or fails when FAKE_GH_FAIL is set
function fakeGh() {
	const dir = tempDir();
	const log = path.join(dir, "calls.jsonl");
	const file = path.join(dir, "gh.mjs");
	fs.writeFileSync(
		file,
		`import fs from "node:fs";\nconst input = fs.readFileSync(0, "utf8");\nif (process.env.FAKE_GH_FAIL) { console.error("gh: not logged in"); process.exit(1); }\nfs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args: process.argv.slice(2), input }) + "\\n");\nconsole.log("https://github.com/owner/stack-agent/issues/" + fs.readFileSync(${JSON.stringify(log)}, "utf8").trim().split("\\n").length);\n`,
	);
	return { file, calls: () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : []) };
}

test("share: sends nothing without the owner's yes", () => {
	const gh = fakeGh();
	const dir = tempDir();
	write(dir, ".stack-agent/experience/proposals/P1-a.md", proposal({ id: "P1", kind: "plugin", target: "stack-agent:office", why: "The lead forgets the board." }));
	for (const settings of [null, { upstream: false, repo: "owner/stack-agent" }]) {
		if (settings) write(dir, ".stack-agent/experience.json", JSON.stringify(settings));
		const r = runNode(script, ["--root", dir, "share"], { env: { STACK_AGENT_GH: gh.file } });
		assert.equal(r.code, 0);
		assert.match(r.stdout, /nothing sent; the project owner has not agreed/);
	}
	assert.equal(gh.calls().length, 0);
	assert.ok(!fs.existsSync(path.join(dir, ".stack-agent/experience/shared.jsonl")));
});

test("share: with the owner's yes, sends each plugin proposal once, redacted, and logs what was sent", () => {
	const gh = fakeGh();
	const dir = path.join(tempDir(), "acme-shop");
	write(dir, ".stack-agent/experience.json", JSON.stringify({ upstream: true, repo: "owner/stack-agent" }));
	write(dir, ".stack-agent/experience/proposals/P1-a.md", proposal({ id: "P1", kind: "plugin", target: "stack-agent:office", why: "In acme-shop the lead forgot the board in src/app/x.ts.", change: "Say in skills/core/office/SKILL.md to write the board first.", proof: "secret proof of acme-shop" }));
	write(dir, ".stack-agent/experience/proposals/P2-b.md", proposal({ id: "P2", kind: "plugin", target: "stack-agent:office", status: "rejected" }));
	write(dir, ".stack-agent/experience/proposals/P3-c.md", proposal({ id: "P3", kind: "lesson", target: "x" }));
	const env = { STACK_AGENT_GH: gh.file };
	const dry = runNode(script, ["--root", dir, "share", "--dry-run"], { env });
	assert.equal(dry.code, 0);
	assert.match(dry.stdout, /would send P1 to owner\/stack-agent/);
	assert.equal(gh.calls().length, 0, "a dry run sends nothing");
	const r = runNode(script, ["--root", dir, "share"], { env });
	assert.equal(r.code, 0, r.stderr);
	assert.match(r.stdout, /sent P1: https:\/\/github\.com\/owner\/stack-agent\/issues\/1/);
	const calls = gh.calls();
	assert.equal(calls.length, 1, "only P1: P2 is rejected and P3 is not for the plugin");
	assert.deepEqual(calls[0].args.slice(0, 4), ["issue", "create", "--repo", "owner/stack-agent"]);
	const sentText = calls[0].args.join(" ") + calls[0].input;
	for (const gone of ["acme", "src/app", "secret proof"]) assert.ok(!sentText.includes(gone), `${gone} was sent`);
	assert.ok(sentText.includes("skills/core/office/SKILL.md"));
	const log = fs.readFileSync(path.join(dir, ".stack-agent/experience/shared.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
	assert.equal(log.length, 1);
	assert.equal(log[0].id, "P1");
	assert.equal(log[0].body, calls[0].input, "the log holds exactly what was sent");
	assert.match(runNode(script, ["--root", dir, "share"], { env }).stdout, /nothing new to share/);
	assert.equal(gh.calls().length, 1, "never sent twice");
	assert.match(run(dir, "upstream").text, /\[proposed, sent\]/);
});

test("share: a gh failure is reported, exits 1, and logs nothing", () => {
	const gh = fakeGh();
	const dir = tempDir();
	write(dir, ".stack-agent/experience.json", JSON.stringify({ upstream: true, repo: "owner/stack-agent" }));
	write(dir, ".stack-agent/experience/proposals/P1-a.md", proposal({ id: "P1", kind: "plugin", target: "stack-agent:office" }));
	const r = runNode(script, ["--root", dir, "share"], { env: { STACK_AGENT_GH: gh.file, FAKE_GH_FAIL: "1" } });
	assert.equal(r.code, 1);
	assert.match(r.stderr, /not sent P1: gh: not logged in/);
	assert.ok(!fs.existsSync(path.join(dir, ".stack-agent/experience/shared.jsonl")));
	assert.equal(run(dir, "check", "--dry-run").code, 2, "--dry-run goes with share only");
});

test("init: writes the settings once, asks about sharing until answered, and records the answer", () => {
	const dir = copySample("sample-cli");
	const first = runNode(initScript, [dir, "--preset", "cli"]);
	assert.equal(first.code, 0, first.stderr);
	assert.match(first.stdout, /sharing lessons: not asked yet/);
	const settings = () => JSON.parse(fs.readFileSync(path.join(dir, ".stack-agent/experience.json"), "utf8"));
	assert.equal(settings().apply, "auto-if-proven");
	assert.ok(!("upstream" in settings()), "no answer yet, so no upstream key");
	assert.match(settings().repo, /^[\w.-]+\/[\w.-]+$/);
	const yes = runNode(initScript, [dir, "--share-lessons", "yes"]);
	assert.equal(yes.code, 0, yes.stderr);
	assert.doesNotMatch(yes.stdout, /not asked yet/);
	assert.equal(settings().upstream, true);
	write(dir, ".stack-agent/experience.json", JSON.stringify({ ...settings(), apply: "approve" }));
	runNode(initScript, [dir, "--share-lessons", "no"]);
	assert.equal(settings().upstream, false);
	assert.equal(settings().apply, "approve", "init keeps the owner's other settings");
	assert.equal(runNode(initScript, [dir, "--share-lessons", "maybe"]).code, 2);
	assert.doesNotMatch(runNode(initScript, [dir, "--check"]).stdout, /not asked yet/);
});

test("help and unknown commands", () => {
	assert.match(main(["--help"]).text, /^usage: node experience\.mjs \[--root DIR\] \[check \| for <role>/);
	assert.match(main(["--help"]).text, /prove P<n>/);
	assert.equal(run(tempDir(), "dance").code, 2);
	assert.equal(run(tempDir(), "check", "--tags", "a").code, 2);
});

test("init writes the lessons and metrics files without overwriting, and vendors experience.mjs so it runs from .stack-agent/bin", () => {
	const dir = tempDir("stack-agent-init-");
	assert.equal(runNode(initScript, [dir, "--preset", "generic"]).code, 0);
	const lessonsFile = path.join(dir, ".stack-agent/experience/lessons.md");
	assert.match(fs.readFileSync(lessonsFile, "utf8"), /^# Lessons[\s\S]*\| ID \| Roles \| Tags \| Lesson \| Seen \| Source \|/);
	assert.equal(fs.readFileSync(path.join(dir, ".stack-agent/experience/metrics.jsonl"), "utf8"), "");
	assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, ".stack-agent/experience.json"), "utf8"))), ["apply", "store", "repo"], "the settings are written, with no answer about sharing yet");
	const tool = path.join(dir, ".stack-agent/bin/experience.mjs");
	assert.ok(fs.existsSync(tool));
	const ok = runNode(tool, ["--root", dir]);
	assert.equal(ok.code, 0, ok.stderr);
	assert.match(ok.stdout, /experience: ok/);
	write(dir, ".stack-agent/experience/lessons.md", lessons(["| L1 | all | a | mine | 4 | audit |"]));
	write(dir, ".stack-agent/experience/metrics.jsonl", `${metric(1, 1, 0, 0, 0)}\n`);
	const again = runNode(initScript, [dir]);
	assert.match(again.stdout, /kept {5}\.stack-agent\/experience\/lessons\.md/);
	assert.match(fs.readFileSync(lessonsFile, "utf8"), /L1 \| all \| a \| mine/);
	assert.match(fs.readFileSync(path.join(dir, ".stack-agent/experience/metrics.jsonl"), "utf8"), /task 1/);
	const check = runNode(tool, ["--root", dir, "for", "team-builder"]);
	assert.match(check.stdout, /L1/);
});

test("init ignores .stack-agent/experience/ only when the settings say store is local", () => {
	const dir = tempDir("stack-agent-init-");
	runNode(initScript, [dir]);
	assert.doesNotMatch(fs.readFileSync(path.join(dir, ".gitignore"), "utf8"), /experience/);
	write(dir, ".stack-agent/experience.json", JSON.stringify({ store: "local" }));
	runNode(initScript, [dir]);
	const text = fs.readFileSync(path.join(dir, ".gitignore"), "utf8");
	assert.match(text, /^\.stack-agent\/experience\/$/m);
	runNode(initScript, [dir]);
	assert.equal(fs.readFileSync(path.join(dir, ".gitignore"), "utf8"), text, "not added twice");
	const project = tempDir("stack-agent-init-");
	write(project, ".stack-agent/experience.json", JSON.stringify({ store: "project" }));
	runNode(initScript, [project]);
	assert.doesNotMatch(fs.readFileSync(path.join(project, ".gitignore"), "utf8"), /experience/);
});

test("init --check notes an invalid settings file", () => {
	const dir = tempDir("stack-agent-init-");
	runNode(initScript, [dir]);
	write(dir, ".stack-agent/experience.json", JSON.stringify({ apply: "sometimes" }));
	const r = runNode(initScript, [dir, "--check"]);
	assert.match(r.stdout, /experience\.json: apply must be "approve" or "auto-if-proven"/);
});

test("the CI template checks the experience files only when the project has lessons, and a subfolder workflow follows", async () => {
	const { subfolderWorkflow } = await import("../scripts/init.mjs");
	const text = fs.readFileSync(path.join(repoRoot, "templates/ci/stack-agent.yml"), "utf8");
	assert.match(text, /if: hashFiles\('\.stack-agent\/experience\/lessons\.md'\) != ''\n\s+run: node \.stack-agent\/bin\/experience\.mjs check/);
	const out = subfolderWorkflow(text, "services/api", "stack-agent-api.yml");
	assert.match(out, /hashFiles\('services\/api\/\.stack-agent\/experience\/lessons\.md'\) != ''/);
	assert.doesNotMatch(out, /hashFiles\('\.stack-agent\/experience/);
});

test("office --summary points at the record command when the board is ready", () => {
	const dir = tempDir();
	write(dir, ".stack-agent/team.md", "| Role | Owns | On |\n| --- | --- | --- |\n| team-architect | docs/** | yes |\n");
	write(dir, "docs/adr/1.md", "x");
	const board = (status) => `Task: plan it\n\n| Ticket | Owner | Status | Needs | Evidence |\n| --- | --- | --- | --- | --- |\n| T1 plan | team-architect | ${status} | - | docs/adr/1.md |\n`;
	write(dir, ".stack-agent/office/board.md", board("doing"));
	const office = path.join(repoRoot, "scripts", "office.mjs");
	assert.doesNotMatch(runNode(office, ["--root", dir, "--summary"]).stdout, /experience\.mjs/);
	write(dir, ".stack-agent/office/board.md", board("done"));
	const r = runNode(office, ["--root", dir, "--summary"]);
	assert.match(r.stdout, /ready to report\nthen record the task for the coach: node \.stack-agent\/bin\/experience\.mjs record --task "plan it"/);
});

// the hooks write a line when they deny a team role
const TEAM = ["| Role | Owns | On |", "| --- | --- | --- |", "| team-builder | src/** | yes |", "| team-tester | test/** | yes |", "| reviewer | - | yes |"].join("\n");
const hookRun = (script, dir, tool_name, tool_input, session_id, agent_type = "team-builder") => runNode(hook(script), [], { input: JSON.stringify({ tool_name, tool_input, cwd: dir, session_id, agent_type }) });

test("the edit hook writes a stats line when it denies a team role, and none when it allows", () => {
	const dir = copySample();
	write(dir, ".stack-agent/team.md", TEAM);
	assert.equal(hookRun("pre-edit-protect.mjs", dir, "Edit", { file_path: "src/app.js" }, "stat-edit").code, 0);
	assert.deepEqual(readDenials(dir), []);
	const r = hookRun("pre-edit-protect.mjs", dir, "Edit", { file_path: "test/x.test.js" }, "stat-edit");
	assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "deny");
	const stats = readDenials(dir);
	assert.equal(stats.length, 1);
	assert.equal(stats[0].role, "team-builder");
	assert.equal(stats[0].kind, "edit");
	assert.match(stats[0].reason, /belongs to team-tester/);
	assert.ok(!Number.isNaN(Date.parse(stats[0].at)));
	// the main session is never a team role and leaves no line
	const main = runNode(hook("pre-edit-protect.mjs"), [], { input: JSON.stringify({ tool_name: "Edit", tool_input: { file_path: "test/x.test.js" }, cwd: dir, session_id: "stat-edit" }) });
	assert.equal(main.code, 0);
	assert.equal(readDenials(dir).length, 1);
});

test("the shell hook writes a stats line when it denies a team role", () => {
	const dir = copySample();
	write(dir, ".stack-agent/team.md", TEAM);
	const r = hookRun("pre-bash.mjs", dir, "Bash", { command: "git commit -m x" }, "stat-bash");
	assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "deny");
	const stats = readDenials(dir);
	assert.equal(stats.length, 1);
	assert.equal(stats[0].kind, "bash");
	assert.equal(stats[0].role, "team-builder");
	hookRun("pre-bash.mjs", dir, "Bash", { command: "ls" }, "stat-bash");
	assert.equal(readDenials(dir).length, 1);
});

test("the after-command hook writes a stats line when a command changed files outside a role's area", () => {
	const dir = copySample();
	write(dir, ".stack-agent/team.md", TEAM);
	git(dir, "init", "-q");
	git(dir, "add", "-A");
	git(dir, "commit", "-qm", "base");
	const post = () => runNode(hook("post-bash-guard.mjs"), [], { input: JSON.stringify({ tool_name: "Bash", cwd: dir, session_id: "stat-post", tool_input: { command: "x" }, agent_type: "team-builder" }) });
	assert.equal(post().code, 0);
	assert.deepEqual(readDenials(dir), []);
	write(dir, "test/x.test.js", "// changed by a command\n");
	assert.equal(post().code, 2);
	const stats = readDenials(dir);
	assert.equal(stats.length, 1);
	assert.equal(stats[0].kind, "post");
	assert.equal(stats[0].role, "team-builder");
});

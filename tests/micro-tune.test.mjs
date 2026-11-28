// The tuning loop (scripts/micro/tune.mjs and scripts/micro/lib/), run against a fake claude so no test spends money.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { ConfigError } from "../scripts/lib/files.mjs";
import { dominates, paretoFront, topCandidate } from "../scripts/micro/lib/pareto.mjs";
import { blockDiff, proposedPatch } from "../scripts/micro/lib/patch.mjs";
import { mean, pool, rate } from "../scripts/micro/lib/stats.mjs";
import { checkCase } from "../scripts/micro/run.mjs";
import { PRICE, checkScenarios, fisherOneSided, loadExtraScenarios, parseCandidates, parseOptions, pareto, plan, priceOf, proposerPrompt } from "../scripts/micro/tune.mjs";
import { memoryFilesAbove } from "../scripts/micro/work-dir.mjs";
import { repoRoot, tempDir, write } from "./helpers.mjs";

const script = path.join(repoRoot, "scripts", "micro", "tune.mjs");
const casesRoot = path.join(repoRoot, "scripts", "micro", "cases");
const run = (args, env = {}) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { ...process.env, ...env } });

// A case with two scenarios to learn from and one held back. The fake model passes a scenario when the wording it
// was given says BETTER; "OVERFIT" passes the two learning scenarios and fails the held-back one.
function caseDir({ keep, source } = {}) {
	const dir = tempDir("stack-agent-tune-cases-");
	write(
		dir,
		"toy.mjs",
		`const mk = (name) => ({ name, prompt: (g) => "scenario " + name + (g ? "\\nguidance: " + g : ""), score: (t) => /pass/.test(t) });
export default {
	description: "toy: does the reply pass?",
	better: "higher",
	variants: { control: null, current: "do the thing", other: "unused", strong: "BETTER already" },
	${keep ? `keep: ${JSON.stringify(keep)},` : ""}
	${source ? `source: ${JSON.stringify(source)},` : ""}
	prompt: mk("a").prompt,
	score: mk("a").score,
	scenarios: [mk("a"), mk("b"), mk("holdout")],
};
`,
	);
	return dir;
}

// answers as a proposer when asked to propose, and as the model under test otherwise; records every call. A reply
// names the scenario it answered, so a test can see whether a held-back reply ever reached the proposer.
function fakeClaude({ candidates = ["BETTER: do the thing and say pass"], replyCost = 0.01, failFirst = 0, failAfter = Infinity } = {}) {
	const dir = tempDir("stack-agent-tune-fake-");
	write(
		dir,
		"fake-claude.mjs",
		`import fs from "node:fs";
const argv = process.argv.slice(2);
if (argv[0] === "--version") { console.log("9.9.9 (fake)"); process.exit(0); }
fs.appendFileSync(${JSON.stringify(path.join(dir, "calls.jsonl"))}, JSON.stringify({ argv, cwd: process.cwd() }) + "\\n");
const prompt = argv[argv.indexOf("-p") + 1];
const model = argv[argv.indexOf("--model") + 1];
const made = fs.readFileSync(${JSON.stringify(path.join(dir, "calls.jsonl"))}, "utf8").trim().split("\\n").length;
// calls ${failFirst} from the start fail once each; from call ${failAfter} on, every call fails
if (made <= ${failFirst} || made > ${failAfter}) { console.log(JSON.stringify({ type: "result", is_error: true, subtype: "error_max_budget_usd", result: "budget", total_cost_usd: 0.002 })); process.exit(1); }
let result;
const scenario = /^scenario (\\w+)/.exec(prompt)?.[1] ?? "?";
if (prompt.includes("[stack-agent tune: propose]")) result = JSON.stringify({ candidates: ${JSON.stringify(candidates)} });
else if (scenario === "holdout") result = (prompt.includes("OVERFIT") ? "fail" : prompt.includes("BETTER") ? "pass" : "fail") + " in scenario-" + scenario;
else result = (prompt.includes("BETTER") || prompt.includes("OVERFIT") ? "pass" : "fail") + " in scenario-" + scenario;
console.log(JSON.stringify({ type: "result", is_error: false, result, total_cost_usd: ${replyCost}, model }));
`,
	);
	const log = path.join(dir, "calls.jsonl");
	return { bin: path.join(dir, "fake-claude.mjs"), calls: () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : []) };
}

const base = (cases, extra = []) => ["--case", "toy", "--cases-dir", cases, "--budget", "5", "--screen-runs", "2", "--confirm-runs", "6", "--rounds", "1", ...extra];
const model = (c) => c.argv[c.argv.indexOf("--model") + 1];
const promptOf = (c) => c.argv[c.argv.indexOf("-p") + 1];
const isProposer = (c) => promptOf(c).includes("[stack-agent tune: propose]");
const readReport = (out) => JSON.parse(fs.readFileSync(path.join(out, "report.json"), "utf8"));

// ---- statistics ---------------------------------------------------------------------------

test("fisherOneSided matches exact hypergeometric tails worked by hand", () => {
	assert.ok(Math.abs(fisherOneSided(5, 5, 0, 5) - 1 / 252) < 1e-12);
	assert.ok(Math.abs(fisherOneSided(3, 3, 0, 4) - 1 / 35) < 1e-12);
	assert.ok(Math.abs(fisherOneSided(3, 3, 0, 3) - 1 / 20) < 1e-12, "3 of 3 against 0 of 3: exactly 0.05");
	assert.ok(Math.abs(fisherOneSided(4, 4, 0, 4) - 1 / 70) < 1e-12, "Fisher's tea-tasting table");
	// 7/10 against 2/10: (C(9,7)C(11,3) + C(9,8)C(11,2) + C(9,9)C(11,1)) / C(20,10) = 6446 / 184756
	assert.ok(Math.abs(fisherOneSided(7, 10, 2, 10) - 6446 / 184756) < 1e-12);
	assert.equal(fisherOneSided(0, 0, 0, 0), 1);
	assert.equal(fisherOneSided(0, 5, 3, 5), 1, "no passes in the arm is never evidence");
	assert.ok(fisherOneSided(2, 5, 4, 5) > 0.5, "worse than the other arm is not evidence of better");
	assert.ok(fisherOneSided(30, 30, 20, 30) < 0.001);
	// 30 runs per arm: 0.6 to 0.9 is seen, 0.6 to 0.7 is not
	assert.ok(fisherOneSided(27, 30, 18, 30) < 0.05);
	assert.ok(fisherOneSided(21, 30, 18, 30) > 0.05);
	assert.throws(() => fisherOneSided(4, 3, 0, 3), /more passes than runs/);
	assert.throws(() => fisherOneSided(1.5, 3, 0, 3), /whole number/);
});

test("pool, rate, and mean count passes across scenarios", () => {
	assert.deepEqual(pool([{ successes: 2, n: 5 }, { successes: 3, n: 5 }]), { successes: 5, n: 10 });
	assert.equal(rate({ successes: 0, n: 0 }), 0);
	assert.equal(mean([1, 0, 0.5]), 0.5);
});

// ---- Pareto selection ---------------------------------------------------------------------

test("dominates (pareto): a candidate must not lose on any learning scenario and must win on one", () => {
	const current = { a: 0.4, b: 0.6 };
	assert.equal(pareto({ a: 0.8, b: 0.6 }, current), true);
	assert.equal(dominates({ a: 1, b: 0.4 }, current), false, "a win on a is paid for on b");
	assert.equal(dominates({ a: 0.4, b: 0.6 }, current), false, "no change is not a win");
});

test("paretoFront keeps the wordings nothing beats everywhere; topCandidate needs one that beats the original on its own terms", () => {
	const original = { text: "o", means: { a: 0.5, b: 0.5 } };
	const onlyA = { text: "only a", means: { a: 1, b: 0 } };
	const both = { text: "both", means: { a: 0.7, b: 0.6 } };
	const worse = { text: "worse", means: { a: 0.6, b: 0.5 } };
	assert.deepEqual(paretoFront([original, onlyA, both, worse]).map((x) => x.text), ["only a", "both"]);
	assert.equal(topCandidate([original, onlyA, both, worse], original).text, "both", "a big win on one scenario cannot carry a loss on the other");
	assert.equal(topCandidate([original, onlyA], original), null, "one scenario cannot win alone");
	const better = { text: "better", means: { a: 0.9, b: 0.9 } };
	assert.equal(topCandidate([original, both, better], original).text, "better");
});

// ---- options, scenarios, the proposer prompt ----------------------------------------------

test("parseOptions: a case and a budget are required, and the defaults are the decided plan", () => {
	assert.throws(() => parseOptions(["--budget", "5"]), /--case is required/);
	assert.throws(() => parseOptions(["--case", "x"]), /--budget must be a positive/);
	assert.throws(() => parseOptions(["--case", "x", "--budget", "5", "--confirm-runs", "3"]), /--confirm-runs must be/);
	assert.throws(() => parseOptions(["--case", "x", "--budget", "5", "--headroom", "--skip-headroom"]), /cannot go together/);
	assert.throws(() => parseOptions(["--case", "x", "--budget", "5", "--headroom-at", "2"]), /--headroom-at/);
	assert.throws(() => parseOptions(["--case", "x", "--budget", "0"]), ConfigError);
	const o = parseOptions(["--case", "x", "--budget", "5"]);
	assert.equal(o.variant, "current");
	assert.equal(o.confirmRuns, 30);
	assert.equal(o.headroom, "first");
	assert.equal(o.headroomRuns, 30);
	assert.equal(o.headroomAt, 0.9);
	assert.equal(o.screenModel, "haiku");
	assert.equal(o.confirmModel, "sonnet");
	assert.ok(o.rounds >= 1 && o.candidates >= 2);
});

test("checkScenarios: three or more are needed, two to learn from and the last held back", () => {
	const one = { name: "x", prompt: () => "", score: () => 1 };
	assert.throws(() => checkScenarios("c", { prompt: one.prompt, score: one.score }), /at least three scenarios/);
	assert.throws(() => checkScenarios("c", { scenarios: [one, { ...one, name: "y" }] }), /at least three scenarios/);
	assert.throws(() => checkScenarios("c", { scenarios: [one, one, { ...one, name: "z" }] }), /two scenarios are named x/);
	const s = checkScenarios("c", { scenarios: [one, { ...one, name: "y" }, { ...one, name: "z" }] });
	assert.deepEqual(s.learn.map((x) => x.name), ["x", "y"]);
	assert.equal(s.holdout.name, "z");
	// a case with one prompt of its own takes the rest from scenarios/<case>.mjs, its own first
	const t = checkScenarios("c", { prompt: one.prompt, score: one.score }, [{ ...one, name: "y" }, { ...one, name: "z" }]);
	assert.deepEqual(t.learn.map((x) => x.name), ["main", "y"]);
	assert.equal(t.holdout.name, "z");
});

test("parseCandidates: reads the JSON reply, drops duplicates, empties, wordings seen before, and wordings missing a required phrase", () => {
	const reply = JSON.stringify({ candidates: ["run `node x.mjs` first", "run `node x.mjs` first", "", "no command here", 5] });
	assert.deepEqual(parseCandidates(reply, { keep: ["`node x.mjs`"], current: "old" }), ["run `node x.mjs` first"]);
	assert.deepEqual(parseCandidates("```json\n" + JSON.stringify({ candidates: ["a new one"] }) + "\n```", { keep: [], current: "old" }), ["a new one"]);
	assert.deepEqual(parseCandidates("not json", { keep: [], current: "old" }), []);
	assert.deepEqual(parseCandidates(JSON.stringify({ candidates: ["old"] }), { keep: [], current: "old" }), [], "the current wording is not a candidate");
	assert.deepEqual(parseCandidates(JSON.stringify({ candidates: ["tried", "fresh"] }), { keep: [], current: "old", seen: ["tried"] }), ["fresh"]);
});

test("proposerPrompt shows the wording and the learning failures it is given, and asks for JSON", () => {
	const p = proposerPrompt({ c: { description: "does it pass?" }, current: "do it", failures: [{ scenario: "a", text: "fail here" }], count: 3, keep: ["verify.json"] });
	assert.match(p, /\[stack-agent tune: propose\]/);
	assert.match(p, /<<<\ndo it\n>>>/);
	assert.match(p, /scenario a\) ---\nfail here/);
	assert.match(p, /"verify\.json"/);
	assert.match(p, /Write 3 different rewrites/);
});

// ---- the cost plan ------------------------------------------------------------------------

test("plan: the calls per stage and their expected cost at the measured prices; the headroom counts stand in for the original arm", () => {
	assert.equal(PRICE.haiku, 0.0007);
	assert.equal(PRICE.sonnet, 0.016);
	assert.equal(priceOf("claude-haiku-4-5"), 0.0007);
	assert.equal(priceOf("some-other-model"), null);
	const scenarios = { learn: [{ name: "a" }, { name: "b" }], holdout: { name: "h" } };
	const o = parseOptions(["--case", "x", "--budget", "3"]);
	const p = plan(o, scenarios);
	const by = Object.fromEntries(p.stages.map((s) => [s.stage, s]));
	assert.equal(by.headroom.calls, 30);
	assert.equal(by.propose.calls, 2);
	assert.equal(by.screen.calls, (1 + 4 * 2) * 2 * 3);
	assert.equal(by.confirm.calls, 2 * 30, "best and no guidance; the original's counts are the headroom check's");
	assert.ok(Math.abs(by.confirm.expected - 60 * 0.016) < 1e-9);
	assert.ok(p.expected < 3, `the default plan fits a $3 cap (${p.expected})`);
	const skip = plan(parseOptions(["--case", "x", "--budget", "3", "--skip-headroom"]), scenarios, { hasCompare: true });
	assert.equal(Object.fromEntries(skip.stages.map((s) => [s.stage, s])).confirm.calls, 4 * 30, "original, best, no guidance, and the compared wording");
	assert.equal(plan(parseOptions(["--case", "x", "--budget", "3", "--headroom"]), scenarios).stages.length, 1);
});

test("the budget and the cost per call are printed first, and --dry-run never calls claude", () => {
	const cases = caseDir();
	const fake = fakeClaude();
	const r = run([...base(cases), "--dry-run", "--call-budget", "0.2"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr);
	const lines = r.stdout.split("\n");
	assert.match(lines[0], /^budget: \$5 hard cap for the whole run; each call capped at \$0\.2$/);
	assert.match(lines[1], /^cost per call \(measured\): haiku about \$0\.0007, sonnet about \$0\.016/);
	assert.match(r.stdout, /learn on a, b; hold out holdout \(never shown to the proposer\)/);
	assert.match(r.stdout, /headroom +up to +6 calls on sonnet, about \$0\.10/);
	assert.match(r.stdout, /about \$\d+\.\d\d expected; stops before a call that could pass \$5/);
	assert.equal(fake.calls().length, 0);
	const tight = run([...base(cases), "--dry-run", "--budget", "0.01"], { CLAUDE_BIN: fake.bin });
	assert.match(tight.stdout, /NOTE: the expected cost is over the budget/);
});

// ---- end to end with a fake claude --------------------------------------------------------

test("end to end: screened on the cheap model, confirmed on the other, proposed as text and a patch, and no file outside --out written", () => {
	const cases = caseDir();
	const fake = fakeClaude();
	const out = path.join(tempDir(), "out");
	const work = tempDir("stack-agent-tune-work-");
	const casesBefore = fs.readdirSync(cases).map((f) => [f, fs.readFileSync(path.join(cases, f), "utf8")]);
	const r = run([...base(cases), "--out", out, "--work-dir", work], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "improved");
	assert.equal(report.best, "BETTER: do the thing and say pass");
	assert.equal(report.original, "do the thing");
	assert.equal(fs.readFileSync(path.join(out, "proposed.txt"), "utf8").trim(), report.best);
	const patch = fs.readFileSync(path.join(out, "proposed.patch"), "utf8");
	assert.match(patch, /^--- a\/wording\/toy\/current\.txt\n\+\+\+ b\/wording\/toy\/current\.txt\n@@ -1,1 \+1,1 @@\n-do the thing\n\+BETTER: do the thing and say pass\n/);
	// every scenario, the held-back one too, was run against the original, the best, and no guidance: 6 runs per arm
	for (const s of ["a", "b", "holdout"]) {
		assert.equal(report.confirm[s].best.successes, 2, s);
		assert.equal(report.confirm[s].original.successes, 0, s);
		assert.equal(report.confirm[s].control.successes, 0, s);
	}
	assert.equal(report.confirmReusedHeadroom, true);
	assert.deepEqual(report.pooled.best, { successes: 6, n: 6 });
	assert.ok(report.pooled.p < 0.05);
	assert.equal(report.headroom.rate, 0);
	assert.ok(report.front.some((x) => x.text === report.best));
	// nothing written but --out: the case folder is as it was, and every call's folder under --work-dir is gone
	assert.deepEqual(fs.readdirSync(cases).map((f) => [f, fs.readFileSync(path.join(cases, f), "utf8")]), casesBefore);
	assert.deepEqual(fs.readdirSync(work), []);
	assert.deepEqual(fs.readdirSync(out).sort(), ["proposed.patch", "proposed.txt", "report.json"]);
	// the proposer ran on the strong model, the screen on the cheap one, headroom and confirmation on the other; no tools
	const calls = fake.calls();
	assert.equal(calls.filter(isProposer).length, 1);
	assert.equal(model(calls.find(isProposer)), "opus");
	assert.equal(calls.filter((c) => model(c) === "haiku").length, (1 + 1) * 2 * 2);
	assert.equal(calls.filter((c) => model(c) === "sonnet").length, 6 + 2 * 6, "6 headroom, then best and no guidance");
	assert.equal(model(calls[0]), "sonnet", "the headroom check comes first");
	for (const c of calls.filter((c) => c.argv.includes("-p"))) assert.equal(c.argv[c.argv.indexOf("--tools") + 1], "");
	assert.equal(report.byModel.sonnet.calls, 18);
	assert.ok(Math.abs(report.byModel.sonnet.perCall - 0.01) < 1e-9);
});

test("the held-back scenario never reaches the proposer: not its name, not its replies", () => {
	const cases = caseDir();
	// nothing beats the original in round 1, so round 2 asks again with the failures it has
	const fake = fakeClaude({ candidates: ["still bad", "OVERFIT: say pass"] });
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out, "--rounds", "2"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const proposals = fake.calls().filter(isProposer).map(promptOf);
	assert.equal(proposals.length, 2);
	assert.match(proposals[0], /scenario-a/, "learning failures are shown");
	assert.match(proposals[0], /scenario-b/);
	for (const p of proposals) assert.doesNotMatch(p, /holdout/);
	// the held-back scenario was run, in the headroom check and the last stage, so it was there to leak
	assert.ok(fake.calls().some((c) => promptOf(c).startsWith("scenario holdout")));
});

test("a wording that wins the learning scenarios and loses the held-back one is not adopted", () => {
	const cases = caseDir();
	const fake = fakeClaude({ candidates: ["OVERFIT: say pass"] });
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out, "--confirm-runs", "30"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "not adopted");
	assert.match(report.reason, /held-back/);
	assert.equal(fs.existsSync(path.join(out, "proposed.txt")), false);
	assert.equal(fs.existsSync(path.join(out, "proposed.patch")), false);
});

test("when no candidate beats the current wording on the cheap model, nothing is confirmed and nothing is proposed", () => {
	const cases = caseDir();
	const fake = fakeClaude({ candidates: ["just as bad as before"] });
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out, "--skip-headroom"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "no better wording found");
	assert.equal(report.confirm, null);
	assert.equal(report.headroom, null);
	assert.ok(!fake.calls().some((c) => model(c) === "sonnet"), "the strong runs are not spent on a candidate that did not earn them");
});

test("headroom: a wording that already passes stops the run before any proposal or screen", () => {
	const cases = caseDir();
	const fake = fakeClaude();
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out, "--variant", "strong"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "no headroom");
	assert.match(report.reason, /6\/6 on sonnet/);
	assert.ok(fake.calls().every((c) => model(c) === "sonnet"));
	assert.equal(fake.calls().length, 6);
	assert.equal(fs.existsSync(path.join(out, "proposed.txt")), false);
});

test("--headroom runs only the check and says whether a tuning run has room", () => {
	const cases = caseDir();
	const fake = fakeClaude();
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out, "--headroom", "--headroom-runs", "9"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "headroom");
	assert.deepEqual(report.headroom.pooled, { successes: 0, n: 9 });
	assert.equal(fake.calls().length, 9);
	assert.ok(fake.calls().every((c) => model(c) === "sonnet"));
});

test("--compare measures another wording in the last stage and says whether it beats the rewrite", () => {
	const cases = caseDir();
	const fake = fakeClaude();
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out, "--compare", "strong"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "improved");
	assert.deepEqual({ ...report.pooled.compare, pCompareBetter: undefined }, { name: "strong", successes: 6, n: 6, pCompareBetter: undefined });
	assert.equal(report.pooled.compare.pCompareBetter, 1, "6/6 against 6/6 is no sign the compared wording is better");
	assert.match(r.stdout, /one-sided p that strong is better: 1\.000/);
	assert.equal(run([...base(cases), "--compare", "nope"], { CLAUDE_BIN: fake.bin }).status, 2);
});

test("a required phrase must survive: a candidate that drops it is thrown away before any call is spent on it", () => {
	const cases = caseDir({ keep: ["say pass"] });
	const fake = fakeClaude({ candidates: ["BETTER: do it", "BETTER: do the thing and say pass"] });
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	assert.equal(readReport(out).best, "BETTER: do the thing and say pass");
	assert.ok(!fake.calls().some((c) => promptOf(c).endsWith("guidance: BETTER: do it")));
});

test("the budget is a hard stop: when it runs out the run reports itself unfinished and exits 1", () => {
	const cases = caseDir();
	const fake = fakeClaude({ replyCost: 0.4 });
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out, "--budget", "1"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 1, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "unfinished");
	assert.match(report.reason, /budget of \$1 would be passed/);
	assert.ok(report.spent <= 1.0001, `spent ${report.spent}`);
	assert.equal(fake.calls().length, 2, "a third $0.40 call could pass $1, so it is never made");
});

test("a call that fails is tried again, and the failed tries are counted", () => {
	const cases = caseDir();
	const fake = fakeClaude({ failFirst: 2 });
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "improved");
	assert.equal(report.calls, fake.calls().length);
});

test("when a call keeps failing the run stops unfinished, says what claude reported, and keeps what the last stage had counted", () => {
	const cases = caseDir();
	// headroom 6, screen 4 + 4, propose 1: the confirmation starts at call 16 and fails from call 20
	const fake = fakeClaude({ failAfter: 19 });
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 1, r.stderr + r.stdout);
	const report = readReport(out);
	assert.equal(report.verdict, "unfinished");
	assert.match(report.reason, /error_max_budget_usd/);
	assert.match(report.reason, /after 3 tries/);
	assert.ok(report.confirm, "the partial counts are kept");
	assert.ok(Object.values(report.confirm).some((t) => t.best.n > 0));
	assert.equal(fs.existsSync(path.join(out, "proposed.txt")), false);
});

test("unknown case, missing variant, and a case with too few scenarios are configuration errors (exit 2)", () => {
	const cases = caseDir();
	const fake = fakeClaude();
	for (const [args, message] of [
		[["--case", "nope", "--cases-dir", cases, "--budget", "1"], /no .*nope\.mjs/],
		[[...base(cases), "--variant", "missing"], /--variant: missing not in case toy/],
		[[...base(cases), "--variant", "control"], /--variant: control not in case toy/],
	]) {
		const r = run(args, { CLAUDE_BIN: fake.bin });
		assert.equal(r.status, 2, r.stdout + r.stderr);
		assert.match(r.stderr, message);
	}
	write(cases, "single.mjs", `export default { description: "d", better: "higher", variants: { control: null, current: "x" }, prompt: () => "p", score: () => 1 };\n`);
	const r = run(["--case", "single", "--cases-dir", cases, "--budget", "1"], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 2);
	assert.match(r.stderr, /at least three scenarios/);
	assert.equal(fake.calls().length, 0);
});

test("each call runs in a folder whose memory files are known, and the report says which (--work-dir, or one with none above it)", () => {
	const root = tempDir("stack-agent-work-");
	write(root, "CLAUDE.md", "# a playbook\n");
	const cases = caseDir();
	const fake = fakeClaude();
	const out = path.join(tempDir(), "out");
	const inner = path.join(root, "inner");
	const r = run([...base(cases), "--work-dir", inner, "--out", out], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	assert.ok(fake.calls().every((c) => c.cwd.startsWith(inner)), "every call ran under --work-dir");
	const report = readReport(out);
	assert.equal(report.meta.workDir, inner);
	assert.ok(report.meta.memoryFilesRead.includes(path.join(root, "CLAUDE.md")));
	assert.match(r.stdout, /NOTE: every session also reads \d+ memory file\(s\) of yours/);
	const fake2 = fakeClaude();
	const out2 = path.join(tempDir(), "out");
	assert.equal(run([...base(cases), "--out", out2], { CLAUDE_BIN: fake2.bin }).status, 0);
	const report2 = readReport(out2);
	for (const c of fake2.calls()) assert.deepEqual(memoryFilesAbove(c.cwd), report2.meta.memoryFilesRead);
});

// ---- the proposed patch -------------------------------------------------------------------

test("blockDiff writes one hunk with context, and git apply takes it", () => {
	const before = "one\ntwo\nthree\nold message\nfour\nfive\nsix\nseven\n";
	const after = "one\ntwo\nthree\nnew message\nand more\nfour\nfive\nsix\nseven\n";
	const patch = blockDiff("src/msg.js", before, after);
	assert.equal(patch, "--- a/src/msg.js\n+++ b/src/msg.js\n@@ -1,7 +1,8 @@\n one\n two\n three\n-old message\n+new message\n+and more\n four\n five\n six\n");
	assert.equal(blockDiff("x", "same\n", "same\n"), "");
	const dir = tempDir("stack-agent-tune-patch-");
	write(dir, "src/msg.js", before);
	write(dir, "p.patch", patch);
	const g = spawnSync("git", ["-c", "core.autocrlf=false", "apply", "p.patch"], { cwd: dir, encoding: "utf8" });
	if (g.error) return; // no git on this machine; the text above is the check
	assert.equal(g.status, 0, g.stderr);
	assert.equal(fs.readFileSync(path.join(dir, "src/msg.js"), "utf8"), after);
});

test("proposedPatch is against the source file when it holds the wording, and against a wording file otherwise", () => {
	const text = 'const a = 1;\nexport const msg = "do the thing";\nconst b = 2;\n';
	const inFile = proposedPatch({ caseName: "toy", variant: "current", original: "do the thing", best: "do it better", source: { file: "hooks\\msg.mjs", text } });
	assert.equal(inFile.against, "hooks\\msg.mjs");
	assert.match(inFile.patch, /^--- a\/hooks\/msg\.mjs\n/);
	assert.match(inFile.patch, /\n-export const msg = "do the thing";\n\+export const msg = "do it better";\n/);
	const loose = proposedPatch({ caseName: "toy", variant: "current", original: "a\nb", best: "a\nc", source: { file: "x.mjs", text: "nothing like it" } });
	assert.equal(loose.against, null);
	assert.match(loose.patch, /^--- a\/wording\/toy\/current\.txt\n/);
});

test("a case's source file gets a patch against it, and the file itself is left as it was", () => {
	const src = tempDir("stack-agent-tune-src-");
	const file = path.join(src, "msg.mjs");
	fs.writeFileSync(file, 'export const msg = "do the thing";\n');
	const cases = caseDir({ source: file });
	const fake = fakeClaude();
	const out = path.join(tempDir(), "out");
	const r = run([...base(cases), "--out", out], { CLAUDE_BIN: fake.bin });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	assert.match(fs.readFileSync(path.join(out, "proposed.patch"), "utf8"), /\n\+export const msg = "BETTER: do the thing and say pass";\n/);
	assert.equal(fs.readFileSync(file, "utf8"), 'export const msg = "do the thing";\n');
	assert.equal(readReport(out).patchAgainst, path.relative(repoRoot, file));
});

// ---- the shipped scenarios ----------------------------------------------------------------

test("every scenarios/<case>.mjs belongs to a case, makes it tunable, and its scorer passes its good example and fails its bad one", async () => {
	const files = fs.readdirSync(path.join(casesRoot, "scenarios")).filter((f) => f.endsWith(".mjs"));
	assert.ok(files.length >= 8, files.join(", "));
	for (const f of files) {
		const name = f.replace(/\.mjs$/, "");
		assert.ok(fs.existsSync(path.join(casesRoot, `${name}.mjs`)), `${f} has no case`);
		const c = checkCase(name, (await import(pathToFileURL(path.join(casesRoot, `${name}.mjs`)).href)).default);
		const extra = await loadExtraScenarios(casesRoot, name);
		const s = checkScenarios(name, c, extra);
		assert.equal(s.learn.length + 1, 3, name);
		const guidance = Object.entries(c.variants).find(([k, v]) => k !== "control" && v)[1];
		for (const sc of extra) {
			assert.ok(sc.examples?.pass && sc.examples?.fail, `${name}/${sc.name} has examples`);
			assert.equal(Boolean(sc.score(sc.examples.pass)), true, `${name}/${sc.name}: the good example passes`);
			assert.equal(Boolean(sc.score(sc.examples.fail)), false, `${name}/${sc.name}: the bad example fails`);
			assert.notEqual(sc.prompt(guidance), sc.prompt(null), `${name}/${sc.name}: the guidance reaches the prompt`);
			assert.notEqual(sc.prompt(guidance), c.prompt(guidance), `${name}/${sc.name}: a scenario of its own`);
		}
	}
});

test("scenarios that put their own file in the guidance's place replace every mention of it", async () => {
	const [request] = (await import("../scripts/micro/cases/scenarios/coverage-request.mjs")).default;
	const c = (await import("../scripts/micro/cases/coverage-request.mjs")).default;
	const p = request.prompt(c.variants.current);
	assert.doesNotMatch(p, /src\/modules\/items\/service\.js/);
	assert.match(p, /src\/modules\/orders\/service\.js/);
	const [, users] = (await import("../scripts/micro/cases/scenarios/guard-request.mjs")).default;
	const g = (await import("../scripts/micro/cases/guard-request.mjs")).default;
	const q = users.prompt(g.variants.current);
	assert.doesNotMatch(q, /items\/controller\.js/);
	assert.match(q, /src\/modules\/users\/controller\.js:9 \[no-sql-in-controller\]/);
});

test("import-request is tunable as shipped and keeps its known-bad wording for calibration", async () => {
	const c = checkCase("import-request", (await import("../scripts/micro/cases/import-request.mjs")).default);
	const s = checkScenarios(c.name, c, await loadExtraScenarios(casesRoot, c.name));
	assert.deepEqual(s.learn.map((x) => x.name), ["monthlyTotals", "slugify"]);
	assert.equal(s.holdout.name, "parseDuration");
	assert.equal(typeof c.variants["before-4af59f0"], "string");
	assert.ok(c.keep.every((k) => c.variants.current.includes(k)));
});

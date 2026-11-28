import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { main, parseFlowMap } from "../scripts/flow-map.mjs";
import { copySample, repoRoot, runNode, tempDir, write } from "./helpers.mjs";

const flowScript = path.join(repoRoot, "scripts", "flow-map.mjs");
const initScript = path.join(repoRoot, "scripts", "init.mjs");
const HEAD = "| Step | Where | State | Rule | Next | Check |\n| --- | --- | --- | --- | --- | --- |\n";

// a project with two source files and two verify checks, and the given map
function project(map, { mapPath = ".stack-agent/flow-map.md" } = {}) {
	const dir = tempDir("stack-agent-flow-");
	write(dir, "src/a.js", "export function start() {}\nexport function pay() {}\n");
	write(dir, "src/b.js", "export function ship() {}\n");
	write(dir, ".stack-agent/verify.json", JSON.stringify({ checks: [{ name: "start-it" }, { name: "pay-it" }] }));
	if (map !== null) write(dir, mapPath, map);
	return dir;
}
const run = (dir, ...args) => main(["--root", dir, ...args]);
const GOOD = `# Business flows\n\n## Order\nGoal: pay and ship.\n\n${HEAD}| Start | src/a.js#start | - -> open | total above 0 | Pay, Cancel | start-it |\n| Pay | src/a.js:2, src/b.js | open -> paid | once per order | Ship, Start (declined, retry) | pay-it |\n| Ship | src/b.js#ship | paid -> shipped | - | end | pay-it |\n| Cancel | src/a.js | open -> cancelled | - | end | start-it |\n`;

test("parseFlowMap reads flows, goals, commas, dashes, and parentheses in Next; text outside tables and fences is ignored", () => {
	const text = `intro | not a table\n\n## One\nGoal: do it.\nSome prose, with a comma.\n\n${HEAD}| A | \`x.js#a\`, y.js:3 | - | - | B (if x, then y), end | c1, - |\n| B | y.js | s1 -> s2 | rule | end | - |\n\nmore prose\n\n\`\`\`markdown\n## Fenced\n${HEAD}| Z | z.js | - | - | end | - |\n\`\`\`\n\n## Two\n\n${HEAD}| Q | q.js | - | - | end | - |\n`;
	const flows = parseFlowMap(text);
	assert.deepEqual(flows.map((f) => f.name), ["One", "Two"]);
	assert.equal(flows[0].goal, "do it.");
	assert.deepEqual(flows[0].steps[0].where, ["x.js#a", "y.js:3"]);
	assert.deepEqual(flows[0].steps[0].next, ["B", "end"]);
	assert.deepEqual(flows[0].steps[0].checks, ["c1"]);
	assert.deepEqual(flows[0].steps[1].checks, []);
	assert.equal(flows[0].steps[1].state, "s1 -> s2");
	assert.equal(flows[0].steps.length, 2);
});

test("a good map is ok, and the notes say what is unchecked or unreachable", () => {
	const r = run(project(GOOD));
	assert.equal(r.code, 0, r.text);
	assert.match(r.text, /flow-map: ok \(1 flow\(s\), 4 step\(s\), 4 covered by verify checks\)/);
	assert.doesNotMatch(r.text, /note:/);
});

test("a step with Check - is a note, and an unreferenced step other than the first is unreachable", () => {
	const map = `## F\n\n${HEAD}| First | src/a.js | - | - | Second | - |\n| Second | src/a.js | - | - | end | start-it |\n| Orphan | src/a.js | - | - | end | start-it |\n`;
	const r = run(project(map));
	assert.equal(r.code, 0, r.text);
	assert.match(r.text, /note: F \/ First: unchecked/);
	assert.doesNotMatch(r.text, /note: F \/ First: unreachable/);
	assert.match(r.text, /note: F \/ Orphan: unreachable/);
	assert.doesNotMatch(r.text, /note: F \/ Second: unreachable/);
});

test("--strict makes an unchecked step fail", () => {
	const map = `## F\n\n${HEAD}| First | src/a.js | - | - | end | - |\n`;
	const dir = project(map);
	assert.equal(run(dir).code, 0);
	const r = run(dir, "--strict");
	assert.equal(r.code, 1);
	assert.match(r.text, /F \/ First: no verify check covers this step/);
	assert.match(r.text, /flow-map: DRIFT \(1 problem\(s\)\)/);
});

test("places are checked the way the feature map checks them: file, line, anchor, outside the repo", () => {
	const map = `## F\n\n${HEAD}| S1 | src/nope.js | - | - | S2 | start-it |\n| S2 | src/a.js:99 | - | - | S3 | start-it |\n| S3 | src/a.js#gone | - | - | S4 | start-it |\n| S4 | ../outside.js | - | - | S5 | start-it |\n| S5 | - | - | - | end | start-it |\n| S6 | src/a.js#start, src/b.js:1 | - | - | end | start-it |\n`;
	const r = run(project(map));
	assert.equal(r.code, 1);
	assert.match(r.text, /F \/ S1: src\/nope\.js does not exist/);
	assert.match(r.text, /F \/ S2: src\/a\.js has no line 99/);
	assert.match(r.text, /F \/ S3: src\/a\.js no longer contains "gone"/);
	assert.match(r.text, /F \/ S4: \.\.\/outside\.js is outside the repository/);
	assert.match(r.text, /F \/ S5: no place in the Where column/);
	assert.doesNotMatch(r.text, /^F \/ S6:/m);
	assert.match(r.text, /DRIFT \(5 problem\(s\)\)/);
});

test("a check name that verify.json does not have fails", () => {
	const map = `## F\n\n${HEAD}| S | src/a.js | - | - | end | start-it, no-such-check |\n`;
	const r = run(project(map));
	assert.equal(r.code, 1);
	assert.match(r.text, /F \/ S: no verify check named no-such-check/);
	assert.doesNotMatch(r.text, /named start-it/);
});

test("a Next that names no step of the flow fails, a condition in parentheses is ignored, and end is always fine", () => {
	const map = `## F\n\n${HEAD}| A | src/a.js | - | - | B (when x), Nowhere (else, maybe) | start-it |\n| B | src/a.js | - | - | end | start-it |\n\n## G\n\n${HEAD}| B2 | src/a.js | - | - | A | start-it |\n`;
	const r = run(project(map));
	assert.equal(r.code, 1);
	assert.match(r.text, /F \/ A: Next names Nowhere, which is not a step of this flow/);
	assert.match(r.text, /G \/ B2: Next names A, which is not a step of this flow/);
	assert.doesNotMatch(r.text, /names B\b/);
	assert.match(r.text, /DRIFT \(2 problem\(s\)\)/);
});

test("a duplicate step name, wrong columns, and a flow with no steps each fail", () => {
	const map = `## Dup\n\n${HEAD}| A | src/a.js | - | - | A | start-it |\n| A | src/a.js | - | - | end | start-it |\n\n## Cols\n\n| Step | Where | Next |\n| --- | --- | --- |\n| A | src/a.js | end |\n\n## Empty\n\n${HEAD}\n## NoTable\nGoal: nothing here.\n`;
	const r = run(project(map));
	assert.equal(r.code, 1);
	assert.match(r.text, /Dup \/ A: step listed twice/);
	assert.match(r.text, /Cols: table has the wrong columns/);
	assert.match(r.text, /Empty: no steps/);
	assert.match(r.text, /NoTable: no table, so no steps/);
});

test("a row with the wrong number of cells fails", () => {
	const r = run(project(`## F\n\n${HEAD}| A | src/a.js | - | end |\n| B | src/a.js | - | - | end | - |\n`));
	assert.equal(r.code, 1);
	assert.match(r.text, /F \/ A: row does not have 6 cells/);
});

test("--json prints flows, steps, problems, and notes", () => {
	const map = `## F\nGoal: g.\n\n${HEAD}| A | src/a.js | s -> t | r | B (x), end | - |\n| B | src/nope.js | - | - | end | start-it |\n`;
	const r = run(project(map), "--json");
	assert.equal(r.code, 1);
	const data = JSON.parse(r.text);
	assert.equal(data.ok, false);
	assert.equal(data.flows[0].name, "F");
	assert.equal(data.flows[0].goal, "g.");
	assert.deepEqual(data.flows[0].steps[0].next, ["B", "end"]);
	assert.deepEqual(data.flows[0].steps[0].where, ["src/a.js"]);
	assert.deepEqual(data.problems, [{ flow: "F", step: "B", text: "src/nope.js does not exist" }]);
	assert.deepEqual(data.notes, [{ flow: "F", step: "A", text: "unchecked: no verify check covers this step" }]);
});

test("a missing map is exit 0 with a line saying so, unless --map named it", () => {
	const dir = project(null);
	const r = run(dir);
	assert.equal(r.code, 0);
	assert.match(r.text, /flow-map: no map at \.stack-agent\/flow-map\.md/);
	assert.equal(JSON.parse(run(dir, "--json").text).ok, true);
	assert.throws(() => run(dir, "--map", "docs/flows.md"), /flow map not found: docs\/flows\.md/);
	const other = project(GOOD, { mapPath: "docs/flows.md" });
	assert.equal(run(other, "--map", "docs/flows.md").code, 0);
});

test("a map with no flow, and an unknown option, are config errors", () => {
	assert.throws(() => run(project("# Business flows\n\njust prose\n")), /has no flow/);
	assert.throws(() => run(project(GOOD), "--bogus"), /unknown option/);
});

test("the command line exits 0, 1, and 2, and --help prints the usage", () => {
	const ok = project(GOOD);
	assert.equal(runNode(flowScript, ["--root", ok]).code, 0);
	const bad = project(`## F\n\n${HEAD}| A | src/nope.js | - | - | end | - |\n`);
	const r = runNode(flowScript, ["--root", bad]);
	assert.equal(r.code, 1);
	assert.match(r.stderr, /flow-map: DRIFT/);
	const cfg = runNode(flowScript, ["--root", ok, "--map", "missing.md"]);
	assert.equal(cfg.code, 2);
	assert.match(cfg.stderr, /flow-map: flow map not found: missing\.md\nusage: node flow-map\.mjs/);
	assert.match(main(["--help"]).text, /^usage: node flow-map\.mjs \[--root DIR\] \[--map FILE\] \[--strict\] \[--json\]/);
});

test("the template's example map parses, and its places point at files that do not exist here", () => {
	const text = fs.readFileSync(path.join(repoRoot, "templates/common/flow-map.md"), "utf8");
	assert.equal(parseFlowMap(text).length, 0, "the example is in a fence, so it is not read as a map");
	const fenced = /```markdown\n([\s\S]*?)```/.exec(text)[1];
	const flows = parseFlowMap(fenced);
	assert.equal(flows.length, 1);
	assert.equal(flows[0].steps.length, 5);
	assert.deepEqual(flows[0].steps[1].next, ["Ship", "Payment failed"]);
});

test("it runs against a sample project with a real flow", () => {
	const dir = copySample();
	const checks = JSON.parse(fs.readFileSync(path.join(dir, ".stack-agent/verify.json"), "utf8")).checks.map((c) => c.name);
	write(dir, ".stack-agent/flow-map.md", `## Items\n\n${HEAD}| Create | src/modules/items/service.js#createItem | - -> stored | name required | List | ${checks[0]} |\n| List | src/modules/items/service.js#getItems | stored | - | end | - |\n`);
	const r = run(dir);
	assert.equal(r.code, 0, r.text);
	assert.match(r.text, /flow-map: ok \(1 flow\(s\), 2 step\(s\), 1 covered by verify checks\)/);
});

test("init vendors flow-map.mjs and its imports so it runs from .stack-agent/bin", () => {
	const dir = tempDir("stack-agent-init-");
	assert.equal(runNode(initScript, [dir, "--preset", "generic"]).code, 0);
	const tool = path.join(dir, ".stack-agent/bin/flow-map.mjs");
	assert.ok(fs.existsSync(tool));
	assert.ok(fs.existsSync(path.join(dir, ".stack-agent/bin/feature-map.mjs")), "parsePlace comes from feature-map");
	write(dir, ".stack-agent/flow-map.md", `## F\n\n${HEAD}| A | .stack-agent/verify.json | - | - | end | - |\n`);
	const r = runNode(tool, ["--root", dir]);
	assert.equal(r.code, 0, r.stderr);
	assert.match(r.stdout, /flow-map: ok/);
});

test("the CI template checks the flow map only when the project has one, and a subfolder workflow follows it", () => {
	const text = fs.readFileSync(path.join(repoRoot, "templates/ci/stack-agent.yml"), "utf8");
	assert.match(text, /if: hashFiles\('\.stack-agent\/flow-map\.md'\) != ''\n\s+run: node \.stack-agent\/bin\/flow-map\.mjs/);
});

test("a monorepo subfolder workflow looks for the flow map inside the subfolder", async () => {
	const { subfolderWorkflow } = await import("../scripts/init.mjs");
	const text = fs.readFileSync(path.join(repoRoot, "templates/ci/stack-agent.yml"), "utf8");
	const out = subfolderWorkflow(text, "services/api", "stack-agent-api.yml");
	assert.match(out, /hashFiles\('services\/api\/\.stack-agent\/flow-map\.md'\) != ''/);
	assert.doesNotMatch(out, /hashFiles\('\.stack-agent\/flow-map\.md'\)/);
});

test("Next matches a step name as written, then drops one trailing balanced condition; Where keeps a comma inside parentheses", () => {
	const text = `## F\n\n${HEAD}| Start | a.js | s | r | Refund (partial), Pay (if total > (limit)), Done | - |\n| Refund (partial) | src/z.js#a(x, y), b.js | s | r | end | - |\n| Pay | - | s | r | end | - |\n| Done | - | s | r | end | - |\n`;
	const [f] = parseFlowMap(text);
	assert.deepEqual(f.steps[0].next, ["Refund (partial)", "Pay", "Done"]);
	assert.deepEqual(f.steps[1].where, ["src/z.js#a(x, y)", "b.js"]);
});

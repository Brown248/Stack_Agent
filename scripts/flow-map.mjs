#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { diffFeatureMap, parsePlace, splitOutside } from "./feature-map.mjs";
import { projectLang, say } from "./lib/cli-text.mjs";
import { ConfigError, parseArgs, readJson } from "./lib/files.mjs";

const USAGE = `usage: node flow-map.mjs [--root DIR] [--map FILE] [--strict] [--json]
  default   check the business flow map against the code and the verify checks
  --strict  a step with no verify check (Check is -) fails too, instead of being a note
  --map     the map file, relative to --root (default .stack-agent/flow-map.md)
  --json    print the flows, steps, problems, and notes as JSON
exit codes: 0 in sync (or no map file), 1 problems, 2 config error`;

export const DEFAULT_MAP = ".stack-agent/flow-map.md";
export const COLUMNS = ["Step", "Where", "State", "Rule", "Next", "Check"];

// Backticks around a whole cell are formatting; a backtick that opens or closes only part of the text is content.
const unquote = (s) => s.trim().replace(/^`([^`]*)`$/, "$1");

// One table row to cells. A pipe written \| stays in the text; the leading and trailing pipes are not cells.
function cells(line) {
	const t = line.trim();
	const out = [];
	let cur = "";
	for (let i = 0; i < t.length; i++) {
		if (t[i] === "\\" && t[i + 1] === "|") {
			cur += "|";
			i++;
		} else if (t[i] === "|") {
			out.push(cur);
			cur = "";
		} else cur += t[i];
	}
	out.push(cur);
	if (t.startsWith("|")) out.shift();
	if (t.endsWith("|") && !t.endsWith("\\|")) out.pop();
	return out.map(unquote);
}

const list = (cell) => splitOutside(cell).map(unquote).filter((s) => s && s !== "-");

// Next: names separated by commas; a comma inside parentheses does not split. A name is matched to a step name as
// written first (a step may be called `Refund (partial)`); otherwise one trailing balanced (...) group, the condition,
// is dropped. `names` are the step names of the flow; without them every entry loses its condition.
function dropCondition(entry) {
	const e = entry.trim();
	if (!e.endsWith(")")) return e;
	let depth = 0;
	for (let i = e.length - 1; i >= 0; i--) {
		if (e[i] === ")") depth++;
		else if (e[i] === "(" && --depth === 0) return e.slice(0, i).trim();
	}
	return e;
}

function nextNames(cell, names = []) {
	const parts = splitOutside(cell);
	const known = new Set(names.map((n) => n.replace(/\s+/g, " ").trim()));
	return parts
		.map((p) => {
			const whole = unquote(p).replace(/\s+/g, " ").trim();
			return known.has(whole) ? whole : unquote(dropCondition(unquote(p))).replace(/\s+/g, " ").trim();
		})
		.filter(Boolean);
}

// The flows of a map text: each `## ` heading, its optional Goal: line, and the first table under it. Lines inside a
// code fence are skipped, so an example in a template or a doc is never read as the real map. Text outside tables is ignored.
export function parseFlowMap(text) {
	const flows = [];
	let flow = null;
	let fence = null;
	let table = null; // null: not in a table; "steps": reading rows; "skip": a table we ignore
	for (const line of text.split(/\r?\n/)) {
		const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
		if (f) {
			if (!fence) fence = f[1][0];
			else if (f[1][0] === fence) fence = null;
			table = null;
			continue;
		}
		if (fence) continue;
		if (!line.trim().startsWith("|")) {
			table = null;
			const h = /^\s{0,3}##\s+(.*?)\s*#*\s*$/.exec(line);
			if (h && !/^\s{0,3}###/.test(line)) {
				flow = { name: h[1].replace(/`/g, "").trim(), goal: "", columns: null, steps: [], badRows: [], extraTables: 0 };
				flows.push(flow);
				continue;
			}
			const g = /^\s*Goal:\s*(.*?)\s*$/i.exec(line);
			if (g && flow && !flow.goal) flow.goal = g[1];
			continue;
		}
		if (!flow) continue;
		const c = cells(line);
		if (table === null) {
			if (flow.columns) {
				flow.extraTables++;
				table = "skip";
			} else {
				flow.columns = c;
				table = "steps";
			}
			continue;
		}
		if (table === "skip" || /^:?-+:?$/.test(c[0])) continue;
		if (c.length !== COLUMNS.length) {
			flow.badRows.push(c[0] || "(no name)");
			continue;
		}
		flow.steps.push({ step: c[0], where: list(c[1]), state: c[2], rule: c[3], next: nextNames(c[4]), nextRaw: c[4], checks: list(c[5]) });
	}
	// a Next entry is matched to a step name as written before its condition is dropped, so the names must be known
	for (const f of flows) {
		const names = f.steps.map((x) => x.step);
		for (const x of f.steps) x.next = nextNames(x.nextRaw, names);
	}
	return flows;
}

export function diffFlowMap({ root, flows, checkNames, strict = false }) {
	const problems = [];
	const notes = [];
	const add = (flow, step, text) => problems.push({ flow, step, text });
	const note = (flow, step, text) => notes.push({ flow, step, text });
	const flowNames = new Set();
	let steps = 0;
	let checked = 0;
	for (const flow of flows) {
		if (flowNames.has(flow.name)) add(flow.name, null, "flow listed twice");
		flowNames.add(flow.name);
		if (!flow.columns) {
			add(flow.name, null, "no table, so no steps");
			continue;
		}
		if (flow.columns.length !== COLUMNS.length || COLUMNS.some((c, i) => flow.columns[i].toLowerCase() !== c.toLowerCase())) {
			add(flow.name, null, `table has the wrong columns (expected ${COLUMNS.join(" | ")})`);
			continue;
		}
		if (flow.extraTables) add(flow.name, null, "more than one table; a flow has exactly one");
		for (const row of flow.badRows) add(flow.name, row, `row does not have ${COLUMNS.length} cells`);
		if (!flow.steps.length) {
			add(flow.name, null, "no steps");
			continue;
		}
		const names = new Set();
		const targeted = new Set();
		for (const s of flow.steps) {
			if (names.has(s.step)) add(flow.name, s.step, "step listed twice");
			names.add(s.step);
		}
		for (const s of flow.steps) {
			steps++;
			const label = s.step || "(no name)";
			if (!s.step) add(flow.name, label, "step has no name");
			// the place checks are feature-map's: one row per step, its messages carry the step name as a prefix
			const prefix = `${label}: `;
			const where = diffFeatureMap({ root, rows: [{ feature: label, where: s.where, checks: [], raw: [] }], checkNames: [] });
			for (const p of where.problems) add(flow.name, label, p.startsWith(prefix) ? p.slice(prefix.length) : p);
			for (const check of s.checks) if (!checkNames.includes(check)) add(flow.name, label, `no verify check named ${check}`);
			if (!s.next.length) add(flow.name, label, "Next is empty; name the next steps, or write end");
			for (const n of s.next) {
				if (n.toLowerCase() === "end") continue;
				if (names.has(n)) targeted.add(n);
				else add(flow.name, label, `Next names ${n}, which is not a step of this flow`);
			}
			if (s.checks.length) checked++;
			else if (strict) add(flow.name, label, "no verify check covers this step (--strict)");
			else note(flow.name, label, "unchecked: no verify check covers this step");
		}
		flow.steps.forEach((s, i) => {
			if (i > 0 && !targeted.has(s.step)) note(flow.name, s.step || "(no name)", "unreachable: no other step's Next points to it");
		});
	}
	return { problems, notes, steps, checked };
}

const line = (x) => `${x.flow}${x.step ? ` / ${x.step}` : ""}: ${x.text}`;

function checksOf(root) {
	const file = path.join(root, ".stack-agent/verify.json");
	return fs.existsSync(file) ? (readJson(file, "verify config").checks ?? []).filter((c) => typeof c?.name === "string").map((c) => c.name) : [];
}

export function main(argv, opts = {}) {
	const args = parseArgs(argv, { flags: ["json", "strict", "help"], options: ["root", "map"] });
	if (args.help) return { code: 0, text: USAGE };
	const root = path.resolve(args.root ?? process.cwd());
	const mapRel = args.map ?? DEFAULT_MAP;
	const mapFile = path.resolve(root, mapRel);
	const lang = opts.lang ?? projectLang(root);
	if (!fs.existsSync(mapFile)) {
		if (args.map !== undefined) throw new ConfigError(`flow map not found: ${mapRel}`);
		const text = say(lang, "flow.none", { map: mapRel });
		return { code: 0, text: args.json ? JSON.stringify({ ok: true, map: null, flows: [], problems: [], notes: [] }, null, 2) : text };
	}
	const flows = parseFlowMap(fs.readFileSync(mapFile, "utf8"));
	if (!flows.length) throw new ConfigError(`${mapRel} has no flow (a "## " heading with a table under it)`);
	const { problems, notes, steps, checked } = diffFlowMap({ root, flows, checkNames: checksOf(root), strict: Boolean(args.strict) });
	const code = problems.length ? 1 : 0;
	if (args.json) {
		const shown = flows.map((f) => ({ name: f.name, goal: f.goal, steps: f.steps.map(({ step, where, state, rule, next, checks }) => ({ step, where, state, rule, next, checks })) }));
		return { code, text: JSON.stringify({ ok: code === 0, flows: shown, problems, notes }, null, 2) };
	}
	const out = [...problems.map(line), ...notes.map((n) => say(lang, "label.note", { text: line(n) }))];
	out.push(problems.length ? say(lang, "flow.drift", { n: problems.length }) : say(lang, "flow.ok", { flows: flows.length, steps, checked }));
	return { code, text: out.join("\n") };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		const { code, text } = main(process.argv.slice(2));
		(code === 0 ? console.log : console.error)(text);
		process.exitCode = code;
	} catch (err) {
		if (!(err instanceof ConfigError)) throw err;
		console.error(`flow-map: ${err.message}\n${USAGE}`);
		process.exitCode = 2;
	}
}

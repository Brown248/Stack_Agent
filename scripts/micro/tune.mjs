#!/usr/bin/env node
// Looks for a better wording of one piece of guidance (a hook message, a skill paragraph), and proposes it; it never
// edits a file. First a headroom check: the current wording on the model people use, and if it already passes about
// 9 times in 10 there is nothing to gain and the run stops. Then two stages. Screen: a strong model proposes rewrites
// from the replies that failed, a cheap model tries each on the case's learning scenarios, and the wordings are kept
// as a Pareto front, so a rewrite cannot win on one scenario by losing another. Confirm: only the top rewrite, many
// runs per arm against the current wording and no guidance, on the model people use, over every scenario including
// the one held back, decided by a one-sided Fisher exact test. Method after GEPA (reflective prompt evolution from
// failure text, Pareto selection, arXiv 2507.19457) and MIPROv2 (cheap trials, then the top candidate re-scored on the
// full set), with OPRO's idea of a model as the optimizer; both GEPA and MIPROv2 found training scores well above
// held-out ones, which is why a scenario is held back and never shown to the proposer. The scorer is a script the case
// ships, never a model. With small samples a real gain is hard to see, so "no better wording found" is the usual
// honest answer. Every call to claude goes through callClaude(), so a test can put a fake claude in its place.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { claudeEnv, claudeVersion, harnessVersion, repoRoot, resolveClaude, spawnClaude } from "../ab/lib.mjs";
import { ConfigError, parseArgs } from "../lib/files.mjs";
import { dominates, paretoFront, topCandidate } from "./lib/pareto.mjs";
import { proposedPatch } from "./lib/patch.mjs";
import { fisherOneSided, mean, pool, rate } from "./lib/stats.mjs";
import { memoryNote, pickWorkBase } from "./work-dir.mjs";
import { CASES_DIR, CONTROL, checkCase, microArgs, toScore } from "./run.mjs";

export { fisherOneSided } from "./lib/stats.mjs";

const USAGE = `usage: node scripts/micro/tune.mjs --case NAME --budget USD [options]
  --case NAME           a case in scripts/micro/cases/ with at least three scenarios, its own or in
                        scripts/micro/cases/scenarios/NAME.mjs (required)
  --budget USD          the most to spend in all; the run stops before a call that could pass it (required)
  --variant NAME        the wording to improve (default: current)
  --compare NAME        also measure this variant in the last stage (for example the hand-tuned current wording)
  --rounds N            propose-and-screen rounds (default 2)
  --candidates N        rewrites asked for in each round (default 4)
  --screen-runs N       calls per wording and learning scenario in the cheap stage (default 3)
  --confirm-runs N      calls per arm in the last stage, spread over every scenario, 4 to 300 (default 30)
  --headroom            run only the headroom check and stop
  --skip-headroom       do not run the headroom check
  --headroom-runs N     calls of the current wording in the headroom check, spread over every scenario (default: --confirm-runs)
  --headroom-at RATE    stop when the current wording passes at least this share in the check (default 0.9)
  --propose-model M     writes the rewrites (default opus)
  --screen-model M      the cheap stage (default haiku)
  --confirm-model M     the headroom check and the last stage; use the model people run (default sonnet)
  --call-budget USD     --max-budget-usd for each call (default 0.3)
  --cases-dir DIR       read the case from this folder (default scripts/micro/cases)
  --out DIR             results folder (default: a new folder in the system temp folder)
  --work-dir DIR        where each call's empty folder is made. Default: the first of the system temp folder, C:/Users/Public,
                        C:/ProgramData, /tmp with no CLAUDE.md above it (claude reads those whatever --setting-sources says)
  --dry-run             print the plan and what it can cost; never calls claude
  --json                print the report as JSON
writes report.json, and proposed.txt and proposed.patch when a wording is proposed, all in --out. Nothing else is written.
exit codes: 0 finished (whatever the verdict), 1 ran out of budget or a call failed, 2 usage error`;

// What one short call cost when measured (2026-11, claude -p with no tools): haiku and sonnet from the micro runs,
// opus a guess for the proposer's longer prompt. Used for the estimate printed first; the hard stop uses real costs.
export const PRICE = { haiku: 0.0007, sonnet: 0.016, opus: 0.05 };
export const priceOf = (model) => PRICE[Object.keys(PRICE).find((k) => String(model).toLowerCase().includes(k))] ?? null;

const int = (value, name, min, max, fallback) => {
	if (value === undefined) return fallback;
	const n = Number(value);
	if (!Number.isInteger(n) || n < min || n > max) throw new ConfigError(`${name} must be a whole number from ${min} to ${max}`);
	return n;
};

export function parseOptions(argv) {
	const args = parseArgs(argv, {
		flags: ["dry-run", "json", "help", "headroom", "skip-headroom"],
		options: ["case", "cases-dir", "variant", "compare", "budget", "call-budget", "rounds", "candidates", "screen-runs", "confirm-runs", "headroom-runs", "headroom-at", "propose-model", "screen-model", "confirm-model", "work-dir", "out"],
	});
	if (args.help) return { help: true };
	if (!args.case) throw new ConfigError("--case is required");
	const budget = Number(args.budget);
	if (!(budget > 0)) throw new ConfigError("--budget must be a positive number of dollars");
	const callBudget = args["call-budget"] === undefined ? 0.3 : Number(args["call-budget"]);
	if (!(callBudget > 0)) throw new ConfigError("--call-budget must be a positive number of dollars");
	if (args.headroom && args["skip-headroom"]) throw new ConfigError("--headroom and --skip-headroom cannot go together");
	const confirmRuns = int(args["confirm-runs"], "--confirm-runs", 4, 300, 30);
	const headroomAt = args["headroom-at"] === undefined ? 0.9 : Number(args["headroom-at"]);
	if (!(headroomAt > 0 && headroomAt <= 1)) throw new ConfigError("--headroom-at must be a share above 0 and at most 1");
	return {
		caseName: args.case,
		casesDir: path.resolve(args["cases-dir"] ?? CASES_DIR),
		variant: args.variant ?? "current",
		compare: args.compare ?? null,
		budget,
		callBudget,
		rounds: int(args.rounds, "--rounds", 1, 10, 2),
		candidates: int(args.candidates, "--candidates", 2, 10, 4),
		screenRuns: int(args["screen-runs"], "--screen-runs", 1, 20, 3),
		confirmRuns,
		headroom: args.headroom ? "only" : args["skip-headroom"] ? "skip" : "first",
		headroomRuns: int(args["headroom-runs"], "--headroom-runs", 1, 300, confirmRuns),
		headroomAt,
		proposeModel: args["propose-model"] ?? "opus",
		screenModel: args["screen-model"] ?? "haiku",
		confirmModel: args["confirm-model"] ?? "sonnet",
		workDir: args["work-dir"] ?? null,
		out: path.resolve(args.out ?? path.join(os.tmpdir(), `stack-agent-tune-${args.case}-${Date.now()}`)),
		dryRun: Boolean(args["dry-run"]),
		json: Boolean(args.json),
	};
}

// The scenarios: the case's own `scenarios`, or its one prompt and score (named "main") followed by the ones in
// scenarios/<case>.mjs. Every one but the last is learned from; the last is held back, never shown to the proposer,
// and looked at only in the last stage. Two to learn from, so one scenario cannot decide the screen.
export function checkScenarios(name, mod, extra = null) {
	const list = Array.isArray(mod?.scenarios) ? mod.scenarios : Array.isArray(extra) ? [{ name: "main", prompt: mod.prompt, score: mod.score }, ...extra] : null;
	if (!list || list.length < 3)
		throw new ConfigError(
			`case ${name}: tuning needs at least three scenarios, two to learn from and one held back (scenarios: [{ name, prompt(guidance), score(text) }, ...] in the case, or more in scripts/micro/cases/scenarios/${name}.mjs), so one scenario cannot decide`,
		);
	const names = new Set();
	for (const s of list) {
		if (typeof s?.name !== "string" || typeof s.prompt !== "function" || typeof s.score !== "function") throw new ConfigError(`case ${name}: every scenario needs a name, prompt(guidance), and score(text)`);
		if (names.has(s.name)) throw new ConfigError(`case ${name}: two scenarios are named ${s.name}`);
		names.add(s.name);
	}
	return { learn: list.slice(0, -1), holdout: list.at(-1) };
}

// not worse on any learning scenario, and better on at least one (kept under its old name)
export const pareto = (candidate, current, eps) => dominates(candidate, current, eps);

// the proposer's reply: {"candidates": [...]}, bare or in a code fence; only new, non-empty wordings that keep every required phrase
export function parseCandidates(text, { keep = [], current, seen = [] }) {
	const raw = String(text ?? "");
	let parsed = null;
	for (const attempt of [raw.trim(), /```(?:json)?\s*([\s\S]*?)```/.exec(raw)?.[1], /\{[\s\S]*\}/.exec(raw)?.[0]]) {
		if (!attempt) continue;
		try {
			parsed = JSON.parse(attempt);
			break;
		} catch {}
	}
	const list = Array.isArray(parsed?.candidates) ? parsed.candidates : [];
	const out = [];
	for (const item of list) {
		if (typeof item !== "string") continue;
		const text = item.trim();
		if (!text || text === String(current).trim() || out.includes(text) || seen.includes(text) || !keep.every((k) => text.includes(k))) continue;
		out.push(text);
	}
	return out;
}

// Only learning-scenario failures ever reach this prompt; the held-back scenario's name and replies do not.
export function proposerPrompt({ c, current, failures, count, keep }) {
	return [
		"[stack-agent tune: propose]",
		"You improve a short piece of guidance that Stack Agent shows a coding agent at the moment it matters (a hook message or a paragraph of a skill). A script scores what the agent does after reading it; you cannot see the script.",
		`What the guidance is for: ${c.description}`,
		`The current wording:\n<<<\n${current}\n>>>`,
		failures.length
			? `Replies from an agent given this wording that the script scored as failures:\n${failures.map((f, i) => `--- failure ${i + 1} (scenario ${f.scenario}) ---\n${f.text.slice(0, 1200)}`).join("\n")}`
			: "No failing replies were kept; improve the wording on what you can see in it.",
		keep.length ? `Every wording must contain these exact phrases, unchanged: ${keep.map((k) => JSON.stringify(k)).join(", ")}.` : null,
		`Write ${count} different rewrites. Say what to do rather than what not to do, keep commands, flags, and file names exactly as they are, and keep each rewrite under one and a half times the length of the current wording. Do not mention the failures or this task inside a rewrite.`,
		'Reply with only JSON: {"candidates": ["rewrite 1", "rewrite 2", ...]}',
	]
		.filter(Boolean)
		.join("\n\n");
}

class BudgetExceeded extends Error {}
class CallFailed extends Error {}

export function newLedger(budget, callBudget, base = os.tmpdir()) {
	const ledger = { budget, callBudget, spent: 0, calls: 0, biggest: {}, byModel: {}, base };
	// Before a call: stop if it could take the total past the budget, judging by the most expensive call to that model so
	// far, or by the cap of one call when there has been none.
	ledger.check = (model) => {
		const expected = ledger.biggest[model] || Math.min(callBudget, budget);
		if (ledger.spent + expected > budget + 1e-12) throw new BudgetExceeded(`the budget of $${budget} would be passed (spent $${ledger.spent.toFixed(4)} in ${ledger.calls} calls)`);
	};
	ledger.add = (model, cost) => {
		ledger.calls++;
		const m = (ledger.byModel[model] ??= { calls: 0, spent: 0 });
		m.calls++;
		if (typeof cost === "number") {
			ledger.spent += cost;
			m.spent += cost;
			ledger.biggest[model] = Math.max(ledger.biggest[model] ?? 0, cost);
		}
	};
	return ledger;
}

// The one place claude is called. A call that fails is tried again up to TRIES times in all (a run of hundreds of
// calls should not be lost to one that did not answer: the first live run stopped at call 85 of about 240 on
// "error_max_budget_usd" for a call that normally costs two cents). Every try is paid for and counted, and the last
// error says what claude reported. Each call runs in a new empty folder under the work base, removed after.
const TRIES = 3;
export function callClaude({ claude, env, ledger, prompt, model }) {
	let failure = "";
	for (let attempt = 1; attempt <= TRIES; attempt++) {
		ledger.check(model);
		const cwd = fs.mkdtempSync(path.join(ledger.base, "stack-agent-tune-call-"));
		try {
			const cap = Math.min(ledger.callBudget, Math.max(ledger.budget - ledger.spent, 0.001));
			const r = spawnClaude(claude, microArgs({ prompt, model, budget: cap }), cwd, env);
			if (r.error) {
				failure = r.error.message;
				continue;
			}
			let out;
			try {
				out = JSON.parse(r.stdout);
			} catch {
				failure = `claude exited ${r.status} without JSON: ${(r.stderr || r.stdout).trim().slice(0, 300)}`;
				continue;
			}
			ledger.add(model, typeof out.total_cost_usd === "number" ? out.total_cost_usd : null);
			if (out.is_error || typeof out.result !== "string") {
				const cost = typeof out.total_cost_usd === "number" ? ` (cost $${out.total_cost_usd}, cap $${cap.toFixed(3)}, ${model})` : "";
				failure = `claude reported an error: ${String(out.result ?? out.subtype ?? "no result").slice(0, 300)}${out.subtype ? ` [${out.subtype}]` : ""}${cost}`;
				continue;
			}
			return out.result;
		} finally {
			fs.rmSync(cwd, { recursive: true, force: true });
		}
	}
	throw new CallFailed(`${failure}, after ${TRIES} tries`);
}

const passed = (scenario, text) => toScore(scenario.score(text)) >= 0.5;
const perScenario = (runs, scenarios) => Math.ceil(runs / scenarios);

// the calls each stage can make, at most, and what they are expected to cost at the measured prices
export function plan(o, scenarios, { hasCompare = false } = {}) {
	const all = scenarios.learn.length + 1;
	const headroom = o.headroom === "skip" ? 0 : perScenario(o.headroomRuns, all) * all;
	const stages = [{ stage: "headroom", model: o.confirmModel, calls: headroom }];
	if (o.headroom !== "only") {
		const reuse = o.headroom === "first" && perScenario(o.headroomRuns, all) === perScenario(o.confirmRuns, all);
		const arms = 2 + (reuse ? 0 : 1) + (hasCompare ? 1 : 0);
		stages.push(
			{ stage: "propose", model: o.proposeModel, calls: o.rounds },
			{ stage: "screen", model: o.screenModel, calls: (1 + o.candidates * o.rounds) * scenarios.learn.length * o.screenRuns },
			{ stage: "confirm", model: o.confirmModel, calls: arms * perScenario(o.confirmRuns, all) * all },
		);
	}
	for (const s of stages) {
		s.price = priceOf(s.model);
		s.expected = s.price === null ? null : s.calls * s.price;
	}
	const known = stages.every((s) => s.expected !== null);
	return { stages, calls: stages.reduce((a, s) => a + s.calls, 0), expected: known ? stages.reduce((a, s) => a + s.expected, 0) : null };
}

export function planText(o, c, scenarios, p) {
	const lines = [
		`budget: $${o.budget} hard cap for the whole run; each call capped at $${o.callBudget}`,
		`cost per call (measured): ${Object.entries(PRICE)
			.map(([m, usd]) => `${m} about $${usd}`)
			.join(", ")} (opus is an estimate)`,
		`case ${c.name}: tune ${o.variant}. learn on ${scenarios.learn.map((s) => s.name).join(", ")}; hold out ${scenarios.holdout.name} (never shown to the proposer)`,
	];
	for (const s of p.stages) if (s.calls) lines.push(`  ${s.stage.padEnd(8)} up to ${String(s.calls).padStart(4)} calls on ${s.model}${s.expected === null ? "" : `, about $${s.expected.toFixed(2)}`}`);
	lines.push(`  ${p.calls} calls${p.expected === null ? "" : `, about $${p.expected.toFixed(2)} expected`}; stops before a call that could pass $${o.budget}`);
	if (p.expected !== null && p.expected > o.budget) lines.push(`  NOTE: the expected cost is over the budget, so the run will likely stop unfinished; lower --confirm-runs or --rounds, or raise --budget`);
	return lines.join("\n");
}

// runs `text` n times on each scenario and model, counting passes; failures are kept only when asked
function measure({ ask, scenarios, text, model, n, tally, keepFailures }) {
	const bad = [];
	for (let i = 0; i < n; i++)
		for (const s of scenarios) {
			const reply = ask({ prompt: s.prompt(text), model });
			const ok = passed(s, reply);
			tally[s.name].n++;
			if (ok) tally[s.name].successes++;
			else if (keepFailures) bad.push({ scenario: s.name, text: reply });
		}
	return bad;
}
const emptyTally = (scenarios) => Object.fromEntries(scenarios.map((s) => [s.name, { successes: 0, n: 0 }]));
const meansOf = (tally) => Object.fromEntries(Object.entries(tally).map(([k, t]) => [k, rate(t)]));

export async function tune(o, c, scenarios, { claude, env, log }) {
	const ledger = newLedger(o.budget, o.callBudget, o.workBase);
	const ask = (x) => callClaude({ claude, env, ledger, ...x });
	const original = String(c.variants[o.variant]).trim();
	const compare = o.compare ? String(c.variants[o.compare]).trim() : null;
	const keep = Array.isArray(c.keep) ? c.keep : [];
	const all = [...scenarios.learn, scenarios.holdout];
	const learnNames = scenarios.learn.map((s) => s.name);
	const report = { case: c.name, variant: o.variant, original, best: original, verdict: "unfinished", reason: "", learn: learnNames, holdout: scenarios.holdout.name, headroom: null, rounds: [], front: [], confirm: null, spent: 0, calls: 0 };
	const finish = (verdict, reason) =>
		Object.assign(report, {
			verdict,
			reason,
			spent: Number(ledger.spent.toFixed(6)),
			calls: ledger.calls,
			byModel: Object.fromEntries(Object.entries(ledger.byModel).map(([m, v]) => [m, { calls: v.calls, spent: Number(v.spent.toFixed(6)), perCall: v.calls ? Number((v.spent / v.calls).toFixed(6)) : 0 }])),
		});
	try {
		// headroom: the current wording on the model people use; nothing to gain when it already passes
		let headroomTally = null;
		if (o.headroom !== "skip") {
			headroomTally = emptyTally(all);
			report.headroom = { model: o.confirmModel, tally: headroomTally };
			measure({ ask, scenarios: all, text: original, model: o.confirmModel, n: perScenario(o.headroomRuns, all.length), tally: headroomTally, keepFailures: false });
			const pooled = pool(Object.values(headroomTally));
			Object.assign(report.headroom, { pooled, rate: rate(pooled), at: o.headroomAt });
			log(`headroom: ${o.variant} passes ${pooled.successes}/${pooled.n} on ${o.confirmModel}`);
			if (rate(pooled) >= o.headroomAt) return finish("no headroom", `the current wording already passes ${pooled.successes}/${pooled.n} on ${o.confirmModel} (at least ${o.headroomAt}), so there is little to gain; nothing more was run`);
			if (o.headroom === "only") return finish("headroom", `the current wording passes ${pooled.successes}/${pooled.n} on ${o.confirmModel}, under ${o.headroomAt}; a tuning run has room to find a better one`);
		}

		// screen: propose from learning failures, try on the cheap model, keep the Pareto front
		const pooledItems = [];
		const screen = (text) => {
			const tally = emptyTally(scenarios.learn);
			const bad = measure({ ask, scenarios: scenarios.learn, text, model: o.screenModel, n: o.screenRuns, tally, keepFailures: true });
			return { text, means: meansOf(tally), failures: bad };
		};
		const start = screen(original);
		pooledItems.push(start);
		let top = start;
		for (let round = 1; round <= o.rounds; round++) {
			const prompt = proposerPrompt({ c, current: top.text, failures: top.failures.slice(0, 3), count: o.candidates, keep });
			const proposed = ask({ prompt, model: o.proposeModel });
			const candidates = parseCandidates(proposed, { keep, current: top.text, seen: pooledItems.map((x) => x.text) }).slice(0, o.candidates);
			const row = { round, parent: top.text, parentMeans: top.means, candidates: [] };
			report.rounds.push(row);
			log(`round ${round}: ${candidates.length} candidates`);
			for (const text of candidates) {
				const item = screen(text);
				pooledItems.push(item);
				const wins = dominates(item.means, start.means);
				row.candidates.push({ text, means: item.means, beatsOriginal: wins });
				log(`  ${wins ? "+" : "-"} ${learnNames.map((n) => `${n} ${item.means[n].toFixed(2)}`).join(" ")}  ${text.slice(0, 70).replace(/\s+/g, " ")}`);
			}
			const next = topCandidate(pooledItems, start);
			report.front = paretoFront(pooledItems).map((x) => ({ text: x.text, means: x.means, original: x === start }));
			if (!next || next === top) break;
			top = next;
		}
		report.best = top.text;
		if (top === start) return finish("no better wording found", `no rewrite was on the Pareto front and better than the original on ${learnNames.join(", ")}, so nothing was run on ${o.confirmModel}`);

		// confirm: the top rewrite, the original, and no guidance (and --compare) on every scenario, on the model people use
		const n = perScenario(o.confirmRuns, all.length);
		const arms = { best: top.text, control: null, ...(compare !== null ? { compare } : {}) };
		const reuse = headroomTally && Object.values(headroomTally).every((t) => t.n === n);
		const tally = Object.fromEntries(all.map((s) => [s.name, Object.fromEntries(["original", ...Object.keys(arms)].map((a) => [a, reuse ? { ...(a === "original" ? headroomTally[s.name] : { successes: 0, n: 0 }) } : { successes: 0, n: 0 }]))]));
		if (!reuse) arms.original = original;
		report.confirm = tally;
		report.confirmReusedHeadroom = Boolean(reuse);
		for (let i = 0; i < n; i++)
			for (const s of all)
				for (const [arm, text] of Object.entries(arms)) {
					const ok = passed(s, ask({ prompt: s.prompt(text), model: o.confirmModel }));
					tally[s.name][arm].n++;
					if (ok) tally[s.name][arm].successes++;
				}
		for (const s of all) tally[s.name].p = fisherOneSided(tally[s.name].best.successes, tally[s.name].best.n, tally[s.name].original.successes, tally[s.name].original.n);
		const b = pool(all.map((s) => tally[s.name].best));
		const orig = pool(all.map((s) => tally[s.name].original));
		report.pooled = { best: b, original: orig, control: pool(all.map((s) => tally[s.name].control)), p: fisherOneSided(b.successes, b.n, orig.successes, orig.n) };
		if (compare !== null) {
			const cmp = pool(all.map((s) => tally[s.name].compare));
			// is the compared wording better than the rewrite? a high p means no sign that it is
			report.pooled.compare = { name: o.compare, ...cmp, pCompareBetter: fisherOneSided(cmp.successes, cmp.n, b.successes, b.n) };
		}
		const h = tally[scenarios.holdout.name];
		const carried = rate(h.best) >= rate(h.original) && (h.best.successes > h.original.successes || rate(h.original) >= 0.9);
		if (report.pooled.p >= 0.05) return finish("not adopted", `the best rewrite is not significantly better than the original over all scenarios (${b.successes}/${b.n} against ${orig.successes}/${orig.n}, one-sided p ${report.pooled.p.toFixed(3)})`);
		if (!carried) return finish("not adopted", `the best rewrite wins on the learning scenarios but not on the held-back one (${scenarios.holdout.name}: ${h.best.successes}/${h.best.n} against ${h.original.successes}/${h.original.n}), so the win may be tied to the scenarios it was shaped on`);
		return finish("improved", `${b.successes}/${b.n} against ${orig.successes}/${orig.n} over all scenarios on ${o.confirmModel} (one-sided p ${report.pooled.p.toFixed(4)}); the held-back scenario ${scenarios.holdout.name} went ${h.original.successes}/${h.original.n} to ${h.best.successes}/${h.best.n}`);
	} catch (err) {
		if (err instanceof BudgetExceeded) return finish("unfinished", err.message);
		if (err instanceof CallFailed) return finish("unfinished", `a call failed: ${err.message}`);
		throw err;
	}
}

export function summary(report, o) {
	const lines = [`${report.case}: ${report.verdict}. ${report.reason}`, `spent $${report.spent.toFixed(4)} in ${report.calls} calls`];
	for (const [m, v] of Object.entries(report.byModel ?? {})) lines.push(`  ${m}: ${v.calls} calls, $${v.spent.toFixed(4)}, $${v.perCall.toFixed(4)} per call`);
	if (report.confirm) {
		const cmp = report.pooled?.compare;
		lines.push(`confirm on ${o.confirmModel} (passes: original / best / no guidance${cmp ? ` / ${cmp.name}` : ""})${report.confirmReusedHeadroom ? "; the original's counts are the headroom check's" : ""}`);
		for (const s of [...report.learn, report.holdout]) {
			const t = report.confirm[s];
			if (!t) continue;
			const cell = (x) => (x ? `${x.successes}/${x.n}` : "-");
			lines.push(`  ${(s === report.holdout ? `${s} (held back)` : s).padEnd(24)} ${cell(t.original)}  ${cell(t.best)}  ${cell(t.control)}${t.compare ? `  ${cell(t.compare)}` : ""}${typeof t.p === "number" ? `   p ${t.p.toFixed(3)}` : ""}`);
		}
		if (cmp) lines.push(`  ${cmp.name}: ${cmp.successes}/${cmp.n} against the rewrite's ${report.pooled.best.successes}/${report.pooled.best.n}; one-sided p that ${cmp.name} is better: ${cmp.pCompareBetter.toFixed(3)}`);
	}
	if (report.verdict === "improved") lines.push("", "proposed wording (also in proposed.txt and proposed.patch; copy it into the source by hand):", report.best);
	return lines.join("\n");
}

// the extra scenarios for a case with one prompt of its own, from scenarios/<case>.mjs beside the cases
export async function loadExtraScenarios(casesDir, name) {
	const file = path.join(casesDir, "scenarios", `${name}.mjs`);
	if (!fs.existsSync(file)) return null;
	const list = (await import(pathToFileURL(file).href)).default;
	if (!Array.isArray(list)) throw new ConfigError(`${file}: export default must be an array of scenarios`);
	return list;
}

export async function main(argv) {
	const o = parseOptions(argv);
	if (o.help) {
		console.log(USAGE);
		return 0;
	}
	if (!/^[\w-]+$/.test(o.caseName)) throw new ConfigError(`--case: ${o.caseName} is not a case name`);
	const file = path.join(o.casesDir, `${o.caseName}.mjs`);
	if (!fs.existsSync(file)) throw new ConfigError(`--case: no ${file}`);
	const c = checkCase(o.caseName, (await import(pathToFileURL(file).href)).default);
	if (c.better !== "higher") throw new ConfigError(`case ${c.name}: tuning is written for scores where higher is better`);
	for (const [flag, v] of [
		["--variant", o.variant],
		["--compare", o.compare],
	])
		if (v !== null && (typeof c.variants[v] !== "string" || v === CONTROL)) throw new ConfigError(`${flag}: ${v} not in case ${c.name} (${Object.keys(c.variants).join(", ")})`);
	const scenarios = checkScenarios(c.name, c, await loadExtraScenarios(o.casesDir, c.name));
	const log = o.json ? (s) => process.stderr.write(s + "\n") : (s) => console.log(s);
	// the budget and the cost per call come first, before anything else is done
	log(planText(o, c, scenarios, plan(o, scenarios, { hasCompare: o.compare !== null })));
	if (o.dryRun) return 0;
	const claude = resolveClaude();
	const { env } = claudeEnv(true);
	let work;
	try {
		work = pickWorkBase({ requested: o.workDir });
	} catch (err) {
		throw new ConfigError(err.message);
	}
	o.workBase = work.base;
	fs.mkdirSync(o.out, { recursive: true });
	log(`out: ${o.out}`);
	if (memoryNote(work.memory)) log(memoryNote(work.memory));
	const report = await tune(o, c, scenarios, { claude, env, log });
	report.meta = { harnessVersion: harnessVersion(), claudeVersion: claudeVersion(claude), options: { ...o, out: undefined, casesDir: undefined }, workDir: work.base, memoryFilesRead: work.memory };
	fs.writeFileSync(path.join(o.out, "report.json"), JSON.stringify(report, null, 2));
	if (report.verdict === "improved") {
		fs.writeFileSync(path.join(o.out, "proposed.txt"), report.best + "\n");
		let source = null;
		if (typeof c.source === "string") {
			const abs = path.resolve(repoRoot, c.source);
			if (fs.existsSync(abs)) source = { file: path.relative(repoRoot, abs), text: fs.readFileSync(abs, "utf8") };
		}
		const { patch, against } = proposedPatch({ caseName: c.name, variant: o.variant, original: report.original, best: report.best, source });
		fs.writeFileSync(path.join(o.out, "proposed.patch"), patch);
		report.patchAgainst = against;
		fs.writeFileSync(path.join(o.out, "report.json"), JSON.stringify(report, null, 2));
	}
	if (o.json) console.log(JSON.stringify(report, null, 2));
	else log("\n" + summary(report, o));
	return report.verdict === "unfinished" ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
	try {
		process.exitCode = await main(process.argv.slice(2));
	} catch (err) {
		if (!(err instanceof ConfigError)) throw err;
		console.error(`${err.message}\n${USAGE}`);
		process.exitCode = 2;
	}
}

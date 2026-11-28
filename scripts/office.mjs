#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ConfigError, parseArgs, toPosix } from "./lib/files.mjs";
import { VERIFY_CONFIG, codeFingerprint, ignoreList } from "./lib/fingerprint.mjs";
import { BOARD_FILE, CODE_ROLES, REPORT_ROLES, ROLES, TEAM_FILE, readTeam, roleNamed } from "./lib/team.mjs";

const USAGE = `usage: node office.mjs [--root DIR] [--board FILE] [--json] [--summary]
  default    check the office board against the team file and the evidence it points at
  --board    the board file, relative to --root (default ${BOARD_FILE})
  --json     print the team, tickets, problems, and notes as JSON
  --summary  print a short report for the person: each ticket, the open questions, and whether it is ready to report
exit codes: 0 ok (or no board yet), 1 problems, 2 usage or config error (no ${TEAM_FILE}: run init)`;

export const COLUMNS = ["Ticket", "Owner", "Status", "Needs", "Evidence"];
export const STATUSES = ["todo", "doing", "blocked", "done"];

const unquote = (s) => s.trim().replace(/^`([^`]*)`$/, "$1");

function cells(line) {
	const t = line.trim();
	const out = t.replace(/^\|/, "").replace(/\|$/, "").split("|");
	return out.map(unquote);
}

const list = (cell) => cell.split(",").map(unquote).filter((s) => s && s !== "-");

// A board text to its parts. Lines inside a code fence are skipped. Text outside the table and Messages is ignored.
export function parseBoard(text) {
	const board = { task: "", flows: "", columns: null, rows: [], badRows: [], messages: [] };
	let fence = null;
	let table = null; // null: not in a table; "rows": reading rows; "skip": a table after the first
	let inMessages = false;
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
				inMessages = h[1].toLowerCase() === "messages";
				continue;
			}
			if (inMessages) {
				if (line.trim()) board.messages.push(line.trim());
				continue;
			}
			const t = /^\s*Task:\s*(.*?)\s*$/i.exec(line);
			if (t && !board.task) board.task = t[1];
			const fl = /^\s*Flows:\s*(.*?)\s*$/i.exec(line);
			if (fl && !board.flows) board.flows = fl[1];
			continue;
		}
		if (inMessages) continue;
		const c = cells(line);
		if (table === null) {
			if (board.columns) table = "skip";
			else {
				board.columns = c;
				table = "rows";
			}
			continue;
		}
		if (table === "skip" || c.every((x) => /^:?-+:?$/.test(x))) continue;
		if (c.length !== COLUMNS.length) {
			board.badRows.push(c[0] || "(no ticket)");
			continue;
		}
		const m = /^(T(\d+))\s+(.+)$/.exec(c[0]);
		board.rows.push({ id: m ? m[1] : null, title: m ? m[3] : c[0], raw: c[0], owner: c[1], status: c[2].toLowerCase(), needs: list(c[3]), evidence: list(c[4]) });
	}
	return board;
}

// what a verify evidence file says: "pass" | "partial" | "failed" | "stale" (a full pass for older code) | "unreadable"
function verifyKind(abs, current) {
	let rec;
	try {
		rec = JSON.parse(fs.readFileSync(abs, "utf8"));
	} catch {
		return "unreadable";
	}
	if (rec?.ok !== true) return "failed";
	if (rec.full !== true) return "partial";
	// without a git repo there is no fingerprint to compare, so a full pass stands
	if (current && rec.fingerprint !== current.value) return "stale";
	return "pass";
}

// the fingerprint of the code as it is now, made the way verify.mjs makes it (null: not a git repo)
function currentFingerprint(root) {
	let config = {};
	try {
		config = JSON.parse(fs.readFileSync(path.join(root, VERIFY_CONFIG), "utf8")) ?? {};
	} catch {}
	return codeFingerprint(root, { ignore: ignoreList(config.stopHookIgnore), evidenceDir: config.evidenceDir ?? ".stack-agent/evidence" });
}

const VERIFY_RUN = /^verify-.*[.]json$/;
// latest.json counts only when it is a verify record
function isVerifyRecord(abs) {
	try {
		const rec = JSON.parse(fs.readFileSync(abs, "utf8"));
		return typeof rec?.ok === "boolean" && Array.isArray(rec.steps);
	} catch {
		return false;
	}
}

const MESSAGE = /^-\s+T(\d+)\s+(\S+)\s*->\s*(\S+?):\s*(.*)$/;
// the person who made the request is an end of a message too
const isEnd = (name) => roleNamed(name) || name.toLowerCase() === "person";

export function checkOffice({ root, team, board }) {
	const problems = [];
	const notes = [];
	const add = (ticket, text) => problems.push({ ticket, text });
	const note = (ticket, text) => notes.push({ ticket, text });
	for (const p of team.problems) add(null, `${TEAM_FILE}: ${p}`);
	if (!board.task) add(null, "no Task line (write `Task: <the request, one line>`)");
	const expected = COLUMNS.map((c) => c.toLowerCase());
	if (!board.columns) {
		add(null, "no table of tickets");
		return { problems, notes, questions: [] };
	}
	if (board.columns.length !== COLUMNS.length || board.columns.some((c, i) => c.toLowerCase() !== expected[i])) {
		add(null, `table has the wrong columns (expected ${COLUMNS.join(" | ")})`);
		return { problems, notes, questions: [] };
	}
	for (const row of board.badRows) add(null, `row "${row}" does not have ${COLUMNS.length} cells`);
	const byId = new Map();
	for (const t of board.rows) {
		if (!t.id) {
			add(null, `"${t.raw}" is not a ticket: write an id like T1, then a title`);
			continue;
		}
		if (byId.has(t.id)) add(t.id, "ticket id listed twice");
		else byId.set(t.id, t);
	}
	for (const t of board.rows) {
		if (!t.id || byId.get(t.id) !== t) continue;
		const owner = roleNamed(t.owner);
		if (!owner || owner !== t.owner.toLowerCase()) add(t.id, `owner ${t.owner || "(none)"} is not a role (the roles are ${ROLES.join(", ")})`);
		else if (!team.roles.get(owner)?.on) add(t.id, `owner ${owner} is not on in ${TEAM_FILE}`);
		if (!STATUSES.includes(t.status)) add(t.id, `status ${t.status || "(none)"} is not one of ${STATUSES.join(", ")}`);
		for (const n of t.needs) {
			if (n === t.id) add(t.id, "needs itself");
			else if (!/^T\d+$/.test(n)) add(t.id, `Needs names ${n}, which is not a ticket id`);
			else if (!byId.has(n)) add(t.id, `needs ${n}, which is not on the board`);
			else if (t.status === "done" && byId.get(n).status !== "done") add(t.id, `is done but needs ${n}, which is ${byId.get(n).status}`);
		}
	}
	// a cycle among the needs (a ticket that waits, through others, for itself)
	const state = new Map();
	const reported = new Set();
	const visit = (id, trail) => {
		if (state.get(id) === "done") return;
		if (state.get(id) === "open") {
			const loop = trail.slice(trail.indexOf(id));
			const key = [...loop].sort().join(",");
			if (!reported.has(key)) {
				reported.add(key);
				add(id, `needs form a cycle: ${[...loop, id].join(" -> ")}`);
			}
			return;
		}
		state.set(id, "open");
		for (const n of byId.get(id).needs) if (n !== id && byId.has(n)) visit(n, [...trail, id]);
		state.set(id, "done");
	};
	for (const id of byId.keys()) visit(id, []);
	// a ticket nothing needs is normal (the last review, the docs), so it is not noted
	let current; // the code's fingerprint, worked out once and only when a done ticket needs it
	for (const t of byId.values()) {
		const owner = roleNamed(t.owner);
		if (t.status === "blocked") note(t.id, "blocked");
		if (t.status !== "done") continue;
		if (!t.evidence.length) {
			add(t.id, "is done but lists no evidence");
			continue;
		}
		const files = [];
		for (const e of t.evidence) {
			const abs = path.resolve(root, e);
			const rel = toPosix(path.relative(root, abs));
			if (rel.startsWith("..") || path.isAbsolute(rel)) add(t.id, `evidence ${e} is outside the project`);
			else if (!fs.existsSync(abs)) add(t.id, `evidence ${e} does not exist`);
			else files.push({ e, abs });
		}
		if (!files.length) continue;
		if (CODE_ROLES.includes(owner)) {
			const runs = files.filter((f) => VERIFY_RUN.test(path.basename(f.e)) || (path.basename(f.e) === "latest.json" && isVerifyRecord(f.abs)));
			const kinds = runs.map((f) => [f.e, verifyKind(f.abs, (current ??= currentFingerprint(root)))]);
			if (!kinds.some(([, k]) => k === "pass")) {
				if (!kinds.length) add(t.id, `${owner} is done but has no verify evidence (a .stack-agent/evidence/verify-*.json from a full passing run)`);
				else for (const [e, k] of kinds) add(t.id, k === "partial" ? `${e} is a partial run; run verify with no flags` : k === "stale" ? `${e} was run on older code; run verify again` : k === "failed" ? `${e} is a failed run` : `${e} cannot be read as verify evidence`);
			}
		} else if (REPORT_ROLES.includes(owner)) {
			if (!files.some((f) => fs.statSync(f.abs).isFile())) add(t.id, `${owner} is done but has no findings report (a file) in its evidence`);
		}
	}
	const questions = [];
	for (const m of board.messages) {
		const x = MESSAGE.exec(m);
		if (!x || !isEnd(x[2]) || !isEnd(x[3])) {
			note(null, `malformed message (write "- T<id> <role or person> -> <role or person>: text"): ${m}`);
			continue;
		}
		if (!byId.has(`T${x[1]}`)) note(null, `message names T${x[1]}, which is not on the board: ${m}`);
		if (x[4].trim().endsWith("?")) questions.push(m.replace(/^-\s+/, ""));
	}
	return { problems, notes, questions };
}

const line = (x) => `${x.ticket ? `${x.ticket}: ` : ""}${x.text}`;

function summarize({ board, problems, questions }) {
	const out = [`office: ${board.task || "(no task)"}`];
	for (const t of board.rows) out.push(`  ${t.raw}  ${t.owner}  ${t.status}  evidence: ${t.evidence.length ? t.evidence.join(", ") : "-"}`);
	// the person's own questions first: only the person can answer them
	const toPerson = (q) => /->\s*person\s*:/i.test(q);
	const ordered = [...questions.filter(toPerson), ...questions.filter((q) => !toPerson(q))];
	if (ordered.length) out.push("open questions:", ...ordered.map((q) => `  - ${q}`));
	const left = board.rows.filter((t) => t.status !== "done").map((t) => t.id ?? t.raw);
	if (!board.rows.length) out.push("not ready: the board has no tickets");
	else if (!left.length && !problems.length) {
		out.push("ready to report");
		out.push(`then record the task for the coach: node .stack-agent/bin/experience.mjs record --task ${JSON.stringify(board.task || "<task>")}`);
	}
	else out.push(`not ready: ${[left.length ? `${left.length} ticket(s) not done (${left.join(", ")})` : "", problems.length ? `${problems.length} problem(s) to fix` : ""].filter(Boolean).join("; ")}`);
	return out.join("\n");
}

export function main(argv) {
	const args = parseArgs(argv, { flags: ["json", "summary", "help"], options: ["root", "board"] });
	if (args.help) return { code: 0, text: USAGE };
	const root = path.resolve(args.root ?? process.cwd());
	const team = readTeam(root);
	if (!team) throw new ConfigError(`no ${TEAM_FILE}; run init (node init.mjs) to write one`);
	const boardRel = args.board ?? BOARD_FILE;
	const boardFile = path.resolve(root, boardRel);
	const teamShown = [...team.roles].map(([role, e]) => ({ role, owns: e.owns, on: e.on }));
	if (!fs.existsSync(boardFile)) {
		if (args.board !== undefined) throw new ConfigError(`board not found: ${boardRel}`);
		const problems = team.problems.map((p) => ({ ticket: null, text: `${TEAM_FILE}: ${p}` }));
		const code = problems.length ? 1 : 0;
		if (args.json) return { code, text: JSON.stringify({ ok: code === 0, team: teamShown, board: null, tickets: [], problems, notes: [] }, null, 2) };
		return { code, text: [...problems.map(line), "office: no board yet"].join("\n") };
	}
	const board = parseBoard(fs.readFileSync(boardFile, "utf8"));
	const { problems, notes, questions } = checkOffice({ root, team, board });
	const code = problems.length ? 1 : 0;
	if (args.json) {
		const tickets = board.rows.map(({ id, title, owner, status, needs, evidence }) => ({ id, title, owner, status, needs, evidence }));
		return { code, text: JSON.stringify({ ok: code === 0, team: teamShown, board: { task: board.task, flows: board.flows }, tickets, problems, notes }, null, 2) };
	}
	if (args.summary) return { code, text: [...problems.map(line), summarize({ board, problems, questions })].join("\n") };
	const out = [...problems.map(line), ...notes.map((n) => `  note: ${line(n)}`)];
	out.push(problems.length ? `office: PROBLEMS (${problems.length})` : `office: ok (${board.rows.length} ticket(s), ${board.rows.filter((t) => t.status === "done").length} done)`);
	return { code, text: out.join("\n") };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		const { code, text } = main(process.argv.slice(2));
		(code === 0 ? console.log : console.error)(text);
		process.exitCode = code;
	} catch (err) {
		if (!(err instanceof ConfigError)) throw err;
		console.error(`office: ${err.message}\n${USAGE}`);
		process.exitCode = 2;
	}
}

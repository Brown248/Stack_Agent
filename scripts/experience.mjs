#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import os from "node:os";
import { parseBoard } from "./office.mjs";
import { ConfigError, parseArgs, toPosix } from "./lib/files.mjs";
import { BOARD_FILE, EXPERIENCE_DIR, ROLES, roleNamed } from "./lib/team.mjs";
import { readDenials } from "./lib/denials.mjs";

const USAGE = `usage: node experience.mjs [--root DIR] [check | for <role> [--tags a,b] | record --task "..." | trend | denials | upstream | share [--dry-run]] [--json]
  check     (default) check the settings, the lessons table, the metrics, and the proposals
  for       print the lessons a role should read before a ticket, most seen first, at most 15; --tags puts the ones that match first
  record    after an office task: count its tickets, reopened tickets, failed audits, denials, and verify runs, and append one line to metrics.jsonl
  trend     the last 10 recorded tasks, and whether reopened, failed audits, and denials per ticket are going down
  denials   the hook denials of the task on the board (role, kind, reason), so the coach need not read the session records
  upstream  the proposals for Stack Agent itself (kind plugin), as a short report to take to the Stack Agent repository
  share     send the plugin proposals not sent yet to the Stack Agent repository as GitHub issues (with gh), with the
            project's names, paths, links, and code taken out, and log each one in .stack-agent/experience/shared.jsonl;
            only when the project owner said yes ("upstream": true). --dry-run prints what would be sent and sends nothing
  --json    print the result as JSON
exit codes: 0 ok, 1 problems, 2 usage or config error (a bad .stack-agent/experience.json settings file counts)`;

export const SETTINGS_FILE = ".stack-agent/experience.json";
export const LESSONS_FILE = `${EXPERIENCE_DIR}/lessons.md`;
export const METRICS_FILE = `${EXPERIENCE_DIR}/metrics.jsonl`;
export const PROPOSALS_DIR = `${EXPERIENCE_DIR}/proposals`;
export const LESSON_COLUMNS = ["ID", "Roles", "Tags", "Lesson", "Seen", "Source"];
export const KINDS = ["lesson", "jd", "skill", "rule", "check", "rules-md", "plugin"];
export const STATUSES = ["proposed", "approved", "rejected", "applied"];
export const SECTIONS = ["Why", "Change", "Proof", "Does not weaken"];
export const SHARED_FILE = `${EXPERIENCE_DIR}/shared.jsonl`;
// upstream stays false until the project owner says yes: init asks once (--share-lessons yes|no)
const DEFAULTS = { apply: "auto-if-proven", store: "project", upstream: false, repo: "" };
const REPO = /^[\w.-]+\/[\w.-]+$/;
const MAX_LESSONS = 15;
const MEASURES = [
	["reopened", "reopened"],
	["auditFailed", "failed audits"],
	["denied", "denials"],
];

// the settings of a project: { settings, problem }. A missing file means the defaults; a bad one is a problem to fix.
export function readSettings(root) {
	const file = path.join(root, SETTINGS_FILE);
	if (!fs.existsSync(file)) return { settings: { ...DEFAULTS }, problem: null, asked: false };
	let raw;
	try {
		raw = JSON.parse(fs.readFileSync(file, "utf8"));
	} catch (err) {
		return { settings: { ...DEFAULTS }, problem: `${SETTINGS_FILE} is not valid JSON: ${err.message}` };
	}
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { settings: { ...DEFAULTS }, problem: `${SETTINGS_FILE} must be a JSON object` };
	const allowed = { apply: ["approve", "auto-if-proven"], store: ["project", "local"], upstream: [true, false], repo: null };
	for (const [key, value] of Object.entries(raw)) {
		if (!(key in allowed)) return { settings: { ...DEFAULTS }, problem: `${SETTINGS_FILE}: unknown key ${JSON.stringify(key)} (the keys are ${Object.keys(allowed).join(", ")})` };
		if (key === "repo") {
			if (typeof value !== "string" || (value && !REPO.test(value))) return { settings: { ...DEFAULTS }, problem: `${SETTINGS_FILE}: repo must look like "owner/name", not ${JSON.stringify(value)}` };
			continue;
		}
		if (!allowed[key].includes(value)) return { settings: { ...DEFAULTS }, problem: `${SETTINGS_FILE}: ${key} must be ${allowed[key].map((v) => JSON.stringify(v)).join(" or ")}, not ${JSON.stringify(value)}` };
	}
	return { settings: { ...DEFAULTS, ...raw }, problem: null, asked: "upstream" in raw };
}

const unquote = (s) => s.trim().replace(/^`([^`]*)`$/, "$1");
const cellsOf = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(unquote);
const listOf = (cell) => cell.split(",").map(unquote).filter((s) => s && s !== "-");

// the lessons table of a text: { lessons, problems }. Text around the table is ignored.
export function parseLessons(text) {
	const lessons = [];
	const problems = [];
	const ids = new Set();
	let inTable = false;
	let sawTable = false;
	let fence = null;
	for (const line of String(text).split(/\r?\n/)) {
		const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
		if (f) {
			fence = fence ? (f[1][0] === fence ? null : fence) : f[1][0];
			inTable = false;
			continue;
		}
		if (fence) continue;
		if (!line.trim().startsWith("|")) {
			inTable = false;
			continue;
		}
		const c = cellsOf(line);
		if (!inTable) {
			if (sawTable) continue;
			if (c.length === LESSON_COLUMNS.length && c.every((x, i) => x.toLowerCase() === LESSON_COLUMNS[i].toLowerCase())) inTable = sawTable = true;
			else if (c[0]?.toLowerCase() === "id") {
				problems.push(`the lessons table has the wrong columns (expected ${LESSON_COLUMNS.join(" | ")})`);
				sawTable = true;
			}
			continue;
		}
		if (c.every((x) => /^:?-+:?$/.test(x))) continue;
		if (c.length !== LESSON_COLUMNS.length) {
			problems.push(`a lessons row has ${c.length} cells, not ${LESSON_COLUMNS.length}: ${line.trim()}`);
			continue;
		}
		const [id, roleCell, tagCell, lesson, seenCell, sourceCell] = c;
		const where = id || "(no id)";
		const before = problems.length;
		if (!/^L\d+$/.test(id)) problems.push(`${where}: the ID must look like L1`);
		else if (ids.has(id)) problems.push(`${id}: ID listed twice`);
		ids.add(id);
		const roles = listOf(roleCell);
		if (!roles.length) problems.push(`${where}: Roles is empty (write role names, or all)`);
		for (const r of roles) if (r !== "all" && !roleNamed(r)) problems.push(`${where}: ${r} is not a role (the roles are ${ROLES.join(", ")}, or all)`);
		if (!lesson) problems.push(`${where}: the Lesson is empty`);
		if (!/^\d+$/.test(seenCell) || Number(seenCell) < 1) problems.push(`${where}: Seen must be a whole number of 1 or more, not ${seenCell || "(empty)"}`);
		const source = listOf(sourceCell);
		if (!source.length) problems.push(`${where}: Source is empty (write where it was seen, like T2@2026-11-28 or audit)`);
		if (problems.length === before) lessons.push({ id, roles: roles.map((r) => (r === "all" ? r : roleNamed(r))), tags: listOf(tagCell), lesson, seen: Number(seenCell), source });
	}
	if (!sawTable) problems.push(`no lessons table (a | ${LESSON_COLUMNS.join(" | ")} | header row)`);
	return { lessons, problems };
}

function readText(root, rel) {
	try {
		return fs.readFileSync(path.join(root, rel), "utf8");
	} catch {
		return null;
	}
}

// { lessons, problems }; no file is no lessons and no problem
export function readLessons(root) {
	const text = readText(root, LESSONS_FILE);
	return text === null ? { lessons: [], problems: [] } : parseLessons(text);
}

const isCount = (n) => Number.isInteger(n) && n >= 0;

export function parseMetrics(text) {
	const records = [];
	const problems = [];
	String(text)
		.split(/\r?\n/)
		.forEach((line, i) => {
			if (!line.trim()) return;
			const at = `${METRICS_FILE} line ${i + 1}`;
			let r;
			try {
				r = JSON.parse(line);
			} catch {
				problems.push(`${at} is not valid JSON`);
				return;
			}
			if (!r || typeof r !== "object" || Array.isArray(r)) return problems.push(`${at} is not a JSON object`);
			const bad = [];
			if (typeof r.date !== "string" || Number.isNaN(Date.parse(r.date))) bad.push("date (an ISO date)");
			if (typeof r.task !== "string" || !r.task.trim()) bad.push("task (text)");
			for (const k of ["tickets", "reopened", "auditFailed", "denied", "verifyRuns"]) if (!isCount(r[k])) bad.push(`${k} (a whole number)`);
			if (!Array.isArray(r.roles) || r.roles.some((x) => typeof x !== "string")) bad.push("roles (a list of role names)");
			if (r.note !== undefined && typeof r.note !== "string") bad.push("note (text)");
			if (bad.length) problems.push(`${at} has a bad or missing ${bad.join(", ")}`);
			else records.push(r);
		});
	return { records, problems };
}

export function readMetrics(root) {
	const text = readText(root, METRICS_FILE);
	return text === null ? { records: [], problems: [] } : parseMetrics(text);
}

// a proposal text: { front, sections } with every ## section's text (headings inside a code fence are not sections)
export function parseProposal(text) {
	const lines = String(text).split(/\r?\n/);
	const front = {};
	let i = 0;
	if (lines[0]?.trim() === "---") {
		i = 1;
		for (; i < lines.length && lines[i].trim() !== "---"; i++) {
			const m = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(lines[i]);
			if (m) front[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, "");
		}
		i++;
	} else front.__missing = true;
	const sections = {};
	let current = null;
	let fence = null;
	for (; i < lines.length; i++) {
		const f = /^\s{0,3}(`{3,}|~{3,})/.exec(lines[i]);
		if (f) fence = fence ? (f[1][0] === fence ? null : fence) : f[1][0];
		const h = !fence && !f ? /^##\s+(.*?)\s*#*\s*$/.exec(lines[i]) : null;
		if (h) {
			current = SECTIONS.find((s) => s.toLowerCase() === h[1].toLowerCase()) ?? null;
			if (current) sections[current] = [];
			continue;
		}
		if (current) sections[current].push(lines[i]);
	}
	for (const k of Object.keys(sections)) sections[k] = sections[k].join("\n").trim();
	return { front, sections };
}

const PATHLIKE = /[\w@./\\-]+\.[A-Za-z0-9]{1,8}\b|[\w.-]+[\\/][\w@./\\-]+/g;
// the Proof names a file that exists, or a command with its output
export function proofProblem(root, proof) {
	if (!proof) return "the Proof is empty";
	const names = [...proof.matchAll(PATHLIKE)].map((m) => m[0].replace(/^[`'"(]+|[`'"),.;:]+$/g, ""));
	if (names.some((n) => !/^[a-z]+:\/\//i.test(n) && !path.isAbsolute(n) && !n.split(/[\\/]/).includes("..") && fs.existsSync(path.resolve(root, n)))) return null;
	for (const m of proof.matchAll(/(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\1/g)) {
		const body = m[2].split("\n").filter((l) => l.trim());
		if (body.length >= 2 && /^\s*[$>]\s*\S/.test(body[0])) return null;
	}
	if (/`[^`\n]+`/.test(proof) && /\b(command|ran|run)\b/i.test(proof) && /\b(output|printed|prints|exit(ed)? (code )?\d|result)\b/i.test(proof)) return null;
	return "the Proof names no file that exists and shows no command with its output";
}

const LOOSEN_WORDS = /\b(remov(e|es|ed|ing)|delet(e|es|ed|ing)|disabl(e|es|ed|ing)|skip(s|ped|ping)?|loosen(s|ed|ing)?)\b/i;
// does the Change take something away: a removed diff line nothing replaces, or words that say so
export function loosens(change) {
	const lines = String(change).split(/\r?\n/);
	// a markdown bullet "- text" is a diff line only inside a diff (it has hunk or file header lines)
	const isDiff = lines.some((l) => /^@@|^\+\+\+ |^--- /.test(l));
	const removed = isDiff ? lines.filter((l) => /^-(?!--)/.test(l)).length : 0;
	const added = isDiff ? lines.filter((l) => /^\+(?!\+\+)/.test(l)).length : 0;
	return removed > added || LOOSEN_WORDS.test(change);
}

export function readProposals(root) {
	const dir = path.join(root, PROPOSALS_DIR);
	const out = [];
	const problems = [];
	for (const name of (fs.existsSync(dir) ? fs.readdirSync(dir) : []).sort()) {
		if (!name.endsWith(".md") || name.toLowerCase() === "readme.md") continue;
		const rel = `${PROPOSALS_DIR}/${name}`;
		const bad = (text) => problems.push(`${rel}: ${text}`);
		const m = /^P(\d+)-[\w.-]+\.md$/.exec(name);
		if (!m) bad("the name must look like P1-short-slug.md");
		const { front, sections } = parseProposal(fs.readFileSync(path.join(dir, name), "utf8"));
		if (front.__missing) {
			bad("no front matter (--- id, kind, target, status, from ---)");
			continue;
		}
		const before = problems.length;
		if (!/^P\d+$/.test(front.id ?? "")) bad("id must look like P1");
		else if (m && front.id !== `P${m[1]}`) bad(`id ${front.id} does not match the file name`);
		if (!KINDS.includes(front.kind)) bad(`kind must be one of ${KINDS.join(", ")}`);
		if (!front.target) bad("target is empty");
		else if (front.kind === "plugin" && !front.target.startsWith("stack-agent:")) bad("a plugin proposal's target must look like stack-agent:<skill or agent>");
		if (!STATUSES.includes(front.status)) bad(`status must be one of ${STATUSES.join(", ")}`);
		const from = (front.from ?? "").replace(/^\[|\]$/g, "").split(",").map(unquote).filter(Boolean);
		if (!from.length) bad("from is empty (the lesson IDs or tickets it comes from)");
		for (const s of SECTIONS) if (!sections[s]) bad(`the section ## ${s} is missing or empty`);
		if ((front.status === "approved" || front.status === "applied") && sections.Proof) {
			const p = proofProblem(root, sections.Proof);
			if (p) bad(`${front.status} but ${p}`);
		}
		out.push({ file: rel, id: front.id, kind: front.kind, target: front.target, status: front.status, from, sections, valid: problems.length === before });
	}
	return { proposals: out, problems };
}

// the check, as { problems, counts }
export function checkExperience(root) {
	const problems = [];
	const { settings, problem } = readSettings(root);
	if (problem) throw new ConfigError(problem);
	const lessons = readLessons(root);
	const metrics = readMetrics(root);
	const proposals = readProposals(root);
	problems.push(...lessons.problems.map((p) => `${LESSONS_FILE}: ${p}`), ...metrics.problems, ...proposals.problems);
	if (settings.apply === "auto-if-proven") {
		for (const p of proposals.proposals) {
			if (!["rule", "check", "rules-md"].includes(p.kind) || p.status === "proposed" || p.status === "rejected") continue;
			if (loosens(p.sections.Change ?? "")) problems.push(`${p.file}: ${p.status}, but its Change removes or loosens something; a ${p.kind} proposal like that stays proposed until the person approves it by hand (apply is auto-if-proven)`);
		}
	}
	return { problems, settings, counts: { lessons: lessons.lessons.length, tasks: metrics.records.length, proposals: proposals.proposals.length } };
}

const tagSet = (list) => new Set(list.map((t) => t.toLowerCase()));

// the lessons a role reads at the start of a ticket
export function lessonsFor(root, role, tags = []) {
	const name = role === "all" ? "all" : roleNamed(role);
	if (!name) throw new ConfigError(`${role} is not a role (the roles are ${ROLES.join(", ")})`);
	const want = tagSet(tags);
	return readLessons(root)
		.lessons.filter((l) => l.roles.includes("all") || l.roles.includes(name))
		.map((l) => ({ ...l, overlap: l.tags.filter((t) => want.has(t.toLowerCase())).length }))
		.sort((a, b) => b.seen - a.seen || b.overlap - a.overlap || Number(a.id.slice(1)) - Number(b.id.slice(1)))
		.slice(0, MAX_LESSONS);
}

const REOPENED = /reopen/i;
const AUDIT_FILE = /^audit-(T\d+)[^\\/]*\.md$/i;
const AUDIT_FAIL = /^\W*(?:result|verdict)\W*:\W*fail\b|^\W*fail\W*$/im;
const VERIFY_FILE = /^verify-.*[.]json$/;

// when the task on the board started: the oldest file in the office folder. Not the board alone, because a tool
// that rewrites it (sed -i) makes a new file each time, so its own times only say when it was last edited.
// A task recorded before this one ended when it was recorded, so the start is never earlier than that: files a
// finished task left in the office folder do not pull its denials and verify runs into this one.
export function taskStart(boardFile, root) {
	const dir = path.dirname(boardFile);
	let start = Infinity;
	for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
		try {
			const s = fs.statSync(path.join(dir, name));
			if (s.isFile()) start = Math.min(start, s.birthtimeMs || s.mtimeMs, s.mtimeMs);
		} catch {}
	}
	if (!Number.isFinite(start)) start = 0;
	const last = root ? readMetrics(root).records.at(-1) : null;
	const ended = last ? Date.parse(last.date) : NaN;
	return Number.isFinite(ended) ? Math.max(start, ended) : start;
}

// the counts for the task on the board now
export function countTask(root, board, boardFile) {
	const since = taskStart(boardFile, root);
	const reopened = new Set();
	for (const m of board.messages) if (REOPENED.test(m)) reopened.add(/\bT\d+\b/i.exec(m)?.[0].toUpperCase() ?? `message:${m}`);
	let auditFailed = 0;
	const officeDir = path.dirname(boardFile);
	for (const name of fs.existsSync(officeDir) ? fs.readdirSync(officeDir) : []) {
		const a = AUDIT_FILE.exec(name);
		if (!a) continue;
		try {
			if (!AUDIT_FAIL.test(fs.readFileSync(path.join(officeDir, name), "utf8"))) continue;
		} catch {
			continue;
		}
		auditFailed++;
		reopened.add(a[1].toUpperCase());
	}
	let evidenceDir = ".stack-agent/evidence";
	try {
		const c = JSON.parse(fs.readFileSync(path.join(root, ".stack-agent/verify.json"), "utf8"));
		if (typeof c?.evidenceDir === "string" && c.evidenceDir) evidenceDir = c.evidenceDir;
	} catch {}
	const evDir = path.resolve(root, evidenceDir);
	let verifyRuns = 0;
	for (const name of fs.existsSync(evDir) ? fs.readdirSync(evDir) : []) {
		if (!VERIFY_FILE.test(name)) continue;
		try {
			if (fs.statSync(path.join(evDir, name)).mtimeMs >= since) verifyRuns++;
		} catch {}
	}
	const roles = [...new Set(board.rows.map((t) => roleNamed(t.owner)).filter(Boolean))];
	return { tickets: board.rows.length, reopened: reopened.size, auditFailed, denied: readDenials(root, since).length, verifyRuns, roles };
}

const sum = (list, key) => list.reduce((n, r) => n + r[key], 0);

// per ticket, first half of the tasks against the second half
export function trendOf(records) {
	if (records.length < 3) return null;
	const half = Math.floor(records.length / 2);
	const first = records.slice(0, half);
	const second = records.slice(records.length - half);
	const rate = (list, key) => sum(list, key) / Math.max(1, sum(list, "tickets"));
	return MEASURES.map(([key, label]) => {
		const before = rate(first, key);
		const after = rate(second, key);
		const word = Math.abs(after - before) < 1e-9 ? "no change" : after < before ? "getting better" : "getting worse";
		return { key, label, before, after, word };
	});
}

const line = (r) => `${r.date.slice(0, 10)}  ${r.task}  (${r.tickets} ticket(s), ${r.reopened} reopened, ${r.auditFailed} failed audit(s), ${r.denied} denial(s), ${r.verifyRuns} verify run(s))`;

// --- sharing with Stack Agent ---------------------------------------------------------------------------------

// the names that mark the project: its folder and the name in its manifest
function projectNames(root) {
	const names = new Set([path.basename(root)]);
	try {
		const n = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).name;
		if (typeof n === "string") names.add(n).add(n.replace(/^@[^/]+\//, ""));
	} catch {}
	for (const file of ["pyproject.toml", "Cargo.toml"]) {
		const m = /^\s*name\s*=\s*"([^"]+)"/m.exec(readText(root, file) ?? "");
		if (m) names.add(m[1]);
	}
	const go = /^module\s+(\S+)/m.exec(readText(root, "go.mod") ?? "");
	if (go) names.add(go[1]).add(go[1].split("/").pop());
	return [...names].filter((n) => n && n.length >= 3 && !/^(src|app|stack-agent)$/i.test(n));
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// paths Stack Agent itself ships; they say nothing about the project
const OURS = /^(?:\.stack-agent\/|\.claude-plugin\/|skills\/|agents\/|scripts\/|hooks\/|templates\/|stack-agent:)/;

// the text with what could identify the project taken out: code, links, emails, paths, long tokens, and its names
export function redact(text, root) {
	let s = String(text ?? "");
	s = s.replace(/```[\s\S]*?(?:```|$)/g, "[code removed]");
	s = s.replace(/\b[a-z][\w+.-]*:\/\/\S+/gi, "[link removed]");
	s = s.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email removed]");
	s = s.replace(/(?:\b[A-Za-z]:[\\/]|\\\\|~\/|\/(?:home|Users|var|opt|srv|mnt|tmp|etc)\/)[^\s`'")]*/g, "[path removed]");
	s = s.replace(/[\w@.:-]*(?:[\\/][\w@.-]+)+[\\/]?/g, (p) => (OURS.test(p) ? p : "[path removed]"));
	s = s.replace(/[A-Za-z0-9+_=-]{24,}/g, "[removed]");
	let user = "";
	try {
		user = os.userInfo().username;
	} catch {}
	const names = [user, ...projectNames(root)].filter((n) => n && n.length >= 3).sort((a, b) => b.length - a.length);
	for (const name of names) s = s.replace(new RegExp(escapeRe(name), "gi"), "[project]");
	return s.trim();
}

const hashOf = (s) => {
	let h = 5381;
	for (const c of s) h = ((h << 5) + h + c.codePointAt(0)) >>> 0;
	return h.toString(16);
};

export function readShared(root) {
	const text = readText(root, SHARED_FILE) ?? "";
	return text.split(/\r?\n/).filter(Boolean).flatMap((l) => {
		try {
			return [JSON.parse(l)];
		} catch {
			return [];
		}
	});
}

// the issue for one proposal; only its target and the redacted Why and Change leave the project
export function issueFor(root, p) {
	const why = redact(p.sections.Why, root).slice(0, 1500);
	const change = redact(p.sections.Change, root).slice(0, 2500);
	const version = (readText(root, ".stack-agent/bin/VERSION") ?? "").trim() || "unknown";
	const first = why.split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 80);
	const title = `Lesson from a project: ${p.target}${first ? ` (${first})` : ""}`;
	const body = [
		`A project's office coach proposed this change to ${p.target}. experience.mjs share sent it, after the project owner agreed to share lessons. Names, paths, links, and code from the project were taken out, and the proof stayed in the project.`,
		"",
		`Plugin version: ${version}`,
		"",
		"## Why",
		"",
		why || "(empty)",
		"",
		"## Change",
		"",
		change || "(empty)",
	].join("\n");
	return { title, body };
}

function runGh(repo, title, body) {
	const gh = process.env.STACK_AGENT_GH || "gh";
	const viaNode = /\.m?js$/.test(gh);
	const r = spawnSync(viaNode ? process.execPath : gh, [...(viaNode ? [gh] : []), "issue", "create", "--repo", repo, "--title", title, "--body-file", "-"], { input: body, encoding: "utf8", timeout: 60_000 });
	if (r.error) return { ok: false, why: r.error.code === "ENOENT" ? "gh is not installed (https://cli.github.com), or not on PATH" : r.error.message };
	if (r.status !== 0) return { ok: false, why: (r.stderr || r.stdout || `gh exited ${r.status}`).trim().split("\n")[0] };
	const out = r.stdout.trim();
	return { ok: true, url: out.split(/\s+/).find((w) => /^https?:\/\//.test(w)) ?? out };
}

function share(root, args, json) {
	const { settings } = readSettings(root);
	if (!settings.upstream) {
		const text = `experience: nothing sent; the project owner has not agreed to share lessons ("upstream" is not true in ${SETTINGS_FILE}; init --share-lessons yes turns it on)`;
		return { code: 0, text: args.json ? json({ sent: [], failed: [], skipped: "no consent" }) : text };
	}
	if (!settings.repo) throw new ConfigError(`${SETTINGS_FILE} has no "repo" (owner/name of the Stack Agent repository); rerun init to fill it in`);
	const done = new Set(readShared(root).map((r) => `${r.id}:${r.hash}`));
	const todo = readProposals(root).proposals.filter((p) => p.valid && p.kind === "plugin" && p.status !== "rejected");
	const sent = [];
	const failed = [];
	for (const p of todo) {
		const { title, body } = issueFor(root, p);
		const hash = hashOf(`${title}\n${body}`);
		if (done.has(`${p.id}:${hash}`)) continue;
		if (args["dry-run"]) {
			sent.push({ id: p.id, title, body });
			continue;
		}
		const r = runGh(settings.repo, title, body);
		if (!r.ok) {
			failed.push({ id: p.id, why: r.why });
			continue;
		}
		const file = path.join(root, SHARED_FILE);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.appendFileSync(file, JSON.stringify({ date: new Date().toISOString(), id: p.id, target: p.target, repo: settings.repo, url: r.url, hash, title, body }) + "\n");
		sent.push({ id: p.id, title, url: r.url });
	}
	const code = failed.length ? 1 : 0;
	if (args.json) return { code, text: json({ dryRun: Boolean(args["dry-run"]), sent, failed }) };
	if (!sent.length && !failed.length) return { code, text: "experience: nothing new to share" };
	const out = [];
	if (args["dry-run"]) for (const s of sent) out.push(`would send ${s.id} to ${settings.repo}:`, `  title: ${s.title}`, ...s.body.split("\n").map((l) => `  | ${l}`));
	else for (const s of sent) out.push(`sent ${s.id}: ${s.url}`);
	for (const f of failed) out.push(`not sent ${f.id}: ${f.why}`);
	out.push(args["dry-run"] ? `experience: ${sent.length} proposal(s) would be sent; nothing was sent` : `experience: ${sent.length} sent, ${failed.length} not sent; what was sent is logged in ${SHARED_FILE}`);
	return { code, text: out.join("\n") };
}

export function main(argv) {
	const args = parseArgs(argv, { flags: ["json", "help", "dry-run"], options: ["root", "tags", "task"] });
	if (args.help) return { code: 0, text: USAGE };
	const root = path.resolve(args.root ?? process.cwd());
	const [command = "check", ...rest] = args._;
	const json = (x) => JSON.stringify(x, null, 2);
	if (!["check", "for", "record", "trend", "denials", "upstream", "share"].includes(command)) throw new ConfigError(`unknown command ${command}`);
	if (command !== "for" && rest.length) throw new ConfigError(`${command} takes no argument, got ${rest[0]}`);
	if (command !== "for" && args.tags !== undefined) throw new ConfigError("--tags goes with the for command");
	if (command !== "record" && args.task !== undefined) throw new ConfigError("--task goes with the record command");
	if (command !== "share" && args["dry-run"]) throw new ConfigError("--dry-run goes with the share command");

	if (command === "check") {
		const { problems, settings, counts } = checkExperience(root);
		const code = problems.length ? 1 : 0;
		if (args.json) return { code, text: json({ ok: code === 0, settings, ...counts, problems }) };
		const out = [...problems, code ? `experience: PROBLEMS (${problems.length})` : `experience: ok (${counts.lessons} lesson(s), ${counts.tasks} task(s) recorded, ${counts.proposals} proposal(s))`];
		return { code, text: out.join("\n") };
	}

	const { problem } = readSettings(root);
	if (problem) throw new ConfigError(problem);

	if (command === "for") {
		if (rest.length !== 1) throw new ConfigError("for needs one role, like: for team-builder");
		const tags = (args.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
		const found = lessonsFor(root, rest[0], tags);
		if (args.json) return { code: 0, text: json({ role: rest[0], tags, lessons: found.map(({ overlap, ...l }) => l) }) };
		if (!found.length) return { code: 0, text: `experience: no lessons for ${rest[0]} yet` };
		return { code: 0, text: [`experience: ${found.length} lesson(s) for ${rest[0]}`, ...found.map((l) => `  ${l.id}  seen ${l.seen}x${l.tags.length ? `  [${l.tags.join(", ")}]` : ""}  ${l.lesson}`)].join("\n") };
	}

	if (command === "record") {
		const boardFile = path.join(root, BOARD_FILE);
		if (!fs.existsSync(boardFile)) throw new ConfigError(`no board at ${BOARD_FILE}; there is no task to record`);
		const board = parseBoard(fs.readFileSync(boardFile, "utf8"));
		const task = (args.task ?? board.task ?? "").trim();
		if (!task) throw new ConfigError('record needs --task "<the request, one line>"');
		const record = { date: new Date().toISOString(), task, ...countTask(root, board, boardFile) };
		const file = path.join(root, METRICS_FILE);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
		fs.appendFileSync(file, (current && !current.endsWith("\n") ? "\n" : "") + JSON.stringify(record) + "\n");
		return { code: 0, text: args.json ? json(record) : `${JSON.stringify(record)}\nexperience: recorded in ${METRICS_FILE}` };
	}

	if (command === "trend") {
		const { records, problems } = readMetrics(root);
		const last = records.slice(-10);
		const trend = trendOf(last);
		if (args.json) return { code: 0, text: json({ tasks: last, trend, problems }) };
		if (!last.length) return { code: 0, text: "experience: no tasks recorded yet" };
		const out = [`experience: the last ${last.length} task(s)`, ...last.map((r) => `  ${line(r)}`)];
		if (!trend) out.push("trend: needs at least 3 recorded tasks");
		else out.push(...trend.map((t) => `trend: ${t.label} per ticket: ${t.word} (${t.before.toFixed(2)} -> ${t.after.toFixed(2)})`));
		if (problems.length) out.push(`note: ${problems.length} line(s) of ${METRICS_FILE} could not be read; run the check`);
		return { code: 0, text: out.join("\n") };
	}

	if (command === "share") return share(root, args, json);

	if (command === "denials") {
		const boardFile = path.join(root, BOARD_FILE);
		const since = fs.existsSync(boardFile) ? taskStart(boardFile, root) : 0;
		const list = readDenials(root, since).map(({ at, role, kind, reason }) => ({ at, role, kind, reason }));
		if (args.json) return { code: 0, text: json({ since: since ? new Date(since).toISOString() : null, denials: list }) };
		if (!list.length) return { code: 0, text: "experience: no hook denials in this task" };
		return { code: 0, text: [`experience: ${list.length} hook denial(s) in this task`, ...list.map((d) => `  ${String(d.at).slice(11, 19)}  ${d.role}  ${d.kind}  ${d.reason.replace(/\s+/g, " ")}`)].join("\n") };
	}

	// upstream
	const { settings } = readSettings(root);
	const list = readProposals(root).proposals.filter((p) => p.kind === "plugin" && p.status !== "rejected");
	const sentIds = new Set(readShared(root).map((r) => r.id));
	if (args.json) return { code: 0, text: json({ upstream: settings.upstream, proposals: list.map(({ valid, ...p }) => ({ ...p, shared: sentIds.has(p.id) })) }) };
	const how = settings.upstream ? "sharing is on: the lead sends them with experience.mjs share after each office task" : `sharing is off ("upstream" is not true in ${SETTINGS_FILE}); take them to the Stack Agent repository yourself, or turn sharing on with init --share-lessons yes`;
	if (!list.length) return { code: 0, text: `experience: no proposals for Stack Agent (${how})` };
	const out = [`experience: proposals for Stack Agent itself (${how})`];
	for (const p of list) {
		const short = (s) => (s ?? "").split(/\n\s*\n/)[0].replace(/\s+/g, " ").slice(0, 300);
		out.push("", `${p.id ?? "?"}  ${p.target}  [${p.status}${sentIds.has(p.id) ? ", sent" : ""}]  from ${p.from.join(", ")}`, `  why: ${short(p.sections.Why)}`, `  file: ${toPosix(p.file)}`);
	}
	return { code: 0, text: out.join("\n") };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		const { code, text } = main(process.argv.slice(2));
		(code === 0 ? console.log : console.error)(text);
		process.exitCode = code;
	} catch (err) {
		if (!(err instanceof ConfigError)) throw err;
		console.error(`experience: ${err.message}\n${USAGE}`);
		process.exitCode = 2;
	}
}

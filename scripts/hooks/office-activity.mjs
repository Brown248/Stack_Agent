// Who in the office was working when. Office agents can run at the same time (the tester waits on the builder's run),
// and a shell command sees every file changed while it ran, so the after-shell check needs to know two things: what
// the tree held when this command started, and which other roles ran a command or an edit meanwhile. A file that
// changed outside this role's area, but inside the area of a role that was busy at the same moment, is that role's
// to answer for; its own check judges it. Everything here is best effort: a hook must never fail on it.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { toPosix } from "../lib/files.mjs";
import { blobIds, sessionsDir } from "./session-record.mjs";

const safeId = (s) => String(s ?? "default").replace(/[^\w-]/g, "_");
const activityFile = (root, sessionId) => path.join(sessionsDir(root), `${safeId(sessionId)}.office-activity.jsonl`);
// a command still open after this long is treated as ended (a killed agent never writes its end)
const OPEN_FOR_MS = 30 * 60 * 1000;

// What git status says changed, with the old name of a moved file too (a move out of an area is a deletion there).
// Paths are relative to the git top, posix.
export function statusPaths(gitTop) {
	const r = spawnSync("git", ["status", "--porcelain", "-z", "--untracked-files=all"], { cwd: gitTop, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
	if (r.status !== 0) return [];
	const entries = r.stdout.split("\0");
	const paths = [];
	for (let i = 0; i < entries.length; i++) {
		const e = entries[i];
		if (e.length < 4) continue;
		paths.push(e.slice(3));
		if (e[0] === "R" || e[0] === "C") {
			if (e[0] === "R" && entries[i + 1]) paths.push(entries[i + 1]);
			i++;
		}
	}
	return paths;
}

// the changed files under the team root, rel -> blob id, or "deleted"
export function officeTreeState(top, teamRoot) {
	const items = new Map();
	for (const p of statusPaths(top)) {
		const abs = path.join(top, p);
		const rel = toPosix(path.relative(teamRoot, abs));
		if (rel.startsWith("..") || path.isAbsolute(rel) || rel.startsWith(".stack-agent/evidence/")) continue;
		items.set(rel, abs);
	}
	const now = {};
	const present = [];
	for (const [rel, abs] of items) {
		let file = false;
		try {
			file = fs.statSync(abs).isFile();
		} catch {}
		if (file) present.push(rel);
		else if (!fs.existsSync(abs)) now[rel] = "deleted";
	}
	for (const [rel, id] of blobIds(teamRoot, present)) now[rel] = id;
	return now;
}

// phase: "start" and "end" of a shell command, or "edit" for one Edit or Write
export function noteActivity(root, sessionId, agent, role, phase) {
	try {
		fs.mkdirSync(sessionsDir(root), { recursive: true });
		fs.appendFileSync(activityFile(root, sessionId), JSON.stringify({ at: Date.now(), agent, role, phase }) + "\n");
	} catch {}
}

function readActivity(root, sessionId) {
	try {
		return fs
			.readFileSync(activityFile(root, sessionId), "utf8")
			.split("\n")
			.flatMap((l) => {
				try {
					const a = JSON.parse(l);
					return a && typeof a.at === "number" ? [a] : [];
				} catch {
					return [];
				}
			});
	} catch {
		return [];
	}
}

// when this agent's open command started, or null
export function commandStart(root, sessionId, agent) {
	let start = null;
	for (const a of readActivity(root, sessionId)) {
		if (a.agent !== agent) continue;
		if (a.phase === "start") start = a.at;
		else if (a.phase === "end") start = null;
	}
	return start;
}

// the roles of the other agents that ran a command or made an edit between since and now
export function othersBusy(root, sessionId, agent, since, now = Date.now()) {
	const roles = new Set();
	const open = new Map();
	for (const a of readActivity(root, sessionId)) {
		if (a.agent === agent || !a.role) continue;
		if (a.phase === "edit" && a.at >= since && a.at <= now) roles.add(a.role);
		else if (a.phase === "start") open.set(a.agent, a);
		else if (a.phase === "end") {
			const s = open.get(a.agent);
			open.delete(a.agent);
			if (s && s.at <= now && a.at >= since) roles.add(a.role);
		}
	}
	for (const s of open.values()) if (s.at <= now && s.at + OPEN_FOR_MS >= since) roles.add(s.role);
	return [...roles];
}

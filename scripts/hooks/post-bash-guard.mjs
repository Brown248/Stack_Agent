#!/usr/bin/env node
// After a shell command: the guard on the files that changed outside the edit tools since the last check, so a
// `sed -i`, a codemod, or a generator gets the same feedback right away that an Edit gets. Files are compared by git
// blob id with what the guard hooks last saw (the files left dirty when the session started, then each check, and
// each file the after-edit hook checked), so a violation is reported once, after the command that made it. The Stop
// hook and CI still check every changed file.
//
// The changed files are read for the whole git repository and each is checked by the project it belongs to (the
// nearest folder above it with a guard config), so a command run from the top of a monorepo still reaches the
// projects inside it.
import fs from "node:fs";
import path from "node:path";
import { baselineVersion, compareToBaseline, loadConfig, runGuard } from "../guard.mjs";
import { ConfigError, readJson, realPath, toPosix } from "../lib/files.mjs";
import { changedFiles, gitTop } from "../lib/fingerprint.mjs";
import { isBoardFile, mayEdit, roleOf } from "../lib/team.mjs";
import { commandStart, noteActivity, officeTreeState, othersBusy } from "./office-activity.mjs";
import { officeOf } from "./office-context.mjs";
import { findUp, readHookInput } from "./read-input.mjs";
import { blobIds, noteReport, readOfficeSeen, readSeen, noteDenial, readStart, seenLogOffset, writeOfficeSeen, writeSeen } from "./session-record.mjs";

const CONFIG = ".stack-agent/guard.config.json";
// past this many changed files (a checkout, an install into a tracked folder) the guard check is left to the Stop hook (the office check still runs)
const MAX_FILES = 2000;
// the office report names this many files, then counts the rest
const MAX_LISTED = 40;

const input = readHookInput();
// real paths on both sides: git reports the top with long names, a Windows temp folder may be an 8.3 short name
const cwd = realPath(input.cwd ?? process.cwd());
const gitRoot = gitTop(cwd);
const top = gitRoot ? realPath(gitRoot) : null;
const changed = top ? (changedFiles(top) ?? []) : [];
const failures = [];
// a team role's shell command may not change files outside its area (the office, scripts/lib/team.mjs); this cannot undo it
const role = roleOf(input.agent_type);
const outsideArea = [];
const officeNotes = [];
let officeRoot = null;
if (role) officeCheck();
if (changed.length <= MAX_FILES) {
	// project root -> its changed files, relative to that root
	const byRoot = new Map();
	const rootOf = new Map();
	for (const rel of changed) {
		const abs = path.join(top, rel);
		const dir = path.dirname(abs);
		if (!rootOf.has(dir)) rootOf.set(dir, findUp(dir, CONFIG));
		const root = rootOf.get(dir);
		if (!root) continue;
		const own = toPosix(path.relative(root, abs));
		if (own.startsWith(".stack-agent/evidence/")) continue;
		try {
			if (!fs.statSync(abs).isFile()) continue;
		} catch {
			continue;
		}
		if (!byRoot.has(root)) byRoot.set(root, []);
		byRoot.get(root).push(own);
	}
	for (const [root, files] of byRoot) {
		const offset = seenLogOffset(root, input.session_id);
		const seen = readSeen(root, input.session_id);
		const ids = blobIds(root, files);
		const fresh = files.filter((f) => ids.has(f) && seen[f] !== ids.get(f));
		writeSeen(root, input.session_id, { ...seen, ...Object.fromEntries(ids) }, offset);
		if (fresh.length) check(root, fresh);
	}
}
if (outsideArea.length && officeRoot) noteDenial(officeRoot, input.session_id, role, "post", `${outsideArea.length} file(s) changed outside the area: ${outsideArea[0]}`);
if (officeNotes.length || outsideArea.length) {
	const outside = outsideArea.length ? `stack-agent office: that command changed files outside ${role}'s area. Revert each one (a deleted file comes back with git restore), or write what is needed on the board for the lead to hand to its owner.\n${outsideArea.slice(0, MAX_LISTED).join("\n")}\n${outsideArea.length > MAX_LISTED ? `... and ${outsideArea.length - MAX_LISTED} more\n` : ""}` : "";
	process.stderr.write(officeNotes.map((n) => `stack-agent office: ${n}\n`).join("") + outside);
	process.exitCode = 2;
}
if (failures.length) {
	process.stderr.write(`stack-agent guard: that command changed files that now break rules. Fix them now, in the code; never raise the baseline.\n${failures.join("\n")}\n`);
	process.exitCode = 2;
}

function check(root, fresh) {
	const prefix = toPosix(path.relative(cwd, root));
	const shown = (file) => (prefix && !prefix.startsWith("..") ? `${prefix}/${file}` : file);
	try {
		const loaded = loadConfig(path.join(root, CONFIG));
		const config = { ...loaded, rules: loaded.rules.filter((r) => r.onEdit !== "skip") };
		const baselinePath = path.resolve(root, config.baseline ?? ".stack-agent/guard-baseline.json");
		const baseline = fs.existsSync(baselinePath) ? readJson(baselinePath, "guard baseline") : {};
		const violations = runGuard({ root, config, files: fresh });
		const { failing } = compareToBaseline(violations, baseline.counts ?? {}, fresh, fs.existsSync(baselinePath) ? baselineVersion(baseline) : undefined);
		const keys = new Set(failing.map((f) => `${f.rule}|${f.file}`));
		const reported = violations.filter((v) => keys.has(`${v.rule}|${v.file}`));
		if (reported.length) noteReport(root, input.session_id, reported.map((v) => ({ file: v.file, line: v.line, rule: v.rule })));
		for (const v of reported) failures.push(`${shown(v.file)}:${v.line} [${v.rule}] ${v.message}\n  found: ${v.detail}\n  fix: ${v.fix}`);
	} catch (err) {
		if (!(err instanceof ConfigError)) throw err;
		process.stderr.write(`stack-agent guard: config error in ${shown(CONFIG)}: ${err.message}\n`);
		process.exitCode = 1;
	}
}


// The office check, for a team role only. It finds the team file the way the edit hook does (walking up from the working
// folder), judges with the copy saved when the role first acted if the file was changed or removed since, and looks at
// every file that changed since THIS agent's last command, deleted and moved ones included: its own seen record, apart
// from the guard's, so another agent's command never hides a change. It is path matching only, so it runs whatever
// the number of changed files.
function officeCheck() {
	try {
		const office = officeOf({ ...input, cwd }, cwd, undefined);
		if (!office) return;
		officeRoot = office.root;
		if (office.tamper) officeNotes.push(`team.md was ${office.tamper === "removed" ? "removed" : "changed"} by ${role}; restore it (the rules in force are the ones it had when ${role} started working)`);
		if (!top) return;
		const teamRoot = realPath(office.root);
		const now = officeTreeState(top, teamRoot);
		const agentKey = input.agent_id ?? role;
		// the before-shell hook saved the tree as this command started; without that (an older hook), start from this
		// agent's last command, or for its first from what the guard last saw and the files deleted when the session began
		let seen = readOfficeSeen(teamRoot, input.session_id, agentKey);
		if (!seen) {
			const start = readStart(teamRoot, input.session_id);
			seen = { ...Object.fromEntries(Object.entries(start?.dirty ?? {}).filter(([, v]) => v === "deleted")), ...readSeen(teamRoot, input.session_id) };
		}
		writeOfficeSeen(teamRoot, input.session_id, agentKey, now);
		const started = commandStart(teamRoot, input.session_id, agentKey);
		noteActivity(teamRoot, input.session_id, agentKey, role, "end");
		// another role that was busy while this command ran answers for the files in its own area
		const busy = started === null ? [] : othersBusy(teamRoot, input.session_id, agentKey, started);
		for (const [rel, state] of Object.entries(now)) {
			if (seen[rel] === state || isBoardFile(rel)) continue; // every role writes the board
			const verdict = office.team.problems.length ? { ok: false, reason: `.stack-agent/team.md has problems, so ${role} edits nothing: ${office.team.problems.join("; ")}` } : mayEdit(office.team, role, rel, teamRoot);
			if (verdict.ok) continue;
			if (!office.team.problems.length && busy.some((other) => mayEdit(office.team, other, rel, teamRoot).ok)) continue;
			outsideArea.push(`${rel}${state === "deleted" ? " (deleted or moved away)" : ""}: ${verdict.reason}`);
		}
	} catch {}
}

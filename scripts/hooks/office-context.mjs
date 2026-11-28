// Shared by the hooks that enforce the office (scripts/lib/team.mjs): who is calling, and which team file applies.
// The hook input carries agent_type for a subagent or teammate and nothing for the main session, so the main session
// and any agent that is not one of the office roles (Explore, a custom agent) get null here and are never touched.
import fs from "node:fs";
import path from "node:path";
import { TEAM_FILE, parseTeam, roleOf } from "../lib/team.mjs";
import { readTeamSnapshot, saveTeamSnapshot, teamSnapshotFile } from "./session-record.mjs";

// the nearest folder at or above startDir where `has(dir)` holds, else null
function findUpWhere(startDir, has) {
	let dir = path.resolve(startDir);
	for (;;) {
		if (has(dir)) return dir;
		const parent = path.dirname(dir);
		if (parent === dir) return null;
		dir = parent;
	}
}

// The team of one root for this session. The first time a team role acts, the text of team.md is saved; from then on
// that copy is the rule. When the file now differs from it (or is gone) the copy still applies, and `tamper` says
// "changed" or "removed", so a role cannot lift its own limits by rewriting or deleting the file.
function loadTeam(root, sessionId) {
	let text = null;
	try {
		text = fs.readFileSync(path.join(root, TEAM_FILE), "utf8");
	} catch {}
	const saved = readTeamSnapshot(root, sessionId);
	if (saved === null) {
		if (text === null) return null;
		saveTeamSnapshot(root, sessionId, text);
		return { team: parseTeam(text), tamper: null };
	}
	return { team: parseTeam(saved), tamper: text === saved ? null : text === null ? "removed" : "changed" };
}

// { role, team, root, tamper } for a team role in a project that has a team file (or a saved copy of one), else null.
// The team file is found like the edit hook always did: the project root, else the nearest folder above the file or
// the working folder that holds one. Never throws.
export function officeOf(input, startDir, projectRoot) {
	try {
		const role = roleOf(input.agent_type);
		if (!role) return null;
		const cwd = input.cwd ?? process.cwd();
		const has = (dir) => fs.existsSync(path.join(dir, TEAM_FILE)) || fs.existsSync(teamSnapshotFile(dir, input.session_id));
		for (const root of [projectRoot, findUpWhere(startDir ?? cwd, has), findUpWhere(cwd, has)]) {
			if (!root) continue;
			const loaded = loadTeam(root, input.session_id);
			if (loaded) return { role, root, ...loaded };
		}
	} catch {}
	return null;
}

// the person-readable start of every office denial
export const OFFICE_PREFIX = "Office rule: ";

export function problemsReason(role, team) {
	return `${OFFICE_PREFIX}${TEAM_FILE} has problems, so ${role} edits nothing until they are fixed: ${team.problems.join("; ")}`;
}

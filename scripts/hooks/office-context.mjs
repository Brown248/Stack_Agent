// Shared by the hooks that enforce the office (scripts/lib/team.mjs): who is calling, and which team file applies.
// The hook input carries agent_type for a subagent or teammate and nothing for the main session, so the main session
// and any agent that is not one of the office roles (Explore, a custom agent) get null here and are never touched.
import { readTeam, roleOf, TEAM_FILE } from "../lib/team.mjs";
import { findUp } from "./read-input.mjs";

// { role, team, root } for a team role in a project that has a team file, else null. Never throws.
export function officeOf(input, startDir, projectRoot) {
	try {
		const role = roleOf(input.agent_type);
		if (!role) return null;
		const cwd = input.cwd ?? process.cwd();
		for (const root of [projectRoot, findUp(startDir ?? cwd, TEAM_FILE), findUp(cwd, TEAM_FILE)]) {
			if (!root) continue;
			const team = readTeam(root);
			if (team) return { role, team, root };
		}
	} catch {}
	return null;
}

// the person-readable start of every office denial
export const OFFICE_PREFIX = "Office rule: ";

export function problemsReason(role, team) {
	return `${OFFICE_PREFIX}${TEAM_FILE} has problems, so ${role} edits nothing until they are fixed: ${team.problems.join("; ")}`;
}

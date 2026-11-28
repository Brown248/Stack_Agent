#!/usr/bin/env node
import path from "node:path";
import { renderVerdict } from "../lib/messages.mjs";
import { realPath } from "../lib/files.mjs";
import { isBoardFile, mayEdit } from "../lib/team.mjs";
import { FILLED_IN_AT_SETUP, askForProtected, isUncommittedTemplate, protectedWhat } from "./protected-paths.mjs";
import { OFFICE_PREFIX, officeOf, problemsReason } from "./office-context.mjs";
import { dirOf, projectContext } from "./project-context.mjs";
import { readHookInput } from "./read-input.mjs";
import { noteDenial } from "./session-record.mjs";

const input = readHookInput();
const filePath = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
const ctx = projectContext(input, dirOf(filePath, input.cwd));
const deny = (reason) => process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }));

// the office rule: a team role edits only the files team.md gives it. Deny wins over the protected-path ask below.
const office = filePath ? officeOf(input, dirOf(filePath, input.cwd), ctx.root) : null;
let officeReason = null;
if (office) {
	if (office.team.problems.length) officeReason = problemsReason(office.role, office.team);
	else {
		const abs = path.resolve(input.cwd ?? process.cwd(), String(filePath));
		// every role writes the board: the deny reason of mayEdit tells an agent to hand its request on there
		const judge = (file, root) => (isBoardFile(path.relative(root, file)) ? { ok: true } : mayEdit(office.team, office.role, file, root));
		let verdict = judge(abs, office.root);
		// a link inside an area (a junction src/link to test) must not open another area: the real path counts too
		if (verdict.ok) verdict = judge(realPath(abs), realPath(office.root));
		if (!verdict.ok) officeReason = OFFICE_PREFIX + verdict.reason;
	}
}
if (officeReason) {
	noteDenial(office.root, input.session_id, office.role, "edit", officeReason);
	deny(officeReason);
} else {
	const named = protectedWhat(filePath);
	const template = named && FILLED_IN_AT_SETUP.has(named) && isUncommittedTemplate(path.resolve(input.cwd ?? process.cwd(), filePath));
	const what = template ? null : (named ?? ctx.guard(filePath));
	if (what) {
		const verdict = askForProtected(what);
		process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: verdict.decision, permissionDecisionReason: renderVerdict(verdict, ctx.lang) } }));
	}
}
ctx.record();

// What the office hooks stopped, one JSON line each: { at, role, kind: "edit" | "bash" | "post", reason }, in a file per
// session next to the session records (not committed). The hooks write it (hooks/session-record.mjs re-exports these);
// experience.mjs reads it, and so lives with the vendored tools, which do not include the hooks.
import fs from "node:fs";
import path from "node:path";
import { SESSIONS_DIR } from "./fingerprint.mjs";

const safeId = (sessionId) => String(sessionId ?? "default").replace(/[^\w-]/g, "_");
const dirOf = (root) => path.join(root, SESSIONS_DIR);

export const denialsFile = (root, sessionId) => path.join(dirOf(root), `${safeId(sessionId)}.denials.log`);

// best effort: a read-only tree must never make a hook fail
export function noteDenial(root, sessionId, role, kind, reason) {
	try {
		fs.mkdirSync(dirOf(root), { recursive: true });
		fs.appendFileSync(denialsFile(root, sessionId), JSON.stringify({ at: new Date().toISOString(), role, kind, reason: String(reason).slice(0, 300) }) + "\n");
	} catch {}
}

// every denial line of the sessions whose file was touched at or after `sinceMs`
export function readDenials(root, sinceMs = 0) {
	const dir = dirOf(root);
	const out = [];
	for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
		if (!name.endsWith(".denials.log")) continue;
		try {
			const file = path.join(dir, name);
			if (fs.statSync(file).mtimeMs < sinceMs) continue;
			for (const line of fs.readFileSync(file, "utf8").split("\n")) {
				try {
					const d = JSON.parse(line);
					// a session can span tasks: each line counts only from its own time
					if (d && typeof d.kind === "string" && !(Date.parse(d.at) < sinceMs)) out.push(d);
				} catch {}
			}
		} catch {}
	}
	return out;
}

#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { baselineVersion, compareToBaseline, loadConfig, runGuard } from "../guard.mjs";
import { ConfigError, readJson, realPath, toPosix } from "../lib/files.mjs";
import { noteActivity } from "./office-activity.mjs";
import { TEAM_FILE, roleOf } from "../lib/team.mjs";
import { findUp, readHookInput } from "./read-input.mjs";
import { blobIds, noteSeen, replaceTeamSnapshot } from "./session-record.mjs";

const CONFIG = ".stack-agent/guard.config.json";

const input = readHookInput();
const filePath = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
if (filePath) {
	const absFile = path.resolve(input.cwd ?? process.cwd(), filePath);
	// the person edited the team file: the office's saved copy for this session takes the new rules
	if (!roleOf(input.agent_type) && toPosix(absFile).toLowerCase().endsWith(`/${TEAM_FILE}`.toLowerCase())) {
		const teamRoot = path.resolve(path.dirname(absFile), "..");
		try {
			replaceTeamSnapshot(teamRoot, input.session_id, fs.readFileSync(absFile, "utf8"));
		} catch {}
	}
	// a team role's edit: another agent's shell check, running at the same moment, must know this role was busy
	const editor = roleOf(input.agent_type);
	if (editor) {
		const teamRoot = findUp(path.dirname(absFile), TEAM_FILE);
		if (teamRoot) noteActivity(realPath(teamRoot), input.session_id, input.agent_id ?? editor, editor, "edit");
	}
	const root = findUp(path.dirname(absFile), CONFIG);
	if (root) {
		try {
			const loaded = loadConfig(path.join(root, CONFIG));
			const config = { ...loaded, rules: loaded.rules.filter((r) => r.onEdit !== "skip") };
			const baselinePath = path.resolve(root, config.baseline ?? ".stack-agent/guard-baseline.json");
			const baseline = fs.existsSync(baselinePath) ? readJson(baselinePath, "guard baseline") : {};
			const rel = toPosix(path.relative(root, absFile));
			const violations = runGuard({ root, config, files: [rel] });
			// checked here, so the after-shell hook does not report this file again until something else changes it
			const id = blobIds(root, [rel]).get(rel);
			if (id) noteSeen(root, input.session_id, rel, id);
			const { failing } = compareToBaseline(violations, baseline.counts ?? {}, [rel], fs.existsSync(baselinePath) ? baselineVersion(baseline) : undefined);
			if (failing.length) {
				const keys = new Set(failing.map((f) => `${f.rule}|${f.file}`));
				const lines = violations
					.filter((v) => keys.has(`${v.rule}|${v.file}`))
					.map((v) => `${v.file}:${v.line} [${v.rule}] ${v.message}\n  found: ${v.detail}\n  fix: ${v.fix}`);
				process.stderr.write(`stack-agent guard: your edit added rule violations. Fix them now.\n${lines.join("\n")}\n`);
				process.exitCode = 2;
			}
		} catch (err) {
			if (!(err instanceof ConfigError)) throw err;
			process.stderr.write(`stack-agent guard: config error: ${err.message}\n`);
			process.exitCode = 1;
		}
	}
}

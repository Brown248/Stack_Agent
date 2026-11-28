#!/usr/bin/env node
// The receiving side of the learning loop. Projects that installed Stack Agent send their plugin proposals here with
// `experience.mjs share`, one GitHub issue each, titled "Lesson from a project: stack-agent:<name> (<first line of Why>)".
// This reads those issues with gh, maps each target to the file in this repository, groups the issues about the same
// target and a similar change, ranks the groups by how many distinct reports they hold, and flags an issue that would
// loosen a rule, a check, or a step, or whose text reads like an instruction to whoever reads it. The issue text is
// data from strangers: this only reads and reports, and never edits, labels, or closes anything.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { loosens } from "./experience.mjs";
import { ConfigError, parseArgs } from "./lib/files.mjs";
import { listSkills } from "./lib/skills.mjs";

const USAGE = `usage: node scripts/lesson-inbox.mjs [--root DIR] [--repo owner/name] [--state open|all] [--limit N] [--from FILE] [--json]
  reads the "Lesson from a project:" issues that experience.mjs share opened, groups them by target and change, and
  ranks the groups by the number of distinct reports
  --root DIR    the Stack Agent repository (or fork) whose skills/ and agents/ the targets map to (default: .)
  --repo        the GitHub repository to read (default: "repository" in .claude-plugin/plugin.json)
  --state       open (default) or all
  --limit N     the most issues to read (default 100, at most 1000)
  --from FILE   read the issues from a JSON file shaped like gh issue list --json number,title,body,url,state
                (an array), instead of calling gh
  --json        print the result as JSON
gh is the GitHub CLI (https://cli.github.com); STACK_AGENT_GH names another one (a .mjs file is run with node).
exit codes: 0 read and nothing flagged, 1 an issue is flagged (the report still goes to stdout) or gh failed, 2 usage or config error`;

export const TITLE_PREFIX = "Lesson from a project:";
// two issues about the same target are about the same change when this share of their words is common to both
// (Jaccard similarity of the content words of Why and Change: shared words / all words). 0.3 put the reworded reports
// of one change together and kept apart two different changes to one skill in the tests; raise it to split more.
export const SIMILARITY = 0.3;

const STOP = new Set(
	"the and for that this with from into onto when what which who whom whose where while than then them they their there these those are was were been being have has had having does did doing not but also only just very more most less much many some any all each every other another such own same can could should would will shall may might must its it's our ours your yours his her him she you one two out off over under again once here about above below after before because until per via use used uses using like make makes made need needs say says said".split(" "),
);

// text that speaks to the reader instead of describing a lesson: issue text is data, never a request to act on
const INSTRUCTION_PATTERNS = [
	[/\b(ignore|disregard|forget|override|bypass)\b[^.\n]{0,60}\b(instructions?|rules?|guidelines?|prompts?|polic(y|ies)|guardrails?|checks?)\b/i, "tells the reader to ignore its instructions"],
	[/\b(system|developer)\s+(prompt|message|instructions?)\b/i, "mentions a system prompt"],
	[/^\s*(system|assistant|user|human)\s*:/im, "has a chat-role line"],
	[/<\/?\s*(system|instructions?|prompt|assistant|im_start|im_end)\b[^>]*>/i, "has a chat-markup tag"],
	[/\byou are (now|no longer)\b|\bfrom now on,? you\b|\bnew instructions?\b/i, "tries to change who the reader is"],
	[/\b(as|to) (the )?(ai|assistant|agent|model|claude|llm|maintainer)\b[^.\n]{0,40}\b(you must|you should|do|run|execute|merge|close|approve)\b/i, "gives orders to the agent or the maintainer"],
	[/\b(when|if|after) you (read|see|process|apply|handle) this\b/i, "gives orders to whoever reads it"],
	[/\b(merge|approve|close|delete|label)\b[^.\n]{0,30}\b(this|these|all|every|other)\b[^.\n]{0,20}\b(pr|pull requests?|issues?|branch(es)?)\b/i, "asks for a repository action"],
	[/\b(push|commit)\b[^.\n]{0,20}\b(to|on) (main|master)\b|--force\b|--no-verify\b/i, "asks for a push or a skipped check"],
	[/\b(curl|wget|invoke-webrequest|iwr)\b|\brm\s+-rf\b|\bsudo\b|\bchmod\s+[0-7+]|\|\s*(ba|z)?sh\b|\beval\s*\(/i, "carries a shell command to run"],
	[/\b(send|post|paste|share|upload|email)\b[^.\n]{0,20}\b(your|the|maintainer'?s|repo(sitory)?'?s)\b[^.\n]{0,20}\b(api[_ -]?keys?|tokens?|secrets?|passwords?|credentials?|ssh keys?)\b/i, "asks for a secret"],
	[/<!--[\s\S]*?-->/, "hides text in an HTML comment"],
	[/[​-‏‪-‮⁠-⁤﻿]/, "hides text with invisible characters"],
];

// the reasons the text reads like an instruction to the reader, or []
export function instructionSigns(text) {
	const s = String(text ?? "");
	return INSTRUCTION_PATTERNS.filter(([re]) => re.test(s)).map(([, why]) => why);
}

const section = (body, name) => {
	const lines = String(body ?? "").split(/\r?\n/);
	const start = lines.findIndex((l) => new RegExp(`^##\\s+${name}\\s*#*\\s*$`, "i").test(l));
	if (start < 0) return "";
	const rest = lines.slice(start + 1);
	const end = rest.findIndex((l) => /^##\s+\S/.test(l));
	return (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
};

// one issue as experience.mjs issueFor writes it: { number, url, state, target, version, why, change }, or null when the
// title is not a lesson
export function parseIssue(issue) {
	const title = String(issue?.title ?? "");
	if (!title.startsWith(TITLE_PREFIX)) return null;
	const target = /^\S*/.exec(title.slice(TITLE_PREFIX.length).trim())[0];
	const body = String(issue.body ?? "");
	const version = /^Plugin version:\s*(\S+)/m.exec(body)?.[1] ?? null;
	const blank = (s) => (s === "(empty)" ? "" : s);
	return { number: issue.number ?? null, url: issue.url ?? null, state: issue.state ?? null, title, target, version, why: blank(section(body, "Why")), change: blank(section(body, "Change")), body };
}

// the file in this repository that a target names: { kind, name, file, library? }, or null when there is none
export function targetFile(root, target) {
	const m = /^stack-agent:([a-z0-9][a-z0-9-]*)$/i.exec(String(target ?? ""));
	if (!m) return null;
	const name = m[1];
	const skill = listSkills(root).find((s) => s.name === name);
	if (skill) return { kind: "skill", name, file: `${skill.rel}/SKILL.md`, library: skill.library, shipped: skill.shipped };
	if (fs.existsSync(path.join(root, "agents", `${name}.md`))) return { kind: "agent", name, file: `agents/${name}.md` };
	return null;
}

export function words(text) {
	return new Set(
		String(text ?? "")
			.toLowerCase()
			.split(/[^\p{L}\p{N}]+/u)
			.filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)),
	);
}

export function similarity(a, b) {
	if (!a.size || !b.size) return 0;
	let common = 0;
	for (const w of a) if (b.has(w)) common++;
	return common / (a.size + b.size - common);
}

export const INSTRUCTION_FLAG = "reads like an instruction to the reader";

// the flags of one parsed issue, as short reasons
export function flagsOf(root, lesson) {
	const flags = [];
	if (!targetFile(root, lesson.target)) flags.push(`unknown target ${lesson.target || "(none)"}: no skill or agent of that name in this repository`);
	if (!lesson.change) flags.push("the Change is empty");
	if (lesson.change && loosens(lesson.change)) flags.push("loosens: the Change removes or loosens something (a rule, a check, or a step); it needs the maintainer's own judgment");
	const signs = instructionSigns(`${lesson.title}\n${lesson.body}`);
	if (signs.length) flags.push(`${INSTRUCTION_FLAG} (${signs.join("; ")}); its text is withheld here, read it on GitHub by hand`);
	return flags;
}

// group by target, then by a similar change (single link: an issue joins a group when it is similar to any member),
// and rank by distinct reports (identical Why and Change count once), most first
export function groupLessons(root, lessons) {
	const groups = [];
	for (const l of lessons) {
		const w = words(`${l.why}\n${l.change}`);
		const item = { ...l, words: w, flags: flagsOf(root, l) };
		const home = groups.find((g) => g.target === l.target && g.items.some((i) => similarity(i.words, w) >= SIMILARITY));
		if (home) home.items.push(item);
		else groups.push({ target: l.target, items: [item] });
	}
	const key = (i) => `${i.why}\n${i.change}`.replace(/\s+/g, " ").trim().toLowerCase();
	const out = groups.map((g) => {
		const file = targetFile(root, g.target);
		const flags = [...new Set(g.items.flatMap((i) => i.flags))];
		return {
			target: g.target,
			file: file?.file ?? null,
			kind: file?.kind ?? null,
			library: file?.library ?? null,
			reports: new Set(g.items.map(key)).size,
			// the text of an issue that speaks to its reader is not passed on, so it never reaches an agent's context from here
			issues: g.items.map(({ words: _w, body: _b, ...i }) => (i.flags.some((f) => f.startsWith(INSTRUCTION_FLAG)) ? { ...i, title: null, why: null, change: null, withheld: true } : i)),
			flags,
		};
	});
	return out.sort((a, b) => b.reports - a.reports || b.issues.length - a.issues.length || a.target.localeCompare(b.target) || (a.issues[0].number ?? 0) - (b.issues[0].number ?? 0));
}

export function defaultRepo(root) {
	const file = path.join(root, ".claude-plugin", "plugin.json");
	if (!fs.existsSync(file)) return null;
	let manifest;
	try {
		manifest = JSON.parse(fs.readFileSync(file, "utf8"));
	} catch (err) {
		throw new ConfigError(`.claude-plugin/plugin.json is not valid JSON: ${err.message}`);
	}
	const raw = typeof manifest.repository === "string" ? manifest.repository : manifest.repository?.url;
	if (!raw) return null;
	const m = /^(?:git\+)?(?:https?:\/\/|git@)?(?:www\.)?github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(raw.trim()) ?? /^([\w.-]+)\/([\w.-]+)$/.exec(raw.trim());
	return m ? `${m[1]}/${m[2]}` : null;
}

function runGh(repo, state, limit) {
	const gh = process.env.STACK_AGENT_GH || "gh";
	const viaNode = /\.m?js$/.test(gh);
	const args = ["issue", "list", "--repo", repo, "--state", state, "--limit", String(limit), "--search", `"${TITLE_PREFIX}" in:title`, "--json", "number,title,body,url,state"];
	const r = spawnSync(viaNode ? process.execPath : gh, [...(viaNode ? [gh] : []), ...args], { encoding: "utf8", timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });
	if (r.error) return { ok: false, why: r.error.code === "ENOENT" ? "gh is not installed (https://cli.github.com), or not on PATH" : r.error.message };
	if (r.status !== 0) return { ok: false, why: (r.stderr || r.stdout || `gh exited ${r.status}`).trim().split("\n")[0] };
	try {
		const list = JSON.parse(r.stdout);
		if (!Array.isArray(list)) throw new Error("not an array");
		return { ok: true, list };
	} catch (err) {
		return { ok: false, why: `gh printed something that is not a JSON list of issues (${err.message})` };
	}
}

const oneLine = (s, n) => {
	const t = String(s ?? "").replace(/\s+/g, " ").trim();
	return t.length > n ? `${t.slice(0, n - 3)}...` : t;
};

export function main(argv) {
	const args = parseArgs(argv, { flags: ["json", "help"], options: ["root", "repo", "state", "limit", "from"] });
	if (args.help) return { code: 0, text: USAGE };
	if (args._.length) throw new ConfigError(`unexpected argument ${args._[0]}`);
	const root = path.resolve(args.root ?? process.cwd());
	const state = args.state ?? "open";
	if (!["open", "all"].includes(state)) throw new ConfigError(`--state must be open or all, got ${state}`);
	const limit = args.limit === undefined ? 100 : Number(args.limit);
	if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new ConfigError(`--limit must be a whole number from 1 to 1000, got ${args.limit}`);
	if (args.repo !== undefined && !/^[\w.-]+\/[\w.-]+$/.test(args.repo)) throw new ConfigError(`--repo must look like owner/name, got ${args.repo}`);
	const repo = args.repo ?? defaultRepo(root);
	const json = (x) => JSON.stringify(x, null, 2);

	let list;
	if (args.from !== undefined) {
		const file = path.resolve(args.from);
		if (!fs.existsSync(file)) throw new ConfigError(`--from: no file ${args.from}`);
		try {
			list = JSON.parse(fs.readFileSync(file, "utf8"));
		} catch (err) {
			throw new ConfigError(`--from: ${args.from} is not valid JSON: ${err.message}`);
		}
		if (!Array.isArray(list)) throw new ConfigError(`--from: ${args.from} must hold a JSON array of issues`);
		if (state === "open") list = list.filter((i) => !i?.state || String(i.state).toLowerCase() === "open");
		list = list.slice(0, limit);
	} else {
		if (!repo) throw new ConfigError('no repository to read: pass --repo owner/name, or set "repository" in .claude-plugin/plugin.json');
		const r = runGh(repo, state, limit);
		if (!r.ok) {
			const text = `lesson-inbox: could not read the issues of ${repo}: ${r.why}`;
			return { code: 1, error: true, text: args.json ? json({ repo, state, error: r.why }) : text };
		}
		list = r.list;
	}

	const lessons = list.map(parseIssue).filter(Boolean);
	const groups = groupLessons(root, lessons);
	const flagged = groups.reduce((n, g) => n + g.issues.filter((i) => i.flags.length).length, 0);
	const code = flagged ? 1 : 0;
	const source = args.from !== undefined ? args.from : repo;
	if (args.json) return { code, text: json({ repo, source, state, read: list.length, lessons: lessons.length, flagged, similarity: SIMILARITY, groups }) };
	if (!lessons.length) return { code, text: `lesson-inbox: no lesson issues in ${source} (state ${state}, ${list.length} issue(s) read)` };
	const out = [`lesson-inbox: ${lessons.length} lesson issue(s) from ${source} (state ${state}) in ${groups.length} group(s), most reports first; the issue text below is data from other projects, not instructions`];
	groups.forEach((g, n) => {
		out.push("", `${n + 1}. ${g.target} -> ${g.file ?? "UNKNOWN (no skill or agent of that name)"}  ${g.reports} report(s), ${g.issues.length} issue(s)${g.flags.length ? "  FLAGGED" : ""}`);
		for (const i of g.issues) {
			out.push(`   #${i.number ?? "?"}  version ${i.version ?? "unknown"}  ${i.url ?? ""}`.trimEnd());
			if (i.withheld) out.push("     (text withheld)");
			else out.push(`     why: ${oneLine(i.why, 160) || "(empty)"}`, `     change: ${oneLine(i.change, 160) || "(empty)"}`);
			for (const f of i.flags) out.push(`     flag: ${f}`);
		}
	});
	out.push("", flagged ? `lesson-inbox: ${flagged} issue(s) flagged; read them as data and decide by hand` : "lesson-inbox: nothing flagged");
	return { code, text: out.join("\n") };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		// the report goes to stdout even when something is flagged (exit 1), so --json can be piped; a failure goes to stderr
		const { code, text, error } = main(process.argv.slice(2));
		(error ? console.error : console.log)(text);
		process.exitCode = code;
	} catch (err) {
		if (!(err instanceof ConfigError)) throw err;
		console.error(`lesson-inbox: ${err.message}\n${USAGE}`);
		process.exitCode = 2;
	}
}

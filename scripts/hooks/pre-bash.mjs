#!/usr/bin/env node
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeVerdict, renderVerdict } from "../lib/messages.mjs";
import { realPath } from "../lib/files.mjs";
import { BOARD_FILE, roleOf } from "../lib/team.mjs";
import { OFFICE_PREFIX, officeOf } from "./office-context.mjs";
import { WORKFLOWS_FOLDER, askForProtected, protectedMentioned, protectedWhat, workflowsFolderMentioned } from "./protected-paths.mjs";
import { projectContext } from "./project-context.mjs";
import { findUp, readHookInput } from "./read-input.mjs";
import { noteDenial, writeOfficeSeen } from "./session-record.mjs";
import { noteActivity, officeTreeState } from "./office-activity.mjs";
import { gitTop } from "../lib/fingerprint.mjs";

const WRITERS = /^(sed|perl|ruby|tee|mv|cp|rm|del|erase|unlink|rmdir|rd|ri|find|shred|truncate|dd|Set-Content|Add-Content|Out-File|Remove-Item|Move-Item|Copy-Item|Clear-Content|sc|ac)$/i;
// the hooks' session records and their notes: a command that names them (globs included) and deletes, moves, or
// writes asks, whatever program does it; reading them stays free. A soft barrier, like the evidence files.
const SESSIONS_MENTION = /\.stack-agent[\\/]+evid[^\s'"]*[\\/]+sess|stack-agent-sessions/i;
const CHANGES_FILES = /(^|[\s;&|(])(rm|del|erase|unlink|rmdir|rd|ri|shred|truncate|mv|move|ren|rename|tee|Remove-Item|Move-Item|Rename-Item|Set-Content|Out-File|Clear-Content)(\.exe)?(\s|$)|-delete\b|-exec\b|>|\b(node|python3?|deno|bun|perl|ruby)(\.exe)?\s+-[ecp]\b/i;

const SHELL_TOOLS = ["Bash", "PowerShell"];
const GIT_GLOBAL_WITH_VALUE = ["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env"];
const HOOK_DISABLING_ENV = /^(HUSKY|HUSKY_SKIP_HOOKS|SKIP|PRE_COMMIT_ALLOW_NO_CONFIG|LEFTHOOK|SKIP_HOOKS)=/i;
const NESTED_SHELLS = /^(bash|sh|zsh|dash|pwsh|powershell|cmd)(\.exe)?$/i;

// shell: "bash" (the default) or "powershell". Inside double quotes bash lets a backslash escape the next character and
// PowerShell does not (its escape is the backtick).
export function splitSegments(command, shell = "bash") {
	const segments = [];
	const escape = shell === "powershell" ? "`" : "\\";
	let current = "";
	let quote = null;
	for (let i = 0; i < command.length; i++) {
		const c = command[i];
		if (quote) {
			if (c === escape && quote === '"') {
				current += c + (command[i + 1] ?? "");
				i++;
				continue;
			}
			if (c === quote) quote = null;
			current += c;
		} else if (c === '"' || c === "'") {
			quote = c;
			current += c;
		} else if ((c === "|" || c === "&") && command[i - 1] === ">") {
			current += c; // >| (force overwrite) and >& (to a file, or to a file descriptor) belong to the redirection
		} else if (c === ";" || c === "\n" || c === "|" || c === "&") {
			segments.push(current);
			current = "";
			if ((c === "|" || c === "&") && command[i + 1] === c) i++;
		} else current += c;
	}
	segments.push(current);
	return segments.map((s) => s.trim()).filter(Boolean);
}

function tokenize(segment, shell = "bash") {
	const tokens = [];
	// a word is any run of plain characters and quoted pieces, as in a shell: key="two words" is one token, key=two words.
	// An unterminated quote falls back to the rest of the word as written. In bash a backslash inside double quotes
	// escapes only $ ` " \ (so "C:\Program Files\Git\cmd\git.exe" keeps its backslashes); in PowerShell a backslash is
	// not an escape at all: the backtick is, and a doubled quote is one quote.
	const ps = shell === "powershell";
	const word = ps ? /(?:"(?:`.|""|[^"`])*"|'(?:''|[^'])*'|[^\s"'])+|\S+/g : /(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s"'])+|\S+/g;
	const quoted = ps ? /"((?:`.|""|[^"`])*)"|'((?:''|[^'])*)'/g : /"((?:\\.|[^"\\])*)"|'([^']*)'/g;
	const unescape = ps ? (dq) => dq.replace(/`(.)|""/g, (_, c) => c ?? '"') : (dq) => dq.replace(/\\([$`"\\])/g, "$1");
	for (const m of segment.matchAll(word))
		tokens.push(m[0].replace(quoted, (_, dq, sq) => (dq !== undefined ? unescape(dq) : ps ? sq.replace(/''/g, "'") : sq)));
	return tokens;
}

function isGit(token) {
	return /^(.*[\\/])?git(\.exe)?$/i.test(token);
}

// Words that run the next word as a command, or open a block: git after them is still a git command. Anything else
// before git (echo git push, grep git) makes git an argument, not the command.
const COMMAND_PREFIX = /^(env|sudo|doas|command|exec|nohup|time|nice|ionice|setsid|builtin|xargs|call|if|then|else|elif|do|while|until|!|\{|\()$/i;

// the index of the command word: after env assignments, wrappers, and the options of a wrapper
function commandAt(tokens) {
	let wrapped = false;
	for (let i = 0; i < tokens.length; i++) {
		const t = tokens[i];
		if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) continue;
		if (COMMAND_PREFIX.test(t)) {
			wrapped = true;
			continue;
		}
		if (wrapped && t.startsWith("-")) continue;
		return i;
	}
	return -1;
}

function parseGit(tokens) {
	const i = commandAt(tokens);
	if (i === -1 || !isGit(tokens[i])) return null;
	const env = tokens.slice(0, i);
	const args = tokens.slice(i + 1);
	const globals = [];
	while (args.length && args[0].startsWith("-")) {
		const opt = args.shift();
		const name = opt.split("=")[0];
		if (GIT_GLOBAL_WITH_VALUE.includes(name) && !opt.includes("=")) globals.push(opt + "=" + (args.shift() ?? ""));
		else globals.push(opt);
	}
	const [sub, ...rest] = args;
	return { env, globals, sub, rest };
}

function shortFlags(rest) {
	return rest.filter((t) => /^-[a-zA-Z]+$/.test(t)).join("");
}

function classifyGit({ env, globals, sub, rest }) {
	// git accepts any unambiguous prefix of a long option (--no-verif for --no-verify, --del for --delete), so long
	// options are matched by prefix down to the shortest form git takes for that subcommand
	const long = (name, min) => rest.some((t) => t.length >= min && name.startsWith(t.split("=")[0]));
	if (globals.some((g) => /^(-c|--config-env)=?core\.hookspath=/i.test(g)))
		return makeVerdict("deny", "deny.hookspath-override");
	// an alias that skips the hooks, set for one command (-c alias.ci=...) or for good (git config alias.ci ...)
	if (globals.some((g) => /^-c=?alias\./i.test(g) && ALIAS_SKIPS_HOOKS.test(g)) || (sub === "config" && rest.some((t) => /^alias\./i.test(t)) && rest.some((t) => ALIAS_SKIPS_HOOKS.test(t))))
		return makeVerdict("deny", "deny.alias-skips");
	// `git config core.hooksPath x` (or `git config set ...`) turns the hooks off for every later command; reading or
	// unsetting it does not
	if (sub === "config" && rest.some((t) => /^core\.hookspath$/i.test(t)) && !rest.some((t) => /^(--get|--get-all|--get-regexp|--unset|--unset-all|--list|-l|get|unset|list)$/.test(t)))
		return makeVerdict("deny", "deny.hookspath-config");
	if ((sub === "commit" || sub === "push" || sub === "merge") && env.some((e) => HOOK_DISABLING_ENV.test(e)))
		return makeVerdict("deny", "deny.env-hooks", { env: env.join(" "), sub });
	if ((sub === "commit" || sub === "push" || sub === "merge" || sub === "am" || sub === "rebase") && long("--no-verify", 8))
		return makeVerdict("deny", "deny.no-verify", { sub });
	if (sub === "commit" && shortFlags(rest).includes("n"))
		return makeVerdict("deny", "deny.commit-n");
	if (sub === "push") {
		const forced = shortFlags(rest).includes("f") || rest.some((t) => t === "--force" || t.startsWith("--force-") || /^\+/.test(t) || /^[^-][^:]*:\+/.test(t)) || long("--mirror", 3);
		if (forced) return makeVerdict("ask", "ask.force-push");
		const deletes = shortFlags(rest).includes("d") || long("--delete", 4) || long("--prune", 5) || rest.some((t) => /^:[^:]+$/.test(t));
		if (deletes) return makeVerdict("ask", "ask.push-delete");
	}
	if (sub === "reset" && (long("--hard", 3) || long("--merge", 4) || long("--keep", 3)))
		return makeVerdict("ask", "ask.reset-hard");
	if (sub === "clean" && (shortFlags(rest).includes("f") || long("--force", 3)))
		return makeVerdict("ask", "ask.clean");
	const onlyUnstages = sub === "restore" && (rest.includes("--staged") || rest.includes("-S")) && !rest.includes("--worktree") && !rest.includes("-W");
	if ((sub === "checkout" || sub === "restore") && !onlyUnstages && rest.some((t) => t === "." || t === ":/" || t === "*"))
		return makeVerdict("ask", "ask.discard-all");
	// -d alone refuses to delete a branch whose commits are not merged anywhere; -D or --delete --force deletes them
	if (sub === "branch" && (shortFlags(rest).includes("D") || ((shortFlags(rest).includes("d") || long("--delete", 5)) && (shortFlags(rest).includes("f") || long("--force", 6)))))
		return makeVerdict("ask", "ask.branch-delete");
	// these point an existing branch somewhere else; its old commits survive only in the reflog. -M (force rename)
	// is left alone: `git branch -M main` is the usual first step of a new repository.
	const branchFlags = shortFlags(rest.filter((t, i) => !/^--(sort|format|contains|no-contains|merged|no-merged|points-at|set-upstream-to)$/.test(rest[i - 1] ?? "")));
	const forceMoves =
		(sub === "branch" && (/[fC]/.test(branchFlags) || long("--force", 6))) ||
		(sub === "checkout" && shortFlags(rest).includes("B")) ||
		(sub === "switch" && (shortFlags(rest).includes("C") || long("--force-create", 9)));
	if (forceMoves)
		return makeVerdict("ask", "ask.branch-force-move", { sub });
	if (sub === "stash" && (rest[0] === "clear" || rest[0] === "drop"))
		return makeVerdict("ask", "ask.stash-drop");
	return null;
}

// the shell a nested `pwsh -c` / `bash -c` / `cmd /c` runs its text in
const shellOf = (name) => (/^(pwsh|powershell)(.exe)?$/i.test(name) ? "powershell" : "bash");

// An interpreter given its program as an argument: node -e / -pe / --eval=..., python -c / -Ic / -X utf8 -c,
// py -3 -c, deno eval. Only the interpreter's own options are read, up to the first argument that is not one, so
// a script's flags (node build.js -c x) are not mistaken for it.
const INTERPRETER = /^(.*[\\/])?(node|nodejs|python[\d.]*w?|pythonw|py|deno|bun)(\.exe)?$/i;
const OPTION_WITH_VALUE = /^(-X|-W|-r|--require|--import|--loader|--input-type|--env-file|-Q)$/;
function hasInlineScript(tokens) {
	return tokens.some((t, i) => {
		if (!INTERPRETER.test(t)) return false;
		for (let j = i + 1; j < tokens.length && j < i + 10; j++) {
			const f = tokens[j];
			if (/^-[A-Za-z]*[ecp]$/.test(f) || /^--(eval|print)(=|$)/.test(f)) return true;
			if (j === i + 1 && f === "eval") return true;
			if (OPTION_WITH_VALUE.test(f)) j++;
			else if (!f.startsWith("-")) return false;
		}
		return false;
	});
}
// git reads config from the environment too: GIT_CONFIG_PARAMETERS carries "key=value" pairs and GIT_CONFIG_KEY_<n> names
// a key, so either one can set core.hooksPath without a -c on the command line
const GIT_CONFIG_HOOKSPATH = /^(?:export\s+)?GIT_CONFIG_(?:KEY_\d+|PARAMETERS)=.*core\.hookspath/i;
// an alias that runs a commit or push without its hooks: `git ci` then needs no flag at all
const ALIAS_SKIPS_HOOKS = /--no-verif|\b(?:commit|push|merge|am|rebase)\b(?:\s+\S+)*?\s+-[a-zA-Z]*n[a-zA-Z]*(?:\s|$)/;
// the repo's local git hooks are in no diff, so changing one turns the gate off without a trace (.husky is committed,
// so it is reviewed like any other file and is left alone)
const GIT_HOOKS = /(?:^|[^\w.-])\.git[\\/]hooks(?:[\\/]|[^\w.-]|$)/;
const HOOK_CHANGERS = /^(chmod|chown|ln|install|touch|rename|ren|move|mv|cp|rm|del|erase|unlink|rmdir|rd|ri|shred|truncate|sed|perl|ruby|tee|dd|find|Set-Content|Add-Content|Out-File|Remove-Item|Move-Item|Copy-Item|Clear-Content|Rename-Item|sc|ac)(\.exe)?$/i;
const DELETERS = /^(rm|rmdir|rd|del|erase|Remove-Item|ri)(\.exe)?$/i;
const DELETE_CALL = /\b(rmSync|rmdirSync|rmdir|rm|rmtree|removedirs|unlinkSync|unlink|remove|Remove-Item)\s*\(/;

// extra: optional (token) => what | null for paths only known at run time (a custom evidenceDir, E4)
// inProject: false outside a Stack Agent project. The git rules and the workflows-folder rule are about a repo's
// own gates, so they apply only where Stack Agent is set up; the rules about Stack Agent's own files always apply.
export function classify(command, depth = 0, extra = () => null, { inProject = true, shell = "bash" } = {}) {
	const protectedAt = (t) => protectedWhat(t) ?? extra(t);
	const text = String(command ?? "");
	if (SESSIONS_MENTION.test(text) && (CHANGES_FILES.test(text) || splitSegments(text, shell).some((s) => hasInlineScript(tokenize(s, shell)))))
		return askForProtected("the Stop hook's session record");
	for (const segment of splitSegments(String(command ?? ""), shell)) {
		const tokens = tokenize(segment, shell);
		if (tokens.includes("--allow-increase"))
			return makeVerdict("ask", "ask.allow-increase");
		const redirected = tokens.flatMap((t, i) => {
			const glued = /^\d*>>?(.+)$/.exec(t);
			if (glued) return [glued[1]];
			return /^\d*>>?$/.test(t) && tokens[i + 1] ? [tokens[i + 1]] : [];
		});
		const redirectHit = redirected.find((t) => protectedAt(t));
		if (redirectHit) return askForProtected(protectedAt(redirectHit));
		if (inProject) {
			if (tokens.some((t) => GIT_CONFIG_HOOKSPATH.test(t)))
				return makeVerdict("deny", "deny.hookspath-gitconfig-env");
			if (tokens[0] === "export" && tokens.slice(1).some((t) => HOOK_DISABLING_ENV.test(t)))
				return makeVerdict("deny", "deny.export-env", { env: tokens.join(" ") });
			const hooksTouched = redirected.some((t) => GIT_HOOKS.test(t)) || (tokens.some((t) => GIT_HOOKS.test(t)) && tokens.some((t) => HOOK_CHANGERS.test(t))) || (hasInlineScript(tokens) && GIT_HOOKS.test(segment));
			if (hooksTouched)
				return makeVerdict("ask", "ask.git-hooks");
		}
		const target = tokens.find((t) => protectedAt(t));
		// an interpreter given its program as an argument: node -e / -pe / --eval=..., python -c / -Ic, py -3 -c, deno eval
		const inlineScript = hasInlineScript(tokens);
		if (target && tokens.some((t) => WRITERS.test(t))) return askForProtected(protectedAt(target));
		const deletesWorkflows =
			(tokens.some((t) => DELETERS.test(t)) && tokens.some((t) => WORKFLOWS_FOLDER.test(t))) ||
			(inlineScript && DELETE_CALL.test(segment) && workflowsFolderMentioned(segment));
		if (deletesWorkflows && inProject)
			return makeVerdict("ask", "ask.workflows-delete");
		// the raw segment too: tokenizing drops a backslash inside double quotes ("\e"), but Python keeps it in the path
		const scripted = inlineScript && ([...tokens, segment].map(protectedMentioned).find(Boolean) ?? tokens.map((t) => extra.mentions?.(t)).find(Boolean));
		if (scripted) return askForProtected(scripted);
		const shellAt = tokens.findIndex((t) => NESTED_SHELLS.test(t));
		if (shellAt !== -1 && depth < 3) {
			const inner = tokens.slice(shellAt + 1).filter((t) => !/^-(c|Command|EncodedCommand|NoProfile|NonInteractive|lc|ic)$/i.test(t) && !/^\/c$/i.test(t)).join(" ");
			const nested = classify(inner, depth + 1, extra, { inProject, shell: shellOf(tokens[shellAt]) });
			if (nested) return nested;
		}
		const git = inProject && parseGit(tokens);
		if (git) {
			const verdict = classifyGit(git);
			if (verdict) return verdict;
		}
	}
	return null;
}

// The office rules for a shell command run by a team role. Only the person (the main session) commits, so any team role
// is denied the git commands that move history or branches, and the commands that make links (a junction src/link to
// test would carry a write past the area check). A role that owns nothing (reviewer, team-security) is also denied
// commands that plainly write files. BEST EFFORT: a shell can write in more ways than a list can name (a script, an
// interpreter, `git checkout -- file`, a git alias, eval), so this stops the plain cases; the edit hook and the
// after-command check in post-bash-guard.mjs are the real fence. Returns the reason to show the model, or null.
const WRITE_COMMANDS = /^((rm|mv|cp|tee|touch|mkdir|rmdir|del|erase|copy|move|ren|rename|md|rd|Set-Content|Add-Content|Out-File|Remove-Item|New-Item|Move-Item|Copy-Item)(\.exe)?|ni|ri|mi|cpi|sc|ac)$/i;
const PS_WRITERS = /^(Set-Content|Add-Content|Out-File|Remove-Item|New-Item|Move-Item|Copy-Item|ni|ri|mi|cpi|sc|ac)$/i;
const CMD_BUILTINS = /^(del|erase|copy|move|ren|rename|md|mkdir|rd|rmdir)(\.exe)?$/i;
// the team file, and the hooks' session records that hold the copy of it the hooks judge by
const OFFICE_FILES = /team\.md|stack-agent-sessions|\.stack-agent[\\/]+evid[^\s'"]*[\\/]+sess/i;
const LINK_TOOLS = /^(ln|mklink)(\.exe)?$/i;
const PS_LINK = /-(ItemType|Type|it)\b[:\s=]*["']?(Junction|SymbolicLink|SymLink|HardLink)/i;
// A path counts as temp when it is a temp name ($TMP, %TEMP%, $env:TEMP, /tmp, /dev/null) or resolves under the OS temp
// folder, but never when it is inside the project: a project can itself live under the temp folder (a checkout in
// %TEMP% or a CI runner's /tmp), and then every project file would pass. The name is expanded and the path resolved
// first, so `$TMP/../src/a.js` is judged as src/a.js. Relative paths resolve against the session's folder, not the hook's.
const TEMP_VAR = /^(?:\$\{?(?:TMP|TEMP|TMPDIR)\}?|\$env:(?:TEMP|TMP)|%(?:TEMP|TMP)%)(?=$|[\\/])/i;
const inside = (child, parent) => {
	const rel = path.relative(parent, child);
	return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};
const tempCheck = ({ cwd, root } = {}) => (t) => {
	let p = String(t).replace(/^["']|["']$/g, "");
	if (p === "/dev/null" || /^nul$/i.test(p)) return true;
	p = p.replace(TEMP_VAR, () => os.tmpdir()).replace(/^\/tmp(?=\/|$)/, () => os.tmpdir());
	const abs = realPath(path.resolve(cwd ?? process.cwd(), p));
	if (root && inside(abs, realPath(root))) return false;
	return inside(abs, realPath(os.tmpdir()));
};
// every file a redirection in these tokens writes: > >> >| &> N> and >& file (but >&2 and 2>&1 only copy a descriptor)
function redirectTargets(tokens) {
	return tokens.flatMap((t, i) => {
		const m = /^(?:\d*|&)>>?([|&]?)(.*)$/.exec(t);
		if (!m) return [];
		const target = m[2] || tokens[i + 1] || "";
		if (!target || (m[1] === "&" && /^(\d+|-)$/.test(target))) return [];
		return [target];
	});
}
const PS_SWITCHES = /^(force|recurse|confirm|whatif|nonewline|append|passthru|noclobber|verbose|debug|usetransaction|container|nooverwrite)$/;
// the named and the positional arguments of a PowerShell cmdlet call
function psParams(rest) {
	const named = {};
	const positional = [];
	for (let i = 0; i < rest.length; i++) {
		const m = /^-([A-Za-z]+)(?::(.*))?$/.exec(rest[i]);
		if (!m) {
			positional.push(rest[i]);
			continue;
		}
		const name = m[1].toLowerCase();
		if (m[2] !== undefined) named[name] = m[2];
		else if (PS_SWITCHES.test(name)) named[name] = true;
		else named[name] = rest[++i] ?? "";
	}
	return { named, positional };
}
// the paths a PowerShell writer would change: its destination (and the source of a move), not any argument at all
function psDestinations(name, rest) {
	const { named, positional } = psParams(rest);
	const pick = (...fulls) => {
		for (const full of fulls) for (const [k, v] of Object.entries(named)) if (typeof v === "string" && k.length >= 2 && full.startsWith(k)) return v;
		return undefined;
	};
	const cmdlet = name.toLowerCase();
	let list;
	if (/^(copy-item|cpi|move-item|mi)$/.test(cmdlet)) {
		const dest = pick("destination");
		const source = pick("path", "literalpath");
		list = [dest ?? (source !== undefined ? positional[0] : positional.at(-1))];
		if (/^(move-item|mi)$/.test(cmdlet)) list.push(source, ...positional);
	} else if (/^(new-item|ni)$/.test(cmdlet)) list = [pick("path", "literalpath") ?? positional[0] ?? pick("name")];
	else list = [pick("path", "filepath", "literalpath") ?? positional[0]];
	return list.filter((x) => x !== undefined).flatMap((x) => x.split(",")).map((x) => x.trim()).filter(Boolean);
}
// cp and mv operands, with `-t DIR`, `-tDIR`, `--target-directory DIR`, and `--target-directory=DIR` taken apart
function copyOperands(rest) {
	const operands = [];
	let target;
	for (let i = 0; i < rest.length; i++) {
		const t = rest[i];
		let m;
		if (/^-[A-Za-z]*t$/.test(t) || t === "--target-directory") target = rest[++i];
		else if ((m = /^--target-directory=(.*)$/.exec(t)) || (m = /^-t(.+)$/.exec(t))) target = m[1];
		else if (!t.startsWith("-")) operands.push(t);
	}
	return { operands, target };
}
const GIT_NEVER_FOR_ROLES = ["commit", "push", "merge", "rebase", "reset", "cherry-pick", "revert", "am", "pull", "commit-tree", "update-ref"];

export function officeBashReason(command, role, team, depth = 0, where = {}) {
	const shell = where.shell ?? "bash";
	const isTempPath = tempCheck(where);
	const entry = team?.roles.get(role);
	const writesNothing = Boolean(entry) && entry.owns.length === 0;
	const who = `${OFFICE_PREFIX}${role}`;
	// the rules in team.md and the copy the hooks keep of it are not for a role to touch, from the shell either
	if (team && OFFICE_FILES.test(String(command ?? ""))) return `${who} may not name .stack-agent/team.md or the hooks' session records in a command: the rules it works under are not its to change. Write the request on ${BOARD_FILE} for the lead`;
	for (const segment of splitSegments(String(command ?? ""), shell)) {
		const tokens = tokenize(segment, shell);
		const git = parseGit(tokens);
		if (git) {
			const flags = shortFlags(git.rest);
			const longOpt = (name, min) => git.rest.some((t) => t.length >= min && name.startsWith(t.split("=")[0]));
			const bad =
				GIT_NEVER_FOR_ROLES.includes(git.sub) ||
				(git.sub === "worktree" && git.rest[0] === "add") ||
				((git.sub === "checkout" || git.sub === "switch") && (/[bBcC]/.test(flags) || longOpt("--orphan", 4) || longOpt("--create", 4) || longOpt("--force-create", 9))) ||
				(git.sub === "branch" && (/[DfC]/.test(flags) || longOpt("--force", 4)));
			if (bad) return `${who} may not run git ${git.sub} ${git.rest.join(" ")}`.trim() + ": only the person commits or moves branches. Say what is done and let them do it";
		}
		const at = commandAt(tokens);
		const name = tokens[at]?.replace(/^.*[\\/]/, "");
		if (name && (LINK_TOOLS.test(name) || (/^(New-Item|ni)$/i.test(name) && PS_LINK.test(segment))))
			return `${who} may not make links (${name}): a link inside one area can lead into another. Say what is needed and let the lead hand it on`;
		const shellAt = tokens.findIndex((t) => NESTED_SHELLS.test(t));
		if (shellAt !== -1 && depth < 3) {
			const nested = officeBashReason(tokens.slice(shellAt + 1).filter((t) => !/^-(c|Command|NoProfile|NonInteractive|lc|ic)$/i.test(t) && !/^\/c$/i.test(t)).join(" "), role, team, depth + 1, { ...where, shell: shellOf(tokens[shellAt]) });
			if (nested) return nested;
		}
		if (!writesNothing) continue;
		const refuse = (what) => `${who} edits nothing, so it may not ${what} in the project. Report what you found and let the lead hand the change on. (Writing to a temp folder or /dev/null is fine.)`;
		const targets = redirectTargets(tokens);
		const file = targets.find((t) => !isTempPath(t));
		if (file) return refuse(`redirect output to ${file}`);
		if (!name) continue;
		const redirected = new Set(targets);
		const rest = tokens.slice(at + 1).filter((t) => !/^\d*>>?/.test(t) && !redirected.has(t));
		if (/^sed(\.exe)?$/i.test(name) && rest.some((t) => /^-[a-zA-Z]*i/.test(t) || /^--in-place/.test(t)))
			return refuse("edit a file with sed -i");
		if (WRITE_COMMANDS.test(name)) {
			// PowerShell cmdlets take named parameters, so what counts is the destination, not any argument
			if (PS_WRITERS.test(name)) {
				const dests = psDestinations(name, rest);
				if (!dests.length || dests.some((t) => !isTempPath(t))) return refuse(`run ${name}`);
			} else {
				let operands = rest.filter((t) => !t.startsWith("-"));
				// cmd switches (del /q, rd /s) are not paths
				if (CMD_BUILTINS.test(name)) operands = operands.filter((t) => !/^\/[A-Za-z?]$/.test(t));
				let checked = operands;
				if (/^(cp|mv)(\.exe)?$/i.test(name)) {
					const copy = copyOperands(rest);
					checked = copy.target !== undefined ? [copy.target, ...(/^mv/i.test(name) ? copy.operands : [])] : /^cp/i.test(name) ? copy.operands.slice(-1) : copy.operands;
				} else if (/^copy(\.exe)?$/i.test(name)) checked = operands.slice(-1);
				if (checked.some((t) => !isTempPath(t))) return refuse(`run ${name}`);
			}
		}
	}
	return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const input = readHookInput();
	const ctx = projectContext(input);
	const role = SHELL_TOOLS.includes(input.tool_name) ? roleOf(input.agent_type) : null;
	const shell = input.tool_name === "PowerShell" ? "powershell" : "bash";
	const office = role ? officeOf(input, undefined, ctx.root) : null;
	const officeReason = role ? officeBashReason(input.tool_input?.command, role, office?.team ?? null, 0, { cwd: input.cwd, root: office?.root ?? ctx.root, shell }) : null;
	const verdict = officeReason
		? { decision: "deny", officeReason }
		: SHELL_TOOLS.includes(input.tool_name) ? classify(input.tool_input?.command, 0, ctx.guard, { inProject: Boolean(ctx.root ?? findUp(input.cwd ?? process.cwd(), ".stack-agent/guard.config.json")), shell }) : null;
	if (verdict?.officeReason) {
		const statsRoot = office?.root ?? ctx.root;
		if (statsRoot) noteDenial(statsRoot, input.session_id, role, "bash", verdict.officeReason);
		process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: verdict.officeReason } }));
	} else if (verdict) {
		process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: verdict.decision, permissionDecisionReason: renderVerdict(verdict, ctx.lang) } }));
	}
	// a team role's command may run: note the tree as it starts, so the after-shell check judges only what changed
	// while it ran, and say this agent is busy, so another agent's check knows who else was working
	if (role && office && !verdict) {
		try {
			const teamRoot = realPath(office.root);
			const top = gitTop(realPath(input.cwd ?? process.cwd()));
			const agent = input.agent_id ?? role;
			if (top) writeOfficeSeen(teamRoot, input.session_id, agent, officeTreeState(realPath(top), teamRoot));
			noteActivity(teamRoot, input.session_id, agent, role, "start");
		} catch {}
	}
	ctx.record();
}

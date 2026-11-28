// The office: a fixed team of roles (agents/team-*.md plus reviewer) and, per project, `.stack-agent/team.md`, which says
// which files each role may edit and which roles are on. The edit hook, `office.mjs`, and the `office` skill all read it
// through this module, so they agree on one set of rules.
//
// .stack-agent/team.md holds one table (text around it is ignored):
//
//   | Role | Owns | On |
//   | --- | --- | --- |
//   | team-builder | src/**, lib/** | yes |
//   | team-security | - | yes |
//
// Owns is a comma-separated list of path globs relative to the project root (`**` any depth, `*` within one folder,
// `?` one character), or `-` for a role that edits nothing. On is yes or no.
import fs from "node:fs";
import path from "node:path";

export const TEAM_FILE = ".stack-agent/team.md";
export const BOARD_FILE = ".stack-agent/office/board.md";
// what the team has learned, kept in the project and committed so every machine and teammate gets it
export const EXPERIENCE_DIR = ".stack-agent/experience";
// the roles the plugin ships; a project can switch one off, not add one
export const ROLES = [
	"team-lead",
	"team-architect",
	"team-builder",
	"team-backend",
	"team-frontend",
	"team-database",
	"team-devops",
	"team-tester",
	"reviewer",
	"team-security",
	"team-docs",
	"team-integrator",
	"team-cartographer",
	"team-rulekeeper",
	"team-auditor",
	"team-coach",
];
// the roles that write product code, config, or schema: a done ticket of theirs needs a passing full verify run
export const CODE_ROLES = ["team-builder", "team-backend", "team-frontend", "team-database", "team-devops", "team-tester", "team-cartographer"];
// the roles whose work is a report or a design note: a done ticket of theirs needs that file
export const REPORT_ROLES = ["reviewer", "team-security", "team-architect", "team-integrator", "team-rulekeeper", "team-auditor", "team-coach"];

// Who is calling, from the hook input's agent_type. An office role is "stack-agent:<role>" (any case), or a bare name
// for the `team-` roles only, since a teammate may carry the bare name. A bare "reviewer" is not one (a user can have
// an agent of that name of their own), and neither is another plugin's "other-plugin:team-builder" or "a:b:reviewer".
export function roleOf(agentType) {
	if (typeof agentType !== "string") return null;
	const parts = agentType.trim().toLowerCase().split(":");
	if (parts.length === 1) return parts[0].startsWith("team-") && ROLES.includes(parts[0]) ? parts[0] : null;
	return parts.length === 2 && parts[0] === "stack-agent" && ROLES.includes(parts[1]) ? parts[1] : null;
}

// A role as a document names it (the team table, a ticket owner): the bare name, with or without the plugin prefix.
export function roleNamed(name) {
	if (typeof name !== "string") return null;
	const bare = name.split(":").pop().trim().toLowerCase();
	return ROLES.includes(bare) ? bare : null;
}

// the board is written by every role; Windows paths do not differ by case
export function isBoardFile(rel) {
	const norm = String(rel).replace(/\\/g, "/");
	return process.platform === "win32" ? norm.toLowerCase() === BOARD_FILE.toLowerCase() : norm === BOARD_FILE;
}

const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function parseTeam(text) {
	const roles = new Map();
	const problems = [];
	const lines = String(text).split(/\r?\n/);
	let inTable = false;
	let sawTable = false;
	for (const line of lines) {
		if (!line.trim().startsWith("|")) { inTable = false; continue; }
		const c = cells(line);
		if (!inTable) {
			if (c.length === 3 && c[0].toLowerCase() === "role" && c[1].toLowerCase() === "owns" && c[2].toLowerCase() === "on") inTable = sawTable = true;
			continue;
		}
		if (c.every((x) => /^:?-+:?$/.test(x))) continue;
		if (c.length !== 3) { problems.push(`a row has ${c.length} cells, not 3: ${line.trim()}`); continue; }
		const role = roleNamed(c[0]);
		if (!role) { problems.push(`${c[0]} is not a role (the roles are ${ROLES.join(", ")})`); continue; }
		if (roles.has(role)) { problems.push(`${role} is listed twice`); continue; }
		const on = c[2].toLowerCase();
		if (on !== "yes" && on !== "no") { problems.push(`${role}: On must be yes or no, not ${c[2]}`); continue; }
		const owns = c[1] === "-" ? [] : c[1].split(",").map((g) => g.trim().replace(/\\/g, "/").replace(/^\.\//, "")).filter(Boolean);
		for (const g of owns) if (g.startsWith("/") || /^[a-z]:/i.test(g) || g.split("/").includes("..")) problems.push(`${role}: ${g} must be a path inside the project`);
		roles.set(role, { owns, on: on === "yes" });
	}
	// a file with no table is not an empty team: nothing in it can be enforced, so it is a problem to fix
	if (!sawTable) problems.push("no team table (a | Role | Owns | On | header row)");
	return { roles, problems };
}

// the team of a project, or null when it has no team file (then nothing is enforced)
export function readTeam(root) {
	const file = path.join(root, TEAM_FILE);
	if (!fs.existsSync(file)) return null;
	return parseTeam(fs.readFileSync(file, "utf8"));
}

export function globToRegExp(glob) {
	let re = "";
	for (let i = 0; i < glob.length; i++) {
		const ch = glob[i];
		if (ch === "*") {
			if (glob[i + 1] === "*") {
				i++;
				if (glob[i + 1] === "/") { i++; re += "(?:.*/)?"; } else re += ".*";
			} else re += "[^/]*";
		} else if (ch === "?") re += "[^/]";
		else re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
	}
	return new RegExp(`^${re}$`, process.platform === "win32" ? "i" : "");
}

// may `role` edit `file` (absolute or relative to root)? { ok, reason }
export function mayEdit(team, role, file, root) {
	if (!team || !role) return { ok: true, reason: "not a team role, or no team file" };
	const entry = team.roles.get(role);
	if (!entry) return { ok: false, reason: `${role} is not in ${TEAM_FILE}, so it edits nothing in this project` };
	if (!entry.on) return { ok: false, reason: `${role} is switched off in ${TEAM_FILE}` };
	const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join("/");
	if (rel.startsWith("..") || path.isAbsolute(rel)) return { ok: false, reason: `${rel} is outside the project; ${role} edits only inside it` };
	if (!entry.owns.length) return { ok: false, reason: `${role} edits nothing: it reports what it finds, and the lead hands the change to the role that owns the file` };
	if (entry.owns.some((g) => globToRegExp(g).test(rel))) return { ok: true, reason: `${rel} is in ${role}'s area` };
	const owner = [...team.roles].find(([r, e]) => r !== role && e.on && e.owns.some((g) => globToRegExp(g).test(rel)))?.[0];
	return { ok: false, reason: `${role} may edit only ${entry.owns.join(", ")}; ${rel} ${owner ? `belongs to ${owner}` : "belongs to no role"}. Write what is needed on ${BOARD_FILE} for the lead to hand on` };
}

// a starting team.md for a project, from the folders it has
// The areas a project's folders suggest. A project with a front end and a back end in separate folders gets
// team-frontend and team-backend and no team-builder; any other project gets one team-builder for all its code.
// team-database is on when there is a schema or migrations, team-devops when there is CI, a container, or deploy files.
export function teamAreas(root) {
	const has = (p) => fs.existsSync(path.join(root, p.replace(/\/\*\*$/, "").replace(/\*.*$/, "")));
	const pick = (list) => list.filter(has);
	const subdirs = (dir) => (fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `${dir}/${e.name}`) : []);
	const apps = [...subdirs("apps"), ...subdirs("packages")];
	const FRONT = /(^|\/)(web|frontend|client|ui|site|www|app-web|dashboard|admin)$/i;
	const BACK = /(^|\/)(api|server|backend|service|services|worker|app-api)$/i;
	const frontend = [...pick(["frontend/**", "client/**", "web/**", "src/components/**", "src/pages/**", "src/app/**", "components/**", "pages/**", "public/**", "styles/**"]), ...apps.filter((a) => FRONT.test(a)).map((a) => `${a}/**`)];
	const backend = [...pick(["backend/**", "server/**", "api/**", "src/server/**", "src/api/**", "cmd/**", "internal/**"]), ...apps.filter((a) => BACK.test(a)).map((a) => `${a}/**`)];
	const database = pick(["migrations/**", "db/**", "prisma/**", "drizzle/**", "alembic/**", "schema.sql", "schema.prisma"]);
	// Stack Agent's own workflow (written by init) is not the project's CI: it alone does not switch team-devops on
	const workflows = fs.existsSync(path.join(root, ".github/workflows")) ? fs.readdirSync(path.join(root, ".github/workflows")).filter((f) => /\.ya?ml$/i.test(f) && !/^stack-agent(-.*)?\.ya?ml$/i.test(f)) : [];
	const devops = [...(workflows.length ? [".github/workflows/**"] : []), ...pick([".gitlab-ci.yml", "Dockerfile", "docker-compose.yml", "compose.yaml", "infra/**", "deploy/**", "k8s/**", "terraform/**", "helm/**"])];
	const named = pick(["src/**", "lib/**", "app/**", "server/**", "cmd/**", "internal/**", "pkg/**", "scripts/**", ...apps.map((a) => `${a}/**`)]).filter((g) => !database.includes(g));
	const tests = pick(["test/**", "tests/**", "__tests__/**", "spec/**", "e2e/**"]);
	const docs = pick(["docs/**"]);
	// a project whose code sits in a folder of its own name (a Python package `wordfreq/`, a Go module dir): the
	// top-level folders that hold source files, other than tests, docs, tooling, and dependencies
	const folders = named.length ? named : codeFolders(root, new Set([...tests, ...docs, ...database, ...devops].map((g) => g.split("/")[0])));
	// source files at the top (main.go, job.mjs, app.py): one `*.ext` per kind found there
	const topLevel = fs.existsSync(root) ? [...new Set(fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isFile() && SOURCE.test(e.name)).map((e) => `*${path.extname(e.name).toLowerCase()}`))].sort() : [];
	const code = [...folders, ...topLevel];
	const split = frontend.length > 0 && backend.length > 0;
	// in split mode the code that no front or back end glob covers (src/services next to src/api, packages/shared) goes to team-builder
	const leftover = split ? code.filter((g) => !coveredBy(g, [...frontend, ...backend])) : [];
	return { split, frontend, backend, database, devops, code: code.length ? code : ["src/**"], leftover, manifests: manifestsOf(root), tests, docs };
}

// a glob is covered when it equals a glob of the list or sits inside one (a/b/** inside a/**)
function coveredBy(glob, list) {
	return list.some((g) => g === glob || (g.endsWith("/**") && glob.startsWith(g.slice(0, -2))));
}

// dependency manifests and lockfiles at the project root, only those that exist; the code roles change them
const MANIFESTS = ["package.json", "package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb", "pyproject.toml", "poetry.lock", "uv.lock", "go.mod", "go.sum", "Cargo.toml", "Cargo.lock", "Gemfile", "Gemfile.lock", "composer.json", "composer.lock", "pom.xml"];
// families named by a pattern: the files that match are owned as one glob
const MANIFEST_FAMILIES = [["requirements", "requirements*.txt", (n) => n.startsWith("requirements") && n.endsWith(".txt")], ["build.gradle", "build.gradle*", (n) => n.startsWith("build.gradle")], ["settings.gradle", "settings.gradle*", (n) => n.startsWith("settings.gradle")]];
const MAPS = [".stack-agent/api-map.*", ".stack-agent/feature-map.md", ".stack-agent/flow-map.md"];
function manifestsOf(root) {
	const names = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name) : [];
	const found = MANIFESTS.filter((m) => names.includes(m));
	for (const [, glob, test] of MANIFEST_FAMILIES) if (names.some((n) => test(n.toLowerCase()))) found.push(glob);
	return found;
}

const SOURCE = /\.(py|js|mjs|cjs|jsx|ts|tsx|go|rs|java|kt|kts|scala|rb|php|cs|fs|swift|m|mm|c|cc|cpp|h|hpp|ex|exs|erl|clj|lua|dart|r|jl|pl|sh|ps1|sql|vue|svelte)$/i;
const NOT_CODE = /^(\.|_|node_modules$|vendor$|dist$|build$|out$|target$|coverage$|venv$|env$|examples?$|samples?$|fixtures?$|assets$|public$|static$|data$)/i;
function codeFolders(root, skip) {
	if (!fs.existsSync(root)) return [];
	const hasSource = (dir, depth) => {
		for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
			if (e.isFile() && SOURCE.test(e.name)) return true;
			if (e.isDirectory() && depth < 3 && !NOT_CODE.test(e.name) && hasSource(path.join(dir, e.name), depth + 1)) return true;
		}
		return false;
	};
	return fs
		.readdirSync(root, { withFileTypes: true })
		.filter((e) => e.isDirectory() && !NOT_CODE.test(e.name) && !skip.has(e.name) && hasSource(path.join(root, e.name), 0))
		.map((e) => `${e.name}/**`)
		.sort();
}

// a starting team.md for a project, from the folders it has
export function draftTeam(root) {
	const a = teamAreas(root);
	// what every code role may change besides its folders: the dependency manifests and the maps
	const shared = [...a.manifests, ...MAPS];
	const row = (role, owns, on = true) => `| ${role} | ${owns.length ? owns.join(", ") : "-"} | ${on && owns !== null ? "yes" : "no"} |`;
	return [
		"# Team",
		"",
		"Which files each role of the office may edit (`**` any depth, `*` within one folder, `-` edits nothing). Switch a role off with `no`. The `office` skill and the edit hook read this file; `node .stack-agent/bin/office.mjs` checks it. `init` switched roles on or off from the folders this project has: change it when that guess is wrong.",
		"",
		"| Role | Owns | On |",
		"| --- | --- | --- |",
		row("team-lead", [".stack-agent/office/**"]),
		row("team-architect", ["docs/adr/**", "GLOSSARY.md"]),
		row("team-builder", [...(a.split ? a.leftover : a.code), ...shared, ".gitignore"], !a.split || a.leftover.length > 0),
		row("team-backend", [...(a.backend.length ? a.backend : ["src/**"]), ...shared], a.split),
		row("team-frontend", [...(a.frontend.length ? a.frontend : ["src/**"]), ...shared], a.split),
		row("team-database", a.database.length ? a.database : ["migrations/**"], a.database.length > 0),
		row("team-devops", [...(a.devops.length ? a.devops : [".github/workflows/**"]), ".gitignore"], a.devops.length > 0),
		row("team-tester", [...a.tests, ".stack-agent/verify.json"]),
		row("reviewer", []),
		row("team-security", []),
		row("team-docs", [...a.docs, "README*.md", "CHANGELOG*.md", "CLAUDE.md", "AGENTS.md", ".claude/CLAUDE.md", ".claude/rules/**", ".claude/skills/**"]),
		// the four that keep the team honest and improving: they check, map, and propose; only the cartographer edits files
		row("team-integrator", []),
		row("team-cartographer", [".stack-agent/api-map.*", ".stack-agent/feature-map.md", ".stack-agent/flow-map.md"]),
		row("team-rulekeeper", []),
		row("team-auditor", []),
		// learns from every task: lessons, metrics, and proposals the person approves; it changes no instruction itself
		row("team-coach", [".stack-agent/experience/**"]),
		"",
	].join("\n");
}

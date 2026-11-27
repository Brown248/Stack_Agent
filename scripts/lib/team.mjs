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
];
// the roles that write product code, config, or schema: a done ticket of theirs needs a passing full verify run
export const CODE_ROLES = ["team-builder", "team-backend", "team-frontend", "team-database", "team-devops", "team-tester"];
// the roles whose work is a report or a design note: a done ticket of theirs needs that file
export const REPORT_ROLES = ["reviewer", "team-security", "team-architect"];

// "stack-agent:team-builder", "team-builder", or "Team-Builder" are the same role; anything else is not a team role
export function roleOf(agentType) {
	if (typeof agentType !== "string" || !agentType) return null;
	const bare = agentType.split(":").pop().trim().toLowerCase();
	return ROLES.includes(bare) ? bare : null;
}

const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function parseTeam(text) {
	const roles = new Map();
	const problems = [];
	const lines = String(text).split(/\r?\n/);
	let inTable = false;
	for (const line of lines) {
		if (!line.trim().startsWith("|")) { inTable = false; continue; }
		const c = cells(line);
		if (!inTable) {
			if (c.length === 3 && c[0].toLowerCase() === "role" && c[1].toLowerCase() === "owns" && c[2].toLowerCase() === "on") inTable = true;
			continue;
		}
		if (c.every((x) => /^:?-{3,}:?$/.test(x))) continue;
		if (c.length !== 3) { problems.push(`a row has ${c.length} cells, not 3: ${line.trim()}`); continue; }
		const role = roleOf(c[0]);
		if (!role) { problems.push(`${c[0]} is not a role (the roles are ${ROLES.join(", ")})`); continue; }
		if (roles.has(role)) { problems.push(`${role} is listed twice`); continue; }
		const on = c[2].toLowerCase();
		if (on !== "yes" && on !== "no") { problems.push(`${role}: On must be yes or no, not ${c[2]}`); continue; }
		const owns = c[1] === "-" ? [] : c[1].split(",").map((g) => g.trim().replace(/\\/g, "/").replace(/^\.\//, "")).filter(Boolean);
		for (const g of owns) if (g.startsWith("/") || /^[a-z]:/i.test(g) || g.split("/").includes("..")) problems.push(`${role}: ${g} must be a path inside the project`);
		roles.set(role, { owns, on: on === "yes" });
	}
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
	const devops = pick([".github/workflows/**", ".gitlab-ci.yml", "Dockerfile", "docker-compose.yml", "compose.yaml", "infra/**", "deploy/**", "k8s/**", "terraform/**", "helm/**"]);
	const code = pick(["src/**", "lib/**", "app/**", "server/**", "cmd/**", "internal/**", "pkg/**", "scripts/**", ...apps.map((a) => `${a}/**`)]).filter((g) => !database.includes(g));
	const tests = pick(["test/**", "tests/**", "__tests__/**", "spec/**", "e2e/**"]);
	const docs = pick(["docs/**"]);
	const split = frontend.length > 0 && backend.length > 0;
	return { split, frontend, backend, database, devops, code: code.length ? code : ["src/**"], tests, docs };
}

// a starting team.md for a project, from the folders it has
export function draftTeam(root) {
	const a = teamAreas(root);
	const row = (role, owns, on = true) => `| ${role} | ${owns.length ? owns.join(", ") : "-"} | ${on && owns !== null ? "yes" : "no"} |`;
	return [
		"# Team",
		"",
		"Which files each role of the office may edit (`**` any depth, `*` within one folder, `-` edits nothing). Switch a role off with `no`. The `office` skill and the edit hook read this file; `node .stack-agent/bin/office.mjs` checks it. `init` switched roles on or off from the folders this project has: change it when that guess is wrong.",
		"",
		"| Role | Owns | On |",
		"| --- | --- | --- |",
		row("team-lead", [".stack-agent/office/**"]),
		row("team-architect", ["docs/adr/**"]),
		row("team-builder", a.code, !a.split),
		row("team-backend", a.backend.length ? a.backend : ["src/**"], a.split),
		row("team-frontend", a.frontend.length ? a.frontend : ["src/**"], a.split),
		row("team-database", a.database.length ? a.database : ["migrations/**"], a.database.length > 0),
		row("team-devops", a.devops.length ? a.devops : [".github/workflows/**"], a.devops.length > 0),
		row("team-tester", [...a.tests, ".stack-agent/verify.json"]),
		row("reviewer", []),
		row("team-security", []),
		row("team-docs", [...a.docs, "README*.md", "CHANGELOG*.md"]),
		"",
	].join("\n");
}

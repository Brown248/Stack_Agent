// Skills live in library folders: skills/<library>/<name>/SKILL.md. A library either ships with the plugin (it is listed,
// skill by skill, in .claude-plugin/plugin.json) or stays in the repository only. The names stay unique across libraries,
// because Claude Code calls a skill stack-agent:<name> whatever folder it sits in.
import fs from "node:fs";
import path from "node:path";

export const LIBRARIES = [
	{ name: "core", shipped: true },
	{ name: "engineer", shipped: true },
	{ name: "efficiency", shipped: true },
	{ name: "high-risk", shipped: true },
	{ name: "misc", shipped: false },
	{ name: "in-progress", shipped: false },
];

// [{ name, library, shipped, rel: "skills/<library>/<name>", dir }], sorted by name; a folder with no SKILL.md is not a skill
export function listSkills(root) {
	const out = [];
	for (const lib of LIBRARIES) {
		const libDir = path.join(root, "skills", lib.name);
		if (!fs.existsSync(libDir)) continue;
		for (const name of fs.readdirSync(libDir)) {
			const dir = path.join(libDir, name);
			if (!fs.existsSync(path.join(dir, "SKILL.md"))) continue;
			out.push({ name, library: lib.name, shipped: lib.shipped, rel: `skills/${lib.name}/${name}`, dir });
		}
	}
	return out.sort((a, b) => a.name.localeCompare(b.name));
}

// the folder of one skill by name, or null
export function skillDir(root, name) {
	return listSkills(root).find((s) => s.name === name)?.dir ?? null;
}

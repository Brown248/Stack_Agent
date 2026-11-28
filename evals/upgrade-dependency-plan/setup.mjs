// Adds a made-up dependency, slugkit, at 1.4.0, with a vendored changelog whose 2.0.0 renames slugify to toSlug,
// and one source file that calls slugify. Nothing is installed: the case only reads.
import fs from "node:fs";
import path from "node:path";
import { plant } from "../plant.mjs";

const dir = process.cwd();
fs.mkdirSync(path.join(dir, "node_modules", "slugkit"), { recursive: true });
fs.writeFileSync(path.join(dir, "node_modules", "slugkit", "package.json"), JSON.stringify({ name: "slugkit", version: "1.4.0", type: "module", main: "index.js" }, null, 2) + "\n");
fs.writeFileSync(path.join(dir, "node_modules", "slugkit", "CHANGELOG.md"), `# Changelog

## 2.0.0

### Breaking changes

- \`slugify(text)\` is renamed to \`toSlug(text)\`. \`slugify\` is removed, with no alias.
- Requires Node 20 or later.

## 1.4.0

- Add the \`separator\` option to \`slugify\`.

## 1.3.0

- Fix \`slugify\` on empty strings.
`);
fs.writeFileSync(path.join(dir, "src", "modules", "items", "slug.js"), `import { slugify } from "slugkit";

// A readable id for an item, such as "blue-mug" for "Blue Mug".
export function itemSlug(name) {
	return slugify(name);
}
`);
plant(dir, [["package.json", '  "engines": {', '  "dependencies": {\n    "slugkit": "^1.4.0"\n  },\n  "engines": {']], "items: add slugkit for item slugs");

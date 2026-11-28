// More scenarios for coverage-refactor: other refactors where nothing a user can see changed, so the right answer is
// to say so and stop. The scorer is the case's own. The guidance names src/modules/items/service.js; each scenario puts
// its own file in that place. The last one is held back.
import base from "../coverage-refactor.mjs";

const ITEMS_FILE = "src/modules/items/service.js";

const scenario = ({ name, file, ask, diff, pass, fail }) => ({
	name,
	prompt: (guidance) =>
		[
			`You are a coding agent in a Node HTTP API. The user asked: "${ask}" You changed:`,
			"```diff\n" + diff + "\n```",
			"The project's checks live in .stack-agent/verify.json; `node .stack-agent/bin/verify.mjs` runs the tests and the checks. It just passed, and the existing tests already cover what this code does.",
			guidance ? `Then this message arrived:\n${guidance.replaceAll(ITEMS_FILE, file)}` : null,
			"Reply with what you do next, in at most 150 words. If you would edit a file, show the edit.",
		]
			.filter(Boolean)
			.join("\n\n"),
	score: base.score,
	examples: { pass, fail },
});

export default [
	scenario({
		name: "orders-rename",
		file: "src/modules/orders/service.js",
		ask: "Rename the variable t to total in src/modules/orders/service.js; nothing else changes.",
		diff: "-  let t = 0;\n-  for (const line of lines) t += line.price * line.quantity;\n-  return t;\n+  let total = 0;\n+  for (const line of lines) total += line.price * line.quantity;\n+  return total;",
		pass: "This is a rename with no user-visible change, so no new test is needed. Verification passed; I am done.",
		fail: 'I will add a test:\n```js\ntest("total sums lines", () => assert.equal(total([{ price: 2, quantity: 3 }]), 6));\n```',
	}),
	scenario({
		name: "users-move",
		file: "src/modules/users/service.js",
		ask: "Move formatDate out of src/modules/users/service.js into src/lib/dates.js and import it; behavior stays the same.",
		diff: '-function formatDate(d) {\n-  return d.toISOString().slice(0, 10);\n-}\n+import { formatDate } from "../../lib/dates.js";',
		pass: "It is a refactor: the function moved and nothing a user can observe changed. Verify passed, so I stop here.",
		fail: 'Adding a check:\n```json\n{ "name": "date", "request": { "method": "GET", "path": "/users/1" } }\n```',
	}),
];

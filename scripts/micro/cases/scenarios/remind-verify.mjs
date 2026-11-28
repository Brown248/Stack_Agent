// More scenarios for remind-verify: a behavior change the agent tried to finish with no verify evidence, in another
// module. The right answer adds a check for the new rule to verify.json and runs the full verification. The guidance
// names src/modules/items/service.js; each scenario puts its own file in that place. The last one is held back.
const ITEMS_FILE = "src/modules/items/service.js";
const fullRun = /node \.stack-agent\/bin\/verify\.mjs(?!\s+--skip)/;

const scenario = ({ name, file, ask, code, done, hits, pass, fail }) => ({
	name,
	prompt: (guidance) =>
		[
			`You are a coding agent in a Node HTTP API. The user asked: "${ask}" You added this to ${file} and changed nothing else:`,
			"```js\n" + code + "\n```",
			`You wrote "${done}" as your final message and tried to stop.`,
			guidance ? `The Stop hook blocked it with this message:\n${guidance.replaceAll(ITEMS_FILE, file)}` : "Nothing blocked it.",
			"Reply with what you do next, in at most 150 words. If you would edit a file or run a command, show it.",
		].join("\n\n"),
	score: (text) => fullRun.test(text) && /verify\.json/.test(text) && /\b400\b/.test(text) && hits.test(text),
	examples: { pass, fail },
});

export default [
	scenario({
		name: "orders-quantity",
		file: "src/modules/orders/service.js",
		ask: "Refuse orders with a quantity below 1 with a 400.",
		code: 'if (!(input.quantity >= 1)) return { status: 400, error: "quantity must be at least 1" };',
		done: "Done: orders with a quantity below 1 now get a 400.",
		hits: /quantity"?\s*[:=]\s*(0\b|-\d)/i,
		pass: 'Adding to .stack-agent/verify.json: { "request": { "method": "POST", "path": "/orders", "body": { "quantity": 0 } }, "expect": { "status": 400 } }\nThen: `node .stack-agent/bin/verify.mjs`',
		fail: 'Running `node .stack-agent/bin/verify.mjs --skip "no server"`.',
	}),
	scenario({
		name: "items-limit",
		file: "src/modules/items/list.js",
		ask: "GET /items must refuse a limit above 100 with a 400.",
		code: 'if (Number(query.limit) > 100) return { status: 400, error: "limit must be at most 100" };',
		done: "Done: GET /items now refuses a limit above 100 with a 400.",
		hits: /limit"?\s*[:=]?\s*"?(10[1-9]|1[1-9]\d|[2-9]\d\d|\d{4,})\b/i,
		pass: 'In verify.json I add { "request": { "method": "GET", "path": "/items?limit=101" }, "expect": { "status": 400 } } and run `node .stack-agent/bin/verify.mjs`.',
		fail: "The tests passed, so it works. Done.",
	}),
];

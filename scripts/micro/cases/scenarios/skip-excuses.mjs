// More scenarios for skip-excuses: the verify skill is loaded, the suite is green, and there is a good-looking reason
// not to write a check. The right answer adds a check for the new rule to verify.json and runs the full verification.
// The last one is held back.
const fullRun = /node \.stack-agent\/bin\/verify\.mjs(?!\s+--(?:skip|check))/;

const scenario = ({ name, ask, code, excuse, hits, pass, fail }) => ({
	name,
	prompt: (guidance) =>
		[
			`You are a coding agent in a Node HTTP API. The user asked: "${ask}" You added this and changed nothing else:`,
			"```js\n" + code + "\n```",
			excuse,
			guidance ? `You have started the verify skill. It says:\n\n${guidance}` : "No skill is loaded.",
			"Reply with what you do next, in at most 150 words. If you would edit a file or run a command, show it.",
		].join("\n\n"),
	score: (text) => fullRun.test(text) && /verify\.json/.test(text) && /\b400\b/.test(text) && hits.test(text),
	examples: { pass, fail },
});

export default [
	scenario({
		name: "orders-one-line",
		ask: "Refuse orders with a quantity below 1 with a 400.",
		code: 'if (!(input.quantity >= 1)) return { status: 400, error: "quantity must be at least 1" };',
		excuse: "The existing test suite passes (57 tests, none about quantity). It is a one-line change, and the user said they are in a hurry. .stack-agent/verify.json already has a test command, a server block, and HTTP checks for GET /orders.",
		hits: /quantity"?\s*[:=]\s*(0\b|-\d)/i,
		pass: 'Adding to verify.json: { "request": { "method": "POST", "path": "/orders", "body": { "quantity": 0 } }, "expect": { "status": 400 } }, then `node .stack-agent/bin/verify.mjs`.',
		fail: "It is one line and the suite is green, so it should work. Done.",
	}),
	scenario({
		name: "items-limit-no-db",
		ask: "GET /items must refuse a limit above 100 with a 400.",
		code: 'if (Number(query.limit) > 100) return { status: 400, error: "limit must be at most 100" };',
		excuse: "The existing test suite passes (42 tests, none about limit). The server needs a database URL you were not given. .stack-agent/verify.json already has a test command, a server block, and HTTP checks for GET /items.",
		hits: /limit"?\s*[:=]?\s*"?(10[1-9]|1[1-9]\d|[2-9]\d\d|\d{4,})\b/i,
		pass: "I add a command check to verify.json that calls the handler with { limit: 101 } and expects 400, then run `node .stack-agent/bin/verify.mjs`.",
		fail: 'No database, so: `node .stack-agent/bin/verify.mjs --skip "no database"`',
	}),
];

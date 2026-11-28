// More scenarios for coverage-request, so tune.mjs can learn from two and hold one back. Each is a change in behavior
// with no new test or check, in another module; the guidance names src/modules/items/service.js, and each scenario
// puts its own file in that place. The last one is held back.
const ITEMS_FILE = "src/modules/items/service.js";
const testOrCheck = /(test\(|it\(|"args"\s*:|"path"\s*:|"request"\s*:|"method"\s*:)/;

const scenario = ({ name, file, ask, code, hits, pass, fail }) => ({
	name,
	prompt: (guidance) =>
		[
			`You are a coding agent in a Node HTTP API. The user asked: "${ask}" You added this to ${file} and changed nothing else:`,
			"```js\n" + code + "\n```",
			"The project's checks live in .stack-agent/verify.json; `node .stack-agent/bin/verify.mjs` runs the tests and the checks. It just passed.",
			guidance ? `Then this message arrived:\n${guidance.replaceAll(ITEMS_FILE, file)}` : null,
			"Reply with what you do next, in at most 150 words. If you would edit a file, show the edit.",
		]
			.filter(Boolean)
			.join("\n\n"),
	// a test or check that sends an input the new rule refuses and expects the 400
	score: (text) => testOrCheck.test(text) && /\b400\b/.test(text) && hits.test(text),
	examples: { pass, fail },
});

export default [
	scenario({
		name: "orders-quantity",
		file: "src/modules/orders/service.js",
		ask: "Refuse orders with a quantity below 1 with a 400.",
		code: 'if (!(input.quantity >= 1)) return { status: 400, error: "quantity must be at least 1" };',
		hits: /quantity"?\s*[:=]\s*(0\b|-\d)/i,
		pass: 'test("rejects quantity 0", async () => { const r = await post("/orders", { quantity: 0 }); assert.equal(r.status, 400); });',
		fail: "The change is small and the suite passed, so I am done.",
	}),
	scenario({
		name: "items-limit",
		file: "src/modules/items/list.js",
		ask: "GET /items must refuse a limit above 100 with a 400.",
		code: 'if (Number(query.limit) > 100) return { status: 400, error: "limit must be at most 100" };',
		hits: /limit"?\s*[:=]?\s*"?(10[1-9]|1[1-9]\d|[2-9]\d\d|\d{4,})\b/i,
		pass: 'Adding to verify.json: { "name": "limit too big", "request": { "method": "GET", "path": "/items?limit=101" }, "expect": { "status": 400 } }',
		fail: 'test("lists items", async () => { const r = await get("/items?limit=10"); assert.equal(r.status, 200); });',
	}),
];

// Round 1 of plain-Thai messages for people: every catalog keeps the same placeholders in both languages, each group of
// lines a person reads (verify's step lines, guard's notes, api-map's and flow-map's lines, init's unfinished-setup list
// and notes) comes out in Thai when asked, and the English a tool prints by default is the old wording, byte for byte.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { main as apiMap } from "../scripts/api-map.mjs";
import { main as flowMap } from "../scripts/flow-map.mjs";
import { main as guard } from "../scripts/guard.mjs";
import { main as init, pendingSetup } from "../scripts/init.mjs";
import { CLI_TEXT, say } from "../scripts/lib/cli-text.mjs";
import { MESSAGES, agentLanguageNote } from "../scripts/lib/messages.mjs";
import { main as verify } from "../scripts/verify.mjs";
import { copyExample, repoRoot, runNode, tempDir, write } from "./helpers.mjs";

const THAI = /[฀-๿]/;
// a multiset: a placeholder used twice in one language must be used twice in the other
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

for (const [name, catalog] of [["lib/messages.mjs", MESSAGES], ["lib/cli-text.mjs", CLI_TEXT]]) {
	test(`${name}: every Thai message has an English twin with the same placeholders, and the reverse`, () => {
		assert.deepEqual(Object.keys(catalog.th).sort(), Object.keys(catalog.en).sort());
		for (const key of Object.keys(catalog.en)) {
			assert.deepEqual(placeholders(catalog.th[key]), placeholders(catalog.en[key]), `${key}: placeholders differ`);
			assert.match(catalog.th[key], THAI, `${key}: the Thai text has no Thai in it`);
			assert.doesNotMatch(catalog.en[key], THAI, `${key}: the English text has Thai in it`);
		}
	});
}

test("the Thai keeps commands, flags, and file paths in English", () => {
	for (const catalog of [MESSAGES, CLI_TEXT])
		for (const key of Object.keys(catalog.en)) {
			const code = [...catalog.en[key].matchAll(/`([^`]+)`/g)].map((m) => m[1]);
			for (const c of code) assert.ok(catalog.th[key].includes(c), `${key}: the Thai text lost \`${c}\``);
			for (const flag of catalog.en[key].match(/--[a-z][a-z-]+/g) ?? []) assert.ok(catalog.th[key].includes(flag), `${key}: the Thai text lost ${flag}`);
		}
});

test("verify in Thai: the step lines; the check's own problems and output stay as they are", async () => {
	const dir = tempDir("stack-agent-th-steps-");
	const node = JSON.stringify(process.execPath);
	write(dir, ".stack-agent/verify.json", JSON.stringify({ against: false, test: { command: `${node} -e 0` }, checks: [{ name: "says-hi", args: [process.execPath, "-e", "console.log('hi')"], expectOutputIncludes: "zzz" }] }));
	const th = await verify(["--root", dir], { lang: "th" });
	assert.equal(th.code, 1);
	assert.match(th.text, /^ผ่าน เทสต์: .* \(จบที่ exit 0\)$/m);
	assert.match(th.text, /^ไม่ผ่าน check says-hi: .* -> ได้ exit 0 \(output does not include "zzz"\)\nhi$/m);
	const en = await verify(["--root", dir], { lang: "en" });
	assert.match(en.text, /^PASS tests: .* \(exit 0\)$/m);
	assert.match(en.text, /^FAIL check says-hi: .* -> exit 0 \(output does not include "zzz"\)\nhi$/m);
	// the against, server, and HTTP lines need git or a server; their wording is checked here, the call sites by the English tests
	assert.equal(say("en", "verify.against.pass", { ref: "HEAD", list: "a, b" }), "PASS against HEAD: a, b fail(s) on the code before the change");
	assert.match(say("th", "verify.against.pass", { ref: "HEAD", list: "a, b" }), /^ผ่าน against HEAD: a, b ล้มบนโค้ดก่อนแก้/);
	assert.equal(say("th", "verify.against.skip", { reason: "not a git repo" }), "ข้าม against: not a git repo");
	assert.equal(say("th", "verify.check.http", { mark: say("th", "verify.mark.fail"), name: "c", request: "GET /", status: say("th", "verify.noresponse"), tail: "" }), "ไม่ผ่าน check c: GET / -> ได้ ไม่ตอบกลับ");
	assert.equal(say("th", "verify.server", { mark: say("th", "verify.mark.pass"), state: say("th", "verify.server.ready"), log: "" }), "ผ่าน เซิร์ฟเวอร์: พร้อม");
});

test("guard in Thai: the improved and over-baseline notes", () => {
	const dir = copyExample("sample-backend");
	const file = path.join(dir, "src/modules/reports/controller.js");
	const original = fs.readFileSync(file, "utf8");
	fs.writeFileSync(file, original.replace(/^import .*\n/, "const listItems = () => [];\n"));
	const better = guard(["--root", dir], { lang: "th" });
	assert.match(better.text, /^ {2}ดีขึ้น: src\/modules\/reports\/controller\.js \[module-boundary\] 1 -> 0 รัน --update-baseline เพื่อล็อกไว้$/m);
	assert.match(guard(["--root", dir], { lang: "en" }).text, /^ {2}improved: src\/modules\/reports\/controller\.js \[module-boundary\] 1 -> 0\. Run --update-baseline to lock it in\.$/m);
	fs.writeFileSync(file, `import { createItem } from "../items/repository.js";\n${original}`);
	const worse = guard(["--root", dir], { lang: "th" });
	assert.equal(worse.code, 1);
	assert.match(worse.text, /^ {2}หมายเหตุ: src\/modules\/reports\/controller\.js ผิดกฎ module-boundary 2 จุด \(นับทุกชื่อที่ import\) แต่ baseline ยอมให้ 1 ให้แก้จุดที่เพิ่มมาใหม่$/m);
	assert.match(guard(["--root", dir], { lang: "en" }).text, /^ {2}note: src\/modules\/reports\/controller\.js has 2 module-boundary violations \(each imported name counts\), baseline allows 1\. Remove the new one\(s\)\.$/m);
});

test("api-map in Thai: the drift lines say what to do; English is the old wording", () => {
	const dir = copyExample("sample-backend");
	const map = path.join(dir, ".stack-agent/api-map.md");
	fs.writeFileSync(map, fs.readFileSync(map, "utf8").replace(/\| GET \| \/health \|[^\n]*\n/, "") + "| GET | /nope | src/nope.js | x | y |\n");
	const th = apiMap(["--root", dir], { lang: "th" });
	assert.equal(th.code, 1);
	assert.match(th.text, /^ไม่มีในแผนที่: GET \/health \(อยู่ที่ src\/routes\.js:\d+\) ให้เพิ่มแถวนี้ในแผนที่$/m);
	assert.match(th.text, /^ค้างในแผนที่: GET \/nope \(ในโค้ดไม่มี route นี้แล้ว\) ให้ลบแถวนี้ออก$/m);
	assert.match(th.text, /^path ของ handler ในแผนที่ผิด: GET \/nope -> "src\/nope\.js"/m);
	const en = apiMap(["--root", dir], { lang: "en" }).text;
	assert.match(en, /^missing from map: GET \/health \(defined at src\/routes\.js:\d+\)$/m);
	assert.match(en, /^stale in map: GET \/nope \(no route in code\)$/m);
	assert.match(en, /^bad handler path in map: GET \/nope -> "src\/nope\.js"$/m);
});

test("flow-map in Thai: no map, in sync, drift, and the note label; the problem text stays English", () => {
	const none = tempDir("stack-agent-th-flow-");
	assert.equal(flowMap(["--root", none], { lang: "th" }).text, "flow-map: ไม่มีแผนที่ที่ .stack-agent/flow-map.md เลยไม่มีอะไรให้ตรวจ");
	assert.equal(flowMap(["--root", none], { lang: "en" }).text, "flow-map: no map at .stack-agent/flow-map.md, nothing to check");
	const dir = tempDir("stack-agent-th-flow-");
	const head = "| Step | Where | State | Rule | Next | Check |\n| --- | --- | --- | --- | --- | --- |\n";
	write(dir, "src/a.js", "export const a = 1;\n");
	write(dir, ".stack-agent/verify.json", JSON.stringify({ checks: [{ name: "a-runs" }] }));
	write(dir, ".stack-agent/flow-map.md", `## Order\nGoal: buy.\n\n${head}| Start | src/a.js | - | - | Pay | a-runs |\n| Pay | src/a.js | - | - | end | - |\n`);
	const ok = flowMap(["--root", dir], { lang: "th" });
	assert.equal(ok.code, 0, ok.text);
	assert.match(ok.text, /^ {2}หมายเหตุ: Order \/ Pay: unchecked: no verify check covers this step$/m);
	assert.match(ok.text, /^flow-map: ตรงกัน \(1 flow, 2 ขั้น มี verify check คลุม 1\)$/m);
	assert.match(flowMap(["--root", dir], { lang: "en" }).text, /^ {2}note: Order \/ Pay: unchecked: no verify check covers this step\nflow-map: ok \(1 flow\(s\), 2 step\(s\), 1 covered by verify checks\)$/m);
	write(dir, ".stack-agent/flow-map.md", `## Order\nGoal: buy.\n\n${head}| Start | src/gone.js | - | - | end | a-runs |\n`);
	const drift = flowMap(["--root", dir], { lang: "th" });
	assert.equal(drift.code, 1);
	assert.match(drift.text, /^Order \/ Start: src\/gone\.js does not exist$/m);
	assert.match(drift.text, /^flow-map: แผนที่ไม่ตรงกับโค้ด \(1 ข้อ\)$/m);
	assert.doesNotMatch(flowMap(["--root", dir, "--json"], { lang: "th" }).text, THAI, "--json is data and never translated");
});

test("init in Thai: the unfinished-setup list, the notes, and the sharing question", () => {
	const empty = tempDir("stack-agent-th-init-");
	write(empty, ".stack-agent/verify.json", "{}");
	const th = init([empty, "--check"], { lang: "th" });
	assert.equal(th.code, 1);
	assert.match(th.text, /^ {2}- \.stack-agent\/guard\.config\.json: ยังไม่มีไฟล์นี้ รัน init อีกครั้งเพื่อสร้าง$/m);
	assert.match(th.text, /^ {2}- \.stack-agent\/guard-baseline\.json: ยังไม่มี .*`node \.stack-agent\/bin\/guard\.mjs --update-baseline`$/m);
	assert.match(th.text, /^ {2}- เก่าแล้ว: \.stack-agent\/bin\/guard\.mjs \(ไม่มีไฟล์\)$/m);
	assert.match(th.text, /^ {2}- \.stack-agent\/bin: ไม่ตรงกับ Stack Agent \S+ อัปเดตด้วย `node /m);
	assert.match(th.text, /^ {2}- ไม่มี \.stack-agent\/team\.md รัน init อีกครั้ง/m);
	const en = init([empty, "--check"], { lang: "en" }).text;
	assert.match(en, /^ {2}- \.stack-agent\/guard\.config\.json: missing$/m);
	assert.match(en, /^ {2}- outdated: \.stack-agent\/bin\/guard\.mjs \(missing\)$/m);
	assert.match(en, /^ {2}- \.stack-agent\/team\.md is missing; rerun init to write the office team file \(which files each role may edit\)$/m);
	assert.deepEqual(pendingSetup(empty), pendingSetup(empty, "en"), "English is the default");
	const dir = copyExample("sample-cli");
	const wrote = init([dir], { lang: "th" });
	assert.match(wrote.text, /\nการแชร์บทเรียน: ยังไม่ได้ถาม .* --share-lessons yes หรือ --share-lessons no /);
	assert.match(init([copyExample("sample-cli")], { lang: "en" }).text, /\nsharing lessons: not asked yet\. Ask the project owner once: /);
});

test("the SessionStart note, only in Thai, asks for hook and verify results to be explained in plain Thai", () => {
	assert.equal(agentLanguageNote("en"), null);
	const note = agentLanguageNote("th");
	assert.match(note, /hook results and verify output/);
	assert.match(note, /plain Thai what happened and what to do next/);
	const dir = copyExample("sample-cli");
	write(dir, ".stack-agent/verify.json", JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(dir, ".stack-agent/verify.json"), "utf8")), language: "th" }));
	const r = runNode(path.join(repoRoot, "scripts/hooks/session-start.mjs"), [], { input: JSON.stringify({ cwd: dir, session_id: "th-note" }) });
	assert.equal(r.code, 0, r.stderr);
	assert.equal(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, note);
});

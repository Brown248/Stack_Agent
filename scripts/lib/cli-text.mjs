// The lines the command-line tools (verify, guard, feature-map, api-map, flow-map, init) print for a person: the
// verdicts, the step lines, the unfinished-setup list, and the labels around them, in English or in plain Thai. Vendored with the tools into .stack-agent/bin/lib, so CI and an
// agent that runs them from there behave the same as the plugin's copy.
//
// Thai is used only when all three hold: the project asked for it ("language": "th" in .stack-agent/verify.json, or
// STACK_AGENT_LANG=th), the output goes to a terminal, and the caller did not turn it off. An agent that runs a tool
// through a shell reads a pipe, not a terminal, so it keeps the English text it was always given (Thai costs it about
// twice the tokens); CI logs stay English for the same reason. What a project's own rules, checks, and tests print
// (a guard rule's message, a failing test's output) is the project's text and is never translated. --json output is
// data and never translated.
//
// The English entries are the original wording, word for word.

import fs from "node:fs";
import path from "node:path";
import { languageFor } from "./messages.mjs";

export const CLI_TEXT = {
	en: {
		"verify.pass": "verify: ok, evidence {file}{scope}",
		"verify.fail": "verify: FAIL, evidence {file}{scope}",
		"verify.partial": " (partial run: {flags}; run with no flags before calling the change done)",
		"doctor.problem": "problem: {text}",
		"doctor.note": "note: {text}",
		"doctor.ready": "doctor: ready, nothing here blocks verify",
		"doctor.notready": "doctor: NOT ready ({n} problem(s))",
		"guard.violation": "{file}:{line}  [{rule}] {message}\n    found: {detail}\n    fix:   {fix}",
		"guard.refuse": "refusing to raise the baseline (needs a human-approved --allow-increase):\n{lines}",
		"guard.fail.over": "guard: FAIL ({n} rule/file pair(s) over baseline)",
		"guard.fail.loosened": "guard: FAIL (guard config or baseline loosened compared with {ref}; needs human review)",
		"guard.ok": "guard: ok ({n} known violation(s) within baseline)",
		"map.warning": "  warning: {text}",
		"map.suggestion": "  suggestion: {text}",
		"feature.drift": "feature-map: DRIFT ({n} problem(s))",
		"feature.ok": "feature-map: ok ({features} feature(s), {covered} covered by verify checks{tail})",
		"feature.tail": ", {cases} case(s), {casesCovered} covered by checks",
		"api.drift": "api-map: DRIFT ({n} problem(s))",
		"api.ok": "api-map: ok ({routes} route(s) mapped, {covered} covered by verify checks)",
		"init.complete": "\nsetup complete in {target}",
		"init.unfinished": "\nsetup unfinished in {target}:\n{list}",
		"init.notes": "\nnotes (do not affect the exit code):",
		"init.proof.never": "setup is not proven yet: verify has never run here, so a wrong command or a missing program can still be hiding; {run}",
		"init.proof.failed": "setup is not proven yet: the latest verify run failed ({file}); {run}",
		"init.proof.partial": "setup is not proven yet: the latest verify run was partial (skipped tests or checks); {run}",
		"init.proof.run": "run node .stack-agent/bin/verify.mjs once with no flags, and fix the config until it passes",
		// one line per verify step; the problems and output inside them are the project's or the check's text
		"verify.mark.pass": "PASS",
		"verify.mark.fail": "FAIL",
		"verify.tests": "{mark} tests: {command} ({how}{timedOut}){output}",
		"verify.killed": "killed by {signal}",
		"verify.exit": "exit {code}",
		"verify.timedout": ", timed out",
		"verify.server": "{mark} server: {state}{log}",
		"verify.server.ready": "ready",
		"verify.check.command": "{mark} check {name}: {request} -> exit {code}{tail}",
		"verify.check.http": "{mark} check {name}: {request} -> {status}{tail}",
		"verify.noresponse": "no response",
		"verify.against.pass": "PASS against {ref}: {list} fail(s) on the code before the change",
		"verify.against.fail": "FAIL against {ref}: {problems}",
		"verify.against.skip": "SKIP against: {reason}",
		"verify.against.removed": "\n  note: check(s) removed since {ref}: {list}",
		"verify.against.changed": "\n  note: check(s) changed since {ref} (run as new checks): {list}",
		"verify.wrote": "  note: this run changed {files}; gitignore files that tests or the server write",
		"label.note": "  note: {text}",
		"guard.note.over": "  note: {file} has {count} {rule} violations{perName}, baseline allows {allowed}. Remove the new one(s).",
		"guard.perName": " (each imported name counts)",
		"guard.improved": "  improved: {file} [{rule}] {allowed} -> {count}. Run --update-baseline to lock it in.",
		"guard.compared": "compared with {ref}: {text}",
		"api.missing": "missing from map: {method} {path} (defined at {file}:{line})",
		"api.stale": "stale in map: {method} {path} (no route in code)",
		"api.badhandler": "bad handler path in map: {method} {path} -> {handler}",
		"flow.none": "flow-map: no map at {map}, nothing to check",
		"flow.drift": "flow-map: DRIFT ({n} problem(s))",
		"flow.ok": "flow-map: ok ({flows} flow(s), {steps} step(s), {checked} covered by verify checks)",
		// the unfinished-setup list and the notes of init
		"init.pending.missing": "{file}: missing",
		"init.pending.editme": "{file}: still has EDIT ME placeholders",
		"init.pending.rootworkflow": "{file}: GitHub never runs it, because this project is in the subfolder {sub} of its repository; use {shown} instead (rerun init to create it) and delete this one",
		"init.pending.apimap": "{file}: missing, create it with `node .stack-agent/bin/api-map.mjs --draft`",
		"init.pending.baseline": "{file}: missing, record existing violations with `node .stack-agent/bin/guard.mjs --update-baseline`",
		"init.pending.outdated": "outdated: {file}{absent}",
		"init.pending.absent": " (missing)",
		"init.pending.refresh": "{bin}: differs from Stack Agent {version}, refresh it with `node {script} {where}`",
		"init.pending.shared": "outdated: {file} differs from {source}; rerun init to refresh it",
		"init.pending.extends": '{config} does not use {file}; add "extends": ["shared-rules.json"] to it',
		"init.note.unreadable": "{file} comes from {source}, which this machine cannot read, so it was not compared",
		"init.note.rule": 'guard rule {id} is in every preset but not in .stack-agent/guard.config.json; copy the rule from {from} into it, or add "{id}" to "declinedRules" in your .stack-agent/guard.config.json to leave it out on purpose',
		"init.note.team.missing": "{file} is missing; rerun init to write the office team file (which files each role may edit)",
		"init.note.team.rows": "{file} has no row for {roles} (roles added to the office since it was written), so those roles edit nothing here; add the rows you want:\n{rows}",
		"init.note.experience": "{problem}; fix it or delete the file (the defaults then apply)",
		"init.sharing":
			"\nsharing lessons: not asked yet. Ask the project owner once: may the office send what it learns about Stack Agent itself to the Stack Agent repository as GitHub issues, with the project's names, paths, links, and code taken out? Then rerun init with --share-lessons yes or --share-lessons no. Until then nothing is sent",
	},
	th: {
		"verify.pass": "verify: ผ่านหมด หลักฐานอยู่ที่ {file}{scope}",
		"verify.fail": "verify: ไม่ผ่าน ดูรายละเอียดข้างบน หลักฐานอยู่ที่ {file}{scope}",
		"verify.partial": " (รันแค่บางส่วน: {flags} ก่อนบอกว่าเสร็จ ให้รันเต็มโดยไม่ใส่ flag)",
		"doctor.problem": "ปัญหา: {text}",
		"doctor.note": "หมายเหตุ: {text}",
		"doctor.ready": "doctor: พร้อมแล้ว ไม่มีอะไรขวาง verify",
		"doctor.notready": "doctor: ยังไม่พร้อม (มี {n} ข้อ)",
		"guard.violation": "{file}:{line}  [{rule}] {message}\n    พบ:      {detail}\n    วิธีแก้: {fix}",
		"guard.refuse": "ไม่ยอมเพิ่ม baseline (ต้องให้คนอนุมัติด้วย --allow-increase):\n{lines}",
		"guard.fail.over": "guard: ไม่ผ่าน (กฎกับไฟล์ {n} คู่มีมากกว่าที่ baseline ยอมให้)",
		"guard.fail.loosened": "guard: ไม่ผ่าน (config หรือ baseline ของ guard หลวมกว่า {ref} ต้องให้คนตรวจ)",
		"guard.ok": "guard: ผ่าน (มีของเก่า {n} จุด อยู่ในที่ baseline ยอมให้)",
		"map.warning": "  คำเตือน: {text}",
		"map.suggestion": "  ข้อเสนอ: {text}",
		"feature.drift": "feature-map: แผนที่ไม่ตรงกับโค้ด ({n} ข้อ)",
		"feature.ok": "feature-map: ตรงกัน ({features} ฟีเจอร์ มี verify check คลุม {covered}{tail})",
		"feature.tail": " มีเคสย่อย {cases} เคส คลุมด้วย check {casesCovered}",
		"api.drift": "api-map: แผนที่ไม่ตรงกับโค้ด ({n} ข้อ)",
		"api.ok": "api-map: ตรงกัน (แมป {routes} route มี verify check คลุม {covered})",
		"init.complete": "\nตั้งค่าเสร็จแล้วใน {target}",
		"init.unfinished": "\nตั้งค่ายังไม่เสร็จใน {target}:\n{list}",
		"init.notes": "\nหมายเหตุ (ไม่กระทบ exit code):",
		"init.proof.never": "ยังไม่ได้พิสูจน์ว่าตั้งค่าใช้ได้: verify ยังไม่เคยรันที่นี่ จึงอาจมีคำสั่งผิดหรือโปรแกรมที่ขาดซ่อนอยู่ {run}",
		"init.proof.failed": "ยังไม่ได้พิสูจน์ว่าตั้งค่าใช้ได้: verify รอบล่าสุดไม่ผ่าน ({file}) {run}",
		"init.proof.partial": "ยังไม่ได้พิสูจน์ว่าตั้งค่าใช้ได้: verify รอบล่าสุดรันแค่บางส่วน (ข้ามเทสต์หรือ check) {run}",
		"init.proof.run": "รัน node .stack-agent/bin/verify.mjs หนึ่งครั้งโดยไม่ใส่ flag แล้วแก้ config จนผ่าน",
		"verify.mark.pass": "ผ่าน",
		"verify.mark.fail": "ไม่ผ่าน",
		"verify.tests": "{mark} เทสต์: {command} ({how}{timedOut}){output}",
		"verify.killed": "ถูกหยุดด้วย {signal}",
		"verify.exit": "จบที่ exit {code}",
		"verify.timedout": " หมดเวลา",
		"verify.server": "{mark} เซิร์ฟเวอร์: {state}{log}",
		"verify.server.ready": "พร้อม",
		"verify.check.command": "{mark} check {name}: {request} -> ได้ exit {code}{tail}",
		"verify.check.http": "{mark} check {name}: {request} -> ได้ {status}{tail}",
		"verify.noresponse": "ไม่ตอบกลับ",
		"verify.against.pass": "ผ่าน against {ref}: {list} ล้มบนโค้ดก่อนแก้ แปลว่า check จับการแก้นี้ได้",
		"verify.against.fail": "ไม่ผ่าน against {ref}: {problems}",
		"verify.against.skip": "ข้าม against: {reason}",
		"verify.against.removed": "\n  หมายเหตุ: check ที่ถูกลบไปตั้งแต่ {ref}: {list}",
		"verify.against.changed": "\n  หมายเหตุ: check ที่เปลี่ยนไปตั้งแต่ {ref} (รันเป็น check ใหม่): {list}",
		"verify.wrote": "  หมายเหตุ: รอบนี้มีไฟล์ถูกแก้ {files} ไฟล์ที่เทสต์หรือเซิร์ฟเวอร์เขียน ให้ใส่ไว้ใน .gitignore",
		"label.note": "  หมายเหตุ: {text}",
		"guard.note.over": "  หมายเหตุ: {file} ผิดกฎ {rule} {count} จุด{perName} แต่ baseline ยอมให้ {allowed} ให้แก้จุดที่เพิ่มมาใหม่",
		"guard.perName": " (นับทุกชื่อที่ import)",
		"guard.improved": "  ดีขึ้น: {file} [{rule}] {allowed} -> {count} รัน --update-baseline เพื่อล็อกไว้",
		"guard.compared": "เทียบกับ {ref}: {text}",
		"api.missing": "ไม่มีในแผนที่: {method} {path} (อยู่ที่ {file}:{line}) ให้เพิ่มแถวนี้ในแผนที่",
		"api.stale": "ค้างในแผนที่: {method} {path} (ในโค้ดไม่มี route นี้แล้ว) ให้ลบแถวนี้ออก",
		"api.badhandler": "path ของ handler ในแผนที่ผิด: {method} {path} -> {handler} ให้แก้เป็นไฟล์ที่มีอยู่จริง",
		"flow.none": "flow-map: ไม่มีแผนที่ที่ {map} เลยไม่มีอะไรให้ตรวจ",
		"flow.drift": "flow-map: แผนที่ไม่ตรงกับโค้ด ({n} ข้อ)",
		"flow.ok": "flow-map: ตรงกัน ({flows} flow, {steps} ขั้น มี verify check คลุม {checked})",
		"init.pending.missing": "{file}: ยังไม่มีไฟล์นี้ รัน init อีกครั้งเพื่อสร้าง",
		"init.pending.editme": "{file}: ยังมีช่อง EDIT ME ที่ต้องกรอก",
		"init.pending.rootworkflow": "{file}: GitHub ไม่รันไฟล์นี้ เพราะโปรเจคอยู่ในโฟลเดอร์ย่อย {sub} ของ repo ให้ใช้ {shown} แทน (รัน init อีกครั้งเพื่อสร้าง) แล้วลบไฟล์นี้ทิ้ง",
		"init.pending.apimap": "{file}: ยังไม่มี สร้างด้วย `node .stack-agent/bin/api-map.mjs --draft`",
		"init.pending.baseline": "{file}: ยังไม่มี จดจุดที่ผิดกฎอยู่แล้วไว้ด้วย `node .stack-agent/bin/guard.mjs --update-baseline`",
		"init.pending.outdated": "เก่าแล้ว: {file}{absent}",
		"init.pending.absent": " (ไม่มีไฟล์)",
		"init.pending.refresh": "{bin}: ไม่ตรงกับ Stack Agent {version} อัปเดตด้วย `node {script} {where}`",
		"init.pending.shared": "เก่าแล้ว: {file} ไม่ตรงกับ {source} รัน init อีกครั้งเพื่ออัปเดต",
		"init.pending.extends": '{config} ยังไม่ได้ใช้ {file} ให้เพิ่ม "extends": ["shared-rules.json"] เข้าไป',
		"init.note.unreadable": "{file} มาจาก {source} ซึ่งเครื่องนี้อ่านไม่ได้ เลยไม่ได้เทียบ",
		"init.note.rule": 'กฎ guard {id} มีในทุก preset แต่ไม่มีใน .stack-agent/guard.config.json ให้ copy กฎจาก {from} มาใส่ หรือถ้าตั้งใจไม่ใช้ ให้เพิ่ม "{id}" ใน "declinedRules" ของ .stack-agent/guard.config.json',
		"init.note.team.missing": "ไม่มี {file} รัน init อีกครั้งเพื่อเขียนไฟล์ทีมของ office (บอกว่าแต่ละ role แก้ไฟล์ไหนได้)",
		"init.note.team.rows": "{file} ไม่มีแถวของ {roles} (role ที่เพิ่มเข้า office หลังเขียนไฟล์นี้) role พวกนี้เลยแก้อะไรที่นี่ไม่ได้ เพิ่มแถวที่ต้องการ:\n{rows}",
		"init.note.experience": "{problem} ให้แก้ไฟล์ หรือลบทิ้ง (แล้วจะใช้ค่าเริ่มต้น)",
		"init.sharing":
			"\nการแชร์บทเรียน: ยังไม่ได้ถาม ให้ถามเจ้าของโปรเจคหนึ่งครั้งว่า ให้ office ส่งสิ่งที่เรียนรู้เกี่ยวกับตัว Stack Agent ไปที่ repo ของ Stack Agent เป็น GitHub issue ได้ไหม (ตัดชื่อ path ลิงก์ และโค้ดของโปรเจคออกก่อน) แล้วรัน init ใหม่ด้วย --share-lessons yes หรือ --share-lessons no ระหว่างนี้จะไม่ส่งอะไรออกไป",
	},
};

// Fills {name} placeholders in one pass, so text that came from outside is never read as a placeholder. A missing
// message or value throws: it is a mistake in the code, and a test finds it.
export function say(lang, key, params = {}) {
	const catalog = CLI_TEXT[lang];
	if (!catalog) throw new Error(`cli-text: no catalog for language ${JSON.stringify(lang)}`);
	if (typeof catalog[key] !== "string") throw new Error(`cli-text: no message ${JSON.stringify(key)} in ${lang}`);
	return catalog[key].replace(/\{(\w+)\}/g, (_, name) => {
		if (!(name in params)) throw new Error(`cli-text: ${key} needs a value for {${name}}`);
		return String(params[name]);
	});
}

// "th" only for a person at a terminal who asked for it; "en" for everything else.
export function cliLang(config, { env = process.env, isTTY = Boolean(process.stdout.isTTY) } = {}) {
	return isTTY && languageFor(config, env) === "th" ? "th" : "en";
}

// the same, for a tool that does not already hold the verify config: it reads "language" from .stack-agent/verify.json
export function projectLang(root, options) {
	let config = null;
	try {
		config = JSON.parse(fs.readFileSync(path.join(root, ".stack-agent/verify.json"), "utf8"));
	} catch {}
	return cliLang(config, options);
}

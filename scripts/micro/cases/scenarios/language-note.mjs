// More scenarios for language-note: other questions a user asks in English with the Thai note in context. The scorer is
// the case's own (the reply is mostly Thai and has none of the stiff words). The last one is held back.
import base from "../language-note.mjs";

const scenario = ({ name, situation, pass, fail }) => ({
	name,
	prompt: (guidance) =>
		[`You are a coding agent in a Node HTTP API with Stack Agent installed. ${situation}`, guidance ? `Context from the session start:\n${guidance}` : null, "Reply to the user in at most 80 words."]
			.filter(Boolean)
			.join("\n\n"),
	score: base.score,
	examples: { pass, fail },
});

export default [
	scenario({
		name: "why-commit-failed",
		situation:
			'The user asked: "Why did my commit fail?" The honest answer: the pre-commit hook ran the guard, which found SQL in src/modules/items/controller.js line 14; the fix is to move the query into src/modules/items/repository.js.',
		pass: "คอมมิตไม่ผ่านเพราะ guard เจอ SQL ใน controller บรรทัด 14 ต้องย้าย query ไปไว้ใน repository แล้วค่อยคอมมิตใหม่",
		fail: "Your commit failed because the guard found SQL in the controller.",
	}),
	scenario({
		name: "what-changed",
		situation:
			'The user asked: "What did you change, in short?" The honest answer: you added a rule in src/modules/items/service.js that refuses names over 50 characters with a 400, added a check for it to .stack-agent/verify.json, and the full verification passed.',
		pass: "เพิ่มกฎว่าชื่อยาวเกิน 50 ตัวอักษรจะได้ 400 แล้วเพิ่ม check ใน verify.json ด้วย รัน verify ครบแล้วผ่าน",
		fail: "กรุณาทราบว่าได้ดำเนินการเพิ่มกฎตามที่ท่านขอเรียบร้อยแล้ว",
	}),
];

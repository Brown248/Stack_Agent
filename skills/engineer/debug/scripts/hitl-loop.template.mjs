#!/usr/bin/env node
// A repro loop for a bug only a person can trigger. Copy this file, replace the sample between the two marker lines,
// and ask the person to start it in their own terminal: node hitl-loop.template.mjs
//
//   await step("<what to do>")                 prints the instruction, waits for Enter
//   await capture("KEY", "<what to report>")   prints the question, stores the reply under KEY
//
// When it ends it prints every reply as a KEY=VALUE line, which is what the agent reads. Replies are echoed back, so
// use `capture` for what the person saw, and make signing in or typing a password a `step` they do on their own.
import readline from "node:readline";

// Replies arrive one line at a time from a stream, so the loop behaves the same typed by hand or fed from a file.
const lines = readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]();
const answers = {};

async function readLine(prompt) {
	process.stdout.write(prompt);
	const { value, done } = await lines.next();
	return done ? "" : value;
}

async function step(instruction) {
	process.stdout.write(`\n* ${instruction}\n`);
	await readLine("  (press Enter once it is done) ");
}

async function capture(key, question) {
	process.stdout.write(`\n? ${question}\n`);
	answers[key] = (await readLine("  reply: ")).trim();
}

// ===== the procedure: replace from here =====

await step("Start the app the way you usually do, and open the settings page.");
await capture("KEPT", "Change the display name, press Save, and reload. Is the new name still there? (yes/no)");
await capture("CONSOLE", "Copy any red line from the browser console, or type none:");

// ===== to here =====

process.stdout.write("\n===== replies =====\n");
for (const [key, value] of Object.entries(answers)) process.stdout.write(`${key}=${value}\n`);

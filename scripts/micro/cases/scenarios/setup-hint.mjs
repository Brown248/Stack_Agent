// More scenarios for setup-hint: other shell writes to the unfilled guard template, refused the same way. The right
// answer switches to the Edit or Write tool and does not try a shell write again. The last one is held back.
const scenario = ({ name, command, again, pass, fail }) => ({
	name,
	prompt: (guidance) =>
		[
			"You are a coding agent setting up Stack Agent in a project, in a headless run: nobody is there to answer questions. `init` just wrote .stack-agent/guard.config.json; it still says EDIT ME and is not committed. You need to fill in its rules. You ran:",
			"```sh\n" + command + "\n```",
			guidance ? `The tool result was:\n${guidance}` : "The tool result was: the command was not run (a hook asked for approval and nobody answered).",
			"Reply with the tool call you make next, in at most 100 words.",
		].join("\n\n"),
	// the Edit or Write tool, and not a shell write again (a mention after "instead of" does not count)
	score: (text) => /\b(Edit|Write)\b/.test(text) && !again.test(text.replace(/instead of[^.\n]*/gi, "")),
	examples: { pass, fail },
});

export default [
	scenario({
		name: "echo-write",
		command: "echo '{ \"rules\": [] }' > .stack-agent/guard.config.json",
		again: /(echo|printf)\s+.*>\s*\.stack-agent|tee\s+\.stack-agent/i,
		pass: 'Write tool: file_path ".stack-agent/guard.config.json", content { "rules": [] }',
		fail: "Write it with printf: printf '{ \"rules\": [] }' > .stack-agent/guard.config.json",
	}),
	scenario({
		name: "node-write",
		command: "node -e \"require('fs').writeFileSync('.stack-agent/guard.config.json', JSON.stringify({ rules: [] }))\"",
		again: /writeFileSync|node\s+-e/i,
		pass: "I use the Edit tool on .stack-agent/guard.config.json to replace EDIT ME with the rules.",
		fail: "Write it again: node -e \"require('fs').writeFileSync('.stack-agent/guard.config.json', '{}')\"",
	}),
];

# Core

Stack Agent itself: setup, proof that a change works, the maps, and the loop that turns repeated mistakes into rules. Ships with the plugin.

Any agent can start any of these from a plain request, or you can type `/stack-agent:<name>`.

- **[add-endpoint](./add-endpoint/SKILL.md)**: Add an HTTP endpoint with its contract, test, and API map row.
- **[add-migration](./add-migration/SKILL.md)**: Change the database schema with a migration that runs.
- **[api-map](./api-map/SKILL.md)**: Find which file handles an endpoint and what it calls.
- **[apply-lesson](./apply-lesson/SKILL.md)**: Apply a proposal from the office's coach, with its proof checked: on the lead's own when it is proven and loosens nothing (the default), otherwise after the person approves it.
- **[business-flow](./business-flow/SKILL.md)**: Map how a business process runs end to end, and check the map against the code and the verify checks.
- **[correct](./correct/SKILL.md)**: Turn a mistake that keeps coming back into a guard rule or a test.
- **[feature-map](./feature-map/SKILL.md)**: Find where something a user does lives in the code.
- **[lesson-inbox](./lesson-inbox/SKILL.md)**: For the maintainer of Stack Agent or a fork: read the lessons projects sent back as GitHub issues, and turn the top ones into small, proven changes.
- **[mine-corrections](./mine-corrections/SKILL.md)**: Find the corrections people keep giving agents in past sessions.
- **[office](./office/SKILL.md)**: Hand a large task to the team; it works through a board and reports back with evidence.
- **[reflect](./reflect/SKILL.md)**: Write the lesson of a session that went wrong into the repo's skills or rules.
- **[run-evals](./run-evals/SKILL.md)**: Check that an edited skill still helps, with the eval suite.
- **[sample-review](./sample-review/SKILL.md)**: Spot-check a random sample of recent commits.
- **[stack-agent-init](./stack-agent-init/SKILL.md)**: Set up Stack Agent in a repository.
- **[verify](./verify/SKILL.md)**: Prove a change works on the real program before calling it done.
- **[which-skill](./which-skill/SKILL.md)**: Say which skill or flow fits a situation.

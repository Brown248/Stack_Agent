---
name: sdlc
description: Use when the user asks about the software development life cycle (SDLC), "วงจรพัฒนาซอฟต์แวร์", which phase a change is in, or what is left before a change can ship, from the request to release and maintenance.
---

# SDLC: where a change is, and what proves each phase

The phases are a map, not an order. Teams pick their own process (ISO/IEC/IEEE 12207 defines processes, not a fixed sequence of phases), so use only the phases this change needs: a small change usually needs Build and Test and nothing else. Write no plan, design, or test document unless the user asks for one; the proof of each phase is a command's output or the user's answer.

| Phase | What to settle | In Stack Agent | Done when |
| --- | --- | --- | --- |
| Requirements | What a user should observe after the change, including what must be refused | `/stack-agent:challenge-plan` when the request is unclear, `/stack-agent:write-spec` to write it down, `/stack-agent:glossary` for the words, `/stack-agent:spec-to-checks` to turn it into checks that fail before any code. When two readings would build different things, ask before building | Each wanted behavior is one sentence with an input and the expected result, and every open question has the user's answer |
| Design | Where the change lives and what it may depend on | `.stack-agent/rules.md`, the guard rules, the maps (`/stack-agent:api-map`, `/stack-agent:feature-map`) | You can name the files that change, and the change breaks no guard rule |
| Build | The code | `/stack-agent:test-first`, `/stack-agent:build-ticket`, `/stack-agent:add-endpoint`, `/stack-agent:add-migration`, `/stack-agent:safe-refactor` for a change of structure only, `/stack-agent:upgrade-dependency` for a library; the guard runs after every edit | `node .stack-agent/bin/guard.mjs` passes |
| Test | Proof the change works on the real program | `/stack-agent:stlc` for what to test, `/stack-agent:verify` to run it | A full verify run passes and its against step lists a detecting check, or the report says why it cannot |
| Review | A second reader | `/stack-agent:review-change` for the branch or pull request, `/stack-agent:security-review` for its security; `/stack-agent:sample-review` (the `reviewer` and `finding-verifier` agents) for a sample of commits | The review reports no open finding, or the person accepts what is left |
| Release | Shipping | `/stack-agent:pr-body` for the pull request body; the CI workflow `/stack-agent:stack-agent-init` writes (`.github/workflows/stack-agent.yml`, or `stack-agent-<folder>.yml` for a project in a subfolder) | CI passes on the pull request. Commit, push, merge, and deploy only when the person asks |
| Maintain | Bugs, and mistakes that repeat | `/stack-agent:debug` for a bug; `/stack-agent:correct`, `/stack-agent:reflect`, `/stack-agent:mine-corrections` for a mistake that keeps coming back | The done-when of that skill |

Design also means knowing the business flow the change touches: if `.stack-agent/flow-map.md` exists, read the flows this work touches; for large work without one, call the Skill tool with `business-flow` first.

## Answering "where are we" or "what is left"

Read the state before answering: `git status` and `git log` for what changed, `.stack-agent/evidence/latest.json` for the last verify run, and the conversation for what the user already decided. Then report one line per phase the change needs:

- the phase,
- done or not done,
- the proof for done (a command and its result, an evidence path, the user's answer) or what is missing for not done.

Done when every phase the change needs has a line with its proof or its missing piece. A phase with no proof is not done, whatever the code looks like. A phase the change does not need is left out, with one sentence saying why.

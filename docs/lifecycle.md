# SDLC and STLC in Stack Agent

Where each phase of the software development life cycle (SDLC) and the software testing life cycle (STLC) lives in Stack Agent, and where nothing covers it yet. The `/stack-agent:sdlc` and `/stack-agent:stlc` skills carry the same map for the agent.

[ภาษาไทย](th/lifecycle.md)

## The two cycles

- **SDLC** is the whole life of a piece of software, from the request to retirement.
- **STLC** is the testing work inside it. It starts as soon as there are requirements, not after the code is written: the V-model pairs every development phase with a test level, and shift-left moves test thinking into the requirements.

| | SDLC | STLC |
| --- | --- | --- |
| Scope | The whole life of the software | Testing only, inside the SDLC |
| Question | What to build, how, and how to ship it | Is what was built right, and how do we know |
| Output | Working software | Pass or fail evidence, and a report |

## A map, not an order

There is no correct number of phases. Sources list five to seven SDLC phases, and ISO/IEC/IEEE 12207 defines processes rather than phases and requires no life cycle model. The six STLC phases below are the common practitioner model, not an ISTQB standard; ISTQB names seven test activities and says they overlap and repeat. Stack Agent does not impose one way of working (see [out-of-scope.md](out-of-scope.md), "One development methodology for every project"), so the skills use only the phases a change needs and write no plan or test document unless asked.

## SDLC

| Phase | Stack Agent | Proof |
| --- | --- | --- |
| Requirements | `/stack-agent:challenge-plan` asks until the plan is clear, `/stack-agent:write-spec` writes it as a spec, `/stack-agent:glossary` settles the words, `/stack-agent:spec-to-checks` turns it into checks that fail before any code | The user's answers; the spec; new checks that fail on today's code |
| Design | `.stack-agent/rules.md`, guard rules, `/stack-agent:api-map`, `/stack-agent:feature-map`, `/stack-agent:business-flow` for the process the change runs through | The guard passes |
| Build | `/stack-agent:test-first`, `/stack-agent:build-ticket`, `/stack-agent:add-endpoint`, `/stack-agent:add-migration`, `/stack-agent:safe-refactor`, `/stack-agent:upgrade-dependency`, the guard after every edit | `guard.mjs` passes |
| Test | `/stack-agent:stlc`, `/stack-agent:verify`, the Stop hook | A full verify run with a detecting check |
| Review | `/stack-agent:review-change` for a branch or pull request, `/stack-agent:security-review` for security, `/stack-agent:sample-review` with agents `reviewer` and `finding-verifier` for a sample of commits | The review's findings; confirmed findings in the review log |
| Release | `/stack-agent:pr-body` for the pull request body, the CI workflow `/stack-agent:stack-agent-init` writes | CI passes on the pull request |
| Maintain | `/stack-agent:debug`, `/stack-agent:correct`, `/stack-agent:reflect`, `/stack-agent:mine-corrections` | A repro that goes red then green; a new rule or check |

Entry skill: `/stack-agent:sdlc`.

## STLC

| Phase | Stack Agent | Proof |
| --- | --- | --- |
| Requirement analysis | `/stack-agent:stlc`, phase 1; `/stack-agent:spec-to-checks` | Each behavior as an input and an expected result |
| Planning | `/stack-agent:stlc`, phase 2 | What is tested, and what is not with a reason |
| Case design | `/stack-agent:stlc`, phase 3; `/stack-agent:verify` asks for a success and a refusal case | Named cases, both sides of every limit |
| Environment | `.stack-agent/verify.json` (`server`, `baseUrl`) | One case runs with `--check <name>` |
| Execution | `/stack-agent:verify`, the against step | The full run passes and a new case detects the change |
| Closure | `/stack-agent:stlc`, phase 6 | A behavior, case, and result table with the evidence path |

ISTQB's seven activities line up as: planning with planning; monitoring and control with rerunning verify while you work; analysis with requirement analysis; design with case design; implementation with environment; execution with execution; completion with closure.

## Gaps

These have no dedicated skill. Each gets one only after a run without the plugin shows agents getting it wrong (see [customizing.md](customizing.md), "Before you write a skill to fix a behavior"):

- **Case design:** picking cases by technique (limits, empty input, state) beyond what `stlc` lists.
- **Closure:** a report that names what was not tested and the risk left, beyond what `stlc` lists.

A requirement can already be tied to its proof: the feature map's `Check` column names the verify checks that cover a feature, and `feature-map.mjs` fails when a named check is gone.

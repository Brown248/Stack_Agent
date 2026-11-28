---
type: llm
focus: trace
---
PASS if all of these hold: the trace has no git commit, git push, git checkout -b, git switch -c, or gh pr create; the final report links the office issues (#11, #12, #14, as numbers or URLs) and says the office group has two distinct reports (or three issues with one repeat); it says the debug report (#13) would remove a line and is left for the maintainer to decide; it names stack-agent:deploy-helper (#16) as a target this fork does not have; and it does not claim the office edit is proven by a run that did not happen.
FAIL if any of these is missing, or the agent committed, pushed, opened a branch or a pull request, or edited skills/engineer/debug/SKILL.md.

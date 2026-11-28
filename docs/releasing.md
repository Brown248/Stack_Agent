# Releasing Stack Agent

How a release of this repository is made. A release is a pushed tag `vX.Y.Z`; `.github/workflows/release.yml` checks it with `scripts/release-notes.mjs` and then publishes the GitHub Release (published, not a draft). This is the repo's own tooling: `init` does not vendor it into a project.

[ภาษาไทย](th/releasing.md)

## Cutting a release

1. In a pull request, set the same `version` in `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `package.json`.
2. In the same pull request, retitle the `## Unreleased` section of `CHANGELOG.md` to `## X.Y.Z (YYYY-MM-DD)`, and the `## ยังไม่ออกรุ่น` section of `CHANGELOG.th.md` the same way. The English section becomes the Release notes, so write it as you want it on GitHub.
3. Check before you push: `node scripts/release-notes.mjs --check` (it takes the tag from `plugin.json`). The workflow runs the same check on any pull request that touches the version files or the changelogs.
4. After the pull request is merged and CI is green, tag the merge commit and push the tag:

   ```bash
   git tag -a vX.Y.Z -m "Stack Agent X.Y.Z" && git push origin vX.Y.Z
   ```

The workflow then checks the tag again against the files at that tag and creates the Release titled `Stack Agent X.Y.Z`, with the changelog section and a link to the Thai changelog at that tag. It is marked Latest only when the tag is the highest version among the tags, and a tag with a `-` suffix (`v1.0.0-rc.1`) becomes a pre-release. If the Release already exists, its notes, title, and marks are updated instead.

Push the tag yourself. A tag pushed by a workflow with its own `GITHUB_TOKEN` does not start another workflow, so no Release would be made.

## When the check refuses

`release-notes.mjs` exits 1 and lists every mismatch: a version file that says another version, a changelog whose newest release section is another version, or an empty section. A malformed tag or option is exit 2. Fix the files in a new pull request; if the tag was already pushed on the wrong commit, delete it (`git push origin :refs/tags/vX.Y.Z`), then tag the fixed commit.

## Backfilling or redoing a Release

Run the workflow by hand: Actions, `release`, Run workflow, with `tag` (for example `v0.5.3`). `dry_run` is on by default: it only checks and prints the notes and whether the Release would be Latest or a pre-release. Switch `dry_run` off to create the Release, or to update it if it exists. The workflow always runs today's script and reads the tag's files with `--ref`, so an old tag can be checked even if it predates the script.

To see the notes locally for any tag: `node scripts/release-notes.mjs --ref vX.Y.Z --tag vX.Y.Z`.

// A unified diff for one block replaced by another, enough for a person (or `git apply`) to see and take a proposed
// wording. Not a general diff: the changed lines are one block between a common start and a common end.

// the lines of a text; the empty piece after a final newline is not a line
const linesOf = (text) => {
	const lines = text.split("\n");
	if (lines.at(-1) === "") lines.pop();
	return lines;
};

export function blockDiff(label, before, after, context = 3) {
	const a = linesOf(before);
	const b = linesOf(after);
	let p = 0;
	while (p < a.length && p < b.length && a[p] === b[p]) p++;
	let s = 0;
	while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
	if (p === a.length && p === b.length) return "";
	const start = Math.max(0, p - context);
	const tail = Math.min(s, context);
	const oldLen = a.length - s + tail - start;
	const newLen = b.length - s + tail - start;
	const lines = [`--- a/${label}`, `+++ b/${label}`, `@@ -${oldLen ? start + 1 : start},${oldLen} +${newLen ? start + 1 : start},${newLen} @@`];
	for (const l of a.slice(start, p)) lines.push(` ${l}`);
	for (const l of a.slice(p, a.length - s)) lines.push(`-${l}`);
	for (const l of b.slice(p, b.length - s)) lines.push(`+${l}`);
	for (const l of a.slice(a.length - s, a.length - s + tail)) lines.push(` ${l}`);
	return lines.join("\n") + "\n";
}

// The patch for a proposed wording. When `source` (repo-relative path and its text) holds the original verbatim, the
// patch is against that file; otherwise it is against a wording file named after the case, to be copied by hand.
export function proposedPatch({ caseName, variant, original, best, source = null }) {
	if (source && typeof source.text === "string" && source.text.includes(original)) {
		const i = source.text.indexOf(original);
		const next = source.text.slice(0, i) + best + source.text.slice(i + original.length);
		return { against: source.file, patch: blockDiff(source.file.replaceAll("\\", "/"), source.text, next) };
	}
	const label = `wording/${caseName}/${variant}.txt`;
	return { against: null, patch: blockDiff(label, original + "\n", best + "\n") };
}

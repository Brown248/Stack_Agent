// Pareto selection over per-scenario pass rates, so a wording cannot be picked for doing well on one scenario while
// doing worse on another. `means` is { scenarioName: passRate }.

// a is no worse than b on every scenario of b, and better on at least one
export function dominates(a, b, eps = 1e-9) {
	const keys = Object.keys(b);
	return keys.every((k) => (a[k] ?? 0) >= b[k] - eps) && keys.some((k) => (a[k] ?? 0) > b[k] + eps);
}

// the items no other item dominates, in their original order; items are { means, ... }
export function paretoFront(items, eps = 1e-9) {
	return items.filter((item) => !items.some((other) => other !== item && dominates(other.means, item.means, eps)));
}

// The top candidate: on the front, dominating the original, highest mean pass rate; the earliest wins a tie. null
// when no wording on the front beats the original on its own terms.
export function topCandidate(items, original, eps = 1e-9) {
	const avg = (m) => {
		const v = Object.values(m);
		return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
	};
	let best = null;
	for (const item of paretoFront(items, eps)) {
		if (item === original || !dominates(item.means, original.means, eps)) continue;
		if (!best || avg(item.means) > avg(best.means) + eps) best = item;
	}
	return best;
}

// Counting helpers for the tuning loop (tune.mjs). Plain functions, no dependencies.

export const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

// P(at least `a` of the na runs in arm A pass | the same pass rate in both arms), given a + b passes in all: the
// one-sided Fisher exact test (hypergeometric upper tail), as the decision to adopt a wording is only about being better
export function fisherOneSided(a, na, b, nb) {
	for (const [v, name] of [
		[a, "a"],
		[na, "na"],
		[b, "b"],
		[nb, "nb"],
	])
		if (!Number.isInteger(v) || v < 0) throw new Error(`fisherOneSided: ${name} must be a whole number >= 0`);
	if (a > na || b > nb) throw new Error("fisherOneSided: more passes than runs");
	const K = a + b;
	const N = na + nb;
	if (N === 0 || a <= Math.max(0, K - nb)) return 1;
	const logFact = [0];
	for (let i = 1; i <= N; i++) logFact[i] = logFact[i - 1] + Math.log(i);
	const logC = (n, k) => logFact[n] - logFact[k] - logFact[n - k];
	let p = 0;
	for (let x = a; x <= Math.min(na, K); x++) {
		if (K - x > nb) continue;
		p += Math.exp(logC(K, x) + logC(N - K, na - x) - logC(N, na));
	}
	return Math.min(1, p);
}

// the sum of passes and runs over several { successes, n } counts
export const pool = (counts) => counts.reduce((acc, t) => ({ successes: acc.successes + t.successes, n: acc.n + t.n }), { successes: 0, n: 0 });

export const rate = (t) => (t.n ? t.successes / t.n : 0);

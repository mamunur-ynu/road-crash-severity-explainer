// Statistical functions. Same formulas as the original page (verified against the Spark pipeline).
export const Z = 1.959964; // 97.5th percentile of the standard normal
export const SMALL_N = 500; // groups below this size get a small-sample warning

export const fmtInt = (n) => n.toLocaleString('en-GB');
export const pct = (k, n) => (100 * k) / n;

/** 95% Wilson score interval for k successes in n trials, returned in percent. */
export function wilson(k, n) {
  const p = k / n, z2 = Z * Z, d = 1 + z2 / n;
  const c = (p + z2 / (2 * n)) / d;
  const h = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  return [100 * (c - h), 100 * (c + h)];
}

/** Complementary error function (Numerical Recipes rational approximation, |error| < 1.2e-7). */
export function erfc(x) {
  const t = 1 / (1 + 0.5 * Math.abs(x));
  const y = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? y : 2 - y;
}

/**
 * Two-proportion comparison of group 2 minus group 1.
 * z-test uses the pooled standard error; the interval for the difference uses the unpooled one.
 * Returns difference in percentage points, 95% interval and two-sided p-value.
 */
export function compare(n1, k1, n2, k2) {
  const p1 = k1 / n1, p2 = k2 / n2, pp = (k1 + k2) / (n1 + n2);
  const se = Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2));
  const z = (p2 - p1) / se;
  const p = erfc(Math.abs(z) / Math.SQRT2);
  const se2 = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
  const d = 100 * (p2 - p1);
  return { d, lo: d - 100 * Z * se2, hi: d + 100 * Z * se2, p, z };
}

/** Turn a [name, n, k, fatal] row into a plot-ready object. */
export function describe(row) {
  const [name, n, k, fatal] = row;
  const [lo, hi] = wilson(k, n);
  return { name, n, k, fatal, p: pct(k, n), lo, hi, small: n < SMALL_N };
}

/** Plain-language reading of a comparison. */
export function interpret(a, b, r) {
  const clear = r.p < 0.05 && (r.lo > 0 || r.hi < 0);
  const higher = r.d > 0 ? b.name : a.name;
  return {
    clear,
    headline: clear
      ? `Clear difference: ${higher} has the higher serious share.`
      : 'No clear difference: the gap could be chance.',
    small: Math.min(a.n, b.n) < SMALL_N,
  };
}

export const signed = (x, digits = 2) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(digits);
export const fmtP = (p) => (p < 0.001 ? '< 0.001' : '= ' + p.toFixed(3));

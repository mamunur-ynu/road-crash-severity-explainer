// Turns the raw aggregated data into the groups the page plots and compares.
import { D } from './data.js';
import { describe } from './stats.js';

export const EXCLUDED = /Unknown|Missing/;
export const DIMENSIONS = {
  surface: { label: 'Road surface', rows: D.surface },
  road: { label: 'Road type', rows: D.road },
};

/** Plot/compare groups for a dimension: known categories sorted by size; unknowns listed separately. */
export function selectGroups(dim) {
  const all = DIMENSIONS[dim].rows.map(describe);
  return {
    groups: all.filter((g) => !EXCLUDED.test(g.name)).sort((a, b) => b.n - a.n),
    excluded: all.filter((g) => EXCLUDED.test(g.name)),
  };
}

export const OVERALL = (() => {
  const [n, k, fatal] = D.total;
  return { n, k, fatal, p: (100 * k) / n, pf: (100 * fatal) / n };
})();

export const byName = (dim, name) => selectGroups(dim).groups.find((g) => g.name === name);
export const jointCell = (surface, road) => {
  const r = D.joint.find((x) => x[0] === surface && x[1] === road);
  return r ? describe([`${surface} · ${road}`, r[2], r[3], 0]) : null;
};

/** Aggregated summary rows for CSV / table: both dimensions, every category including unknowns. */
export function summaryRows() {
  const out = [];
  for (const [key, dim] of Object.entries(DIMENSIONS)) {
    for (const row of dim.rows) out.push({ dimension: dim.label, ...describe(row) });
  }
  return out;
}

export function toCSV() {
  const head = 'dimension,group,crashes,serious,fatal,serious_share_pct,wilson95_low_pct,wilson95_high_pct';
  const lines = summaryRows().map((r) => [
    r.dimension, `"${r.name}"`, r.n, r.k, r.fatal, r.p.toFixed(2), r.lo.toFixed(2), r.hi.toFixed(2),
  ].join(','));
  return [head, ...lines].join('\n') + '\n';
}

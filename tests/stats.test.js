// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D } from '../assets/js/data.js';
import { wilson, compare, describe, pct, erfc, SMALL_N } from '../assets/js/stats.js';
import { selectGroups, EXCLUDED } from '../assets/js/model.js';

const orig = JSON.parse(readFileSync(new URL('./fixtures/original-data.json', import.meta.url)));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} got ${a}, want ${b} ±${tol}`);
const find = (rows, name) => rows.find((r) => r[0] === name);

test('data is identical to the original published page', () => assert.deepEqual(D, orig));

test('headline totals', () => {
  assert.deepEqual(D.total, [104258, 23438, 1522]);
  near(pct(23438, 104258), 22.48, 0.005);
  near(pct(1522, 104258), 1.46, 0.005);
});

test('every dimension sums to the totals', () => {
  for (const key of ['surface', 'road']) {
    assert.equal(D[key].reduce((s, r) => s + r[1], 0), 104258, key + ' crashes');
    assert.equal(D[key].reduce((s, r) => s + r[2], 0), 23438, key + ' serious');
    assert.equal(D[key].reduce((s, r) => s + r[3], 0), 1522, key + ' fatal');
  }
  assert.equal(D.joint.reduce((s, r) => s + r[2], 0), 104258);
  assert.equal(D.joint.reduce((s, r) => s + r[3], 0), 23438);
});

test('missing / unknown counts', () => {
  const u = find(D.surface, 'Missing / out of range')[1] + find(D.surface, 'Unknown (self reported)')[1];
  assert.equal(u, 2681);
  assert.equal(find(D.road, 'Unknown road type')[1], 3177);
});

test('wet vs dry: +0.55 pp, CI -0.04 to +1.14, p = 0.066', () => {
  const dry = find(D.surface, 'Dry'), wet = find(D.surface, 'Wet or damp');
  const r = compare(dry[1], dry[2], wet[1], wet[2]);
  near(r.d, 0.55, 0.005); near(r.lo, -0.04, 0.005); near(r.hi, 1.14, 0.005); near(r.p, 0.066, 0.0005);
  near(pct(dry[2], dry[1]), 22.75, 0.005); near(pct(wet[2], wet[1]), 23.30, 0.005);
});

test('single vs dual carriageway: +3.24 pp, CI 2.52 to 3.95, p < 0.001', () => {
  const dual = find(D.road, 'Dual carriageway'), single = find(D.road, 'Single carriageway');
  const r = compare(dual[1], dual[2], single[1], single[2]);
  near(r.d, 3.24, 0.005); near(r.lo, 2.52, 0.005); near(r.hi, 3.95, 0.005); assert.ok(r.p < 0.001);
  near(pct(single[2], single[1]), 24.15, 0.005); near(pct(dual[2], dual[1]), 20.91, 0.005);
});

test('within-type wet minus dry differences', () => {
  const want = { 'Single carriageway': 0.29, 'Dual carriageway': 0.62, Roundabout: 0.68, 'One way street': 2.47, 'Slip road': 3.52 };
  for (const [t, w] of Object.entries(want)) {
    const dry = D.joint.find((r) => r[0] === 'Dry' && r[1] === t), wet = D.joint.find((r) => r[0] === 'Wet or damp' && r[1] === t);
    const r = compare(dry[2], dry[3], wet[2], wet[3]);
    near(r.d, w, 0.006, t);
    assert.ok(r.p > 0.05 / 5, `${t} should not be significant after Bonferroni, p=${r.p}`);
  }
});

test('Wilson interval sanity', () => {
  const [lo, hi] = wilson(23438, 104258);
  assert.ok(lo < 22.48 && hi > 22.48 && hi - lo < 0.6);
  const [l0, h0] = wilson(0, 100); assert.equal(l0, 0 < l0 ? l0 : 0); assert.ok(h0 > 0 && h0 < 5);
  near(erfc(0), 1, 1e-6); near(erfc(1.959964 / Math.SQRT2), 0.05, 1e-4);
});

test('plot groups exclude unknowns but nothing is lost', () => {
  const s = selectGroups('surface'), r = selectGroups('road');
  assert.equal(s.groups.length + s.excluded.length, 7);
  assert.equal(r.groups.length + r.excluded.length, 6);
  assert.equal(s.excluded.reduce((a, g) => a + g.n, 0), 2681);
  assert.equal(r.excluded.reduce((a, g) => a + g.n, 0), 3177);
  assert.ok(s.groups.every((g) => !EXCLUDED.test(g.name)));
  assert.ok(s.groups.find((g) => g.name === 'Flood over 3cm deep').small);
  assert.equal(SMALL_N, 500);
});

// Validates the generated adjusted-analysis data against the published Spark results.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ADJ } from '../assets/js/adj.js';

const t = (m, lvl) => ADJ.models[m].terms.find((x) => x[1].startsWith(lvl));
test('full model matches reported values', () => {
  const m = ADJ.models.M2_full;
  assert.equal(m.n, 98070);
  assert.equal(m.r2, 0.009);
  assert.equal(t('M2_full', 'Wet or damp')[2], 0.9574);
  assert.equal(t('M2_full', 'Dual carriageway')[2], 0.8083);
  assert.equal(m.terms.length, 17);
});
test('every interval brackets its odds ratio and p is in [0,1]', () => {
  for (const [name, m] of Object.entries(ADJ.models)) for (const [, lvl, or, lo, hi, p] of m.terms) {
    assert.ok(lo < or && or < hi, `${name} ${lvl}`); assert.ok(p >= 0 && p <= 1);
  }
});
test('wet vs dry: not significant with surface only, adjusted p = 0.014', () => {
  const w0 = t('M0_surface_only', 'Wet or damp'), w2 = t('M2_full', 'Wet or damp');
  assert.ok(w0[3] < 1 && w0[4] > 1);
  assert.ok(Math.abs(w2[5] - 0.0142) < 0.0005);
});

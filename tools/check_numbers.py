#!/usr/bin/env python3
"""Independent check of every headline number on the page. Run: python3 tools/check_numbers.py
Recomputes shares, Wilson intervals, the two-proportion tests and the logistic-regression odds ratios in plain Python
(math only), and compares them with (a) the published Spark outputs in data/*.csv, (b) what the page's own JavaScript computes,
and (c) the original fixture. Exits 1 on any mismatch."""
import csv, json, math, pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent
fails = 0
def check(name, ok, detail=''):
    global fails
    fails += (not ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''))
js = r"""
import { D } from './assets/js/data.js'; import { ADJ } from './assets/js/adj.js';
import { wilson, compare } from './assets/js/stats.js'; import { summaryRows } from './assets/js/model.js';
const rows = summaryRows().map(r => ({ ...r }));
console.log(JSON.stringify({ D, ADJ, rows, wd: compare(72752,16548,26944,6277), sd: compare(15412,3223,75685,18276) }));
"""
out = subprocess.run(['node', '--input-type=module', '-e', js], cwd=root, capture_output=True, text=True, check=True).stdout
P = json.loads(out); D = P['D']
fx = json.load(open(root / 'tests/fixtures/original-data.json'))
check('page data equals the original fixture', fx == D)
n, k, f = D['total']
check('total crashes 104,258', n == 104258); check('serious 23,438', k == 23438); check('fatal 1,522', f == 1522)
for dim in ('surface', 'road'):
    check(f'{dim}: rows sum to total crashes/serious/fatal', (sum(r[1] for r in D[dim]), sum(r[2] for r in D[dim]), sum(r[3] for r in D[dim])) == (n, k, f))
check('joint table sums to total', (sum(r[2] for r in D['joint']), sum(r[3] for r in D['joint'])) == (n, k))
check('overall serious share ~22.5%', abs(100 * k / n - 22.48) < 0.01, f'{100*k/n:.3f}')
check('13 summary rows (7 surface + 6 road type)', len(P['rows']) == 13 and len(D['surface']) == 7 and len(D['road']) == 6)
Z = 1.959964
def wil(k, n):
    p = k / n; d = 1 + Z * Z / n; c = (p + Z * Z / (2 * n)) / d; h = Z * math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d
    return 100 * (c - h), 100 * (c + h)
bad = [r['name'] for r in P['rows'] if max(abs(r['lo'] - wil(r['k'], r['n'])[0]), abs(r['hi'] - wil(r['k'], r['n'])[1])) > 1e-9]
check('Wilson 95% intervals: all 13 rows match an independent recomputation', not bad, bad)
check('small-sample flag (n < 500) on exactly Snow, Flood, and the small cells', {r['name'] for r in P['rows'] if r['small']} == {r['name'] for r in P['rows'] if r['n'] < 500})
def cmp_(n1, k1, n2, k2):
    p1, p2, pp = k1 / n1, k2 / n2, (k1 + k2) / (n1 + n2)
    z = (p2 - p1) / math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2)); p = math.erfc(abs(z) / math.sqrt(2))
    se = math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2); d = 100 * (p2 - p1); return d, d - 100 * Z * se, d + 100 * Z * se, p
d, lo, hi, p = cmp_(72752, 16548, 26944, 6277)
check('wet vs dry: +0.55 pp, CI -0.04..+1.14, p = 0.066', (round(d, 2), round(lo, 2), round(hi, 2), round(p, 3)) == (0.55, -0.04, 1.14, 0.066), (round(d, 3), round(lo, 3), round(hi, 3), round(p, 4)))
check('page JS gives the same wet-vs-dry result', abs(P['wd']['d'] - d) < 1e-6 and abs(P['wd']['p'] - p) < 1e-6)
d2, lo2, hi2, p2 = cmp_(15412, 3223, 75685, 18276)
check('single vs dual: +3.24 pp, CI 2.52..3.95, p < 0.001', (round(d2, 2), round(lo2, 2), round(hi2, 2)) == (3.24, 2.52, 3.95) and p2 < 0.001, (round(d2, 3), round(lo2, 3), round(hi2, 3), p2))
check('page JS gives the same single-vs-dual result', abs(P['sd']['d'] - d2) < 1e-6)
# logistic regression: recompute OR, CI and p from coefficient and SE in the Spark CSV
mods = {}
for r in csv.DictReader(open(root / 'data/extension_logistic_models.csv')):
    if r['term'] == 'Intercept': continue
    c, se = float(r['coef']), float(r['se']); z = c / se
    mods.setdefault(r['model'], []).append((r['term'], math.exp(c), math.exp(c - Z * se), math.exp(c + Z * se), math.erfc(abs(z) / math.sqrt(2)), float(r['odds_ratio'])))
worst = max(abs(t[1] - t[5]) for m in mods.values() for t in m)
check('Spark odds ratios equal exp(coefficient)', worst < 1e-9, worst)
fit = {r['model']: r for r in csv.DictReader(open(root / 'data/extension_logistic_fit.csv'))}
check('n = 98,070 in all three models', all(int(r['n']) == 98070 for r in fit.values()))
check('McFadden R2 = 0.009 (full model)', round(float(fit['M2_full']['mcfadden_r2']), 3) == 0.009, fit['M2_full']['mcfadden_r2'])
wet = [t for t in mods['M2_full'] if t[0].startswith('surface: Wet')][0]; dual = [t for t in mods['M2_full'] if t[0].startswith('road type: Dual')][0]
check('adjusted wet vs dry OR = 0.957 (CI 0.925-0.991, p = 0.014)', (round(wet[1], 3), round(wet[2], 3), round(wet[3], 3), round(wet[4], 3)) == (0.957, 0.925, 0.991, 0.014), [round(x, 4) for x in wet[1:5]])
check('dual vs single OR = 0.808 (about 0.81), p < 0.001', round(dual[1], 3) == 0.808 and dual[4] < 0.001)
check('Bonferroni caveat holds: 0.05/4 = 0.0125 < p(wet) = 0.0142', 0.05 / 4 < wet[4])
A = P['ADJ']['models']; mism = []
for m, v in A.items():
    for (grp, lvl, orr, lo_, hi_, pv), t in zip(v['terms'], mods[m]):
        if abs(orr - t[1]) > 6e-5 or abs(lo_ - t[2]) > 6e-5 or abs(hi_ - t[3]) > 6e-5: mism.append((m, lvl))
check('page forest-plot data equals Spark output (all 29 terms, 4 dp)', not mism and sum(len(v['terms']) for v in A.values()) == 29, mism)
check('page forest-plot model fit stats equal the CSV', all(A[m]['n'] == int(fit[m]['n']) and abs(A[m]['r2'] - float(fit[m]['mcfadden_r2'])) < 6e-5 for m in A))
has_tag = subprocess.run(['git', 'rev-parse', '--verify', '-q', 'baseline-2026-12-04'], cwd=root, capture_output=True).returncode == 0
if has_tag:
    g = subprocess.run(['git', 'diff', '--quiet', 'baseline-2026-12-04', '--', 'assets/js/data.js', 'assets/js/stats.js', 'assets/js/model.js', 'assets/js/compare.js'], cwd=root)
    check('data.js, stats.js, model.js, compare.js are unchanged since the baseline tag', g.returncode == 0)
else:
    print('SKIP  baseline-tag comparison (tag not present in this checkout; the original-fixture check above still applies)')
print(f"\n{'ALL CHECKS PASSED' if not fails else str(fails) + ' CHECK(S) FAILED'}"); sys.exit(1 if fails else 0)

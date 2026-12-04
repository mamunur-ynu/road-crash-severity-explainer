// Group A vs Group B comparison: result card, mini chart, shareable URL, copy helpers.
import { DIMENSIONS, selectGroups, OVERALL } from './model.js';
import { compare, interpret, signed, fmtP, fmtInt } from './stats.js';
import { dotChart } from './charts.js';

const DEFAULTS = { surface: ['Dry', 'Wet or damp'], road: ['Dual carriageway', 'Single carriageway'] };

export function initCompare({ toast }) {
  const $ = (id) => document.getElementById(id);
  const selA = $('selA'), selB = $('selB'), out = $('cmpOut'), bS = $('bS'), bR = $('bR');
  let dim = 'surface', a = null, b = null, chart = null, text = '';

  const groups = () => selectGroups(dim).groups;
  const find = (name) => groups().find((g) => g.name === name);

  function fillOptions() {
    [selA, selB].forEach((s) => { s.innerHTML = ''; groups().forEach((g) => s.add(new Option(g.name, g.name))); });
    selA.value = a; selB.value = b;
  }
  function setDim(d, an, bn, user = false) {
    dim = d;
    const [da, db] = DEFAULTS[d];
    a = find(an) ? an : da; b = find(bn) ? bn : db;
    if (a === b) { a = da; b = db; }
    bS.setAttribute('aria-pressed', d === 'surface'); bR.setAttribute('aria-pressed', d === 'road');
    fillOptions(); run(user);
  }
  function url() {
    const u = new URL(location.href);
    u.search = ''; u.hash = 'compare';
    u.searchParams.set('dim', dim); u.searchParams.set('a', a); u.searchParams.set('b', b);
    return u.toString();
  }
  function run(animate = true) {
    const A = find(a), B = find(b);
    if (!A || !B || a === b) { out.innerHTML = '<p>Pick two different groups.</p>'; return; }
    const r = compare(A.n, A.k, B.n, B.k), v = interpret(A, B, r);
    if (animate) history.replaceState(null, '', url());
    text = `${DIMENSIONS[dim].label}: ${A.name} ${A.p.toFixed(1)}% serious (n=${fmtInt(A.n)}) vs ${B.name} ${B.p.toFixed(1)}% (n=${fmtInt(B.n)}). Difference (B minus A) ${signed(r.d)} percentage points, 95% interval ${signed(r.lo)} to ${signed(r.hi)}, p ${fmtP(r.p)}. ${v.headline} Great Britain 2023, STATS19 (student prototype; association, not cause).`;
    out.innerHTML = `
      <div class="result">
        <div>
          <p class="verdict ${v.clear ? 'clear' : ''}" id="verdict">${v.headline}</p>
          <p><b>${A.name}</b>: ${A.p.toFixed(1)}% of ${fmtInt(A.n)} crashes were serious.<br><b>${B.name}</b>: ${B.p.toFixed(1)}% of ${fmtInt(B.n)} crashes were serious.</p>
          <div class="stats">
            <div class="stat"><div class="k">Difference (B − A)</div><div class="v">${signed(r.d)} pp</div></div>
            <div class="stat"><div class="k">95% interval</div><div class="v">${signed(r.lo)} to ${signed(r.hi)}</div></div>
            <div class="stat"><div class="k">p-value</div><div class="v">${fmtP(r.p)}</div></div>
          </div>
          <p class="note">In plain words: ${v.clear
            ? 'the gap is larger than chance alone would usually produce, but this only describes crashes that already happened. It does not show what causes the difference.'
            : 'a gap this size could easily arise by chance, so we cannot say the two groups really differ.'}</p>
          ${v.small ? '<p class="note" style="color:var(--amber);font-weight:600">Small sample: one group has fewer than 500 crashes, so treat this with extra caution.</p>' : ''}
          <p class="note">Trying many pairs makes a “clear” result by luck more likely. Only compare pairs you had a reason to ask about.</p>
        </div>
        <div class="chart-card"><p class="chart-title">Serious share, A and B</p><p class="chart-sub">Dot = share; line = 95% interval; dashed = all crashes.</p><div id="cmpChart"></div></div>
      </div>`;
    chart = dotChart($('cmpChart'), { groups: [A, B], overall: OVERALL.p, title: `${A.name} versus ${B.name}`, desc: 'Serious share of crashes for the two selected groups.' });
    chart.reveal();
    if (animate) out.firstElementChild.classList.add('flash');
  }

  selA.onchange = () => { a = selA.value; run(); };
  selB.onchange = () => { b = selB.value; run(); };
  bS.onclick = () => setDim('surface', null, null, true);
  bR.onclick = () => setDim('road', null, null, true);
  $('swap').onclick = () => { [a, b] = [b, a]; selA.value = a; selB.value = b; run(); };
  $('reset').onclick = () => setDim(dim, ...DEFAULTS[dim], true);
  const copy = async (t, msg) => {
    try { await navigator.clipboard.writeText(t); toast(msg); }
    catch { window.prompt('Copy this text:', t); }
  };
  $('copyLink').onclick = () => copy(url(), 'Link copied');
  $('copyRes').onclick = () => copy(text, 'Result copied');

  const q = new URL(location.href).searchParams;
  const d = q.get('dim') === 'road' ? 'road' : 'surface';
  setDim(d, q.get('a'), q.get('b'));
  return { setDim, state: () => ({ dim, a, b }) };
}

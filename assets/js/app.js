import { D } from './data.js';
import { selectGroups, OVERALL, byName, jointCell, summaryRows, toCSV } from './model.js';
import { compare, signed, fmtP, fmtInt, wilson, SMALL_N, pct } from './stats.js';
import { heatmap } from './heatmap.js';
import { dotChart } from './charts.js';
import { initCompare } from './compare.js';
import { ADJ } from './adj.js';
import { forestChart } from './forest.js';
import { initTheme, addToolbars, initDrawer, initSidebar } from './ui.js';

const $ = (id) => document.getElementById(id);
const set = (id, html) => { const e = $(id); if (e) e.innerHTML = html; };

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- numbers, derived from the data (never typed in by hand) ---------- */
function fillNumbers() {
  const [n, k, f] = D.total;
  set('kN', fmtInt(n)); set('kS', OVERALL.p.toFixed(1) + '%'); set('kF', OVERALL.pf.toFixed(1) + '%');
  set('kSsub', `${fmtInt(k)} of ${fmtInt(n)} crashes`); set('kFsub', `${fmtInt(f)} fatal crashes`);
  const dry = byName('surface', 'Dry'), wet = byName('surface', 'Wet or damp');
  const dual = byName('road', 'Dual carriageway'), single = byName('road', 'Single carriageway');
  const wd = compare(dry.n, dry.k, wet.n, wet.k), sd = compare(dual.n, dual.k, single.n, single.k);
  set('f1big', signed(wd.d) + ' pts'); set('f2big', signed(sd.d) + ' pts');
  set('f1txt', `Wet roads vs dry roads: ${wet.p.toFixed(1)}% vs ${dry.p.toFixed(1)}% of crashes were serious. This gap is small enough to be chance.`);
  set('f2txt', `Single carriageways vs dual carriageways: ${single.p.toFixed(1)}% vs ${dual.p.toFixed(1)}% of crashes were serious. This is larger than chance would explain.`);
  set('f1sub', `95% interval ${signed(wd.lo)} to ${signed(wd.hi)} pp · p ${fmtP(wd.p)}`);
  set('f2sub', `95% interval ${signed(sd.lo)} to ${signed(sd.hi)} pp · p ${fmtP(sd.p)}`);
  const sx = selectGroups('surface'), rx = selectGroups('road');
  const ex = (x, what) => `Not plotted (unknown or missing ${what}): ${x.excluded.map((g) => `${g.name} ${fmtInt(g.n)}`).join(', ')}. They are in the totals and the data table but are not interpreted.`;
  set('exS', ex(sx, 'surface')); set('exR', ex(rx, 'road type'));
  set('surfPct', Math.round(((dry.n + wet.n) / n) * 100) + '%');
}

/* ---------- charts ---------- */
const charts = [];
function buildCharts() {
  const sx = selectGroups('surface').groups, rx = selectGroups('road').groups;
  charts.push(dotChart($('c1'), { groups: sx, overall: OVERALL.p, title: 'Serious share of crashes by road surface', desc: 'Dot and 95% interval for each known road surface, with the overall share as a dashed line.' }));
  charts.push(dotChart($('c2'), { groups: rx, overall: OVERALL.p, title: 'Serious share of crashes by road type', desc: 'Dot and 95% interval for each known road type, with the overall share as a dashed line.' }));
  const wrap = $('small');
  rx.slice(0, 5).forEach((t, i) => {
    const dry = jointCell('Dry', t.name), wet = jointCell('Wet or damp', t.name);
    const card = document.createElement('div');
    card.className = 'chart-card reveal'; card.style.setProperty('--i', i % 2);
    card.innerHTML = `<h3 class="chart-title">${t.name}</h3><p class="chart-sub">Dry vs wet or damp, same axis as the charts above</p><div></div><p class="diff-line"></p>`;
    wrap.appendChild(card);
    const dg = { ...dry, name: 'Dry' }, wg = { ...wet, name: 'Wet or damp' };
    charts.push(dotChart(card.children[2], { groups: [dg, wg], overall: OVERALL.p, title: `${t.name}: dry versus wet or damp`, desc: 'Serious share of crashes on dry and on wet or damp roads of this type.' }));
    const r = compare(dg.n, dg.k, wg.n, wg.k);
    card.querySelector('.diff-line').innerHTML = `<span class="pill">Wet − dry ${signed(r.d)} pp</span><span class="note">95% interval ${signed(r.lo)} to ${signed(r.hi)}${(wg.small || dg.small) ? ' · <b style="color:var(--amber)">small sample</b>' : ''}</span>`;
  });
}


/* ---------- joint analysis (surface x road type) ---------- */
const J_SURF = ['Dry', 'Wet or damp', 'Frost or ice', 'Snow', 'Flood over 3cm deep', 'Missing / out of range', 'Unknown (self reported)'];
const J_ROAD = ['Single carriageway', 'Dual carriageway', 'Roundabout', 'One way street', 'Slip road', 'Unknown road type'];
const J_UNK = /Unknown|Missing/;
const jraw = (r, c) => { const x = D.joint.find((j) => j[0] === r && j[1] === c); return x ? { n: x[2], k: x[3] } : null; };
function buildJoint() {
  heatmap($('cJoint'), {
    rows: J_SURF, cols: J_ROAD, muteRows: J_UNK, muteCols: J_UNK, cell: jraw, scale: [5, 26],
    title: 'Serious share of crashes by road surface and road type',
    desc: 'Heatmap with one cell for each road surface and road type. Each cell shows the percentage of crashes that were serious and the number of crashes.',
  });
  const ks = J_SURF.filter((r) => !J_UNK.test(r)), kr = J_ROAD.filter((c) => !J_UNK.test(c));
  const known = []; ks.forEach((r) => kr.forEach((c) => { const x = jraw(r, c); if (x) known.push({ r, c, ...x }); }));
  const small = known.filter((x) => x.n < SMALL_N), total = D.total[0];
  const big4 = ['Dry', 'Wet or damp'].flatMap((r) => ['Single carriageway', 'Dual carriageway'].map((c) => jraw(r, c)));
  const big4n = big4.reduce((a, x) => a + x.n, 0);
  const dryShares = kr.map((c) => jraw('Dry', c)).filter((x) => x && x.n >= SMALL_N).map((x) => pct(x.k, x.n));
  const diffs = kr.map((c) => { const d = jraw('Dry', c), w = jraw('Wet or damp', c); return d && w && d.n >= SMALL_N && w.n >= SMALL_N ? compare(d.n, d.k, w.n, w.k).d : null; }).filter((x) => x != null);
  set('jointNote', `<h4>How to read this</h4><ul>
    <li><b>${known.length}</b> cells combine a known surface with a known road type. <b>${small.length}</b> of them hold fewer than ${SMALL_N} crashes (marked †); their shares jump around from small counts and should not be ranked.</li>
    <li>The four biggest cells (dry or wet, on single or dual carriageways) hold <b>${(100 * big4n / total).toFixed(0)}%</b> of all ${fmtInt(total)} crashes. The shares there are stable.</li>
    <li>On dry roads the serious share runs from <b>${Math.min(...dryShares).toFixed(1)}%</b> to <b>${Math.max(...dryShares).toFixed(1)}%</b> across road types, while the wet-minus-dry gap inside a road type runs only from <b>${signed(Math.min(...diffs), 1)}</b> to <b>${signed(Math.max(...diffs), 1)}</b> percentage points. Road type separates crashes more than surface does.</li>
    <li>These cells are raw shares. They are not adjusted for speed limit, light or area (see the adjusted analysis) and they show association, not cause.</li></ul>`);
  const rows = [];
  J_SURF.forEach((r) => J_ROAD.forEach((c) => { const x = jraw(r, c); if (x) { const [lo, hi] = wilson(x.k, x.n); rows.push({ r, c, ...x, p: pct(x.k, x.n), lo, hi, unk: J_UNK.test(r) || J_UNK.test(c) }); } }));
  let h = `<table><caption>Serious share for every road surface and road type combination, Great Britain 2023. Unknown and missing categories are kept for completeness but not interpreted.</caption><thead><tr><th scope="col">Road surface</th><th scope="col">Road type</th><th scope="col">Crashes</th><th scope="col">Serious</th><th scope="col">Serious share</th><th scope="col">95% interval</th><th scope="col">Sample</th></tr></thead><tbody>`;
  rows.forEach((x) => { h += `<tr><th scope="row">${x.r}</th><td>${x.c}</td><td class="num">${fmtInt(x.n)}</td><td class="num">${fmtInt(x.k)}</td><td class="num">${x.p.toFixed(2)}%</td><td class="num">${x.lo.toFixed(1)}–${x.hi.toFixed(1)}%</td><td>${x.unk ? 'Unknown category' : x.n < SMALL_N ? 'Small (&lt; ' + SMALL_N + ')' : 'Adequate'}</td></tr>`; });
  set('jointTable', h + '</tbody></table>');
}

/* ---------- adjusted analysis (forest plot) ---------- */
function buildAdj() {
  const keys = ['M0_surface_only', 'M1_surface_road', 'M2_full'];
  const seg = $('adjSeg'); let chart; let cur = 'M2_full';
  const sub = (m) => `${ADJ.models[m].label}: ${fmtInt(ADJ.models[m].n)} crashes with complete information · AIC ${ADJ.models[m].aic.toFixed(1)} · McFadden R² ${ADJ.models[m].r2.toFixed(4)}`;
  const draw = (m) => {
    cur = m; set('adjSub', sub(m));
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    const terms = ADJ.models[m].terms;
    if (chart) chart.update(terms);
    else chart = forestChart($('cAdj'), { terms, title: 'Adjusted odds ratios of a serious injury', desc: 'Odds ratio and 95% interval for each factor level against its reference group.' });
  };
  keys.forEach((m) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.m = m; b.textContent = ADJ.models[m].label; b.onclick = () => draw(m); seg.appendChild(b); });
  draw(cur);
}

/* ---------- table & downloads ---------- */
const COLS = [['name', 'Group', false], ['n', 'Crashes', true], ['k', 'Serious', true], ['fatal', 'Fatal', true], ['p', 'Serious share', true], ['hi', '95% interval', true]];
const sortState = { key: null, dir: 1 };
function buildTable() {
  const base = summaryRows();
  const draw = () => {
    const rows = base.map((r) => ({ ...r }));
    const dims = [...new Set(rows.map((r) => r.dimension))];
    const cmp = (x, y) => (sortState.key === 'name' ? x.name.localeCompare(y.name) : x[sortState.key] - y[sortState.key]) * sortState.dir;
    let h = '<table><caption>Serious share by road surface and road type, Great Britain 2023. Includes unknown and missing categories. Use the column buttons to sort within each group of rows.</caption><thead><tr>';
    COLS.forEach(([key, lab]) => {
      const on = sortState.key === key, dirTxt = on ? (sortState.dir === 1 ? 'ascending' : 'descending') : 'none';
      h += `<th scope="col" aria-sort="${dirTxt}"><button type="button" data-k="${key}" aria-label="Sort by ${lab}${on ? ', currently ' + dirTxt : ''}">${lab}<span aria-hidden="true">${on ? (sortState.dir === 1 ? '▲' : '▼') : ''}</span></button></th>`;
    });
    h += '</tr></thead><tbody>';
    let plain = 'Group\tCrashes\tSerious\tFatal\tSerious share %\t95% interval\n';
    dims.forEach((d) => {
      h += `<tr><th colspan="6" scope="colgroup">${d}</th></tr>`;
      let list = rows.filter((r) => r.dimension === d);
      if (sortState.key) list = list.sort(cmp);
      list.forEach((r) => {
        h += `<tr><th scope="row" style="font-weight:400">${r.name}</th><td>${fmtInt(r.n)}</td><td>${fmtInt(r.k)}</td><td>${fmtInt(r.fatal)}</td><td>${r.p.toFixed(2)}%</td><td>${r.lo.toFixed(1)}–${r.hi.toFixed(1)}%</td></tr>`;
        plain += `${r.name}\t${r.n}\t${r.k}\t${r.fatal}\t${r.p.toFixed(2)}\t${r.lo.toFixed(1)}-${r.hi.toFixed(1)}\n`;
      });
    });
    $('tbl').innerHTML = h + '</tbody></table>';
    $('tbl').querySelectorAll('th button').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.k;
      if (sortState.key === k) sortState.dir = -sortState.dir; else { sortState.key = k; sortState.dir = k === 'name' ? 1 : -1; }
      draw(); const nb = $('tbl').querySelector(`th button[data-k="${k}"]`); if (nb) nb.focus();
    }));
    $('copyTbl').onclick = async () => { try { await navigator.clipboard.writeText(plain); toast('Table copied'); } catch { window.prompt('Copy this text:', plain); } };
  };
  draw();
}
function downloadCSV() {
  const blob = new Blob([toCSV()], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'road-crash-severity-gb-2023-summary.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('CSV downloaded');
}

/* ---------- scroll behaviour ---------- */
function motion() {
  // Failsafe: if IntersectionObserver never reports (old/embedded browsers), show everything.
  let ioSeen = false;
  setTimeout(() => { if (!ioSeen) document.querySelectorAll('.reveal,.chart').forEach((n) => n.classList.add('in', 'drawn')); }, 1500);
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    ioSeen = true;
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.05 });
  document.querySelectorAll('.reveal').forEach((n) => io.observe(n));
  charts.forEach((c) => {}); // charts reveal below
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('drawn'); cio.unobserve(e.target); }
  }), { threshold: 0.05 });
  document.querySelectorAll('.chart').forEach((n) => cio.observe(n));

  const links = [...document.querySelectorAll('.sidebar a.link')];
  const secs = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const nio = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) {
      links.forEach((a) => a.removeAttribute('aria-current'));
      const a = links.find((l) => l.getAttribute('href') === '#' + e.target.id);
      if (a) {
        a.setAttribute('aria-current', 'true');
        const nav = a.closest('.sb-nav'); // keep the active link visible inside the sidebar without moving the page
        if (nav && nav.scrollHeight > nav.clientHeight) { const t = a.offsetTop - nav.offsetTop; if (t < nav.scrollTop || t + a.offsetHeight > nav.scrollTop + nav.clientHeight) nav.scrollTop = Math.max(0, t - nav.clientHeight / 2); }
      }
    } });
  }, { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach((s) => nio.observe(s));

  const bar = document.querySelector('.progress i'); let tick = false;
  const upd = () => { const h = document.documentElement; const m = h.scrollHeight - h.clientHeight; bar.style.transform = `scaleX(${m > 0 ? Math.min(1, h.scrollTop / m) : 0})`; tick = false; };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
}

fillNumbers(); buildCharts(); buildJoint(); buildAdj(); buildTable(); initCompare({ toast }); initTheme(toast); addToolbars(toast); initDrawer(); initSidebar();
$('dlCsv').onclick = downloadCSV; $('dlCsv2').onclick = downloadCSV;
$('print').onclick = () => { document.querySelectorAll('details.table-wrap').forEach((d) => (d.open = true)); print(); };
motion();
document.documentElement.dataset.ready = '1';

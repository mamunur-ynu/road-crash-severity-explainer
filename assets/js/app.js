import { D } from './data.js';
import { selectGroups, OVERALL, byName, jointCell, summaryRows, toCSV } from './model.js';
import { compare, signed, fmtP, fmtInt, wilson } from './stats.js';
import { dotChart } from './charts.js';
import { initCompare } from './compare.js';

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

/* ---------- table & downloads ---------- */
function buildTable() {
  let h = '<table><caption>Serious share by road surface and road type, Great Britain 2023. Includes unknown and missing categories.</caption><thead><tr><th scope="col">Group</th><th scope="col">Crashes</th><th scope="col">Serious</th><th scope="col">Fatal</th><th scope="col">Serious share</th><th scope="col">95% interval</th></tr></thead><tbody>';
  let cur = '', plain = 'Group\tCrashes\tSerious\tFatal\tSerious share %\t95% interval\n';
  summaryRows().forEach((r) => {
    if (r.dimension !== cur) { cur = r.dimension; h += `<tr><th colspan="6" scope="colgroup">${cur}</th></tr>`; }
    h += `<tr><th scope="row" style="font-weight:400">${r.name}</th><td>${fmtInt(r.n)}</td><td>${fmtInt(r.k)}</td><td>${fmtInt(r.fatal)}</td><td>${r.p.toFixed(2)}%</td><td>${r.lo.toFixed(1)}–${r.hi.toFixed(1)}%</td></tr>`;
    plain += `${r.name}\t${r.n}\t${r.k}\t${r.fatal}\t${r.p.toFixed(2)}\t${r.lo.toFixed(1)}-${r.hi.toFixed(1)}\n`;
  });
  $('tbl').innerHTML = h + '</tbody></table>';
  $('copyTbl').onclick = async () => { try { await navigator.clipboard.writeText(plain); toast('Table copied'); } catch { window.prompt('Copy this text:', plain); } };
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

  const links = [...document.querySelectorAll('.nav a.link')];
  const secs = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const nio = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) {
      links.forEach((a) => a.removeAttribute('aria-current'));
      const a = links.find((l) => l.getAttribute('href') === '#' + e.target.id);
      if (a) { a.setAttribute('aria-current', 'true'); const ul = a.closest('ul'); // move only the nav strip sideways; never touch page scroll
        if (ul) ul.scrollTo({ left: a.offsetLeft - (ul.clientWidth - a.offsetWidth) / 2, behavior: 'auto' }); }
    } });
  }, { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach((s) => nio.observe(s));

  const bar = document.querySelector('.progress i'); let tick = false;
  const upd = () => { const h = document.documentElement; const m = h.scrollHeight - h.clientHeight; bar.style.transform = `scaleX(${m > 0 ? Math.min(1, h.scrollTop / m) : 0})`; tick = false; };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
}

fillNumbers(); buildCharts(); buildTable(); initCompare({ toast });
$('dlCsv').onclick = downloadCSV; $('dlCsv2').onclick = downloadCSV;
$('print').onclick = () => { document.querySelectorAll('details.table-wrap').forEach((d) => (d.open = true)); print(); };
motion();
document.documentElement.dataset.ready = '1';

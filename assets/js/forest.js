// Forest plot of odds ratios (log scale) with 95% Wald intervals; reference line at 1. Keyboard and touch accessible.
import { fmtP } from './stats.js';

const escF = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let uidF = 0;
const FAXIS = [0.5, 1.6];
const FTICKS = [0.5, 0.75, 1, 1.25, 1.5];

/** @param {HTMLElement} el  @param {{terms:Array, title:string, desc:string}} opts  @returns {{update(terms):void}} */
export function forestChart(el, opts) {
  const id = 'fo' + ++uidF;
  let terms = opts.terms, lastW = 0;
  el.classList.add('chart');
  el.innerHTML = '<div class="plot"></div><div class="tip" role="presentation" aria-hidden="true"></div>';
  const plot = el.querySelector('.plot'), tip = el.querySelector('.tip');
  const L = (v) => Math.log(v);

  function render() {
    const W = Math.round(el.clientWidth);
    if (!W) return;
    lastW = W;
    const stacked = W < 560;
    const rowH = stacked ? 52 : 30, headH = 26, top = 8, axisH = 80;
    const labelW = stacked ? 0 : Math.min(250, Math.max(150, W * 0.33));
    const valW = stacked ? 0 : 132;
    const x0 = stacked ? 10 : labelW + 14, x1 = W - (stacked ? 14 : valW);
    const X = (v) => x0 + ((x1 - x0) * (L(v) - L(FAXIS[0]))) / (L(FAXIS[1]) - L(FAXIS[0]));
    // layout rows with group headers
    const rows = []; let y = top, cur = '';
    terms.forEach((t, i) => {
      if (t[0] !== cur) { cur = t[0]; rows.push({ head: cur, y }); y += headH; }
      rows.push({ t, i, y }); y += rowH;
    });
    const H = y + axisH;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-labelledby="${id}-t" aria-describedby="${id}-d">`;
    s += `<title id="${id}-t">${escF(opts.title)}</title><desc id="${id}-d">${escF(opts.desc)} Log scale from ${FAXIS[0]} to ${FAXIS[1]}; a value of 1 means no difference. Use the arrow keys to move between factors.</desc>`;
    FTICKS.forEach((v) => {
      s += `<line x1="${X(v)}" x2="${X(v)}" y1="${top}" y2="${H - axisH + 6}" stroke="var(--line-2)"/>`;
      s += `<text x="${X(v)}" y="${H - axisH + 24}" text-anchor="middle" font-size="12.5" fill="var(--ink-2)">${v}</text>`;
    });
    s += `<line x1="${X(1)}" x2="${X(1)}" y1="${top}" y2="${H - axisH + 6}" stroke="var(--ink-2)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    s += `<text x="${x0}" y="${H - 10}" font-size="12.5" font-weight="600" fill="var(--ink-2)">← lower odds of serious injury</text>`;
    s += `<text x="${x1}" y="${H - 10}" text-anchor="end" font-size="12.5" font-weight="600" fill="var(--ink-2)">higher odds →</text>`;
    s += `<text x="${(x0 + x1) / 2}" y="${H - axisH + 46}" text-anchor="middle" font-size="12.5" fill="var(--ink-2)">${stacked ? 'Odds ratio (log scale)' : 'Odds ratio (log scale), 1 = no difference from the reference group'}</text>`;
    let first = true;
    rows.forEach((r) => {
      if (r.head) { s += `<text x="${stacked ? 10 : 10}" y="${r.y + 18}" font-size="12.5" font-weight="700" fill="var(--teal)" letter-spacing=".06em">${escF(r.head.toUpperCase())}</text>`; return; }
      const [, lvl, or, lo, hi, p] = r.t, sig = lo > 1 || hi < 1, cy = stacked ? r.y + 36 : r.y + rowH / 2;
      const lab = `${lvl}: odds ratio ${or.toFixed(3)}, 95% interval ${lo.toFixed(3)} to ${hi.toFixed(3)}, p ${fmtP(p)}. ${sig ? 'The interval excludes 1' : 'The interval includes 1, so not clearly different from the reference'}`;
      s += `<g class="pt" data-i="${r.i}" tabindex="${first ? 0 : -1}" role="img" aria-label="${escF(lab)}"><rect class="hit" x="0" y="${r.y}" width="${W}" height="${rowH}" rx="6"/>`;
      first = false;
      if (stacked) {
        s += `<text x="10" y="${r.y + 16}" font-size="14" font-weight="650" fill="var(--ink)" stroke="var(--card)" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${escF(lvl)}</text>`;
        s += `<text x="${W - 14}" y="${r.y + 16}" text-anchor="end" font-size="14" font-weight="700" fill="var(--navy)">${or.toFixed(2)}</text>`;
      } else {
        s += `<text x="${labelW}" y="${cy + 5}" text-anchor="end" font-size="13.5" font-weight="600" fill="var(--ink)">${escF(lvl)}</text>`;
        s += `<text x="${x1 + 14}" y="${cy + 5}" font-size="13.5" font-weight="700" fill="var(--navy)">${or.toFixed(2)}</text>`;
        s += `<text x="${x1 + 56}" y="${cy + 5}" font-size="12" fill="var(--ink-2)">${lo.toFixed(2)}–${hi.toFixed(2)}</text>`;
      }
      const a = Math.max(lo, FAXIS[0]), b = Math.min(hi, FAXIS[1]);
      s += `<g><line x1="${X(a)}" x2="${X(b)}" y1="${cy}" y2="${cy}" stroke="var(--navy)" stroke-width="2.5" stroke-linecap="round"/>`;
      s += `<line x1="${X(a)}" x2="${X(a)}" y1="${cy - 5}" y2="${cy + 5}" stroke="var(--navy)" stroke-width="2"/><line x1="${X(b)}" x2="${X(b)}" y1="${cy - 5}" y2="${cy + 5}" stroke="var(--navy)" stroke-width="2"/>`;
      s += sig ? `<circle cx="${X(or)}" cy="${cy}" r="6.5" fill="var(--teal)" stroke="var(--card)" stroke-width="2"/>` : `<circle cx="${X(or)}" cy="${cy}" r="6.5" fill="var(--card)" stroke="var(--amber)" stroke-width="3"/>`;
      s += '</g></g>';
    });
    plot.innerHTML = s + '</svg>';
    bind();
  }

  const pts = () => [...plot.querySelectorAll('.pt')];
  function showTip(node) {
    const t = terms[+node.dataset.i], [, lvl, or, lo, hi, p] = t, sig = lo > 1 || hi < 1;
    tip.innerHTML = `<b>${escF(lvl)}</b>Odds ratio ${or.toFixed(3)}<br>95% interval ${lo.toFixed(3)}–${hi.toFixed(3)}<br>p ${fmtP(p)}<span class="warn">${sig ? 'Interval excludes 1' : 'Interval includes 1: not clearly different'}</span>`;
    const er = el.getBoundingClientRect(), nr = node.getBoundingClientRect();
    tip.classList.add('show');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = nr.left - er.left + nr.width / 2 - tw / 2;
    left = Math.max(0, Math.min(left, er.width - tw));
    let topPx = nr.top - er.top - th - 6;
    if (topPx < 0) topPx = nr.bottom - er.top + 6;
    tip.style.left = left + 'px'; tip.style.top = topPx + 'px';
    pts().forEach((q) => q.classList.toggle('on', q === node));
  }
  const hideTip = () => { tip.classList.remove('show'); pts().forEach((q) => q.classList.remove('on')); };
  function bind() {
    const list = pts();
    list.forEach((q) => {
      q.addEventListener('pointerenter', () => showTip(q)); q.addEventListener('pointerleave', hideTip);
      q.addEventListener('focus', () => showTip(q)); q.addEventListener('blur', hideTip); q.addEventListener('click', () => showTip(q));
    });
    plot.querySelector('svg').addEventListener('keydown', (e) => {
      const cur = list.indexOf(document.activeElement); if (cur < 0) return;
      let n = cur;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = Math.min(list.length - 1, cur + 1);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = Math.max(0, cur - 1);
      else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = list.length - 1;
      else if (e.key === 'Escape') { hideTip(); return; } else return;
      e.preventDefault();
      list.forEach((q, i) => q.setAttribute('tabindex', i === n ? 0 : -1)); list[n].focus();
    });
  }
  document.addEventListener('pointerdown', (e) => { if (!el.contains(e.target)) hideTip(); });
  let raf;
  new ResizeObserver(() => { if (Math.round(el.clientWidth) === lastW) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(render); }).observe(el);
  render();
  return { update(t) { terms = t; hideTip(); render(); } };
}

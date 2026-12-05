// Joint heatmap: serious share for every road surface x road type cell, with sample size and a small-sample flag.
import { fmtInt, wilson, pct, SMALL_N } from './stats.js';

const hmEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let hmUid = 0;

const hmHex = (h) => { let x = h.trim().replace('#', ''); if (x.length === 3) x = x.split('').map((c) => c + c).join(''); if (!/^[0-9a-f]{6}$/i.test(x)) throw new Error('heatmap: unsupported colour ' + h); const n = parseInt(x, 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hmToHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const hmMix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hmLum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const hmContrast = (a, b) => { const x = hmLum(a), y = hmLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/**
 * @param {HTMLElement} el container
 * @param {{rows:string[], cols:string[], muteRows:RegExp, muteCols:RegExp, cell:(r:string,c:string)=>({n:number,k:number}|null), title:string, desc:string, scale:number[]}} o
 */
export function heatmap(el, o) {
  const id = 'hm' + ++hmUid;
  el.classList.add('chart');
  el.innerHTML = '<div class="plot hm-plot"></div><div class="tip" role="presentation" aria-hidden="true"></div>';
  const plot = el.querySelector('.plot'), tip = el.querySelector('.tip');
  const root = document.documentElement;

  const info = (r, c) => {
    const x = o.cell(r, c); if (!x) return null;
    const [lo, hi] = wilson(x.k, x.n);
    return { ...x, p: pct(x.k, x.n), lo, hi, small: x.n < SMALL_N };
  };

  function render() {
    const cs = getComputedStyle(root), v = (n) => cs.getPropertyValue(n).trim();
    const card = hmHex(v('--card')), accent = hmHex(v('--navy')), ink = hmHex(v('--ink')), onNavy = hmHex(v('--on-navy'));
    const W = Math.max(Math.round(el.clientWidth) || 0, 600);
    const lowT = hmContrast(card, ink) >= hmContrast(card, onNavy) ? ink : onNavy, highT = lowT === ink ? onNavy : ink;
    const ramp = { low: lowT, high: highT, mA: 0.06, mB: 0.95 };
    for (let m = 0.06; m <= 1; m += 0.01) { if (hmContrast(hmMix(card, accent, m), lowT) >= 4.7) ramp.mA = m; else break; }
    for (let m = 1; m >= 0; m -= 0.01) { if (hmContrast(hmMix(card, accent, m), highT) >= 4.7) ramp.mB = m; else break; }
    const labelW = 150, top = 52, rowH = 54, gap = 14;
    const cw = (W - labelW - 6) / o.cols.length;
    const known = o.rows.filter((r) => !o.muteRows.test(r)), unk = o.rows.filter((r) => o.muteRows.test(r));
    const H = top + known.length * rowH + gap + unk.length * rowH + 10;
    const [s0, s1] = o.scale;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-labelledby="${id}-t" aria-describedby="${id}-d">`;
    s += `<title id="${id}-t">${hmEsc(o.title)}</title><desc id="${id}-d">${hmEsc(o.desc)} Use the arrow keys to move between cells.</desc>`;
    o.cols.forEach((c, j) => {
      const words = c.split(' '), half = Math.ceil(words.length / 2);
      const l1 = words.slice(0, half).join(' '), l2 = words.slice(half).join(' ');
      const x = labelW + j * cw + cw / 2, muted = o.muteCols.test(c);
      s += `<text x="${x}" y="${top - 26}" text-anchor="middle" font-size="12.5" font-weight="650" fill="${muted ? 'var(--ink-2)' : 'var(--ink)'}">${hmEsc(l1)}${l2 ? `<tspan x="${x}" dy="15">${hmEsc(l2)}</tspan>` : ''}</text>`;
    });
    const cells = [];
    let rowIdx = 0;
    const drawRow = (r, y, muted) => {
      s += `<text x="${labelW - 10}" y="${y + rowH / 2 + 4}" text-anchor="end" font-size="13.5" font-weight="${muted ? 500 : 650}" fill="${muted ? 'var(--ink-2)' : 'var(--ink)'}">${hmEsc(r.replace(' (self reported)', '').replace(' / out of range', ''))}</text>`;
      o.cols.forEach((c, j) => {
        const x = labelW + j * cw, d = info(r, c), mutedCell = muted || o.muteCols.test(c);
        const cx = x + 2, cy = y + 2, w = cw - 4, h = rowH - 4;
        if (!d) {
          s += `<g class="hm-cell" data-r="${rowIdx}" data-c="${j}" tabindex="${cells.length === 0 ? 0 : -1}" role="img" aria-label="${hmEsc(r + ', ' + c + ': no crashes')}"><rect x="${cx}" y="${cy}" width="${w}" height="${h}" rx="6" fill="none" stroke="var(--line)" stroke-dasharray="3 4"/></g>`;
          cells.push(null); return;
        }
        const t = Math.max(0, Math.min(1, (d.p - s0) / (s1 - s0)));
        // Colour encodes the share only where the count is large enough to trust; unstable cells stay neutral.
        // Two ramps (light cells with the low-text colour, dark cells with the high-text colour) keep every label at >= 4.5:1.
        const m = mutedCell ? 0 : d.small ? Math.min(0.08, ramp.mA) : t < 0.5 ? 0.06 + (ramp.mA - 0.06) * (t / 0.5) : ramp.mB + (1 - ramp.mB) * ((t - 0.5) / 0.5);
        const fillRGB = hmMix(card, accent, m);
        const fill = mutedCell ? 'none' : hmToHex(fillRGB);
        const txt = mutedCell ? 'var(--ink-2)' : hmToHex(d.small || t < 0.5 ? ramp.low : ramp.high);
        const dag = d.small ? '†' : '';
        const lab = `${r}, ${c}: ${d.p.toFixed(1)}% of ${fmtInt(d.n)} crashes were serious, 95% interval ${d.lo.toFixed(1)} to ${d.hi.toFixed(1)} percent${d.small ? '. Fewer than 500 crashes, unstable' : ''}${mutedCell ? '. Unknown category, not interpreted' : ''}`;
        s += `<g class="hm-cell" data-r="${rowIdx}" data-c="${j}" tabindex="${cells.length === 0 ? 0 : -1}" role="img" aria-label="${hmEsc(lab)}">`;
        s += `<rect x="${cx}" y="${cy}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${mutedCell ? 'var(--line)' : (d.small ? 'var(--amber)' : 'var(--line-2)')}" stroke-width="${d.small ? 1.6 : 1}"${d.small ? ' stroke-dasharray="4 3"' : ''}/>`;
        s += `<text x="${x + cw / 2}" y="${y + 24}" text-anchor="middle" font-size="15" font-weight="700" fill="${txt}">${d.p.toFixed(1)}%${dag}</text>`;
        s += `<text x="${x + cw / 2}" y="${y + 42}" text-anchor="middle" font-size="11.5" fill="${txt}" opacity=".9">n = ${fmtInt(d.n)}</text></g>`;
        cells.push({ r, c, d });
      });
      rowIdx++;
    };
    known.forEach((r, i) => drawRow(r, top + i * rowH, false));
    const uy = top + known.length * rowH + gap;
    if (unk.length) s += `<line x1="${labelW}" x2="${W - 6}" y1="${uy - gap / 2}" y2="${uy - gap / 2}" stroke="var(--line)"/><text x="${labelW - 10}" y="${uy - 2}" text-anchor="end" font-size="10.5" fill="var(--ink-2)">not interpreted</text>`;
    unk.forEach((r, i) => drawRow(r, uy + i * rowH, true));
    s += '</svg>';
    plot.innerHTML = s;
    const svg = plot.querySelector('svg'), nodes = [...svg.querySelectorAll('.hm-cell')];
    const nr = o.rows.length, nc = o.cols.length;
    const show = (g, ev) => {
      const k = nodes.indexOf(g), cell = cells[k]; if (!cell) { tip.classList.remove('show'); return; }
      const { r, c, d } = cell;
      tip.innerHTML = `<b>${hmEsc(r)} · ${hmEsc(c)}</b><br>${d.p.toFixed(1)}% serious (${fmtInt(d.k)} of ${fmtInt(d.n)})<br>95% interval ${d.lo.toFixed(1)}–${d.hi.toFixed(1)}%${d.small ? '<br><b>Small sample: unstable</b>' : ''}`;
      const box = el.getBoundingClientRect(), gb = g.getBoundingClientRect();
      const x = ev && ev.clientX != null ? ev.clientX - box.left : gb.left - box.left + gb.width / 2;
      const y = gb.top - box.top;
      tip.style.left = Math.max(8, Math.min(x - 100, box.width - 220)) + 'px'; tip.style.top = Math.max(0, y - 86) + 'px';
      tip.classList.add('show');
    };
    nodes.forEach((g) => {
      g.addEventListener('mousemove', (e) => show(g, e)); g.addEventListener('mouseleave', () => tip.classList.remove('show'));
      g.addEventListener('focus', () => show(g)); g.addEventListener('blur', () => tip.classList.remove('show'));
      g.addEventListener('keydown', (e) => {
        let r = +g.dataset.r, c = +g.dataset.c;
        if (e.key === 'ArrowRight') c++; else if (e.key === 'ArrowLeft') c--; else if (e.key === 'ArrowDown') r++; else if (e.key === 'ArrowUp') r--; else if (e.key === 'Home') c = 0; else if (e.key === 'End') c = nc - 1; else return;
        e.preventDefault(); if (r < 0 || r >= nr || c < 0 || c >= nc) return;
        const n = nodes[r * nc + c]; if (n) { nodes.forEach((x) => x.setAttribute('tabindex', '-1')); n.setAttribute('tabindex', '0'); n.focus(); }
      });
    });
  }

  let raf = 0, lastW = 0;
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); };
  if (window.ResizeObserver) new ResizeObserver(() => { const w = Math.round(el.clientWidth); if (w !== lastW) { lastW = w; redraw(); } }).observe(el);
  new MutationObserver(redraw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  render();
  return { update: render, reveal() {} };
}

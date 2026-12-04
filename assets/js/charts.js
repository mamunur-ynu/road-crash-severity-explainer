// Dot-and-whisker charts: serious share with 95% Wilson interval, one shared axis, overall reference line.
import { fmtInt } from './stats.js';

export const AXIS = [10, 40];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let uid = 0;

/**
 * @param {HTMLElement} el   container
 * @param {{groups:Array, overall:number, title:string, desc?:string, axis?:number[]}} opts
 * @returns {{update(groups:Array):void, reveal():void}}
 */
export function dotChart(el, opts) {
  const id = 'ch' + ++uid;
  const axis = opts.axis || AXIS;
  let groups = opts.groups;
  let lastW = 0;
  el.classList.add('chart');
  el.innerHTML = `<div class="plot"></div><div class="tip" role="presentation" aria-hidden="true"></div>`;
  const plot = el.querySelector('.plot'), tip = el.querySelector('.tip');

  function render() {
    const W = Math.round(el.clientWidth);
    if (!W) return;
    lastW = W;
    const stacked = W < 520;
    const rowH = stacked ? 74 : 50, top = 26, axisH = 34;
    const labelW = stacked ? 0 : Math.min(220, Math.max(130, W * 0.27));
    const valW = stacked ? 0 : 104;
    const x0 = stacked ? 10 : labelW + 14, x1 = W - (stacked ? 14 : valW);
    const H = top + groups.length * rowH + axisH;
    const X = (v) => x0 + ((x1 - x0) * (v - axis[0])) / (axis[1] - axis[0]);
    const step = W < 420 ? 10 : 5;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-labelledby="${id}-t" aria-describedby="${id}-d">`;
    s += `<title id="${id}-t">${esc(opts.title)}</title><desc id="${id}-d">${esc(opts.desc || '')} Axis runs from ${axis[0]}% to ${axis[1]}%. Use the arrow keys to move between groups.</desc>`;
    for (let v = axis[0]; v <= axis[1]; v += step) {
      s += `<line x1="${X(v)}" x2="${X(v)}" y1="${top - 4}" y2="${H - axisH}" stroke="var(--line-2)"/>`;
      s += `<text x="${X(v)}" y="${H - 12}" text-anchor="middle" font-size="12.5" fill="var(--ink-2)">${v}%</text>`;
    }
    const ox = X(opts.overall);
    const lx = Math.min(Math.max(ox, x0 + 64), x1 - 64);
    s += `<line x1="${ox}" x2="${ox}" y1="${top - 4}" y2="${H - axisH}" stroke="var(--ink-2)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    s += `<text x="${lx}" y="12" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--ink-2)">All crashes ${opts.overall.toFixed(1)}%</text>`;
    groups.forEach((g, i) => {
      const y0 = top + i * rowH, cy = stacked ? y0 + 54 : y0 + rowH / 2;
      const lab = `${g.name}: ${g.p.toFixed(1)}% of ${fmtInt(g.n)} crashes were serious, 95% interval ${g.lo.toFixed(1)} to ${g.hi.toFixed(1)} percent${g.small ? '. Small sample, interpret with caution' : ''}`;
      s += `<g class="pt" style="--i:${i}" data-i="${i}" tabindex="${i === 0 ? 0 : -1}" role="img" aria-label="${esc(lab)}">`;
      s += `<rect class="hit" x="0" y="${y0}" width="${W}" height="${rowH}" rx="6"/>`;
      if (stacked) {
        s += `<text x="10" y="${y0 + 20}" font-size="15" font-weight="650" fill="var(--ink)">${esc(g.name)}</text>`;
        s += `<text x="${W - 14}" y="${y0 + 20}" text-anchor="end" font-size="15" font-weight="700" fill="var(--navy)">${g.p.toFixed(1)}%</text>`;
        s += `<text x="10" y="${y0 + 36}" font-size="12.5" fill="${g.small ? 'var(--amber)' : 'var(--ink-2)'}">${fmtInt(g.n)} crashes${g.small ? ' · few crashes, wide interval' : ''}</text>`;
      } else {
        s += `<text x="${labelW}" y="${cy - 2}" text-anchor="end" font-size="15" font-weight="650" fill="var(--ink)">${esc(g.name)}</text>`;
        s += `<text x="${labelW}" y="${cy + 15}" text-anchor="end" font-size="12.5" fill="${g.small ? 'var(--amber)' : 'var(--ink-2)'}">${fmtInt(g.n)} crashes${g.small ? ' · few' : ''}</text>`;
        s += `<text x="${x1 + 14}" y="${cy - 2}" font-size="15" font-weight="700" fill="var(--navy)">${g.p.toFixed(1)}%</text>`;
        s += `<text x="${x1 + 14}" y="${cy + 15}" font-size="12.5" fill="var(--ink-2)">${g.lo.toFixed(1)}–${g.hi.toFixed(1)}</text>`;
      }
      const lo = Math.max(g.lo, axis[0]), hi = Math.min(g.hi, axis[1]);
      s += `<g class="wh"><line x1="${X(lo)}" x2="${X(hi)}" y1="${cy}" y2="${cy}" stroke="var(--navy)" stroke-width="2.5" stroke-linecap="round"/>`;
      s += `<line x1="${X(lo)}" x2="${X(lo)}" y1="${cy - 6}" y2="${cy + 6}" stroke="var(--navy)" stroke-width="2"/><line x1="${X(hi)}" x2="${X(hi)}" y1="${cy - 6}" y2="${cy + 6}" stroke="var(--navy)" stroke-width="2"/></g>`;
      s += g.small
        ? `<circle cx="${X(g.p)}" cy="${cy}" r="7" fill="var(--card)" stroke="var(--amber)" stroke-width="3"/>`
        : `<circle cx="${X(g.p)}" cy="${cy}" r="7" fill="var(--teal)" stroke="var(--card)" stroke-width="2"/>`;
      s += `</g>`;
    });
    plot.innerHTML = s + '</svg>';
    bind();
  }

  const pts = () => [...plot.querySelectorAll('.pt')];
  function showTip(node) {
    const g = groups[+node.dataset.i];
    tip.innerHTML = `<b>${esc(g.name)}</b>${g.p.toFixed(2)}% serious (${fmtInt(g.k)} of ${fmtInt(g.n)})<br>95% interval ${g.lo.toFixed(2)}–${g.hi.toFixed(2)}%${g.small ? '<span class="warn">Small sample: fewer than 500 crashes.</span>' : ''}`;
    const er = el.getBoundingClientRect(), nr = node.getBoundingClientRect();
    tip.classList.add('show');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = nr.left - er.left + nr.width / 2 - tw / 2;
    left = Math.max(0, Math.min(left, er.width - tw));
    let topPx = nr.top - er.top - th - 6;
    if (topPx < 0) topPx = nr.bottom - er.top + 6;
    tip.style.left = left + 'px'; tip.style.top = topPx + 'px';
    pts().forEach((p) => p.classList.toggle('on', p === node));
  }
  const hideTip = () => { tip.classList.remove('show'); pts().forEach((p) => p.classList.remove('on')); };

  function bind() {
    const list = pts();
    list.forEach((p) => {
      p.addEventListener('pointerenter', () => showTip(p));
      p.addEventListener('pointerleave', hideTip);
      p.addEventListener('focus', () => showTip(p));
      p.addEventListener('blur', hideTip);
      p.addEventListener('click', () => showTip(p)); // touch
    });
    plot.querySelector('svg').addEventListener('keydown', (e) => {
      const cur = list.indexOf(document.activeElement);
      if (cur < 0) return;
      let n = cur;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = Math.min(list.length - 1, cur + 1);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = Math.max(0, cur - 1);
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = list.length - 1;
      else if (e.key === 'Escape') { hideTip(); return; }
      else return;
      e.preventDefault();
      list.forEach((p, i) => p.setAttribute('tabindex', i === n ? 0 : -1));
      list[n].focus();
    });
  }

  document.addEventListener('pointerdown', (e) => { if (!el.contains(e.target)) hideTip(); });
  let raf;
  new ResizeObserver(() => {
    if (Math.round(el.clientWidth) === lastW) return;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(render);
  }).observe(el);
  render();

  return {
    update(g) { groups = g; hideTip(); render(); },
    reveal() { el.classList.add('drawn'); },
  };
}

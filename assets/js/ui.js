// UI helpers: theme switch, chart toolbars (fullscreen, PNG/SVG export), methodology drawer.
const root = document.documentElement;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

/* ---------- theme ---------- */
export function initTheme(toast) {
  const btn = document.getElementById('themeBtn');
  if (!btn) return;
  const sync = () => {
    const dark = root.dataset.theme === 'dark';
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    btn.querySelector('span').textContent = dark ? 'Light' : 'Dark';
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#0D1620' : '#16324F';
  };
  btn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('rcs-theme', root.dataset.theme); } catch (e) { /* storage may be blocked */ }
    sync(); toast(root.dataset.theme === 'dark' ? 'Dark theme' : 'Light theme');
  });
  sync();
}

/* ---------- chart export ---------- */
function exportSVGString(card) {
  const src = card.querySelector('.plot svg'); if (!src) return null;
  const cs = getComputedStyle(root), v = (n) => cs.getPropertyValue(n).trim();
  const res = (str) => str.replace(/var\((--[\w-]+)\)/g, (m, n) => v(n));
  const w = +src.getAttribute('width'), h = +src.getAttribute('height');
  const title = (card.querySelector('.chart-title') || { textContent: 'Chart' }).textContent;
  const inner = res(src.innerHTML.replace(/<rect class="hit"[^>]*>(<\/rect>)?/g, ''));
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const pad = 18, head = 46, foot = 30, W = w + pad * 2, H = h + head + foot;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Source Sans 3',Arial,sans-serif">` +
    `<rect width="${W}" height="${H}" fill="${v('--card')}"/>` +
    `<text x="${pad}" y="30" font-size="18" font-weight="700" fill="${v('--ink')}">${esc(title)}</text>` +
    `<g transform="translate(${pad},${head})">${inner}</g>` +
    `<text x="${pad}" y="${H - 10}" font-size="11.5" fill="${v('--ink-2')}">Source: UK DfT STATS19, Great Britain 2023. Group 10 student prototype; retrospective, not real-time.</text></svg>`;
  return { svg, W, H, name: slug(title) || 'chart' };
}
function exportChart(card, kind, toast) {
  const o = exportSVGString(card); if (!o) { toast('Nothing to export yet'); return; }
  if (kind === 'svg') { download(new Blob([o.svg], { type: 'image/svg+xml' }), o.name + '.svg'); toast('SVG saved'); return; }
  const img = new Image(), url = URL.createObjectURL(new Blob([o.svg], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = o.W * 2; c.height = o.H * 2;
    const g = c.getContext('2d'); g.scale(2, 2); g.drawImage(img, 0, 0, o.W, o.H); URL.revokeObjectURL(url);
    c.toBlob((b) => { if (b) { download(b, o.name + '.png'); toast('PNG saved'); } else toast('PNG export failed'); }, 'image/png');
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('PNG export failed'); };
  img.src = url;
}

/* ---------- toolbars ---------- */
export function addToolbars(toast) {
  document.querySelectorAll('.chart-card').forEach((card) => {
    if (!card.querySelector('.plot') || card.querySelector('.tools')) return;
    const t = (card.querySelector('.chart-title') || { textContent: 'chart' }).textContent;
    const bar = document.createElement('div');
    bar.className = 'tools'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Chart tools: ' + t);
    bar.innerHTML = '<button type="button" data-a="fs" aria-pressed="false">Full screen</button><button type="button" data-a="png">PNG</button><button type="button" data-a="svg">SVG</button>';
    card.insertBefore(bar, card.firstChild);
    const fsBtn = bar.querySelector('[data-a=fs]');
    const setFs = (on) => { fsBtn.setAttribute('aria-pressed', String(on)); fsBtn.textContent = on ? 'Exit full screen' : 'Full screen'; };
    fsBtn.addEventListener('click', () => {
      const on = document.fullscreenElement === card || card.classList.contains('fs');
      if (on) { if (document.fullscreenElement) document.exitFullscreen(); card.classList.remove('fs'); setFs(false); return; }
      if (card.requestFullscreen) card.requestFullscreen().catch(() => { card.classList.add('fs'); setFs(true); });
      else { card.classList.add('fs'); setFs(true); }
    });
    document.addEventListener('fullscreenchange', () => setFs(document.fullscreenElement === card));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (document.fullscreenElement === card) document.exitFullscreen(); // keep Esc consistent where the browser does not do it
      if (card.classList.contains('fs')) { card.classList.remove('fs'); setFs(false); }
    });
    bar.querySelector('[data-a=png]').addEventListener('click', () => exportChart(card, 'png', toast));
    bar.querySelector('[data-a=svg]').addEventListener('click', () => exportChart(card, 'svg', toast));
  });
}

/* ---------- methodology drawer ---------- */
export function initDrawer() {
  const dlg = document.getElementById('drawer'); if (!dlg || !dlg.showModal) return;
  document.querySelectorAll('[data-open-drawer]').forEach((b) => b.addEventListener('click', () => dlg.showModal()));
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

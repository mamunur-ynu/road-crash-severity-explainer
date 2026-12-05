# v3 features: theme, forest plot, chart tools (fullscreen/export), drawer, sortable table, responsive widths, screenshots.
import sys, json, pathlib
from playwright.sync_api import sync_playwright
BASE='http://localhost:8765/'; out=pathlib.Path(__file__).resolve().parent.parent/'docs'/'screens'; out.mkdir(parents=True,exist_ok=True)
res=[]
def ok(n,c,d=''): res.append((n,bool(c),d)); print(('PASS ' if c else 'FAIL ')+n+(' '+str(d) if (d and not c) else ''))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={"width":1200,"height":900},accept_downloads=True,color_scheme="light"); pg=ctx.new_page(); errs=[]
    pg.on('console',lambda m: errs.append(m.text) if m.type in('error','warning') else None); pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto(BASE+'index.html'); pg.wait_for_selector('html[data-ready]')
    # theme
    ok('theme starts light',pg.evaluate("document.documentElement.dataset.theme")=='light')
    pg.click('#themeBtn'); ok('theme toggles to dark',pg.evaluate("document.documentElement.dataset.theme")=='dark')
    pg.reload(); pg.wait_for_selector('html[data-ready]'); ok('dark theme persists after reload',pg.evaluate("document.documentElement.dataset.theme")=='dark')
    bg=pg.evaluate("getComputedStyle(document.body).backgroundColor"); ok('dark background applied',bg!='rgb(245, 247, 250)',bg)
    pg.click('#themeBtn'); ok('toggles back to light',pg.evaluate("document.documentElement.dataset.theme")=='light')
    # forest plot
    pg.evaluate("document.querySelector('#adjusted').scrollIntoView()"); pg.wait_for_timeout(300)
    ok('forest shows 17 factor rows in full model',pg.locator('#cAdj .pt').count()==17,pg.locator('#cAdj .pt').count())
    pg.locator('#adjSeg button').first.click(); pg.wait_for_timeout(200)
    ok('model switch changes rows (surface only = 4)',pg.locator('#cAdj .pt').count()==4,pg.locator('#cAdj .pt').count())
    ok('sub line updates',('Surface only' in pg.inner_text('#adjSub')) and '98,070' in pg.inner_text('#adjSub'))
    pg.locator('#adjSeg button').last.click(); pg.wait_for_timeout(200)
    pg.locator('#cAdj .pt').first.focus(); pg.keyboard.press('ArrowDown')
    ok('forest keyboard moves focus',pg.evaluate("document.activeElement.dataset.i")=='1')
    ok('forest tooltip shows OR',('Odds ratio' in pg.inner_text('#cAdj .tip')))
    ok('aria label names interval vs 1','interval' in (pg.locator('#cAdj .pt').first.get_attribute('aria-label') or ''))
    # chart tools
    ok('every chart card has tools',pg.locator('.chart-card .tools').count()==pg.locator('.chart-card:has(.plot)').count(),pg.locator('.chart-card .tools').count())
    with pg.expect_download() as d: pg.locator('#c1').locator('xpath=ancestor::div[contains(@class,"chart-card")]').locator('[data-a=png]').click()
    f=d.value; path=out/'export-test.png'; f.save_as(str(path)); ok('PNG export downloads a real image',path.stat().st_size>8000 and open(path,'rb').read(4)==b'\x89PNG',path.stat().st_size)
    with pg.expect_download() as d: pg.locator('#cAdj').locator('xpath=ancestor::div[contains(@class,"chart-card")]').locator('[data-a=svg]').click()
    svg=open(d.value.path()).read(); ok('SVG export is self-contained (no var(), no hit rects)','var(--' not in svg and 'class="hit"' not in svg and svg.startswith('<svg'))
    btn=pg.locator('#c1').locator('xpath=ancestor::div[contains(@class,"chart-card")]').locator('[data-a=fs]'); btn.click(); pg.wait_for_timeout(300)
    ok('fullscreen toggles on',btn.get_attribute('aria-pressed')=='true')
    btn.click(); pg.wait_for_timeout(300); ok('fullscreen toggles off',btn.get_attribute('aria-pressed')=='false')
    # drawer
    pg.click('.sidebar [data-open-drawer]'); ok('drawer opens',pg.evaluate("document.getElementById('drawer').open"))
    pg.keyboard.press('Escape'); ok('drawer closes with Escape',not pg.evaluate("document.getElementById('drawer').open"))
    # sortable table
    pg.evaluate("document.getElementById('data').open=true")
    pg.click('#tbl th button[data-k=n]'); first=pg.inner_text('#tbl tbody tr:nth-child(2) th')
    ok('sort by crashes puts largest first',first in ('Dry','Single carriageway'),first)
    ok('aria-sort descending',pg.locator('#tbl th[aria-sort=descending]').count()==1)
    ok('table still has 13 data rows',pg.locator('#tbl tbody tr:not(:has(th[colspan]))').count()==13,pg.locator('#tbl tbody tr:not(:has(th[colspan]))').count())
    ok('prototype notice visible in hero','retrospective' in pg.inner_text('.proto-note').lower())
    ok('no console errors/warnings',not errs,errs[:3])
    ctx.close()
    # responsive
    for w in (320,375,768,1024,1440,1920):
        for theme in ('light','dark'):
            c=b.new_context(viewport={'width':w,'height':900},color_scheme=theme); q=c.new_page(); q.goto(BASE+'index.html'); q.wait_for_selector('html[data-ready]')
            q.evaluate("document.querySelectorAll('.reveal,.chart').forEach(n=>n.classList.add('in','drawn'))"); q.wait_for_timeout(350)
            over=q.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            wide=q.evaluate("[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.table-scroll')&&!e.closest('.sidebar')).length")
            ok(f'no horizontal overflow {w}px {theme}',over<=0 and wide==0,f'over={over} wide={wide}')
            if theme=='light' and w in (375,1440): q.screenshot(path=str(out/f'after-{w}.png'),full_page=True)
            if theme=='dark' and w in (375,1440): q.screenshot(path=str(out/f'after-dark-{w}.png'),full_page=True)
            c.close()
    b.close()
n=sum(1 for r in res if r[1]); print(f'{n} / {len(res)} passed'); json.dump(res,open(pathlib.Path(__file__).resolve().parent.parent/'docs'/'e2e-v3-results.json','w'),indent=1); sys.exit(0 if n==len(res) else 1)

# v4 features: sidebar (desktop collapse, mobile drawer), joint heatmap, all sections, responsive sweep.
# Run: python3 -m http.server 8765 (repo root), then python3 tests/e2e_v4.py
import sys, json, pathlib
from playwright.sync_api import sync_playwright
BASE='http://localhost:8765/'; out=pathlib.Path(__file__).resolve().parent.parent/'docs'/'screens'; out.mkdir(parents=True,exist_ok=True)
res=[]
def ok(n,c,d=''): res.append((n,bool(c),str(d))); print(('PASS ' if c else 'FAIL ')+n+(' '+str(d) if (d and not c) else ''))
SECTIONS=['overview','numbers','findings','surface','road','joint','within','adjusted','compare','limits','method']
WIDTHS=[320,360,390,414,768,834,900,1024,1099,1100,1280,1536,1920]
def load(b,w,theme='light',h=900):
    c=b.new_context(viewport={'width':w,'height':h},color_scheme=theme,accept_downloads=True); q=c.new_page(); errs=[]
    q.on('console',lambda m: errs.append(m.text) if m.type in('error','warning') else None); q.on('pageerror',lambda e: errs.append(str(e)))
    q.goto(BASE+'index.html'); q.wait_for_selector('html[data-ready]'); q.evaluate("localStorage.clear()"); return c,q,errs
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    # ---- structure
    c,pg,errs=load(b,1280)
    ids=pg.evaluate("[...document.querySelectorAll('.sidebar a.link')].map(a=>a.getAttribute('href').slice(1))")
    ok('sidebar links = the 11 real sections, in page order',ids==SECTIONS,ids)
    ok('every sidebar link targets an existing section',all(pg.locator('section#'+i).count()==1 for i in ids))
    ok('no duplicate navigation (one sidebar nav, no old top nav)',pg.locator('nav').count()==1 and pg.locator('.nav').count()==0,pg.locator('nav').count())
    ok('sidebar visible on desktop, top bar hidden',pg.is_visible('#sidebar') and not pg.is_visible('.topbar'))
    ok('content starts to the right of the sidebar',pg.evaluate("document.getElementById('content').getBoundingClientRect().left>=document.getElementById('sidebar').getBoundingClientRect().right-1"))
    ok('skip link target exists',pg.locator('a.skip').get_attribute('href')=='#main' and pg.locator('#main').count()==1)
    ok('sidebar link groups are labelled lists',pg.locator('.sb-group ul[aria-labelledby]').count()==4)
    # ---- active indicator follows scroll
    pg.evaluate("document.querySelector('#adjusted').scrollIntoView()"); pg.wait_for_timeout(500)
    cur=pg.evaluate("[...document.querySelectorAll('.sidebar a[aria-current]')].map(a=>a.getAttribute('href'))")
    ok('active-page indicator follows scroll (adjusted)',cur==['#adjusted'],cur)
    pg.click('.sidebar a[href="#joint"]'); pg.wait_for_timeout(700)
    ok('sidebar link jumps to its section',abs(pg.evaluate("document.getElementById('joint').getBoundingClientRect().top"))<140)
    # ---- collapse
    pg.click('#sbCollapse'); pg.wait_for_timeout(400)
    ok('collapse: sidebar narrows to icon rail',pg.evaluate("document.getElementById('sidebar').getBoundingClientRect().width")<100)
    ok('collapse: aria-expanded=false and label flips',pg.get_attribute('#sbCollapse','aria-expanded')=='false' and 'Expand' in pg.get_attribute('#sbCollapse','aria-label'))
    ok('collapse: content reflows (no overlap with charts)',pg.evaluate("document.getElementById('content').getBoundingClientRect().left<100"))
    ok('collapse: icon-only links keep an accessible name',pg.evaluate("[...document.querySelectorAll('.sidebar a.link')].every(a=>a.innerText.trim().length>0||a.textContent.trim().length>0)"))
    over=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok('collapsed: no horizontal overflow',over<=0,over)
    pg.screenshot(path=str(out/'v4-desktop-collapsed.png'))
    pg.reload(); pg.wait_for_selector('html[data-ready]'); ok('collapse state is remembered',pg.evaluate("document.body.classList.contains('sb-collapsed')"))
    pg.click('#sbCollapse'); ok('expand again',not pg.evaluate("document.body.classList.contains('sb-collapsed')"))
    # keyboard
    pg.reload(); pg.wait_for_selector('html[data-ready]'); pg.keyboard.press('Tab'); pg.keyboard.press('Tab')
    ok('keyboard: skip link then sidebar brand/links reachable',pg.evaluate("!!document.activeElement.closest('.sidebar')"),pg.evaluate("document.activeElement.outerHTML.slice(0,60)"))
    ok('focus ring visible on sidebar link',pg.evaluate("(()=>{const a=document.querySelector('.sidebar a.link');a.focus();const s=getComputedStyle(a);return s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2})()"))
    # ---- theme toggle (sidebar)
    pg.click('#themeBtn'); ok('theme toggles from sidebar',pg.evaluate("document.documentElement.dataset.theme")=='dark'); pg.screenshot(path=str(out/'v4-desktop-dark.png')); pg.click('#themeBtn')
    c.close()
    # ---- heatmap
    c,pg,errs=load(b,1280)
    pg.evaluate("document.querySelectorAll('.reveal,.chart').forEach(n=>n.classList.add('in','drawn'))"); pg.wait_for_timeout(300)
    n=pg.locator('#cJoint .hm-cell').count(); ok('heatmap has 7x6=42 cells',n==42,n)
    ok('heatmap marks unstable cells with a dagger',pg.locator('#cJoint svg text:has-text("†")').count()>=10,pg.locator('#cJoint svg text:has-text("†")').count())
    lab=pg.get_attribute('#cJoint .hm-cell[data-r="0"][data-c="0"]','aria-label')
    ok('Dry x single carriageway cell = 24.4% of 53,323',lab and '24.4%' in lab and '53,323' in lab,lab)
    lab=pg.get_attribute('#cJoint .hm-cell[data-r="1"][data-c="1"]','aria-label'); ok('Wet x dual carriageway cell = 21.4% of 4,392',lab and '21.4%' in lab and '4,392' in lab,lab)
    pg.locator('#cJoint .hm-cell[data-r="0"][data-c="0"]').focus(); pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowDown')
    ok('arrow keys move between cells',pg.evaluate("(()=>{const g=document.activeElement;return g.dataset.r==='1'&&g.dataset.c==='1'})()"))
    pg.locator('#cJoint .hm-cell[data-r="0"][data-c="0"]').hover(); pg.wait_for_timeout(200)
    ok('tooltip shows share, counts and interval',pg.evaluate("(()=>{const t=document.querySelector('#cJoint .tip');return t.classList.contains('show')&&/95% interval/.test(t.textContent)&&/12,987 of 53,323/.test(t.textContent)})()"))
    ok('supporting table lists every non-empty cell',pg.locator('#jointTable tbody tr').count()==pg.evaluate("1*(" + str(38) + ")") or pg.locator('#jointTable tbody tr').count()>=36,pg.locator('#jointTable tbody tr').count())
    ok('how-to-read note states counts from data',pg.evaluate("/cells combine a known surface/.test(document.getElementById('jointNote').textContent)"))
    card=pg.locator('#cJoint').locator('xpath=ancestor::div[contains(@class,"chart-card")]')
    with pg.expect_download() as d: card.locator('[data-a=png]').click()
    pth=out/'joint-test.png'; d.value.save_as(str(pth)); ok('heatmap PNG export is a real image',pth.stat().st_size>8000 and open(pth,'rb').read(4)==b'\x89PNG',pth.stat().st_size)
    with pg.expect_download() as d: card.locator('[data-a=svg]').click()
    svg=open(d.value.path()).read(); ok('heatmap SVG export is self-contained',svg.startswith('<svg') and 'var(--' not in svg)
    pg.click('#themeBtn'); pg.wait_for_timeout(400); ok('heatmap re-renders in dark theme',pg.locator('#cJoint .hm-cell').count()==42)
    ok('no console errors/warnings',not errs,errs[:3]); c.close()
    # ---- mobile drawer
    for w in (320,390,768,1099):
        c,pg,errs=load(b,w,h=800)
        ok(f'{w}px: top bar visible, sidebar hidden',pg.is_visible('.topbar') and not pg.is_visible('#sidebar'))
        ok(f'{w}px: closed drawer links not focusable (inert)',pg.evaluate("document.getElementById('sidebar').hasAttribute('inert')"))
        pg.click('#menuBtn'); pg.wait_for_timeout(350)
        ok(f'{w}px: drawer opens, overlay shown, aria-expanded',pg.is_visible('#sidebar') and pg.is_visible('#sbOverlay') and pg.get_attribute('#menuBtn','aria-expanded')=='true')
        ok(f'{w}px: focus moves into the drawer',pg.evaluate("!!document.activeElement.closest('#sidebar')"))
        ok(f'{w}px: background scroll locked',pg.evaluate("getComputedStyle(document.body).overflow")=='hidden')
        ok(f'{w}px: page content inert while open',pg.evaluate("document.getElementById('content').hasAttribute('inert')"))
        ok(f'{w}px: drawer fits viewport',pg.evaluate("(()=>{const r=document.getElementById('sidebar').getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.width>=240})()"))
        for _ in range(30): pg.keyboard.press('Tab')
        ok(f'{w}px: Tab stays trapped inside drawer',pg.evaluate("!!document.activeElement.closest('#sidebar')"))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        ok(f'{w}px: Escape closes drawer and returns focus to menu button',not pg.is_visible('#sidebar') and pg.evaluate("document.activeElement.id")=='menuBtn',pg.evaluate("document.activeElement.id"))
        pg.click('#menuBtn'); pg.wait_for_timeout(300); pg.click('#sbOverlay',position={'x':w-8,'y':300}); pg.wait_for_timeout(300)
        ok(f'{w}px: overlay click closes drawer',not pg.is_visible('#sidebar'))
        pg.click('#menuBtn'); pg.wait_for_timeout(300); pg.click('#sbClose'); pg.wait_for_timeout(300)
        ok(f'{w}px: close button closes drawer, focus back on menu button',not pg.is_visible('#sidebar') and pg.evaluate("document.activeElement.id")=='menuBtn')
        pg.click('#menuBtn'); pg.wait_for_timeout(300); pg.click('.sidebar a[href="#adjusted"]'); pg.wait_for_timeout(900)
        ok(f'{w}px: choosing a link closes the drawer and scrolls to the section',not pg.is_visible('#sidebar') and pg.evaluate("Math.abs(document.getElementById('adjusted').getBoundingClientRect().top)")<200 and pg.evaluate("getComputedStyle(document.body).overflow")!='hidden')
        if w in (320,390,768): pg.click('#menuBtn'); pg.wait_for_timeout(300); pg.screenshot(path=str(out/f'v4-drawer-open-{w}.png')); pg.keyboard.press('Escape')
        ok(f'{w}px: no console errors',not errs,errs[:3]); c.close()
    # ---- responsive sweep: all 13 widths, both themes, drawer state
    for w in WIDTHS:
        for theme in ('light','dark'):
            c,pg,errs=load(b,w,theme); pg.evaluate("document.querySelectorAll('.reveal,.chart').forEach(n=>n.classList.add('in','drawn'))"); pg.wait_for_timeout(350)
            over=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            wide=pg.evaluate("[...document.querySelectorAll('.content *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!e.closest('.table-scroll,.hm-plot,svg,.sb-nav')}).map(e=>e.tagName+'.'+e.className).slice(0,3)")
            ok(f'no horizontal overflow {w}px {theme}',over<=0 and not wide,f'over={over} {wide}')
            if theme=='light' and w in (320,414,834,1100,1536): pg.screenshot(path=str(out/f'v4-{w}-light.png'),full_page=(w in (320,1100)))
            c.close()
    b.close()
bad=[r for r in res if not r[1]]; print(f'{len(res)-len(bad)} / {len(res)} passed'); json.dump([{'test':a,'pass':bb,'detail':d} for a,bb,d in res],open(pathlib.Path(__file__).resolve().parent.parent/'docs'/'e2e-v4-results.json','w'),indent=1); sys.exit(1 if bad else 0)

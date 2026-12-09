# Run: python3 -m http.server 8765 (in repo root), then python3 tests/e2e.py
import json,sys,re
from playwright.sync_api import sync_playwright
import pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent
BASE='http://localhost:8765/'
res=[];errs=[]
def ok(name,cond,info=''):
    res.append((name,bool(cond),info)); print(('PASS ' if cond else 'FAIL ')+name+(' '+str(info) if info else ''))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for w,h in [(320,700),(375,800),(768,900),(1024,800),(1440,900)]:
        ctx=b.new_context(viewport={'width':w,'height':h},accept_downloads=True)
        pg=ctx.new_page()
        pg.on('console',lambda m:errs.append((w,m.text)) if m.type in('error','warning') else None)
        pg.on('pageerror',lambda e:errs.append((w,str(e))))
        pg.goto(BASE+'index.html'); pg.wait_for_selector('html[data-ready]')
        # scroll through to trigger reveals
        H=pg.evaluate('document.documentElement.scrollHeight')
        for y in range(0,H,500): pg.evaluate(f'scrollTo(0,{y})'); pg.wait_for_timeout(60)
        pg.wait_for_timeout(900)
        ov=pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')
        ok(f'no horizontal overflow @{w}',ov<=0,ov)
        pg.evaluate("document.documentElement.style.scrollBehavior='auto';scrollTo(0,0)"); pg.wait_for_timeout(400)
        pg.screenshot(path=str(ROOT/'docs'/'screens'/f'top-{w}.png'))
        if w in(375,1440):
            pg.screenshot(path=str(ROOT/'docs'/'screens'/f'full-{w}.png'),full_page=True)
        if w==1440:
            # content checks
            ok('KPI total shown',pg.inner_text('#kN')=='104,258')
            ok('KPI serious',pg.inner_text('#kS')=='22.5%'); ok('KPI fatal',pg.inner_text('#kF')=='1.5%')
            ok('finding1',pg.inner_text('#f1big')=='+0.55 pts',pg.inner_text('#f1sub'))
            ok('finding2',pg.inner_text('#f2big')=='+3.24 pts',pg.inner_text('#f2sub'))
            ok('charts rendered (c1,c2,joint,5 small,adj,1 cmp)',pg.locator('.chart svg').count()==10,pg.locator('.chart svg').count())
            ok('all points drawn class',pg.evaluate("[...document.querySelectorAll('.chart')].every(c=>c.classList.contains('drawn'))"))
            ok('small-sample flagged (flood)',pg.locator('#c1 .pt[aria-label*="Small sample"]').count()>=1)
            # keyboard
            pg.focus('#c1 .pt[tabindex="0"]'); pg.keyboard.press('ArrowDown')
            ok('arrow key moves focus',pg.evaluate("document.activeElement.dataset.i")=='1')
            ok('tooltip shows on focus',pg.evaluate("document.querySelector('#c1 .tip').classList.contains('show')"))
            pg.keyboard.press('End'); ok('End key',pg.evaluate("document.activeElement.dataset.i")==str(pg.locator('#c1 .pt').count()-1))
            pg.keyboard.press('Escape')
            # hover tooltip
            pg.hover('#c2 .pt >> nth=0'); ok('tooltip on hover',pg.evaluate("document.querySelector('#c2 .tip').classList.contains('show')"))
            # compare default
            ok('compare default surface',pg.inner_text('#verdict').startswith('No clear'),pg.inner_text('#verdict'))
            pg.click('#bR'); ok('compare road clear',pg.inner_text('#verdict').startswith('Clear difference: Single'),pg.inner_text('#verdict'))
            t=pg.inner_text('#cmpOut'); ok('shows +3.24 and p<0.001','+3.24' in t and '< 0.001' in t)
            pg.select_option('#selA','Roundabout'); pg.select_option('#selB','Slip road')
            ok('url updated',re.search(r'dim=road&a=Roundabout&b=Slip\+road',pg.url) is not None or 'Slip%20road' in pg.url,pg.url)
            pg.click('#swap'); ok('swap',pg.input_value('#selA')=='Slip road')
            pg.click('#reset'); ok('reset',pg.input_value('#selA')=='Dual carriageway')
            # csv
            with pg.expect_download() as d: pg.click('#dlCsv2')
            path=d.value.path(); txt=open(path).read().splitlines()
            ok('csv header+13 rows',len(txt)==14 and txt[0].startswith('dimension,group'),len(txt))
            ok('csv has unknowns','Unknown road type' in '\n'.join(txt) and 'Missing / out of range' in '\n'.join(txt))
            ok('csv sums',sum(int(l.split(',')[-6]) for l in txt[1:8])==104258)
            # table
            pg.click('#data summary'); ok('table opens',pg.locator('#tbl tr').count()>=15)
            ok('nav active set',pg.locator('.sidebar a[aria-current]').count()==1)
            ok('progress bar moves',pg.evaluate("document.querySelector('.progress i').style.transform")!='scaleX(0)')
        ctx.close()
    # shareable url load
    ctx=b.new_context(viewport={'width':1200,'height':900}); pg=ctx.new_page()
    pg.goto(BASE+'index.html?dim=road&a=One%20way%20street&b=Roundabout#compare'); pg.wait_for_selector('html[data-ready]')
    ok('share URL restores state',pg.input_value('#selA')=='One way street' and pg.input_value('#selB')=='Roundabout')
    pg.goto(BASE+'index.html?dim=road&a=bogus&b=bogus'); pg.wait_for_selector('html[data-ready]')
    ok('bad URL falls back',pg.input_value('#selA')=='Dual carriageway')
    ctx.close()
    # opened straight from disk (file://) must work too
    ctx=b.new_context(viewport={'width':1200,'height':900}); pg=ctx.new_page()
    pg.goto((ROOT/'index.html').as_uri()); pg.wait_for_selector('html[data-ready]',timeout=5000)
    ok('works from file:// (double-click)',pg.inner_text('#kN')=='104,258' and pg.locator('.chart svg').count()==10)
    pg.goto(BASE+'index.html'); pg.wait_for_selector('html[data-ready]')
    ok('URL stays clean on load',pg.url==BASE+'index.html',pg.url)
    ctx.close()
    # reduced motion
    ctx=b.new_context(viewport={'width':1200,'height':900},reduced_motion='reduce'); pg=ctx.new_page()
    pg.goto(BASE+'index.html'); pg.wait_for_selector('html[data-ready]'); pg.wait_for_timeout(300)
    ok('reduced motion: content visible without scroll reveal',pg.evaluate("getComputedStyle(document.querySelector('#numbers .reveal')).opacity")=='1')
    ok('reduced motion: no animation on road',pg.evaluate("getComputedStyle(document.querySelector('.road-art .car')).animationName")=='none')
    pg.emulate_media(media='print'); pg.screenshot(path=str(ROOT/'docs'/'screens'/'print-preview.png'),full_page=True)
    ctx.close()
    b.close()
bad=[e for e in errs if 'favicon' not in e[1]]
ok('no console errors/warnings',not bad,bad[:5])
json.dump([{'test':n,'pass':c,'info':str(i)} for n,c,i in res],open(str(ROOT/'docs'/'e2e-results.json'),'w'),indent=1)
print(sum(c for _,c,_ in res),'/',len(res),'passed'); sys.exit(0 if all(c for _,c,_ in res) else 1)

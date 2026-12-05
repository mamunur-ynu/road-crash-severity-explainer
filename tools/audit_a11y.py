# Own accessibility audit (NOT Lighthouse, NOT axe, NOT a screen reader): contrast per text node, structure, targets, keyboard traversal, reduced motion.
# Run: python3 -m http.server 8765 (repo root), then python3 tools/audit_a11y.py
from playwright.sync_api import sync_playwright
import json,re,sys,urllib.parse,os
BASE='http://localhost:8765/'; R={}
CONTRAST_JS="""
(()=>{
 const parse=c=>{const m=c.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const a=m[1].split(',').map(s=>parseFloat(s));return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1}};
 const lum=({r,g,b})=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
 const blend=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 const bgOf=el=>{let stack=[];let e=el;while(e&&e.nodeType==1){const cs=getComputedStyle(e);const c=parse(cs.backgroundColor);if(c&&c.a>0)stack.push(c);if(c&&c.a==1)break;
   if(cs.backgroundImage&&cs.backgroundImage!='none'&&cs.backgroundImage.includes('gradient')){const g=cs.backgroundImage.match(/rgba?\\([^)]+\\)/g);if(g){const gc=parse(g[g.length-1]);stack.push(gc);break}} e=e.parentElement}
   let base={r:255,g:255,b:255,a:1};if(getComputedStyle(document.documentElement).colorScheme.includes('dark'))base=parse(getComputedStyle(document.body).backgroundColor)||base;
   for(let i=stack.length-1;i>=0;i--)base=blend(stack[i],base);return base};
 const out=[];const seen=new Set();
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){const t=walker.currentNode;const txt=t.textContent.trim();if(!txt)continue;const el=t.parentElement;if(!el||el.closest('script,style,noscript,[aria-hidden=true]'))continue;
  const cs=getComputedStyle(el);if(cs.visibility=='hidden'||cs.display=='none'||parseFloat(cs.opacity)==0)continue;
  const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
  if(el.closest('dialog:not([open])'))continue; if(el.closest('details:not([open])')&&!el.closest('summary'))continue;
  const isSvg=el instanceof SVGElement;let fg=parse(isSvg?cs.fill:cs.color);if(!fg)continue;
  let bg=bgOf(el);if(isSvg){const card=el.closest('.chart-card,.cmp');if(card)bg=bgOf(card);const hg=el.closest('g.hm-cell');if(hg){const rf=hg.querySelector('rect').getAttribute('fill');if(rf&&/^#[0-9a-f]{6}$/i.test(rf)){const n=parseInt(rf.slice(1),16);bg={r:n>>16,g:(n>>8)&255,b:n&255,a:1}}}}
  if(fg.a<1)fg=blend(fg,bg);
  const L1=lum(fg),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
  const px=parseFloat(cs.fontSize),bold=parseInt(cs.fontWeight)>=700,large=px>=24||(px>=18.66&&bold);
  const need=large?3:4.5;const key=(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className)+'|'+cs.color+'|'+cs.fill+'|'+txt.slice(0,20);
  if(ratio<need&&!seen.has(key)){seen.add(key);out.push({text:txt.slice(0,40),ratio:+ratio.toFixed(2),need,px,tag:el.tagName,cls:String(el.className.baseVal??el.className).slice(0,30)})}}
 return out})()
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for theme in ('light','dark'):
        ctx=b.new_context(viewport={'width':1280,'height':900},color_scheme=theme); q=ctx.new_page(); q.goto(BASE+'index.html'); q.wait_for_selector('html[data-ready]')
        q.evaluate("document.querySelectorAll('.reveal,.chart').forEach(n=>n.classList.add('in','drawn'))"); q.evaluate("document.getElementById('data').open=true"); q.wait_for_timeout(600)
        R['contrast_'+theme]=q.evaluate(CONTRAST_JS)
        ctx.close()
    ctx=b.new_context(viewport={'width':1280,'height':900}); q=ctx.new_page(); q.goto(BASE+'index.html'); q.wait_for_selector('html[data-ready]')
    q.evaluate("document.querySelectorAll('.reveal,.chart').forEach(n=>n.classList.add('in','drawn'))"); q.wait_for_timeout(500)
    R['structure']=q.evaluate("""(()=>{const o={};o.lang=document.documentElement.lang;o.title=document.title;o.viewport=!!document.querySelector('meta[name=viewport]');
     o.h1=document.querySelectorAll('h1').length;const hs=[...document.querySelectorAll('h1,h2,h3,h4')].map(h=>+h.tagName[1]);let skips=[];for(let i=1;i<hs.length;i++)if(hs[i]-hs[i-1]>1)skips.push([hs[i-1],hs[i],document.querySelectorAll('h1,h2,h3,h4')[i].textContent.slice(0,30)]);o.headingSkips=skips;
     o.landmarks={nav:document.querySelectorAll('nav').length,main:document.querySelectorAll('main').length,footer:document.querySelectorAll('footer').length,header:document.querySelectorAll('header').length};
     o.imgNoAlt=[...document.querySelectorAll('img')].filter(i=>!i.hasAttribute('alt')).length;
     o.unnamedButtons=[...document.querySelectorAll('button,[role=button],a')].filter(e=>!(e.getAttribute('aria-label')||e.textContent.trim()||e.getAttribute('title'))).map(e=>e.outerHTML.slice(0,80));
     o.unlabeledFields=[...document.querySelectorAll('select,input,textarea')].filter(e=>!(e.labels&&e.labels.length)&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).map(e=>e.id);
     o.svgNoName=[...document.querySelectorAll('.plot svg')].filter(s=>!s.getAttribute('aria-labelledby')).length;o.svgs=document.querySelectorAll('.plot svg').length;
     o.dialogLabel=document.getElementById('drawer').getAttribute('aria-labelledby');o.skipLink=!!document.querySelector('a.skip');
     o.dupIds=(()=>{const c={};document.querySelectorAll('[id]').forEach(e=>c[e.id]=(c[e.id]||0)+1);return Object.entries(c).filter(([k,v])=>v>1)})();
     o.ariaRefsBroken=[...document.querySelectorAll('[aria-labelledby],[aria-describedby]')].flatMap(e=>(e.getAttribute('aria-labelledby')||'').split(' ').concat((e.getAttribute('aria-describedby')||'').split(' '))).filter(id=>id&&!document.getElementById(id));
     o.liveRegions=document.querySelectorAll('[aria-live]').length;
     return o})()""")
    R['targets']=q.evaluate("""(()=>{const bad=[],small=[];document.querySelectorAll('a[href],button,select,summary,input,[tabindex]:not([tabindex="-1"])').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||e.closest('.skip'))return;if(e.classList.contains('skip'))return;if(r.width<24||r.height<24)bad.push(e.tagName+'.'+e.className+' '+Math.round(r.width)+'x'+Math.round(r.height));else if(r.height<36)small.push(e.tagName+'.'+e.className+' '+Math.round(r.width)+'x'+Math.round(r.height)+' '+(e.textContent||'').trim().slice(0,20))});return {under24:bad,under36:[...new Set(small)]}})()""")
    # keyboard-only traversal
    q.evaluate("window.scrollTo(0,0)"); q.evaluate("document.activeElement.blur()")
    stops=[];noFocusRing=[]
    for i in range(160):
        q.keyboard.press('Tab')
        info=q.evaluate("""(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const cs=getComputedStyle(e);const r=e.getBoundingClientRect();
          const ring=(cs.outlineStyle!='none'&&parseFloat(cs.outlineWidth)>0)||cs.boxShadow!='none';let ringChild=false;
          if(e.classList&&e.classList.contains('pt')){const h=e.querySelector('.hit');ringChild=h&&getComputedStyle(h).stroke!='none'}
          if(e.classList&&e.classList.contains('hm-cell')){const rr=e.querySelector('rect');ringChild=parseFloat(getComputedStyle(rr).strokeWidth)>=3}
          return {t:e.tagName,c:String(e.className.baseVal??e.className).slice(0,20),txt:(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,28),ring:ring||ringChild,vis:r.width>0&&r.height>0}})()""")
        if info is None: break
        stops.append(info)
        if not info['ring']: noFocusRing.append(info)
        if len(stops)>3 and stops[-1]==stops[0]: break
    R['keyboard']={'tab_stops':len(stops),'no_visible_focus':noFocusRing[:12],'invisible_focus':[s for s in stops if not s['vis']][:5]}
    # shift+tab backward works
    q.keyboard.press('Shift+Tab'); R['keyboard']['shift_tab_ok']=q.evaluate("document.activeElement!==document.body")
    # skip link
    q.reload(); q.wait_for_selector('html[data-ready]'); q.keyboard.press('Tab'); sk=q.evaluate("document.activeElement.className+'|'+document.activeElement.getAttribute('href')"); q.keyboard.press('Enter'); q.wait_for_timeout(200)
    R['keyboard']['skip_link']=sk; R['keyboard']['skip_target_ok']=q.evaluate("location.hash=='#main'")
    # dialog focus trap
    q.evaluate("window.scrollTo(0,0)"); q.click('.sidebar [data-open-drawer]'); seq=[]
    for _ in range(6): q.keyboard.press('Tab'); seq.append(q.evaluate("document.getElementById('drawer').contains(document.activeElement)||document.activeElement===document.body"))
    R['keyboard']['dialog_focus_never_reaches_page_behind']=all(seq)  # a one-button modal cycles between its button and the browser UI; q.keyboard.press('Escape')
    # links / assets
    R['links']=q.evaluate("""(()=>{const ids=new Set([...document.querySelectorAll('[id]')].map(e=>e.id));const anchors=[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute('href').slice(1)).filter(h=>h&&!ids.has(h));
      return {brokenAnchors:anchors,external:[...document.querySelectorAll('a[href^="http"]')].map(a=>a.href)}})()""")
    ctx.close()
    # missing assets / console during load
    ctx=b.new_context(viewport={'width':1280,'height':900}); q=ctx.new_page(); bad=[];reqs=[]
    q.on('response',lambda r: (reqs.append((r.url,r.status,len(r.body()) if r.ok else 0)),bad.append((r.url,r.status)) if r.status>=400 else None))
    msgs=[]; q.on('console',lambda m: msgs.append(m.text) if m.type in('error','warning') else None)
    q.goto(BASE+'index.html',wait_until='networkidle'); q.wait_for_timeout(800)
    R['assets']={'requests':len(reqs),'bad_responses':bad,'console':msgs,'total_bytes':sum(x[2] for x in reqs),'by_file':[(u.replace(BASE,''),s,n) for u,s,n in reqs]}
    ctx.close()
    # reduced motion
    ctx=b.new_context(viewport={'width':1280,'height':900},reduced_motion='reduce'); q=ctx.new_page(); q.goto(BASE+'index.html'); q.wait_for_selector('html[data-ready]'); q.wait_for_timeout(500)
    R['reduced_motion']=q.evaluate("""(()=>{const running=[];document.querySelectorAll('*').forEach(e=>{const cs=getComputedStyle(e);if(cs.animationName!='none'&&parseFloat(cs.animationDuration)>0.01)running.push(e.tagName+'.'+String(e.className.baseVal??e.className).slice(0,25)+':'+cs.animationName)});
      const trans=[...document.querySelectorAll('.card,.btn,.reveal,.chart-card')].filter(e=>parseFloat(getComputedStyle(e).transitionDuration)>0.2).length;
      const hidden=[...document.querySelectorAll('.reveal')].filter(e=>getComputedStyle(e).opacity!='1').length;return {runningAnimations:running.slice(0,8),n:running.length,longTransitions:trans,revealStillHidden:hidden}})()""")
    ctx.close(); b.close()
json.dump(R,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs','a11y-audit-results.json'),'w'),indent=1,default=str)
for k in ('structure','targets','keyboard','links','reduced_motion'): print(k,json.dumps(R[k],default=str)[:900])
print('assets',R['assets']['requests'],R['assets']['bad_responses'],R['assets']['console'],R['assets']['total_bytes'])
for t in ('light','dark'): print('contrast',t,len(R['contrast_'+t]),json.dumps(R['contrast_'+t][:12]))

from playwright.sync_api import sync_playwright
ARGS=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];U='file:///home/claude/brand/merkevare.html'
ok=lambda n,c,x='':print('OK  ' if c else 'FEIL',n,x)
CON="""()=>{const L=c=>{c=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]},P=s=>(s.match(/[\\d.]+/g)||[]).map(Number),out=[];
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.data.trim())continue;const e=n.parentElement;if(e.closest('script,style,svg,.ts,.osd,.im')||!e.offsetParent)continue;let b=e,bg;while(b){const c=P(getComputedStyle(b).backgroundColor);if(c.length&&(c.length<4||c[3]>.9)){bg=c;break}b=b.parentElement}
const f=P(getComputedStyle(e).color),a=L(f),z=L(bg),r=(Math.max(a,z)+.05)/(Math.min(a,z)+.05);if(r<4.7)out.push([r.toFixed(2),n.data.trim().slice(0,30),e.className])}return out}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2,permissions=['clipboard-read','clipboard-write']);g=c.new_page();g.on('pageerror',lambda e:print('ERR',e))
    g.goto(U);g.wait_for_timeout(500);ok('ingen vannrett rulling 390',g.evaluate('document.documentElement.scrollWidth')<=390)
    print('kontrast under 4,7:',g.evaluate(CON))
    print('små trykkflater:',g.evaluate("[...document.querySelectorAll('button:not(.bt),a')].map(e=>[e.textContent.trim().slice(0,20),e.getBoundingClientRect()]).filter(([t,r])=>r.width&&(r.height<44||r.width<40)).map(([t,r])=>t+' '+Math.round(r.width)+'x'+Math.round(r.height))"))
    g.locator('.pick[data-k=A][data-part=logo]').tap();g.locator('.pick[data-k=C][data-part=farger]').tap();g.locator('.pick[data-k=B][data-part=tittelskjerm]').tap();g.locator('.pick[data-k=B][data-part=logo]').tap();g.locator('.fav[data-k=D]').tap();g.locator('#nl button[data-n="Roll Call"]').tap();g.fill('#cm','Mer støy, og æøå.')
    g.locator('#all').tap();g.wait_for_timeout(200);ok('navn i alle',g.evaluate("document.querySelector('.D .tilt svg').getAttribute('aria-label')")=='Roll Call')
    g.locator('#cp').tap();g.wait_for_timeout(200);t=g.evaluate('navigator.clipboard.readText()');print(t);ok('kopiert',t==g.input_value('#ut') and 'Logo fra B' in t,g.inner_text('#msg'))
    g.locator('#sum').screenshot(path='/tmp/t_sum.png')
    for k in 'ABCDE':g.locator(f'.{k} .ts').scroll_into_view_if_needed();g.wait_for_timeout(80);g.locator(f'.{k} .ts').screenshot(path=f'/tmp/t_{k}.png',style='#nav{display:none}')
    g.reload();g.wait_for_timeout(300);ok('husket',g.evaluate("S.fav+S.name+S.parts.logo+document.querySelector('#cm').value"))
    c.close()
    # clipboard and storage blocked, keyboard, motion
    g=b.new_page(viewport={'width':1440,'height':900});g.on('pageerror',lambda e:print('ERR',e));g.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('nei')}});Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject()}});document.execCommand=()=>false")
    g.goto(U);g.wait_for_timeout(300);g.click('#cp');g.wait_for_timeout(100);ok('sperret utklipp',g.evaluate("document.activeElement.id")=='ut',g.inner_text('#msg'))
    g.evaluate("scrollTo(0,0)");g.locator('.fav[data-k=A]').focus();g.keyboard.press('Enter');ok('tastatur',g.get_attribute('.fav[data-k=A]','aria-pressed')=='true')
    g.keyboard.press('Tab');g.wait_for_timeout(150);ok('fokusramme',g.evaluate("getComputedStyle(document.activeElement).outlineWidth")=='3px')
    a=g.evaluate("document.querySelector('.E .ln').getAttribute('d')");g.locator('.E .ts').scroll_into_view_if_needed();g.wait_for_timeout(1500);ok('linja rører seg',a!=g.evaluate("document.querySelector('.E .ln').getAttribute('d')"))
    g.locator('.E .mv').click();g.wait_for_timeout(200);a=g.evaluate("document.querySelector('.E .ln').getAttribute('d')");g.wait_for_timeout(500);ok('stopp virker',a==g.evaluate("document.querySelector('.E .ln').getAttribute('d')"))
    g.evaluate("drawA(.9);document.querySelector('.A .noise').style.opacity=.8;drawD(12000);drawE(26000)")
    for k in 'ADE':g.locator(f'.{k} .ts').screenshot(path=f'/tmp/u_{k}.png',style='#nav{display:none}')
    g.evaluate("scrollTo(0,document.querySelector('#A').offsetTop-30)");g.wait_for_timeout(500);g.screenshot(path='/tmp/u_nav.png')
    b.close()

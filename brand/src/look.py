import sys;from playwright.sync_api import sync_playwright
ARGS=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
w=int(sys.argv[1]);sel=sys.argv[2:] 
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);g=b.new_page(viewport={'width':w,'height':900 if w>600 else 844},reduced_motion='reduce')
    g.on('console',lambda m:print('CON',m.text[:300]));g.on('pageerror',lambda e:print('ERR',e));g.on('request',lambda r:None if r.url[:5] in('file:','data:') else print('NETT',r.url))
    g.goto('file:///home/claude/brand/merkevare.html');g.wait_for_timeout(400);print('bredde',g.evaluate('[document.documentElement.scrollWidth,innerWidth]'))
    for s in sel:
        n=s.replace('#','').replace('.','_').replace(' ','').replace('>','')[:24];g.locator(s).first.screenshot(path=f'/tmp/m{w}_{n}.png',style='#nav{position:static!important}')
    b.close()

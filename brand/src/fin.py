from playwright.sync_api import sync_playwright
ARGS=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];U='file:///home/claude/brand/merkevare.html';O='/home/claude/brand/preview/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
    g=b.new_page(viewport={'width':1440,'height':900});g.on('pageerror',lambda e:print('ERR',e));R=[];g.on('request',lambda r:R.append(r.url) if r.url[:5] not in('file:','data:','blob:') else 0);g.goto(U);g.wait_for_timeout(400)
    print('bredde',g.evaluate('document.documentElement.scrollWidth'),'nett',R);g.screenshot(path=O+'1_oversikt_1440.png')
    g.locator('#D').screenshot(path=O+'2_nine_home_1440.png',style='#nav{position:static!important}')
    for k in 'ABCE':g.locator(f'.{k} .ts').screenshot(path=f'/tmp/f_{k}.png',style='#nav{display:none}')
    for k in 'ADE':g.locator(f'.{k} .b1').screenshot(path=f'/tmp/l_{k}.png',style='#nav{display:none}')
    g.locator('#nl button[data-n="Failsafe"]').click();g.locator('#np').screenshot(path='/tmp/f_np.png')
    g.close();c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,reduced_motion='reduce');g=c.new_page();g.goto(U);g.wait_for_timeout(400);g.evaluate("scrollTo({top:document.querySelector('.D .ts').getBoundingClientRect().top+scrollY-110,behavior:'instant'})");g.wait_for_timeout(300);g.screenshot(path=O+'3_nine_home_390.png');b.close()

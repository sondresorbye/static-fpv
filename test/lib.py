import sys,time
ARGS=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']
import os,glob
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE=max(glob.glob(ROOT+'/dist/*.html'),key=os.path.getmtime,default='no game in dist, run node build.mjs') # the newest, named after TITLE in src/title.js
URL='file://'+FILE
# Two ways to run the game: in Chrome with pictures, or in Node without any (simlib.py), which is much faster and always runs src/ as it is.
# A test that never looks at a picture has  import simlib;simlib.nodraw()  above this line. SIM=0 runs it in Chrome anyway, SIM=1 tries any test in Node.
import simlib
if simlib.on(): from simlib import sync_playwright
else: from playwright.sync_api import sync_playwright
# clock: known random numbers and a clock that follows the flight (sim/clock.js), as in Node. A seed number
def LEGACY(): return open(ROOT+'/test/legacy.js').read()+('\n'+open(ROOT+'/test/acro.js').read() if os.environ.get('ACRO') else '') # ACRO=1: see acro.js
def page(p,w=1280,h=800,test=True,init=None,clock=None):
    if isinstance(p,simlib.Sim): return p.page(w,h,test,init,clock,LEGACY())
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);g=b.new_page(viewport={'width':w,'height':h});g.set_default_timeout(280000)
    g.on('console',lambda m:None if 'GPU stall' in m.text or 'GL Driver' in m.text else print('CON',m.type,m.text[:900]));g.on('pageerror',lambda e:print('ERR',e,(e.stack or '')[:600]))
    if clock:g.add_init_script(open(ROOT+'/test/sim/clock.js').read()+f';simSeed({clock});')
    if init:g.add_init_script(init)
    g.goto(URL+('#test' if test else ''));g.wait_for_function('window.ready',timeout=240000)
    if clock:g.evaluate('simWatch(G);0')
    if test:g.evaluate(LEGACY())
    return b,g
# waits until the page stands still: letters loaded, everything that slides or fades has arrived, and two pictures shown. Instead of a fixed time
def settle(g,limit=2000):
    g.evaluate("""async(limit)=>{const next=()=>new Promise(r=>requestAnimationFrame(r));await next();
      const ends=document.getAnimations().filter(a=>a.playState==='running'&&isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{}));
      await Promise.race([Promise.all([document.fonts.ready,...ends]),new Promise(r=>setTimeout(r,limit))]);await next();await next()}""",limit)
# the same page in another size, without starting the game again
def size(g,w,h):
    g.set_viewport_size({'width':w,'height':h});g.wait_for_function('([w,h])=>innerWidth===w&&innerHeight===h',arg=[w,h]);settle(g)

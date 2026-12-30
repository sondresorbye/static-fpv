# Does the screen stay on? python3 awake.py [clock without real]: with a stand-in for the wake lock and a clock that jumps, in a browser without
# one, and once with the real one over http://localhost. The page runs its own loop here (no #test). Exit code 1 if anything fails.
import simlib;simlib.parts(logic='clock without',pictures='real')
from lib import *
import threading,functools,http.server
exec(open(ROOT+'/test/radio.py').read().split('ok=lambda')[0].split('from lib import *')[1]) # MOCK, the simulated radio
CLOCK="window.skip=0;{const f=performance.now.bind(performance);performance.now=()=>f()+skip}"
FAKE=CLOCK+"""
window.W={asked:0,open:0,most:0,no:false,slow:0,all:[]};window.hid_=false;
Object.defineProperty(document,'hidden',{get:()=>hid_,configurable:true});
class Lock extends EventTarget{constructor(){super();this.released=false;W.open++;W.most=Math.max(W.most,W.open);W.all.push(this)}
 async release(){if(this.released)return;this.released=true;W.open--;this.dispatchEvent(new Event('release'))}}
Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{W.asked++;if(W.slow)await new Promise(r=>setTimeout(r,W.slow));if(W.no||hid_)throw new DOMException('no','NotAllowedError');return new Lock()}}});
window.drop=()=>W.all.forEach(l=>l.release());
window.hide=(h)=>{hid_=h;if(h)drop();document.dispatchEvent(new Event('visibilitychange'))};
"""
MIN=60000;bad=0
def ok(n,c,x=''):
    global bad;bad+=not c;print(('OK   ' if c else 'FAIL ')+n,x,flush=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def clock(p):
    b,g=page(p,480,300,test=False,init=MOCK+FAKE);errs=[];g.on('pageerror',lambda e:errs.append(str(e)))
    J=g.evaluate
    def wait(ms=1500): g.wait_for_timeout(ms)
    def held(want):
        try: g.wait_for_function('W.open===%d'%want,timeout=15000);wait(700)
        except Exception: pass
        return J('W.open')==want
    def jump(m): J('skip+=%d;0'%(m*MIN));wait()
    J("G.snd.start=()=>{};0")
    ok('menu, just opened: on',held(1))
    jump(5.1);ok('menu, 5 minutes without input: off',held(0))
    J("P.on=true;0");ok('radio plugged in: on',held(1));jump(5.1);held(0)
    J("P.axes[0]=.04;0");wait(3000);ok('a stick that jitters does not count',J('W.open')==0)
    J("P.axes[0]=.6;0");ok('stick moved in the menu: on',held(1));jump(5.1);held(0)
    J("P.buttons[4]=1;0");ok('switch flipped in the menu: on',held(1));jump(5.1);held(0)
    g.keyboard.press('KeyB');ok('key pressed: on',held(1));jump(5.1);held(0)
    n=J('W.asked');J("G.start('free','five');0");ok('mission started: on',held(1))
    jump(12);ok('12 minutes in the air without input: on',held(1) and J("G.state")=='fly')
    J("G.lose('crash');0");jump(6);ok('drone lost, waiting for the next: on',J("G.state")=='fly' and held(1))
    ok('one request was enough',J('W.asked')==n+1,J('W.asked')-n)
    J("G.pause();0");jump(4);ok('pause, 4 minutes: on',held(1));jump(1.2);ok('pause, over 5 minutes: off',held(0))
    J("P.axes[1]=-.7;0");ok('stick moved in pause: on',held(1))
    J("G.resume();0");wait();J("hide(true);0");wait();ok('page hidden: off, and paused',J('W.open')==0 and J('G.state')=='pause')
    jump(9);J("hide(false);0");ok('visible again: on',held(1))
    J("G.resume();G.end(false,'x');0");wait(2500);ok('report: on',held(1));jump(5.1);ok('report, 5 minutes: off',held(0))
    J("G.toMenu();ui.show('radio');document.querySelector('#r-cal').click();0");wait();jump(7);ok('calibration, 7 minutes: on',held(1) and J('!!ui.wz'))
    J("ui.show('menu');0");jump(5.1);ok('calibration left, 5 minutes: off',held(0))
    # refused
    J("W.no=true;W.asked=0;P.axes[0]=-.6;0");wait(5000);ok('refused: asked once, not again and again',J('W.asked')==1,J('W.asked'))
    J("W.no=false;0");wait(3000);ok('still waits for input',J('W.asked')==1);J("P.axes[0]=.6;0");ok('next input after a refusal: on',held(1))
    # taken by the system
    J("W.asked=0;drop();0");wait(3000);ok('taken by the system: waits for input',J('W.open')==0 and J('W.asked')==0);J("P.axes[0]=-.6;0");ok('next input: on',held(1))
    # a slow answer, with input, hiding and showing on top
    J("W.slow=1500;W.most=0;drop();0");wait(2500);J("P.axes[0]=.6;0");wait(600)
    for i in range(3): J("hide(true);hide(false);P.axes[0]*=-1;0");g.keyboard.press('KeyB');wait(200)
    ok('overlapping requests: one lock',held(1) and J('W.most')==1,J('W.most'))
    J("drop();0");wait(2500);J("P.axes[0]*=-1;0");g.wait_for_timeout(700);J("skip+=6*60000;0");wait(3000);ok('no longer wanted when the answer comes: let go',J('W.open')==0)
    ok('no errors',not errs,errs);b.close()
def without(p):
    errs=[];b,g=page(p,480,300,test=False,init=MOCK+"Object.defineProperty(navigator,'wakeLock',{value:undefined});addEventListener('unhandledrejection',e=>{window.rej=1});")
    g.on('pageerror',lambda e:errs.append(str(e)));g.evaluate("G.snd.start=()=>{};G.start('free','five');0");g.wait_for_timeout(2000)
    ok('without the API: plays, no errors',g.evaluate("G.state==='fly'&&!window.rej") and not errs,errs);b.close()
def real(p):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=os.path.dirname(FILE)));threading.Thread(target=s.serve_forever,daemon=True).start()
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);g=b.new_page(viewport={'width':480,'height':300});g.set_default_timeout(240000)
    g.add_init_script(MOCK+CLOCK+"window.L=[];window.E=[];if(navigator.wakeLock){const f=navigator.wakeLock.request.bind(navigator.wakeLock);navigator.wakeLock.request=async(t)=>{try{const l=await f(t);L.push(l);return l}catch(e){E.push(e.name+': '+e.message);throw e}}}")
    g.add_init_script(simlib.NOFILM);g.goto('http://localhost:%d/%s'%(s.server_port,os.path.basename(FILE)));g.wait_for_function('window.ready')
    g.evaluate("G.snd.start=()=>{};G.start('free','five');0");g.wait_for_timeout(3000)
    st=lambda:g.evaluate("({locks:L.length,open:L.filter(l=>!l.released).length,errors:E,api:!!navigator.wakeLock})")
    r=st();ok('real wake lock over http://localhost: Chrome grants it',r['open']==1,r)
    g.evaluate("G.pause();skip+=5.1*60000;0");g.wait_for_timeout(2000);r=st();ok('real: let go after 5 minutes in pause',r['locks']>0 and r['open']==0,r)
    g.evaluate("P.on=true;P.axes[0]=.6;0");g.wait_for_timeout(3000);r=st();ok('real: back when the stick moves',r['open']==1,r)
    b.close();s.shutdown()
with sync_playwright() as p:
    for a in sys.argv[1:]:globals()[a](p)
print('failed:',bad);sys.exit(1 if bad else 0)

# The game in Node behind the same calls as a page in Playwright, for tests that never look at a picture. lib.py chooses between the two.
#   nodraw()           this test needs no picture. Called before "from lib import *"
#   parts(...)         a test in parts, each run where it is quickest. See there
#   pool, rounds       many flights spread over some processes, the answers in order. See there
import time,json,os,subprocess,sys,tempfile,threading,atexit,re
# An error in the page makes the test fail, whatever it was looking at: every page goes through watch(), the ones in Node too. In .mjs: sim/watch.mjs.
WRONG=[]
def wrong(*t):
    WRONG.append(t);print('ERR',*t,flush=True)
def heard(m):
    if 'GPU stall' in m.text or 'GL Driver' in m.text: return
    wrong('in the console:',m.text[:900]) if m.type=='error' else print('CON',m.type,m.text[:900],flush=True)
# The finished opening film does not lie beside the page here, and has a test of its own, openingfile.mjs: no page that is watched asks for it
NOFILM="Object.defineProperty(window,'OPENING',{value:0});"
def watch(g):
    g.add_init_script(NOFILM);g.on('console',heard);g.on('pageerror',lambda e:wrong(e,(e.stack or '')[:600]));return g
def last():
    if WRONG: print(f'FAIL {len(WRONG)} errors in the page',flush=True);sys.stderr.flush();os._exit(1)
atexit.register(last) # the first one in, so it is the last to run
HERE=os.path.dirname(os.path.abspath(__file__))
_want=[False]
def nodraw(): _want[0]=True
def on(): return {'0':False,'1':True}.get(os.environ.get('SIM',''),_want[0])
class SimError(Exception): pass
_pack=[None];_lock=threading.Lock()
# one bundle for all processes. SIMPACK: one that somebody else has made (sim/pack.mjs), such as test/release.mjs
def pack():
    with _lock:
        if not _pack[0]:
            f=os.environ.get('SIMPACK')
            if not f:
                d=tempfile.TemporaryDirectory(prefix='sim-');atexit.register(d.cleanup);f=d.name+'/sim.json'
                subprocess.run(['node',HERE+'/sim/pack.mjs',f],check=True)
            _pack[0]=f
        return _pack[0]
class Keyboard:
    def __init__(s,g): s.g=g
    def press(s,k): s.g._do('key',type='press',key=k)
    def down(s,k): s.g._do('key',type='keydown',key=k)
    def up(s,k): s.g._do('key',type='keyup',key=k)
class Mouse:
    def __init__(s,g): s.g=g
    # nothing has a place here, so the page as a whole gets it, wherever it was
    def click(s,x,y,button='left'):
        for t in ('pointerdown','mousedown','pointerup','mouseup','click'): s.g.evaluate("([t,x,y,b])=>{document.body.dispatchEvent(Object.assign(new Event(t,{bubbles:true,cancelable:true}),{clientX:x,clientY:y,button:b}));0}",[t,x,y,2 if button=='right' else 0])
class Page:
    def __init__(s,w,h,test,init,seed,then=None):
        s.o=dict(width=w,height=h,hash='#test' if test else '',seed=seed or int(os.environ.get('SEED','1')));s.init=[init] if init else [];s.then=then;s.p=None;s.keyboard=Keyboard(s);s.mouse=Mouse(s);s._boot({})
        if then: s.evaluate(then)
    def _boot(s,store):
        s.close();s.p=subprocess.Popen(['node',HERE+'/sim/serve.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,cwd=HERE)
        s._do('boot',**s.o,init=s.init,store=store,code=pack())
    def _do(s,what,**m):
        try: s.p.stdin.write(json.dumps({'do':what,**m})+'\n');s.p.stdin.flush()
        except BrokenPipeError: raise SimError('the game in Node is gone')
        while True:
            l=s.p.stdout.readline()
            if not l: raise SimError('the game in Node ended (exit code %s)'%s.p.wait())
            r=json.loads(l)
            if r.get('con')=='error': wrong('in the console:',r['text'][:900])
            elif 'con' in r: print('CON',r['con'],r['text'][:900],flush=True)
            elif 'err' in r: wrong(r['err'],(r.get('stack') or '')[:600])
            elif 'error' in r: raise SimError(r['error'])
            else: return r['ok']
    def evaluate(s,code,arg=None): return s._do('eval',code=code,arg=arg)
    def click(s,sel): s._do('click',sel=sel)
    def focus(s,sel): s.evaluate('(q)=>{document.querySelector(q).focus()}',sel)
    def fill(s,sel,v): s.evaluate("([q,v])=>{const e=document.querySelector(q);e.focus();e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}",[sel,v])
    def input_value(s,sel): return s.evaluate('(q)=>document.querySelector(q).value',sel)
    # time passes at once: the timers that fall due are run, nobody waits
    def wait_for_timeout(s,ms): s._do('wait',ms=ms)
    def wait_for_function(s,code,arg=None,timeout=30000):
        for i in range(0,int(timeout),50):
            if s.evaluate(code,arg): return
            s._do('wait',ms=50)
        raise SimError('never true: '+code)
    def reload(s): s._boot(s._do('store'))
    def add_init_script(s,code): s.init.append(code)
    def set_viewport_size(s,v): s.o.update(width=v['width'],height=v['height']);s._do('size',w=v['width'],h=v['height'])
    def set_default_timeout(s,ms): pass
    def on(s,what,f): pass # errors and the console are always printed
    # there is no picture. What the test was going to show to a person is only made in Chrome (SIM=0)
    def screenshot(s,**k): return b''
    def close(s):
        if s.p: s.p.stdin.close();s.p.wait();s.p.stdout.close();s.p=None
class Sim:
    def __enter__(s): return s
    def __exit__(s,*a): pass
    def page(s,w,h,test,init,seed,then): g=Page(w,h,test,init,seed,then if test else None);return g,g
sync_playwright=Sim
# How many games at once: JOBS=4, or one less than there are cores
def jobs(): return int(os.environ.get('JOBS') or max(1,(os.cpu_count() or 2)-1))
# Runs work(page, job) for every job and gives the answers in the order of the jobs, each as soon as it is there. open(p) makes a page: one for
# each process, used again for the next job. Before every job the game is put back as it was after open(), with the random numbers of
# seed(job) (sim/clock.js, simFresh), so the answers are the same for any number of processes and any order.
# In Chrome (SIM=0) everything is done one after the other on one page, and one flight leaves its traces for the next.
def pool(open,work,todo,seed=None,p=None):
    from concurrent.futures import ThreadPoolExecutor
    todo=list(todo)
    if not on():
        g=open(p)[1]
        for j in todo: yield work(g,j)
        g.close();return
    pack();mine=threading.local();all=[];base=100000*(int(os.environ.get('SEED','1'))-1)
    def one(n,j):
        if not hasattr(mine,'g'): mine.g=open(p or Sim())[1];all.append(mine.g);mine.g.evaluate('simKeep();0')
        mine.g.evaluate('simFresh(%d);0'%(base+(seed(j) if seed else n+1)));return work(mine.g,j)
    x=ThreadPoolExecutor(min(jobs(),max(1,len(todo))))
    try: yield from x.map(one,range(len(todo)),todo)
    finally:
        x.shutdown(cancel_futures=True)
        for g in all: g.close()
# n rounds for every row of a table: gives (row, [n answers]) in order. Round i has the same random numbers in every row
def rounds(open,work,rows,n,p=None):
    r=[]
    for i,v in enumerate(pool(open,work,[(row,i) for row in rows for i in range(n)],seed=lambda j:j[1]+1,p=p)):
        r.append(v)
        if len(r)==n: yield rows[i//n],r;r=[]
# A test in parts, called before "from lib import *". Those in logic need no picture and are run in Node, pictures are run in Chrome. extra: only
# when named, such as pictures for a person to look at. Without arguments all of logic and pictures are run. Several parts are run at the same
# time, each in a process of its own, and their answers are printed one after the other.
#   --list    the parts as JSON, for test/release.mjs. SIM=0 or SIM=1: everything in one process, as told, in the order it is written
def parts(logic='',pictures='',extra=''):
    if os.path.abspath(sys._getframe(1).f_code.co_filename)!=os.path.abspath(sys.argv[0]): return # another test only borrows the text of this one
    L,P,X=logic.split(),pictures.split(),extra.split();A=sys.argv[1:]
    if A==['--list']: print(json.dumps({'logic':L,'pictures':P}));sys.exit(0)
    if os.environ.get('SIM'):
        if not any(a in L+P+X for a in A): sys.argv[1:1]=L+P
        return
    want=[a for a in A if a in L+P+X] or L+P;rest=[a for a in A if a not in L+P+X]
    if len(want)==1:
        if want[0] in L: nodraw()
        sys.argv[1:]=want+rest;return
    from concurrent.futures import ThreadPoolExecutor
    if os.environ.get('SIMPART'): sys.exit('a part of a test may not start parts')
    env={**os.environ,'SIMPART':'1'}
    if any(a in L for a in want): env['SIMPACK']=pack()
    slot=threading.Semaphore(max(2,jobs()))
    def one(a):
        # software drawing uses more than one core
        n=1 if a in L else 2
        with gate:
            for _ in range(n): slot.acquire()
        t=time.time()
        try: r=subprocess.run([sys.executable,sys.argv[0],a,*rest],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True);r.sec=time.time()-t;return r
        finally:
            for _ in range(n): slot.release()
    gate=threading.Lock();code=0
    with ThreadPoolExecutor(len(want)) as x:
        for a,r in zip(want,x.map(one,want)): print(f'---- {a}, {r.sec:.0f} s\n{r.stdout.rstrip()}',flush=True);code=max(code,abs(r.returncode))
    sys.exit(code)

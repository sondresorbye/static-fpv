import sys,os
sys.dont_write_bytecode=True
sys.path.insert(0,'/home/claude/sim/test');os.chdir('/home/claude/sim/test')
src=open('camp.py').read().split("if __name__=='__main__'")[0]
sys.argv=['x'];exec(src)
OUT='/home/claude/brand/src/clean/'
WANT={'tur':['01','02','04','08','11','13','14','15','19'],'daggry':['03','05','08','13','18']}
def clean(g,n):
    g.evaluate("""(()=>{const u=G.post.u;if(!u.osdA.__c){Object.defineProperty(u.osdA,'value',{get:()=>0,set(){}});u.osdA.__c=1}
    if(!document.getElementById('hid')){const s=document.createElement('style');s.id='hid';s.textContent='#hud,#nav,#ui,#toast{visibility:hidden!important}#hud *{visibility:hidden!important}';document.head.append(s)}})()""")
    for v,t in ((0,'a'),(2,'c')):
        g.evaluate(f"G.set.video={v};G.draw(.06);G.draw(.06);0");g.screenshot(path=OUT+n+t+'.jpg',type='jpeg',quality=90)
    g.evaluate("G.set.video=0;0");print('bilde',n,flush=True)
with sync_playwright() as p:
    for m in sys.argv[1:] or ['tur','daggry']:
        b,g=boot(p);start(g,m,'good')
        for x in MOMENTS[m]:
            n,bt,f,t,*st=x if x[1] is None or x[1].isalpha() else (x[0],None,*x[1:])
            if n[:2] not in WANT[m] and (bt or m=='daggry'): continue
            try:
                if bt: g.evaluate(f"{SKILL['good']};G.camp.from={{id:'{m}',beat:'{bt}',m:{{line:1,lost:{{}},krater:1,krok:0,barn:1,fled:0}}}};G.start('{m}');lastS=G.story;window.wk=0;0")
                r=g.evaluate(f"till(S=>{{const q=S.G.q.p;return {f}}},{t})")
                if r=='aldri': print('ikke nådd',n);continue
                if n[:2] in WANT[m]:
                    if st: g.evaluate(f"stand({st[0]});0")
                    clean(g,m+n)
            except Exception as e: print('FEIL',n,str(e)[:300])
        b.close()

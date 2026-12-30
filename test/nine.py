# The photograph of the nine (src/photo.js). python3 nine.py [pics]: with old and new saves, after a mission, from the list, with keys and with a radio.
# pics: the photograph with nine, seven and four alive, and moments while the line is drawn -> /tmp/nine
from lib import *
import os,json
O=os.environ.get('OUT','/tmp/nine/');os.makedirs(O,exist_ok=True)
MS=['tur','daggry','kroner','blokk','tower','blind','bro','train','lastbus']
bad=[]
def ok(n,v,x=''):
    print('OK  ' if v else 'FEIL',n,x,flush=True)
    if not v:bad.append(n)
def save(done,lost,struck=None,**o):
    d={'v':1,'done':{m:{'n':1,'t':200} for m in MS[:done]},'lost':lost,'facts':{},'at':None,'open':False,'kept':{},**o}
    if struck is not None:d['struck']=struck
    return "localStorage.setItem('frontlinje.camp',%s)"%json.dumps(json.dumps(d))
CUR="ui.cur"
L7={'berg':'daggry','rim':'blokk'};L4={'lo':'daggry','berg':'daggry','myr':'daggry','tinde':'blokk','vik':'blokk'}
with sync_playwright() as p:
    b,g=page(p,1440,900)
    def load(s):
        g.evaluate(s);g.reload();g.wait_for_function('window.ready',timeout=240000)
    def snap(n):
        settle(g)
        if 'pics' in sys.argv:g.screenshot(path=O+n+'.png')
    steps=lambda s:g.evaluate(f"for(let i=0;i<{int(s*20)};i++)G.camp.photo.step(.05);0")
    lines=lambda:g.evaluate("[...document.querySelectorAll('#nine [data-l].on')].map(e=>e.dataset.l).sort().join()")
    texts=lambda:g.evaluate("Object.values(G.camp.photo.text).map(t=>t.replace(/<[^>]+>/g,''))")
    # nobody lost
    load(save(0,{}));g.evaluate("ui.turn('missions')");g.click('#c-nine')
    ok('opens from the list',g.evaluate(CUR)=='nine');steps(1);ok('no lines',lines()=='');snap('9')
    print('   ',texts());g.keyboard.press('ArrowRight');g.keyboard.press('ArrowRight')
    ok('arrow keys',g.evaluate("G.camp.photo.at")=='myr',g.inner_text('#nine .say'));snap('9_duggan')
    steps(9);ok('stays when opened from the list',g.evaluate(CUR)=='nine')
    g.keyboard.press('Escape');ok('back to the list',g.evaluate(CUR)=='menu' and g.evaluate('ui.page')=='missions')
    # an old save, from before the photograph: the lines are there already
    load(save(4,L7));g.evaluate("G.camp.photo.show()");ok('old save',lines()=='berg,rim' and g.evaluate("G.camp.photo.fresh.length")==0,lines());steps(1);snap('7');print('   ',texts())
    load(save(6,L4,L4));g.evaluate("G.camp.photo.show()");ok('four left',lines()=='berg,lo,myr,tinde,vik');steps(1);snap('4');print('   ',texts())
    # a mission in which two were lost
    load(save(2,{'berg':'daggry','lo':'daggry'},{}))
    go="window.went=0;G.camp.play=()=>{went++;ui.show('menu')};ui.show('debrief');G.camp.photo.show(()=>G.camp.play('kroner'),'Next: Under the Canopy');0"
    g.evaluate(go);ok('two new',g.evaluate("G.camp.photo.fresh.join()")=='lo,berg' and lines()=='')
    ok('saved at once',g.evaluate("JSON.parse(localStorage['frontlinje.camp']).struck.lo")=='daggry')
    steps(.95);g.wait_for_timeout(1300);snap('in');steps(1.15);ok('the first line',lines()=='lo')
    g.wait_for_timeout(330);
    if 'pics' in sys.argv:g.screenshot(path=O+'draw.png')
    g.wait_for_timeout(1000);snap('drawn');steps(2.4);ok('both lines',lines()=='berg,lo')
    steps(6);ok('goes on by itself',g.evaluate('went')==1)
    g.evaluate("G.camp.photo.show()");ok('not drawn twice',g.evaluate("G.camp.photo.fresh.length")==0 and lines()=='berg,lo');steps(1);g.keyboard.press('Escape')
    # nobody lost: in passing. Enter goes on at once
    g.evaluate(go);steps(3.2);ok('in passing',g.evaluate('went')==1)
    g.evaluate(go);steps(.5);g.keyboard.press('Enter');ok('Enter goes on, once',g.evaluate('went')==1)
    g.evaluate(go);steps(.5);g.keyboard.press('ArrowLeft');steps(20);ok('waits for somebody who looks',g.evaluate('went')==0);g.click('#n-on');ok('the button',g.evaluate('went')==1)
    # flown again, and he lived
    g.evaluate("delete G.camp.mem.d.lost.lo;G.camp.photo.show();0");ok('the line is gone when he lived',lines()=='berg' and g.evaluate("!G.camp.mem.d.struck.lo"));steps(1);g.keyboard.press('Escape')
    # a radio
    g.evaluate("I=G.input;I.kind='hid';I.cal={r:{i:0,min:-1,mid:0,max:1},p:{i:1,min:-1,mid:0,max:1},t:{i:2,min:-1,mid:0,max:1},y:{i:3,min:-1,mid:0,max:1}};I.axes=[0,0,-1,0,-1];I.buttons=[0,0];0")
    g.evaluate(go);steps(.6);push=lambda i,v,s=.5:g.evaluate(f"I.axes[{i}]={v};for(let k=0;k<{int(s*20)};k++){{I.answer(.05);ui.sticks();G.camp.photo.step(.05)}}0")
    push(3,0);push(3,1);a=g.evaluate("G.camp.photo.at");push(3,0);push(3,1)
    ok('the stick goes along the row',a=='ask' and g.evaluate("G.camp.photo.at")=='myr' and g.evaluate('went')==0,a)
    g.evaluate("I.axes[4]=1;0");steps(.1);ok('a switch goes on',g.evaluate('went')==1)
    push(3,0);g.evaluate(go);push(0,0);push(3,1);push(3,0);push(0,1);ok('throttle down, roll right goes on, also from one of them',g.evaluate('went')==1)
    push(0,0);g.evaluate(go);push(0,0);push(0,-1,1);ok('roll left goes back to the report',g.evaluate('went')==0 and g.evaluate(CUR)=='debrief',g.evaluate(CUR))
    push(0,0);g.evaluate(go);steps(.6);g.evaluate("I.buttons[1]=1;0");steps(.1);ok('a button goes on',g.evaluate('went')==1)
    # damaged saves
    load(save(2,{'berg':'daggry'},'x'));g.evaluate("G.camp.photo.show()");ok('damaged save',g.evaluate(CUR)=='nine')
    # every size of window: everything inside it
    for w,h in [(1280,745),(1024,640),(1920,1080),(1470,840)]:
        size(g,w,h);g.wait_for_timeout(1100)
        r=g.evaluate("['.print','.say','#n-on'].map(s=>{const r=document.querySelector('#nine '+s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})")
        ok(f'fits in {w}x{h}',all(q[0]>=0 and q[1]>=-6 and q[2]<=w and q[3]<=h for q in r) and r[0][3]<=r[1][1]+8,r)
    b.close()
print('\nfeil:',len(bad),bad);sys.exit(bool(bad))
